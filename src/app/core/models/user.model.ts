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
/** Logged-in Clinical Specialist (PRD: role may be MO and above, chest physician, radiologist, ...). */
export interface ClinicalSpecialist {
  userId: number;
  userName: string;
  fullName: string;
  /** Role name from the user's privileges, e.g. "Chest Physician". */
  specialistType: string;
  /** Cases are limited to this location (PRD: "user's mapped location"). Empty when the login response has none. */
  mappedLocation: string;
}

/** One entry of `previlegeObj` in the AMRIT login response (only the fields this app reads). */
export interface Privilege {
  providerServiceMapID?: number;
  serviceID?: number;
  serviceName?: string;
  stateName?: string;
  districtName?: string;
  roles?: {
    roleName?: string;
    serviceRoleScreenMappings?: {
      providerServiceMapping?: {
        serviceID?: number;
        serviceProviderID?: number;
        stateName?: string;
        districtName?: string;
      };
    }[];
  }[];
}

/** `data` of POST user/userAuthenticate (same payload MMU-UI receives). */
export interface LoginData {
  key: string;
  userID: number;
  userName: string;
  fullName: string;
  isAuthenticated: boolean;
  /** "new" on a user's first login (MMU-UI then forces security-question setup). */
  Status?: string;
  previlegeObj: Privilege[] | null;
  /** The user's roles per service (the AMRIT spelling is "Previlege"); also in user/getLoginResponse. */
  Previlege?: { Role?: string; Service?: string }[] | null;
}

/** Result of a login attempt, with the backend's quirks folded into three cases. */
export type LoginOutcome =
  | { kind: 'ok'; user: ClinicalSpecialist }
  /** Same account is signed in elsewhere; the user may choose to sign that session out. */
  | { kind: 'already-logged-in'; message: string }
  | { kind: 'error'; message: string };
