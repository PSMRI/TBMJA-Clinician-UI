import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CasesService } from '../clinical-assessment/cases.service';

/** PRD Home card: "Clinical Assessment" + count badge = No. of Pending + No. of Completed. */
@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <h1 class="text-2xl font-semibold tracking-tight">Home</h1>
    <div class="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <a
        routerLink="/clinical-assessment"
        class="group relative block rounded-lg border bg-card p-6 shadow-sm transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
      >
        <span
          class="absolute right-4 top-4 min-w-8 rounded-full bg-primary px-2.5 py-1 text-center text-sm font-semibold text-primary-foreground"
          [attr.aria-label]="total() === null ? 'Loading count' : total() + ' beneficiaries'"
          >{{ total() ?? '–' }}</span
        >
        <div class="grid size-11 place-items-center rounded-lg bg-primary/10 text-primary">
          <svg
            class="size-6"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.7"
            aria-hidden="true"
          >
            <path
              d="M9 12h6M12 9v6M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1z"
              stroke-linecap="round"
            />
          </svg>
        </div>
        <h2 class="mt-4 text-lg font-semibold">Clinical Assessment</h2>
        <p class="mt-1 text-sm text-muted-foreground">
          @if (pending() !== null) {
            {{ pending() }} pending · {{ completed() }} completed
          } @else {
            Loading…
          }
        </p>
      </a>
    </div>
  `,
})
export class HomeComponent {
  private readonly cases = inject(CasesService);
  protected readonly pending = signal<number | null>(null);
  protected readonly completed = signal<number | null>(null);
  protected readonly total = signal<number | null>(null);

  constructor() {
    this.cases.list().subscribe({
      next: (list) => {
        const p = list.filter((c) => c.status === 'pending').length;
        const c = list.length - p;
        this.pending.set(p);
        this.completed.set(c);
        this.total.set(p + c);
      },
      error: () => undefined, // card stays usable; interceptor already toasted 5xx/network errors
    });
  }
}
