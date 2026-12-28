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
import { Router, UrlTree } from '@angular/router';

/** Query param of /login holding the page to open after signing in. */
export const RETURN_URL = 'returnUrl';

/** /login, remembering `url` unless it is where login goes anyway. */
export function loginUrlTree(router: Router, url: string | undefined): UrlTree {
  const skip = !url || url === '/' || url === '/home' || url.startsWith('/login');
  return router.createUrlTree(['/login'], { queryParams: skip ? {} : { [RETURN_URL]: url } });
}
