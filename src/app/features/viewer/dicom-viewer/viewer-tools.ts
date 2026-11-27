import {
  AngleTool,
  ArrowAnnotateTool,
  EllipticalROITool,
  LengthTool,
  PanTool,
  RectangleROITool,
  WindowLevelTool,
  ZoomTool,
} from '@cornerstonejs/tools';
import { environment } from '../../../../environments/environment';

/**
 * Viewer tool registry - the single place to add/remove viewer capabilities.
 *
 * `kind: 'navigation'` tools ship today. `kind: 'annotation'` tools are fully
 * wired but hidden behind `environment.viewer.annotations`; flipping that flag
 * (per environment, or later per user role) makes them appear in the toolbar
 * with no other code change. To add a new tool, import its class from
 * @cornerstonejs/tools and append an entry below.
 */
export interface ViewerToolDef {
  /** Stable id used by the toolbar and (later) saved layouts. */
  id: string;
  label: string;
  kind: 'navigation' | 'annotation' | 'measurement';
  /** Cornerstone tool class; `toolName` is read from the class itself. */
  tool: { toolName: string };
}

export const VIEWER_TOOLS: readonly ViewerToolDef[] = [
  { id: 'windowLevel', label: 'Window / Level', kind: 'navigation', tool: WindowLevelTool },
  { id: 'pan', label: 'Pan', kind: 'navigation', tool: PanTool },
  { id: 'zoom', label: 'Zoom', kind: 'navigation', tool: ZoomTool },
  // ---- marks with comments (feature-flagged: environment.viewer.annotations) ----
  { id: 'box', label: 'Box', kind: 'annotation', tool: RectangleROITool },
  { id: 'oval', label: 'Oval', kind: 'annotation', tool: EllipticalROITool },
  { id: 'arrow', label: 'Arrow', kind: 'annotation', tool: ArrowAnnotateTool },
  // ---- measurements (feature-flagged: environment.viewer.measurements) ----
  { id: 'length', label: 'Measure', kind: 'measurement', tool: LengthTool },
  { id: 'angle', label: 'Angle', kind: 'measurement', tool: AngleTool },
];

export const DEFAULT_PRIMARY_TOOL = 'windowLevel';

/** Tools the current environment/user is allowed to see. */
export function enabledTools(): ViewerToolDef[] {
  return VIEWER_TOOLS.filter(
    (t) =>
      t.kind === 'navigation' ||
      (t.kind === 'annotation' && environment.viewer.annotations) ||
      (t.kind === 'measurement' && environment.viewer.measurements),
  );
}
