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
import { Component, input, output } from '@angular/core';
import { By } from '@angular/platform-browser';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import {
  ApiDeviceOrder,
  ApiDocumentLink,
  Case,
  ImageAnnotation,
} from '../../core/models/case.model';
import { buildCase } from '../../testing/case-fixtures';
import { CasesService } from './cases.service';
import { DicomViewerComponent } from '../viewer/dicom-viewer/dicom-viewer.component';
import { DiagnosticsComponent } from './diagnostics.component';

/** The real viewer needs Cornerstone and the auth stack; the spec only checks it gets the file. */
@Component({ selector: 'app-dicom-viewer', template: '' })
class StubViewerComponent {
  readonly dicomUrl = input('');
  readonly kind = input('dicom');
  readonly annotations = input<ImageAnnotation[]>([]);
  readonly canAnnotate = input(false);
  readonly author = input('');
  readonly annotationsChange = output<ImageAnnotation[]>();
}

const doc = (documentID: number, documentType: string, fileName: string, available = true) => ({
  documentID,
  documentType,
  assetType: 'IMAGE',
  contentType: 'image/png',
  fileName,
  available,
});

const order = (
  orderID: number,
  orderType: string,
  documents: ApiDeviceOrder['documents'] = [],
  over: Partial<ApiDeviceOrder> = {},
): ApiDeviceOrder => ({
  orderID,
  orderType,
  status: 'COMPLETED',
  provider: 'QURE',
  orderedOn: '2026-11-29T12:06:17',
  results: [
    {
      resultType: orderType,
      resultSummary: 'Suspected TB',
      xrayState: 'ABNORMAL',
      naatState: null,
      receivedOn: null,
    },
  ],
  documents,
  ...over,
});

const link = (over: Partial<ApiDocumentLink> = {}): ApiDocumentLink => ({
  documentID: 132,
  documentType: 'XRAY_CHEST',
  contentType: 'image/png',
  fileName: 'xray.png',
  downloadUrl: 'https://bucket.example/xray.png?sig=1',
  expiresInSeconds: 300,
  ...over,
});

describe('DiagnosticsComponent - orders and documents', () => {
  function setup(
    orders: ApiDeviceOrder[],
    documentLink: (caseID: string, id: number) => Observable<ApiDocumentLink> = () => of(link()),
    diagnostics: Case['diagnostics'] = { cxr: {}, naat: {} },
  ) {
    const asked: [string, number][] = [];
    TestBed.configureTestingModule({
      providers: [
        {
          provide: CasesService,
          useValue: {
            documentLink: (caseID: string, id: number) => {
              asked.push([caseID, id]);
              return documentLink(caseID, id);
            },
          },
        },
      ],
    });
    TestBed.overrideComponent(DiagnosticsComponent, {
      remove: { imports: [DicomViewerComponent] },
      add: { imports: [StubViewerComponent] },
    });
    const fixture = TestBed.createComponent(DiagnosticsComponent);
    fixture.componentRef.setInput('c', buildCase({ id: '7', deviceOrders: orders, diagnostics }));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const tabs = (name: string) => [
      ...el.querySelectorAll<HTMLButtonElement>(`[role="tablist"][aria-label="${name}"] button`),
    ];
    return { fixture, el, tabs, asked };
  }

  it('lists Chest X-ray before NAAT, newest first within a type, the first selected', () => {
    const { el, fixture } = setup([
      order(1, 'MTB', [], { orderedOn: '2026-11-30T10:00:00' }),
      order(2, 'XRAY_CHEST', [], { orderedOn: '2026-11-01T10:00:00' }),
      order(3, 'XRAY_CHEST', [], { orderedOn: '2026-11-29T10:00:00' }),
    ]);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const orders = (fixture.componentInstance as any).orders() as {
      orderID: number;
      option: string;
    }[];
    expect(orders.map((o) => o.orderID)).toEqual([3, 2, 1]);
    expect(orders.map((o) => o.option.split(' · ')[0])).toEqual([
      'Chest X-ray Result',
      'Chest X-ray Result',
      'Naat Test Result',
    ]);
    expect(el.querySelector('z-select[aria-label="Investigation order"]')).toBeTruthy();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((fixture.componentInstance as any).order().label).toBe('Chest X-ray');
    expect(el.textContent).toContain('Chest X-ray and Naat Test Results');
  });

  it('shows no dropdown when there is only one order', () => {
    const { el, fixture } = setup([order(1, 'XRAY_CHEST')]);
    expect(el.querySelector('z-select[aria-label="Investigation order"]')).toBeNull();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    expect((fixture.componentInstance as any).order().label).toBe('Chest X-ray');
  });

  it('shows the first result of the order: its summary and X-ray state', () => {
    const { el } = setup([order(1, 'XRAY_CHEST')]);
    expect(el.textContent).toContain('Suspected TB');
    expect(el.textContent).toContain('Abnormal');
  });

  it('copes with an order that has no results', () => {
    const { el } = setup([order(1, 'MTB', [], { results: [] })]);
    expect(el.textContent).not.toContain('X-ray state');
  });

  it('shows a tag per document, labelled with its type', () => {
    const { tabs } = setup([
      order(2, 'XRAY_CHEST', [
        doc(132, 'XRAY_CHEST', 'a.png'),
        doc(133, 'XRAY_CHEST_ANNOTATED', 'b.png'),
      ]),
    ]);
    expect(tabs('Documents').map((t) => t.textContent?.trim())).toEqual([
      'View Chest X-ray Image',
      'Chest X-ray (annotated)',
    ]);
  });

  for (const [contentType, fileName, label] of [
    ['application/dicom', 'a.dcm', 'View Chest X-ray DICOM Image'],
    ['image/png', 'a.png', 'View Chest X-ray Image'],
    ['image/jpeg', 'a.jpg', 'View Chest X-ray Image'],
  ]) {
    it(`names the ${contentType} chest X-ray "${label}"`, () => {
      const xray = { ...doc(132, 'XRAY_CHEST', fileName), contentType };
      const { tabs } = setup([order(2, 'XRAY_CHEST', [xray])]);
      expect(tabs('Documents')[0].textContent?.trim()).toBe(label);
    });
  }

  it('opens the first document through the documents API with the case and document id', () => {
    const { el, asked } = setup([order(2, 'XRAY_CHEST', [doc(132, 'XRAY_CHEST', 'a.png')])]);
    expect(asked).toEqual([['7', 132]]);
    const viewer = el.querySelector('app-dicom-viewer');
    expect(viewer).toBeTruthy();
    expect(el.querySelector('img')).toBeNull();
  });

  it('clicking another document fetches that document', () => {
    const { fixture, tabs, asked } = setup([
      order(2, 'XRAY_CHEST', [doc(132, 'XRAY_CHEST', 'a.png'), doc(133, 'CAD', 'b.png')]),
    ]);
    tabs('Documents')[1].click();
    fixture.detectChanges();
    expect(asked.at(-1)).toEqual(['7', 133]);
  });

  const viewer = (fixture: ComponentFixture<DiagnosticsComponent>) =>
    fixture.debugElement.query(By.directive(StubViewerComponent))
      .componentInstance as StubViewerComponent;

  for (const [label, contentType, fileName, kind, format] of [
    ['PNG', 'image/png', 'a.png', 'image', 'PNG'],
    ['JPEG', 'image/jpeg', 'a.jpg', 'image', 'JPEG'],
    ['DICOM', 'application/dicom', 'a.dcm', 'dicom', 'DICOM'],
  ] as const) {
    it(`a ${label} opens in the viewer (kind "${kind}") and its marks are reported with the document and format`, () => {
      const { fixture } = setup([order(2, 'XRAY_CHEST', [doc(132, 'XRAY_CHEST', fileName)])], () =>
        of(link({ contentType, fileName })),
      );
      const v = viewer(fixture);
      expect(v.kind()).toBe(kind);
      const reported: unknown[] = [];
      fixture.componentInstance.annotationsChange.subscribe((d) => reported.push(d));
      const mark = { id: 'a1', comment: 'x' } as ImageAnnotation;
      v.annotationsChange.emit([mark]);
      expect(reported).toEqual([
        { documentID: 132, documentType: 'XRAY_CHEST', format, annotations: [mark] },
      ]);
    });
  }

  it('hands each viewer the marks of its own document', () => {
    const { fixture } = setup([order(2, 'XRAY_CHEST', [doc(132, 'XRAY_CHEST', 'a.png')])]);
    const mark = { id: 'a1', comment: 'x' } as ImageAnnotation;
    fixture.componentRef.setInput('annotations', { 132: [mark], 999: [] });
    fixture.detectChanges();
    expect(viewer(fixture).annotations()).toEqual([mark]);
  });

  it('a PDF report is a link, not a viewer', () => {
    const { el } = setup([order(2, 'MTB', [doc(5, 'MTB_REPORT', 'r.pdf')])], () =>
      of(link({ contentType: 'application/pdf', fileName: 'r.pdf' })),
    );
    expect(el.querySelector('app-dicom-viewer')).toBeNull();
    expect(el.textContent).toContain('Open r.pdf');
  });

  it('says so when the document cannot be loaded', () => {
    const { el } = setup([order(2, 'XRAY_CHEST', [doc(132, 'XRAY_CHEST', 'a.png')])], () =>
      throwError(() => new Error('x')),
    );
    expect(el.textContent).toContain("Couldn't load this document");
  });

  it('an order without documents says so and calls nothing', () => {
    const { el, asked } = setup([order(1, 'MTB')]);
    expect(el.textContent).toContain('No documents for this order.');
    expect(asked).toEqual([]);
  });

  it('shows no viewer block when there are no orders, only a note', () => {
    const { tabs, el } = setup([]);
    expect(tabs('Investigation orders').length).toBe(0);
    expect(el.textContent).toContain('No investigation results recorded.');
  });

  it('shows the app-recorded CXR and NAAT results when there are no device orders', () => {
    const { el } = setup([], undefined, {
      cxr: { result: 'Abnormal' },
      naat: { result: 'Negative' },
    });
    expect(el.textContent).toContain('CXR result');
    expect(el.textContent).toContain('Abnormal');
    expect(el.textContent).toContain('NAAT result');
    expect(el.textContent).toContain('Negative');
    expect(el.textContent).not.toContain('No investigation results recorded.');
  });

  it('shows the structured NAAT outcome even without a result summary', () => {
    const base = order(1, 'MTB');
    const { el } = setup([
      {
        ...base,
        results: [
          { ...base.results[0], resultSummary: null, xrayState: null, naatState: 'POSITIVE' },
        ],
      },
    ]);
    expect(el.textContent).toContain('NAAT result');
    expect(el.textContent).toContain('Positive');
  });

  it('no longer repeats the CXR / NAAT results or the "CXR image viewer" heading above the tabs', () => {
    const { el } = setup([order(1, 'MTB'), order(2, 'XRAY_CHEST')]);
    expect(el.textContent).not.toContain('Chest X-ray (CXR)');
    expect(el.textContent).not.toContain('NAAT (MTB)');
    expect(el.textContent).not.toContain('CXR image viewer');
    expect(el.textContent).not.toContain('Result:');
  });
});
