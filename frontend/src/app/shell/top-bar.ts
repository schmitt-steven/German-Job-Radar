import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../icons/icon';
import { PopupMessage } from '../popups/popup-message';
import { RunService } from '../runs/run-service';
import { StatusService } from '../status/status-service';
import { SearchBlockedReason } from '../status/status-types';
import { StatusLine } from './status-line';

const PROFILE_HINT = 'Erst Profil ausfüllen';

const BLOCKED_HINTS: Record<SearchBlockedReason, string> = {
  NO_SEARCH_TERMS: PROFILE_HINT,
  NO_LOCATION: PROFILE_HINT,
  NO_RADIUS: PROFILE_HINT,
  NO_SOURCES: 'Keine Quelle aktiv',
};

@Component({
  selector: 'header[app-top-bar]',
  imports: [NgOptimizedImage, RouterLink, Icon, PopupMessage, StatusLine],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="brand">
      <img class="logo" ngSrc="logo.svg" width="40" height="40" alt="" />
      <span class="wordmark">German Job Radar</span>
    </div>

    <div class="search">
      @if (isRunning()) {
        <button
          type="button"
          class="search-button is-running"
          [disabled]="isCanceling()"
          (click)="cancel()"
        >
          <span class="radar" aria-hidden="true"></span>
          <app-icon name="stop-filled-alt" />
          <span>{{ isCanceling() ? 'Wird abgebrochen…' : 'Abbrechen' }}</span>
        </button>
        <app-status-line />
      } @else {
        <button
          type="button"
          class="search-button"
          [disabled]="!canStart()"
          [attr.aria-describedby]="blockedHint() ? 'search-blocked-hint' : null"
          (click)="start()"
        >
          <app-icon name="search" />
          <span>Jobs suchen</span>
        </button>
        <!-- A blocked search shows only why, not the last search. -->
        @if (blockedHint(); as hint) {
          <!-- A profile hint leads to the fields that are missing. -->
          @if (hint === profileHint) {
            <a id="search-blocked-hint" class="hint" routerLink="/settings">{{ hint }}</a>
          } @else {
            <span id="search-blocked-hint" class="hint">{{ hint }}</span>
          }
        } @else {
          <app-status-line />
        }
      }
    </div>

    <div class="end">
      <app-popup-message />
    </div>
  `,
  styles: `
    /* Mirrors the columns below, so the search button centers on the list column. */
    :host {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      column-gap: var(--columns-gap);
      background: var(--bg-page);
      /* Covers cards the desktop app's WebKit leaks above the columns when zoomed. */
      position: relative;
      z-index: 5;
      box-shadow: 0 var(--columns-padding-top) 0 var(--bg-page);
    }

    .brand {
      flex: 1 1 var(--sidebar-width);
      display: flex;
      align-items: center;
      gap: var(--space-2);
      height: var(--top-bar-height);
      padding-left: var(--space-6);
    }

    /* The loading screen's glow (desktop/ui/index.html), scaled to this size */
    .logo {
      filter: drop-shadow(0 0 4px rgba(248, 246, 241, 0.4));
    }

    .wordmark {
      white-space: nowrap;
      font-weight: 600;
      font-size: var(--text-md);
      letter-spacing: -0.005em;
      color: var(--text-strong);
    }

    /* Button in the middle, the hint or status line starts right of it. */
    .search {
      flex: 999 1 var(--list-column-basis);
      align-self: flex-start;
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
      align-items: center;
      column-gap: var(--space-5);
      min-width: 0;
    }

    /* Narrow, the popup gets its own row, which is empty without one. */
    .end {
      flex: 1 1 100%;
      display: flex;
      min-width: 0;
      padding-right: var(--space-6);
    }

    @media (min-width: 1220px) {
      :host {
        position: sticky;
        top: 0;
        z-index: 5;
        flex-wrap: nowrap;
      }

      .end {
        flex: 999 1 var(--details-column-basis);
      }
    }

    /* A tab against the window's top edge, as the sidebar sits against the left one. Ends where the logo's 40px box ends. */
    .search-button {
      position: relative;
      isolation: isolate;
      grid-column: 2;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: var(--space-2);
      width: 196px;
      height: calc((var(--top-bar-height) + 40px) / 2);
      border: 0;
      border-radius: 0 0 var(--radius-button) var(--radius-button);
      overflow: hidden;
      background: var(--text);
      color: #100f0d;
      box-shadow: 0 1px 2px rgba(10, 6, 2, 0.4);
      font-size: var(--text-base);
      font-weight: 600;
      letter-spacing: 0.01em;
      cursor: pointer;
      transition:
        background-color 0.15s,
        box-shadow 0.2s;
    }

    .search-button:hover:enabled {
      background: #fbf8f2;
      box-shadow:
        0 1px 2px rgba(10, 6, 2, 0.4),
        0 6px 18px -8px rgba(255, 236, 210, 0.3);
    }

    .search-button:disabled {
      cursor: not-allowed;
      background: var(--bg-dialog);
      color: var(--text-dimmer);
      box-shadow: none;
    }

    .search-button.is-running {
      background: var(--bg-dialog);
      color: var(--text);
      box-shadow: inset 0 0 0 1px var(--line-strong);
    }

    .search-button.is-running:hover:enabled {
      background: color-mix(in srgb, var(--bg-dialog), white 4%);
    }

    /* A slow radar sweep from the top edge while a run is going. */
    .radar {
      position: absolute;
      z-index: -1;
      left: 50%;
      top: 0;
      width: 240px;
      height: 240px;
      margin: -120px 0 0 -120px;
      border-radius: 50%;
      background: conic-gradient(
        from 90deg,
        color-mix(in srgb, var(--fit-high) 14%, transparent),
        transparent 60deg
      );
      animation: sweep 4.5s linear infinite;
    }

    .hint {
      white-space: nowrap;
      font-size: var(--text-sm);
      color: var(--text-dim);
    }

    a.hint {
      text-decoration: underline;
      text-decoration-color: color-mix(in srgb, currentColor 40%, transparent);
      text-underline-offset: 3px;
    }

    a.hint:hover {
      color: var(--text-muted);
      text-decoration-color: currentColor;
    }

    @keyframes sweep {
      to {
        transform: rotate(360deg);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .radar {
        animation: none;
      }
    }
  `,
})
export class TopBar {
  private readonly statusService = inject(StatusService);
  private readonly runService = inject(RunService);

  private readonly latestRunId = computed(() => this.statusService.status()?.search.run?.id ?? null);
  /** Latest run id at the "Jobs suchen" click, cleared implicitly once a newer run shows up. */
  private readonly runIdBeforeStart = signal<number | null | undefined>(undefined);
  private readonly cancelingRunId = signal<number | null>(null);

  readonly profileHint = PROFILE_HINT;

  readonly isRunning = this.statusService.isRunning;
  readonly isStarting = computed(
    () => this.runIdBeforeStart() !== undefined && this.runIdBeforeStart() === this.latestRunId(),
  );
  readonly isCanceling = computed(
    () => this.isRunning() && this.cancelingRunId() === this.latestRunId(),
  );
  readonly blockedHint = computed(() => {
    const reason = this.statusService.status()?.search.blockedReason;
    return reason ? BLOCKED_HINTS[reason] : null;
  });
  readonly canStart = computed(
    () => this.statusService.status() !== null && !this.blockedHint() && !this.isStarting(),
  );

  start(): void {
    this.runIdBeforeStart.set(this.latestRunId());
    this.runService.start().subscribe({
      next: () => this.statusService.refresh(),
      error: () => {
        this.runIdBeforeStart.set(undefined);
        this.statusService.refresh();
      },
    });
  }

  cancel(): void {
    const runId = this.latestRunId();
    if (runId === null) {
      return;
    }
    this.cancelingRunId.set(runId);
    this.runService.cancel(runId).subscribe({
      next: () => this.statusService.refresh(),
      error: () => {
        this.cancelingRunId.set(null);
        this.statusService.refresh();
      },
    });
  }
}
