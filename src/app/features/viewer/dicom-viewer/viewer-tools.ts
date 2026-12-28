/*
 * AMRIT – Accessible Medical Records via Integrated Technology
 * Integrated EHR (Electronic Health Records) Solution
 *
 * Copyright (C) "Piramal Swasthya Management and Research Institute"
 *
 * This file is part of AMRIT.
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program.  If not, see https://www.gnu.org/licenses/.
 */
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
  /** What the tool does, shown as the button's tooltip. */
  hint: string;
  /** false: the tool works (wheel / pinch / right-drag) but has no toolbar button. */
  button?: boolean;
}

export const VIEWER_TOOLS: readonly ViewerToolDef[] = [
  {
    id: 'windowLevel',
    label: 'Brightness',
    kind: 'navigation',
    tool: WindowLevelTool,
    hint: 'Drag on the image to change its brightness and contrast',
  },
  {
    id: 'pan',
    label: 'Move image',
    kind: 'navigation',
    tool: PanTool,
    hint: 'Drag the image to move it around (middle mouse button also works)',
  },
  // Zoom has no button: scroll wheel, pinch (touch) or right-drag. See the engine's bindings.
  {
    id: 'zoom',
    label: 'Zoom',
    kind: 'navigation',
    tool: ZoomTool,
    hint: 'Scroll or pinch to zoom',
    button: false,
  },
  // ---- marks with comments (feature-flagged: environment.viewer.annotations) ----
  {
    id: 'box',
    label: 'Box',
    kind: 'annotation',
    tool: RectangleROITool,
    hint: 'Draw a box around an area, then add a comment',
  },
  {
    id: 'oval',
    label: 'Oval',
    kind: 'annotation',
    tool: EllipticalROITool,
    hint: 'Draw an oval around an area, then add a comment',
  },
  {
    id: 'arrow',
    label: 'Arrow',
    kind: 'annotation',
    tool: ArrowAnnotateTool,
    hint: 'Point an arrow at an area, then add a comment',
  },
  // ---- measurements (feature-flagged: environment.viewer.measurements) ----
  {
    id: 'length',
    label: 'Measure',
    kind: 'measurement',
    tool: LengthTool,
    hint: 'Click and drag to measure a distance',
  },
  {
    id: 'angle',
    label: 'Angle',
    kind: 'measurement',
    tool: AngleTool,
    hint: 'Click three points to measure an angle',
  },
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
