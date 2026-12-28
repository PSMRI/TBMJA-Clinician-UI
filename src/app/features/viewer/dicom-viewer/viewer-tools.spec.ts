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
import { VIEWER_TOOLS } from './viewer-tools';

describe('viewer tool registry (toolbar wording)', () => {
  const byId = (id: string) => VIEWER_TOOLS.find((t) => t.id === id)!;

  it('names what the tools do: brightness (not window / level) and move image (not pan)', () => {
    expect(byId('windowLevel').label).toBe('Brightness');
    expect(byId('pan').label).toBe('Move image');
  });

  it('zoom has no toolbar button (scroll / pinch), the others do', () => {
    expect(byId('zoom').button).toBe(false);
    expect(VIEWER_TOOLS.filter((t) => t.id !== 'zoom').every((t) => t.button !== false)).toBeTrue();
  });

  it('every tool explains itself in a hint', () => {
    for (const t of VIEWER_TOOLS) expect(t.hint.length).toBeGreaterThan(10);
  });
});
