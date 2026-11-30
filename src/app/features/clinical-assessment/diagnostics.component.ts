import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Case, ImageAnnotation } from '../../core/models/case.model';
import { DicomViewerComponent } from '../viewer/dicom-viewer/dicom-viewer.component';
import { ZardButtonComponent } from 'Common-UI/v2/ui/button';

/** PRD section B. Test results are strictly read-only here. */
@Component({
  selector: 'app-diagnostics',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DatePipe, DicomViewerComponent, ZardButtonComponent],
  template: `
    <div class="grid gap-6">
      <div>
        <h3 class="text-sm font-semibold">Chest X-ray (CXR)</h3>
        @if (cxr().result) {
          <p class="mt-1 text-sm">
            Result:
            <span
              class="font-medium"
              [class]="
                cxr().result === 'Abnormal'
                  ? 'text-destructive'
                  : cxr().result === 'Normal'
                    ? 'text-success'
                    : 'text-muted-foreground'
              "
              >{{ cxr().result }}</span
            >
            @if (cxr().date) {
              <span class="text-muted-foreground"> · {{ cxr().date | date: 'dd MMM yyyy' }}</span>
            }
          </p>
          @if (cxr().aiReportUrl) {
            <p class="mt-2">
              <a z-button zType="outline" [href]="cxr().aiReportUrl" target="_blank" rel="noopener">
                <svg class="size-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path
                    d="M4 3a2 2 0 012-2h5.586A2 2 0 0113 1.586L16.414 5A2 2 0 0117 6.414V17a2 2 0 01-2 2H6a2 2 0 01-2-2V3z"
                  />
                </svg>
                CXR AI report (PDF)
              </a>
            </p>
          }
          @if (cxr().imageUrl) {
            <div class="mt-3 h-[70vh] min-h-[420px]">
              <app-dicom-viewer
                [dicomUrl]="cxr().imageUrl!"
                [annotations]="c().annotations ?? []"
                [canAnnotate]="canAnnotate()"
                [author]="author()"
                [saving]="savingAnnotations()"
                (annotationsSave)="annotationsSave.emit($event)"
                (dirtyChange)="annotationsDirty.emit($event)"
              />
            </div>
          }
        } @else {
          <p class="mt-1 text-sm">
            <span class="text-muted-foreground">Reason for not conducting CXR: </span
            >{{ cxr().notConductedReason || 'Not recorded' }}
          </p>
        }
      </div>

      <div>
        <h3 class="text-sm font-semibold">NAAT (MTB)</h3>
        @if (d().naat.result) {
          <p class="mt-1 text-sm">
            Result: <span class="font-medium">{{ d().naat.result }}</span>
            @if (d().naat.date) {
              <span class="text-muted-foreground">
                · {{ d().naat.date | date: 'dd MMM yyyy' }}</span
              >
            }
          </p>
        } @else {
          <p class="mt-1 text-sm">
            <span class="text-muted-foreground">Reason for not conducting the NAAT test: </span
            >{{ d().naat.notConductedReason || 'Not recorded' }}
          </p>
        }
      </div>

      @if (d().cyTb) {
        <div>
          <h3 class="text-sm font-semibold">Cy-TB result</h3>
          <p class="mt-1 text-sm">{{ d().cyTb }}</p>
        </div>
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
  readonly savingAnnotations = input(false);
  readonly annotationsSave = output<ImageAnnotation[]>();
  readonly annotationsDirty = output<boolean>();
  protected readonly d = computed(() => this.c().diagnostics);
  protected readonly cxr = computed(() => this.d().cxr);
}
