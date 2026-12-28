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
import { Pipe, PipeTransform } from '@angular/core';

/** "ASHA TEST" -> "A*** T***": each word keeps its first letter. */
export function maskName(name: string | null | undefined): string {
  return (name ?? '')
    .split(/(\s+)/)
    .map((part) => (/^\s*$/.test(part) ? part : part[0] + '*'.repeat(part.length - 1)))
    .join('');
}

/** "8707070070" -> "******0070": only the last four characters stay visible. */
export function maskPhone(phone: string | null | undefined): string {
  const p = (phone ?? '').trim();
  return p.length <= 4 ? '*'.repeat(p.length) : '*'.repeat(p.length - 4) + p.slice(-4);
}

/** Names of beneficiaries are masked on screen (the list and the beneficiary page). */
@Pipe({ name: 'maskName' })
export class MaskNamePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return maskName(value);
  }
}

/** Contact numbers of beneficiaries are masked on screen. */
@Pipe({ name: 'maskPhone' })
export class MaskPhonePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return maskPhone(value);
  }
}
