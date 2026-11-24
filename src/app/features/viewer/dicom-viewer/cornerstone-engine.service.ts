import { Injectable, inject } from '@angular/core';
import {
  Enums as CoreEnums,
  RenderingEngine,
  cache,
  getWebWorkerManager,
  imageLoader,
  init as coreInit,
  type Types,
} from '@cornerstonejs/core';
import { internal as loaderInternal, wadors, wadouri } from '@cornerstonejs/dicom-image-loader';
import { AuthService } from '../../../core/services/auth.service';
import {
  Enums as ToolEnums,
  ToolGroupManager,
  addTool,
  init as toolsInit,
} from '@cornerstonejs/tools';
import { DEFAULT_PRIMARY_TOOL, ViewerToolDef, enabledTools } from './viewer-tools';

let nextId = 0;

/**
 * Some archives contain files whose embedded window (WindowCenter/Width) doesn't
 * overlap the real pixel values, which renders as a solid white/black image.
 * Returns a robust auto window (1st-99th percentile) only in that case, else null
 * so the file's own window is respected.
 */
function fallbackVoiRange(image: Types.IImage): { lower: number; upper: number } | null {
  const first = (v: number | number[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const wc = first(image.windowCenter);
  const ww = first(image.windowWidth);
  const { minPixelValue: min, maxPixelValue: max } = image;
  if (wc === undefined || ww === undefined || ww <= 0 || max <= min) return null;
  const lower = wc - ww / 2;
  const upper = wc + ww / 2;
  const overlap = Math.min(upper, max) - Math.max(lower, min);
  if (overlap > 0.05 * (max - min)) return null; // window is sensible for this data

  const data = image.getPixelData();
  const bins = 4096;
  const hist = new Uint32Array(bins);
  const scale = (bins - 1) / (max - min);
  for (const v of data) hist[Math.floor((v - min) * scale)]++;
  const at = (q: number) => {
    let acc = 0;
    const target = q * data.length;
    for (let b = 0; b < bins; b++) {
      acc += hist[b];
      if (acc >= target) return min + b / scale;
    }
    return max;
  };
  const lo = at(0.01);
  const hi = at(0.99);
  return hi > lo ? { lower: lo, upper: hi } : { lower: min, upper: max };
}

/** Cornerstone/dicom-parser reject with `{ error: string }`-like objects, not Errors. */
function describeLoadError(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (typeof e === 'string') return e;
  const msg =
    (e as { error?: unknown; message?: unknown } | null)?.error ??
    (e as { message?: unknown } | null)?.message;
  return typeof msg === 'string' ? msg : 'Unknown DICOM load error';
}

/** Handle returned for one mounted viewport. Everything the UI can do to it goes through here. */
export interface ViewerHandle {
  setPrimaryTool(toolId: string): void;
  toggleInvert(): boolean;
  reset(): void;
  destroy(): void;
}

/**
 * The only file that talks to Cornerstone3D directly (besides the tool registry).
 * The component and the rest of the app depend on `ViewerHandle`, so swapping or
 * upgrading the rendering library, or adding annotation persistence, stays local.
 */
@Injectable({ providedIn: 'root' })
export class CornerstoneEngine {
  private readonly auth = inject(AuthService);
  private ready: Promise<void> | null = null;

  /** One-time global init (core, tools, DICOM loader + web worker). Safe to call repeatedly. */
  init(): Promise<void> {
    this.ready ??= (async () => {
      await coreInit();
      this.initDicomLoader();
      toolsInit();
      for (const t of enabledTools()) this.register(t);
    })();
    return this.ready;
  }

  /**
   * Equivalent of the loader's own `init()`, minus its worker (see decode.worker.ts).
   * `beforeSend` is the seam for authenticated image fetches (PACS proxy / backend).
   */
  private initDicomLoader(): void {
    loaderInternal.setOptions({
      beforeSend: (xhr: XMLHttpRequest) => {
        const token = this.auth.token;
        if (token) xhr.setRequestHeader('Authorization', token);
      },
    });
    wadors.register();
    wadouri.register();
    getWebWorkerManager().registerWorker(
      'dicomImageLoader',
      () => new Worker(new URL('./decode.worker', import.meta.url), { type: 'module' }),
      { maxWorkerInstances: 1 },
    );
  }

  /** Renders `dicomUrl` (any WADO-URI reachable file) into `element`. */
  async mount(element: HTMLDivElement, dicomUrl: string): Promise<ViewerHandle> {
    await this.init();

    const id = ++nextId;
    const engineId = `engine-${id}`;
    const viewportId = `viewport-${id}`;
    const toolGroupId = `toolgroup-${id}`;

    const engine = new RenderingEngine(engineId);
    engine.enableElement({
      viewportId,
      element,
      type: CoreEnums.ViewportType.STACK,
      defaultOptions: { background: [0, 0, 0] as Types.Point3 },
    });
    const viewport = engine.getViewport(viewportId) as Types.IStackViewport;

    const tools = enabledTools();
    const group = ToolGroupManager.createToolGroup(toolGroupId)!;
    for (const t of tools) group.addTool(t.tool.toolName);
    group.addViewport(viewportId, engineId);

    const { MouseBindings } = ToolEnums;
    // Right button = zoom, middle = pan, always available whatever the left-click tool is.
    const zoom = tools.find((t) => t.id === 'zoom');
    const pan = tools.find((t) => t.id === 'pan');
    const secondary: { name: string; binding: number }[] = [];
    if (zoom) secondary.push({ name: zoom.tool.toolName, binding: MouseBindings.Secondary });
    if (pan) secondary.push({ name: pan.tool.toolName, binding: MouseBindings.Auxiliary });

    const activate = (def: ViewerToolDef) => {
      // Passivate everything that isn't a fixed secondary binding, then bind the chosen tool to left-click.
      for (const t of tools) {
        if (!secondary.some((s) => s.name === t.tool.toolName))
          group.setToolPassive(t.tool.toolName);
      }
      // A tool bound to several buttons needs all of them in one call.
      const own = secondary
        .filter((s) => s.name === def.tool.toolName)
        .map((s) => ({ mouseButton: s.binding }));
      group.setToolActive(def.tool.toolName, {
        bindings: [{ mouseButton: MouseBindings.Primary }, ...own],
      });
      for (const s of secondary) {
        if (s.name !== def.tool.toolName)
          group.setToolActive(s.name, { bindings: [{ mouseButton: s.binding }] });
      }
    };
    activate(tools.find((t) => t.id === DEFAULT_PRIMARY_TOOL)!);

    let initialVoi: { lower: number; upper: number } | null = null;
    const applyInitialVoi = () => {
      if (initialVoi) viewport.setProperties({ voiRange: initialVoi });
    };

    try {
      // Load first: Cornerstone reports bad files as plain-object rejections that
      // otherwise escape setStack() and reach the global handler (blank page).
      const imageId = `wadouri:${dicomUrl}`;
      await imageLoader.loadAndCacheImage(imageId).catch((e: unknown) => {
        throw new Error(describeLoadError(e));
      });
      await viewport.setStack([imageId]);
      const image = cache.getImage(imageId);
      if (image) initialVoi = fallbackVoiRange(image);
      applyInitialVoi();
      viewport.render();
    } catch (err) {
      this.teardown(engine, toolGroupId);
      throw err;
    }

    return {
      setPrimaryTool: (toolId) => {
        const def = tools.find((t) => t.id === toolId);
        if (def) activate(def);
      },
      toggleInvert: () => {
        const next = !viewport.getProperties().invert;
        viewport.setProperties({ invert: next });
        viewport.render();
        return next;
      },
      reset: () => {
        viewport.resetProperties();
        applyInitialVoi();
        viewport.resetCamera();
        viewport.render();
      },
      destroy: () => this.teardown(engine, toolGroupId),
    };
  }

  private register(t: ViewerToolDef): void {
    // addTool throws if a tool was already registered (e.g. HMR) - ignore that.
    try {
      addTool(t.tool as never);
    } catch {
      /* already registered */
    }
  }

  private teardown(engine: RenderingEngine, toolGroupId: string): void {
    ToolGroupManager.destroyToolGroup(toolGroupId);
    engine.destroy();
    cache.purgeCache();
  }
}
