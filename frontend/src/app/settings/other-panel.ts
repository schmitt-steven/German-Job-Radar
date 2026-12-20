import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ZOOM_DEFAULT, ZOOM_MAX, ZOOM_MIN, Zoom } from '../zoom/zoom';
import { SaveBar, SaveState } from './save-bar';

/** The Sonstiges section of the settings: the zoom and the OpenStreetMap notice. */
@Component({
  selector: 'app-other-panel',
  imports: [SaveBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="content">
      <header>
        <h2 id="settings-panel-title">Sonstiges</h2>
      </header>

      <div class="row">
        <span id="zoom-label" class="label">Zoom</span>
        <div class="zoom" role="group" aria-labelledby="zoom-label">
          <button
            type="button"
            class="step"
            aria-label="Verkleinern"
            [disabled]="zoom.level() <= min"
            (click)="zoom.run('out')"
          >
            −
          </button>
          <span class="level" aria-live="polite">{{ zoom.level() }} %</span>
          <button
            type="button"
            class="step"
            aria-label="Vergrößern"
            [disabled]="zoom.level() >= max"
            (click)="zoom.run('in')"
          >
            +
          </button>
        </div>
        @if (zoom.level() !== default) {
          <button type="button" class="btn-soft reset" (click)="zoom.run('reset')">
            Zurücksetzen
          </button>
        }
      </div>

      <p class="osm-notice">
        Enthält Informationen von
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer"
          >OpenStreetMap</a
        >, die unter der
        <a
          href="https://opendatacommons.org/licenses/odbl/1-0/"
          target="_blank"
          rel="noopener noreferrer"
          >Open Database License (ODbL)</a
        >
        verfügbar sind. © OpenStreetMap-Mitwirkende
      </p>
    </div>

    <app-save-bar [state]="saveStatus().state" [reason]="saveStatus().reason" />
  `,
  styles: `
    /* Fills the panel, so the save bar sits at its bottom edge even when the content is short. */
    :host {
      display: flex;
      flex-direction: column;
      flex: 1 0 auto;
    }

    .content {
      flex: 1 0 auto;
      display: flex;
      flex-direction: column;
      gap: var(--space-10);
      max-width: 720px;
    }

    h2 {
      font-size: var(--text-4xl);
      line-height: 1.15;
      letter-spacing: -0.01em;
    }

    .row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-4);
      min-height: 64px;
      padding: var(--space-3) var(--space-4);
      border-radius: var(--radius-card);
      background: rgba(255, 240, 220, 0.035);
    }

    .label {
      flex: 1;
      font-size: var(--text-md);
      font-weight: 500;
      color: var(--text-strong);
    }

    .zoom {
      display: flex;
      align-items: center;
      padding: var(--space-0-5);
      border-radius: var(--radius-button);
      background-color: var(--bg-select);
      box-shadow: inset 0 0 0 1px var(--line);
    }

    .step {
      width: 32px;
      height: 32px;
      border: none;
      border-radius: var(--radius-control);
      background: transparent;
      color: var(--text-secondary);
      font: inherit;
      font-size: var(--text-md);
      cursor: pointer;
      transition:
        background-color 0.15s,
        color 0.15s;
    }

    .step:hover:enabled {
      background: rgba(255, 255, 255, 0.07);
      color: var(--text-strong);
    }

    .step:disabled {
      color: var(--text-faint);
      cursor: default;
    }

    .step:focus-visible {
      outline: 2px solid rgba(255, 236, 210, 0.28);
      outline-offset: 1px;
    }

    .level {
      min-width: 56px;
      text-align: center;
      font-size: var(--text-base);
      font-variant-numeric: tabular-nums;
      color: var(--text-strong);
    }

    .reset {
      height: 36px;
      padding: 0 var(--space-4);
      border-radius: var(--radius-button);
      font-weight: 500;
    }

    .osm-notice {
      margin: 0;
      padding-top: var(--space-5);
      border-top: 1px solid var(--line-faint);
      font-size: var(--text-sm);
      line-height: 1.5;
      color: var(--text-dim);
    }
  `,
})
export class OtherPanel {
  protected readonly zoom = inject(Zoom);

  protected readonly min = ZOOM_MIN;
  protected readonly max = ZOOM_MAX;
  protected readonly default = ZOOM_DEFAULT;

  protected readonly saveStatus = computed((): { state: SaveState; reason: string | null } => {
    switch (this.zoom.saveState()) {
      case 'SAVING':
        return { state: 'SAVING', reason: null };
      case 'FAILED':
        return { state: 'FAILED', reason: 'Der Zoom konnte nicht gespeichert werden.' };
      default:
        return { state: 'ALL_SAVED', reason: null };
    }
  });
}
