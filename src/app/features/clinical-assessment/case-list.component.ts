import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { toast } from 'ngx-sonner';
import { ZardButtonComponent } from 'Common-UI/v2/ui/button';
import { ZardFormImports } from 'Common-UI/v2/ui/form';
import { ZardInputDirective } from 'Common-UI/v2/ui/input';
import { ZardSelectImports } from 'Common-UI/v2/ui/select';
import { Subject, catchError, debounceTime, distinctUntilChanged, of, switchMap, tap } from 'rxjs';
import {
  ApiCaseSort,
  CaseCounts,
  CaseListPage,
  CaseListRequest,
  PendingType,
} from '../../core/models/case.model';
import { toCardItem } from './case-api.mapper';
import { CaseCardComponent } from './case-card.component';
import { CasesService } from './cases.service';
import { SECTIONS, Section, sectionOf } from './sections';

type Tab = 'pending' | 'completed';
type Sort = 'oldest' | 'newest' | 'name';

export const PAGE_SIZE = 20;
const SORT_TO_API: Record<Sort, ApiCaseSort> = {
  oldest: 'DATE_LISTED_OLDEST',
  newest: 'DATE_LISTED_NEWEST',
  name: 'NAME_AZ',
};

/**
 * Clinical Assessment line listing (PRD):
 *  tabs Pending / Completed; Pending split into Initial / Re-review;
 *  sort: Date listed oldest first | newest first | Name A-Z;
 *  defaults: Pending -> oldest first, Completed -> newest first.
 *
 * Filtering, sorting, search and paging are done by the server (POST clinicalAssessment/list);
 * the tab numbers come from GET clinicalAssessment/counts. Tab / sub-tab / sort / page / search
 * live in the URL so the view survives refresh and Back.
 */
@Component({
  selector: 'app-case-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CaseCardComponent,
    RouterLink,
    ZardButtonComponent,
    ZardFormImports,
    ZardInputDirective,
    ZardSelectImports,
  ],
  templateUrl: './case-list.component.html',
  // Block-level so the pagination bar can stick to the bottom of the window.
  host: { class: 'block' },
})
export class CaseListComponent {
  private readonly service = inject(CasesService);
  private readonly router = inject(Router);

  /** Route data: which Home card this list was opened from. */
  readonly section = input<Section>('all');
  protected readonly def = computed(() => SECTIONS[sectionOf(this.section())]);

  // Query params (bound by the router)
  readonly tab = input<string | undefined>(undefined);
  readonly type = input<string | undefined>(undefined);
  readonly sort = input<string | undefined>(undefined);
  readonly page = input<string | undefined>(undefined);
  readonly q = input<string | undefined>(undefined);

  protected readonly activeTab = computed<Tab>(() =>
    this.tab() === 'completed' ? 'completed' : 'pending',
  );
  protected readonly activeType = computed<PendingType>(() =>
    this.type() === 're-review' ? 're-review' : 'initial',
  );
  protected readonly activeSort = computed<Sort>(() => {
    const s = this.sort();
    if (s === 'oldest' || s === 'newest' || s === 'name') return s;
    return this.activeTab() === 'completed' ? 'newest' : 'oldest';
  });
  /** 1-based, as shown to the user. */
  protected readonly activePage = computed(() => Math.max(1, Math.floor(Number(this.page())) || 1));
  protected readonly search = computed(() => (this.q() ?? '').trim().slice(0, 100));

  protected readonly data = signal<CaseListPage | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadFailed = signal(false);
  protected readonly counts = signal<CaseCounts | null>(null);
  private readonly reloadTick = signal(0);
  /** caseID whose "Mark in review" call is running. */
  protected readonly markingId = signal<string | null>(null);

  private readonly request = computed<CaseListRequest>(() => ({
    tab: this.activeTab() === 'completed' ? 'COMPLETED' : 'PENDING',
    type:
      this.activeTab() === 'pending'
        ? this.activeType() === 're-review'
          ? 'RE_REVIEW'
          : 'INITIAL'
        : null,
    sort: SORT_TO_API[this.activeSort()],
    vanID: null,
    search: this.search() || null,
    page: this.activePage() - 1,
    size: PAGE_SIZE,
  }));

  /** Cards on this page (the CXR section keeps only beneficiaries that have a CXR). */
  protected readonly items = computed(() =>
    (this.data()?.cases ?? []).map(toCardItem).filter(this.def().include),
  );
  protected readonly total = computed(() => this.data()?.total ?? 0);
  protected readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / PAGE_SIZE)));
  protected readonly range = computed(() => {
    const total = this.total();
    if (!total) return null;
    const from = (this.activePage() - 1) * PAGE_SIZE + 1;
    // The server page, before any client-side section filter.
    const onPage = this.data()?.cases.length ?? 0;
    return { from, to: Math.min(total, from + Math.max(onPage, 1) - 1), total };
  });

  /**
   * Tab numbers are the server's totals for ALL beneficiaries, so they are only shown in the
   * full list; the CXR section is a subset and has no server count yet.
   */
  protected readonly showCounts = computed(() => this.def().path === SECTIONS['all'].path);

  protected readonly sortOptions: { value: Sort; label: string }[] = [
    { value: 'oldest', label: 'Date listed (oldest first)' },
    { value: 'newest', label: 'Date listed (newest first)' },
    { value: 'name', label: 'Name (A-Z)' },
  ];

  private readonly typed$ = new Subject<string>();

  constructor() {
    toObservable(computed(() => ({ req: this.request(), tick: this.reloadTick() })))
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.loadFailed.set(false);
        }),
        switchMap(({ req }) =>
          this.service.listCases(req).pipe(
            catchError(() => {
              this.loadFailed.set(true); // 5xx / network errors were already toasted by the interceptor
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((page) => {
        this.loading.set(false);
        if (!page) return;
        this.data.set(page);
        // A search / filter can leave the current page past the end - jump back to page 1.
        if (page.cases.length === 0 && page.total > 0 && this.activePage() > 1) {
          this.go({ page: null });
        }
      });

    this.loadCounts();

    // Typing in the search box updates the URL once the user pauses.
    this.typed$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((value) => this.go({ q: value.trim() || null, page: null }));
  }

  protected retry(): void {
    this.reloadTick.update((n) => n + 1);
    this.loadCounts();
  }

  /** Claims the beneficiary for review, then refreshes the page and the tab numbers from the server. */
  protected markInReview(caseID: string): void {
    this.markingId.set(caseID);
    this.service.markInReview(caseID).subscribe({
      next: () => {
        this.markingId.set(null);
        toast.success('Marked as in review');
        this.reloadTick.update((n) => n + 1);
        this.loadCounts();
      },
      error: () => this.markingId.set(null), // the error popup already explains why
    });
  }

  private loadCounts(): void {
    this.service.counts().subscribe({ next: (c) => this.counts.set(c), error: () => undefined });
  }

  protected onSearch(value: string): void {
    this.typed$.next(value);
  }

  protected go(params: {
    tab?: Tab;
    type?: PendingType | null;
    sort?: Sort | null;
    page?: number | null;
    q?: string | null;
  }): void {
    this.router.navigate([], { queryParams: params, queryParamsHandling: 'merge' });
  }

  protected selectTab(tab: Tab): void {
    // Each tab starts from its own default order, sub-tab and first page.
    this.go({ tab, type: tab === 'pending' ? this.activeType() : null, sort: null, page: null });
  }

  protected setSub(type: PendingType): void {
    this.go({ type, page: null });
  }

  protected setSort(sort: Sort): void {
    this.go({ sort, page: null });
  }
}
