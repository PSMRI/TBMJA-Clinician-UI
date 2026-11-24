import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
  HostListener,
} from '@angular/core';
import { ZardButtonComponent } from 'Common-UI/v2/ui/button';
import { ErrorStateService } from '../../../core/error/error-state.service';
import { CornerstoneEngine, ViewerHandle } from './cornerstone-engine.service';
import { DEFAULT_PRIMARY_TOOL, enabledTools } from './viewer-tools';

/**
 * Reusable DICOM viewport + toolbar. Give it a DICOM URL and it renders it.
 * Toolbar contents come from the tool registry, so annotation tools appear
 * automatically once enabled (see viewer-tools.ts).
 */
@Component({
  imports: [ZardButtonComponent],
  selector: 'app-dicom-viewer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dicom-viewer.component.html',
})
export class DicomViewerComponent {
  readonly dicomUrl = input.required<string>();

  protected readonly tools = enabledTools();
  protected readonly activeTool = signal(DEFAULT_PRIMARY_TOOL);
  protected readonly inverted = signal(false);
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');

  private readonly shell = viewChild.required<ElementRef<HTMLDivElement>>('shell');
  protected readonly fullscreen = signal(false);

  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('viewport');
  private readonly engine = inject(CornerstoneEngine);
  private readonly errors = inject(ErrorStateService);
  private handle: ViewerHandle | null = null;
  private generation = 0;

  constructor() {
    effect(() => {
      const url = this.dicomUrl();
      const el = this.host().nativeElement;
      untracked(() => void this.load(el, url));
    });
    inject(DestroyRef).onDestroy(() => {
      this.generation++;
      this.handle?.destroy();
    });
  }

  /** Keeps state in sync when the user leaves full screen with Esc / browser UI. */
  @HostListener('document:fullscreenchange')
  protected onFullscreenChange(): void {
    this.fullscreen.set(document.fullscreenElement === this.shell().nativeElement);
  }

  protected toggleFullscreen(): void {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      // Whole shell (toolbar + image) goes full screen so tools stay usable.
      this.shell()
        .nativeElement.requestFullscreen()
        .catch(() => this.errors.notify('Full screen is not available in this browser.'));
    }
  }

  protected select(id: string): void {
    this.activeTool.set(id);
    this.handle?.setPrimaryTool(id);
  }

  protected invert(): void {
    if (this.handle) this.inverted.set(this.handle.toggleInvert());
  }

  protected reset(): void {
    this.handle?.reset();
    this.inverted.set(false);
  }

  protected retry(): void {
    void this.load(this.host().nativeElement, this.dicomUrl());
  }

  private async load(el: HTMLDivElement, url: string): Promise<void> {
    const gen = ++this.generation;
    this.handle?.destroy();
    this.handle = null;
    this.status.set('loading');
    try {
      const handle = await this.engine.mount(el, url);
      if (gen !== this.generation) return handle.destroy(); // superseded / destroyed while loading
      this.handle = handle;
      this.activeTool.set(DEFAULT_PRIMARY_TOOL);
      this.inverted.set(false);
      this.status.set('ready');
    } catch (err) {
      if (gen !== this.generation) return;
      console.error('[DicomViewer] failed to load image', err);
      this.status.set('error');
      this.errors.notify('Could not load the X-ray image.');
    }
  }
}
