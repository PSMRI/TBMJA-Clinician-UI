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
import { Routes } from '@angular/router';
import { authGuard, loginRedirectGuard } from './core/guards/auth.guard';
import { unsavedChangesGuard } from './core/guards/unsaved-changes.guard';
import { SECTIONS, Section } from './features/clinical-assessment/sections';

/** Feature pages are lazy-loaded; the heavy Cornerstone bundle only loads on the beneficiary route. */
export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'home' },
  {
    path: 'login',
    canActivate: [loginRedirectGuard],
    title: 'Sign in',
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    canActivateChild: [authGuard], // canActivate would not rerun on child-to-child navigation
    loadComponent: () =>
      import('./features/layout/layout.component').then((m) => m.LayoutComponent),
    children: [
      {
        path: 'home',
        title: 'Home',
        loadComponent: () => import('./features/home/home.component').then((m) => m.HomeComponent),
      },
      {
        path: 'dashboard',
        title: 'Dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      ...(Object.keys(SECTIONS) as Section[]).flatMap((section) => {
        const { title } = SECTIONS[section];
        const path = SECTIONS[section].path.slice(1); // route paths have no leading slash
        return [
          {
            path,
            title,
            data: { section }, // bound to the component's `section` input
            loadComponent: () =>
              import('./features/clinical-assessment/case-list.component').then(
                (m) => m.CaseListComponent,
              ),
          },
          {
            path: `${path}/:id`,
            title: 'Beneficiary assessment',
            data: { section },
            canDeactivate: [unsavedChangesGuard],
            loadComponent: () =>
              import('./features/clinical-assessment/case-detail.component').then(
                (m) => m.CaseDetailComponent,
              ),
          },
        ];
      }),
    ],
  },
  { path: '**', redirectTo: 'home' },
];
