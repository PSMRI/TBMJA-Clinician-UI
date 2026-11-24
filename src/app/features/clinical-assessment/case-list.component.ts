import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CaseListItem, PendingType } from '../../core/models/case.model';
import { CaseCardComponent } from './case-card.component';
import { CasesService } from './cases.service';
import { SECTIONS, Section, sectionOf } from './sections';
import { ZardButtonComponent } from 'Common-UI/v2/ui/button';
import { ZardFormImports } from 'Common-UI/v2/ui/form';
import { ZardSelectImports } from 'Common-UI/v2/ui/select';

type Tab = 'pending' | 'completed';
type Sort = 'oldest' | 'newest' | 'name';

/**
 * Clinical Assessment line listing (PRD):
 *  tabs Pending / Completed; Pending split into Initial / Re-review;
 *  sort: Date listed oldest first | newest first | Name A-Z;
 *  defaults: Pending -> oldest first, Completed -> newest first.
 * Tab / sub-tab / sort live in the URL so the view survives refresh and Back.
 */
@Component({
  selector: 'app-case-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CaseCardComponent, RouterLink, ZardButtonComponent, ZardFormImports, ZardSelectImports],
  templateUrl: './case-list.component.html',
})
export class CaseListComponent {
  private readonly service = inject(CasesService);
  private readonly router = inject(Router);

  /** Route data: which Home card this list was opened from. */
  readonly section = input<Section>('all');
  protected readonly def = computed(() => SECTIONS[sectionOf(this.section())]);

  readonly tab = input<string | undefined>(undefined);
  readonly type = input<string | undefined>(undefined);
  readonly sort = input<string | undefined>(undefined);

  protected readonly items = signal<CaseListItem[] | null>(null);
  protected readonly loadFailed = signal(false);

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

  protected readonly counts = computed(() => {
    const all = this.items() ?? [];
    const pending = all.filter((c) => c.status === 'pending');
    return {
      pending: pending.length,
      completed: all.length - pending.length,
      initial: pending.filter((c) => c.pendingType !== 're-review').length,
      reReview: pending.filter((c) => c.pendingType === 're-review').length,
      total: all.length,
    };
  });

  protected readonly visible = computed(() => {
    const all = this.items() ?? [];
    const rows =
      this.activeTab() === 'completed'
        ? all.filter((c) => c.status === 'completed')
        : all.filter(
            (c) =>
              c.status === 'pending' &&
              (c.pendingType === 're-review') === (this.activeType() === 're-review'),
          );
    const by = this.activeSort();
    return [...rows].sort((a, b) =>
      by === 'name'
        ? a.name.localeCompare(b.name)
        : by === 'newest'
          ? b.listedOn.localeCompare(a.listedOn)
          : a.listedOn.localeCompare(b.listedOn),
    );
  });

  protected readonly sortOptions: { value: Sort; label: string }[] = [
    { value: 'oldest', label: 'Date listed (oldest first)' },
    { value: 'newest', label: 'Date listed (newest first)' },
    { value: 'name', label: 'Name (A-Z)' },
  ];

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loadFailed.set(false);
    this.items.set(null);
    this.service.list().subscribe({
      next: (list) => this.items.set(list.filter(this.def().include)),
      error: () => this.loadFailed.set(true),
    });
  }

  protected go(params: { tab?: Tab; type?: PendingType | null; sort?: Sort | null }): void {
    this.router.navigate([], { queryParams: params, queryParamsHandling: 'merge' });
  }

  protected selectTab(tab: Tab): void {
    // Reset sort so each tab starts from its own default order.
    this.go({ tab, type: tab === 'pending' ? this.activeType() : null, sort: null });
  }
}
