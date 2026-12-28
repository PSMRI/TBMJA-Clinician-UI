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
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import {
  ApiDeviceOrder,
  ApiDocument,
  ApiDocumentLink,
  Case,
  DocumentAnnotations,
  ImageAnnotation,
} from '../../core/models/case.model';
import { humanize, orderTypeLabel } from './beneficiary-detail.mapper';
import { CasesService } from './cases.service';
import { documentFormat } from './document-format';
import { DicomViewerComponent } from '../viewer/dicom-viewer/dicom-viewer.component';
import { ZardButtonComponent } from 'Common-UI/v2/ui/button';
import { ZardSelectImports } from 'Common-UI/v2/ui/select';

/** A device order as the dropdown and the details use it. */
type OrderRow = ApiDeviceOrder & {
  label: string;
  option: string;
  xrayState: string | undefined;
  naatState: string | undefined;
};

const orderedLabel = (iso: string): string => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? (iso ?? '')
    : d.toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
      });
};

/** Dropdown order by type: Chest X-ray, then NAAT (MTB), then anything else. */
const ORDER_RANK: Record<string, number> = { XRAY_CHEST: 0, MTB: 1 };
const orderRank = (type: string): number => ORDER_RANK[type] ?? 2;

/** Dropdown names; other types keep their usual label. Document tags are not affected. */
const OPTION_LABELS: Record<string, string> = {
  XRAY_CHEST: 'Chest X-ray Result',
  MTB: 'Naat Test Result',
};

/** Document tag names by type; other types use the order tags' wording. */
const DOCUMENT_LABELS: Record<string, string> = {
  CAD: 'View Chest X-ray AI Report',
};

/** PRD section B. Test results are strictly read-only here. */
@Component({
  selector: 'app-diagnostics',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DicomViewerComponent, ZardButtonComponent, ZardSelectImports],
  template: `
    <div class="grid gap-6">
      @if (orders().length) {
        <div>
          @if (orders().length > 1) {
            <p class="mt-2 text-xs text-muted-foreground">Chest X-ray and Naat Test Results</p>
            <z-select
              class="mt-1 w-full sm:w-96"
              aria-label="Investigation order"
              [zValue]="'' + (order()?.orderID ?? '')"
              (zSelectionChange)="pickedOrder.set(+$any($event))"
            >
              @for (o of orders(); track o.orderID) {
                <z-select-item [zValue]="'' + o.orderID">{{ o.option }}</z-select-item>
              }
            </z-select>
          }

          @if (order(); as o) {
            <dl class="mt-3 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt class="text-xs text-muted-foreground">Status</dt>
                <dd>{{ o.status }}</dd>
              </div>
              @if (o.results[0]?.resultSummary) {
                <div>
                  <dt class="text-xs text-muted-foreground">Result</dt>
                  <dd>{{ o.results[0].resultSummary }}</dd>
                </div>
              }
              @if (o.xrayState) {
                <div>
                  <dt class="text-xs text-muted-foreground">X-ray state</dt>
                  <dd>{{ o.xrayState }}</dd>
                </div>
              }
              @if (o.naatState) {
                <div>
                  <dt class="text-xs text-muted-foreground">NAAT result</dt>
                  <dd>{{ o.naatState }}</dd>
                </div>
              }
              @if (o.reasonToClose) {
                <div>
                  <dt class="text-xs text-muted-foreground">Reason closed</dt>
                  <dd>{{ o.reasonToClose }}</dd>
                </div>
              }
              @if (o.errorMessage) {
                <div>
                  <dt class="text-xs text-muted-foreground">Error</dt>
                  <dd class="text-destructive">{{ o.errorMessage }}</dd>
                </div>
              }
            </dl>

            <div class="mt-3 border-t pt-3">
              <p class="text-xs text-muted-foreground">Documents</p>
              @if (o.documents.length) {
                <div class="mt-2 flex flex-wrap gap-2" role="tablist" aria-label="Documents">
                  @for (doc of o.documents; track doc.documentID) {
                    <button
                      type="button"
                      role="tab"
                      class="rounded-full border px-3 py-1 text-sm transition-colors disabled:opacity-50"
                      [class]="
                        doc.documentID === document()?.documentID
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'bg-card hover:bg-muted'
                      "
                      [attr.aria-selected]="doc.documentID === document()?.documentID"
                      [disabled]="!doc.available"
                      [title]="doc.available ? doc.fileName : 'Not available'"
                      (click)="pickedDocument.set(doc.documentID)"
                    >
                      {{ docLabel(doc) }}
                    </button>
                  }
                </div>

                @switch (file().state) {
                  @case ('loading') {
                    <p class="mt-3 text-sm text-muted-foreground">Loading document…</p>
                  }
                  @case ('error') {
                    <p class="mt-3 text-sm text-destructive" role="alert">
                      Couldn't load this document.
                      <button type="button" class="underline" (click)="reloadDocument()">
                        Retry
                      </button>
                    </p>
                  }
                  @case ('ready') {
                    @if (file().link; as link) {
                      @if (formatOf(link); as format) {
                        <div class="mt-3 h-[70vh] min-h-[420px]">
                          @for (u of [link.downloadUrl + '#' + resetKey()]; track u) {
                            <app-dicom-viewer
                              [dicomUrl]="link.downloadUrl"
                              [kind]="format === 'DICOM' ? 'dicom' : 'image'"
                              [annotations]="annotations()[document()!.documentID] ?? []"
                              [canAnnotate]="canAnnotate()"
                              [author]="author()"
                              (retryRequested)="reloadDocument()"
                              (annotationsChange)="
                                annotationsChange.emit({
                                  documentID: document()!.documentID,
                                  documentType: document()!.documentType,
                                  format,
                                  annotations: $event,
                                })
                              "
                            />
                          }
                        </div>
                      } @else {
                        <p class="mt-3 text-sm">
                          <a
                            z-button
                            zType="outline"
                            [href]="link.downloadUrl"
                            target="_blank"
                            rel="noopener"
                            >Open {{ link.fileName }}</a
                          >
                        </p>
                      }
                    }
                  }
                }
              } @else {
                <p class="mt-1 text-sm text-muted-foreground">No documents for this order.</p>
              }
            </div>
          }
        </div>
      }

      @if (d().cyTb) {
        <div>
          <h3 class="text-sm font-semibold">Cy-TB result</h3>
          <p class="mt-1 text-sm">{{ d().cyTb }}</p>
        </div>
      }
      @if (!orders().length) {
        @if (d().cxr.result) {
          <div>
            <h3 class="text-sm font-semibold">CXR result</h3>
            <p class="mt-1 text-sm">{{ d().cxr.result }}</p>
          </div>
        }
        @if (d().naat.result) {
          <div>
            <h3 class="text-sm font-semibold">NAAT result</h3>
            <p class="mt-1 text-sm">{{ d().naat.result }}</p>
          </div>
        }
      }
      @if (
        !orders().length && !d().cxr.result && !d().naat.result && !d().cyTb && !d().liquidCulture
      ) {
        <p class="text-sm text-muted-foreground">No investigation results recorded.</p>
      }
      @if (d().liquidCulture) {
        <div>
          <h3 class="text-sm font-semibold">Liquid culture result</h3>
          <p class="mt-1 text-sm">{{ d().liquidCulture }}</p>
        </div>
      }
    </div>
  `,
})
export class DiagnosticsComponent {
  readonly c = input.required<Case>();
  /** Marking on the X-ray is allowed while the case is still open. */
  readonly canAnnotate = input(false);
  readonly author = input('');
  /** The marks per document (by documentID) as the page holds them: saved ones plus unsaved edits. */
  readonly annotations = input<Partial<Record<number, ImageAnnotation[]>>>({});
  /** Changes when the page discards unsaved marks, so the viewers redraw from `annotations`. */
  readonly resetKey = input(0);
  /** The marks of one document changed (drawn, commented, removed). Not saved yet: the page does that. */
  readonly annotationsChange = output<DocumentAnnotations>();
  protected readonly d = computed(() => this.c().diagnostics);

  /** The dropdown's orders: by type, then newest first (the first one is the default). */
  protected readonly orders = computed<OrderRow[]>(() =>
    [...(this.c().deviceOrders ?? [])]
      .sort(
        (a, b) =>
          orderRank(a.orderType) - orderRank(b.orderType) ||
          (b.orderedOn ?? '').localeCompare(a.orderedOn ?? ''),
      )
      .map((o) => {
        const label = orderTypeLabel(o.orderType);
        return {
          ...o,
          results: o.results ?? [],
          documents: o.documents ?? [],
          label,
          option: `${OPTION_LABELS[o.orderType] ?? label} · ${orderedLabel(o.orderedOn)}`,
          xrayState: humanize(o.results?.[0]?.xrayState),
          naatState: humanize(o.results?.[0]?.naatState),
        };
      }),
  );
  protected readonly pickedOrder = signal<number | null>(null);
  /** The clicked order; the first one until a tag is clicked (or when the picked one is gone). */
  protected readonly order = computed<OrderRow | null>(() => {
    const all = this.orders();
    return all.find((o) => o.orderID === this.pickedOrder()) ?? all[0] ?? null;
  });
  protected readonly docLabel = (doc: ApiDocument): string => {
    // A chest X-ray may be a DICOM file or a plain picture: only the former is called DICOM.
    if (doc.documentType === 'XRAY_CHEST') {
      return documentFormat(doc) === 'DICOM'
        ? 'View Chest X-ray DICOM Image'
        : 'View Chest X-ray Image';
    }
    return DOCUMENT_LABELS[doc.documentType] ?? orderTypeLabel(doc.documentType);
  };

  private readonly service = inject(CasesService);
  protected readonly pickedDocument = signal<number | null>(null);
  /** The clicked document of the shown order; else its first available one. */
  protected readonly document = computed(() => {
    const docs = this.order()?.documents ?? [];
    return (
      docs.find((d) => d.documentID === this.pickedDocument() && d.available) ??
      docs.find((d) => d.available) ??
      null
    );
  });
  private readonly reloadTick = signal(0);
  /** The shown document's expiring download link, fetched whenever the document changes. */
  protected readonly file = signal<{
    state: 'idle' | 'loading' | 'ready' | 'error';
    link?: ApiDocumentLink;
  }>({
    state: 'idle',
  });

  constructor() {
    toObservable(computed(() => ({ id: this.document()?.documentID, tick: this.reloadTick() })))
      .pipe(
        switchMap(({ id }) =>
          id === undefined
            ? of({ state: 'idle' as const })
            : this.service.documentLink(this.c().id, id).pipe(
                map((link) => ({ state: 'ready' as const, link })),
                catchError(() => of({ state: 'error' as const })),
                startWith({ state: 'loading' as const }),
              ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((f) => this.file.set(f));
  }

  protected reloadDocument(): void {
    this.reloadTick.update((n) => n + 1);
  }

  /** DICOM, PNG and JPEG open in the viewer (all can be marked up); anything else is just a link. */
  protected readonly formatOf = documentFormat;
}
