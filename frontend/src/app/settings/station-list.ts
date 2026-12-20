import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  input,
  output,
  viewChild,
  viewChildren,
} from '@angular/core';
import { FormArray, FormControl, ReactiveFormsModule } from '@angular/forms';
import { PlusIcon, TrashIcon } from './list-icons';
import {
  MAX_DESCRIPTION_LENGTH,
  MAX_EMPLOYER_LENGTH,
  MAX_ROLE_LENGTH,
  MAX_STATIONS,
  StationGroup,
  isMarked,
  stationGroup,
} from './profile-form';

/** The career stations of the profile, one card each, at most 10. */
@Component({
  selector: 'app-station-list',
  imports: [ReactiveFormsModule, PlusIcon, TrashIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (rows().length) {
      <ol class="stations">
        @for (station of rows().controls; track station; let i = $index) {
          <li class="station">
            <div class="top">
              <div class="names">
                <label class="field">
                  <span class="label">Arbeitgeber</span>
                  <input
                    #employerInput
                    class="text-input"
                    type="text"
                    placeholder="z. B. Muster GmbH"
                    [maxLength]="maxEmployer"
                    [formControl]="station.controls.employer"
                    [attr.aria-invalid]="isMarked(station.controls.employer)"
                  />
                </label>
                <label class="field">
                  <span class="label">Rolle</span>
                  <input
                    class="text-input"
                    type="text"
                    placeholder="z. B. Backend-Entwickler"
                    [maxLength]="maxRole"
                    [formControl]="station.controls.role"
                    [attr.aria-invalid]="isMarked(station.controls.role)"
                  />
                </label>
              </div>
              <button
                type="button"
                class="icon-btn"
                [attr.aria-label]="removeLabel(station, i)"
                [disabled]="isDisabled()"
                (click)="remove(station)"
              >
                <app-trash-icon />
              </button>
            </div>
            <div class="dates">
              <label class="field">
                <span class="label">Beginn</span>
                <input
                  class="text-input"
                  type="text"
                  placeholder="MM/JJJJ"
                  aria-description="Monat und Jahr"
                  [formControl]="station.controls.startDate"
                  [attr.aria-invalid]="isDateMarked(station, station.controls.startDate)"
                />
              </label>
              <span class="until" aria-hidden="true">bis</span>
              <label class="field">
                <span class="label">Ende</span>
                <input
                  class="text-input"
                  type="text"
                  placeholder="heute"
                  aria-description="Monat und Jahr, leer für die aktuelle Stelle"
                  [formControl]="station.controls.endDate"
                  [attr.aria-invalid]="isDateMarked(station, station.controls.endDate)"
                />
              </label>
              @if (!station.controls.endDate.value.trim()) {
                <span class="current"><span class="pill">Aktuell</span></span>
              }
            </div>
            <label class="field">
              <span class="label">Tätigkeiten</span>
              <textarea
                class="text-input"
                rows="2"
                placeholder="Was hast du dort gemacht?"
                [maxLength]="maxDescription"
                [formControl]="station.controls.description"
              ></textarea>
            </label>
          </li>
        }
      </ol>
    }
    <div class="add">
      <button
        #addButton
        type="button"
        class="btn-soft btn-row"
        aria-describedby="station-add-hint"
        [disabled]="isDisabled() || isFull()"
        (click)="add()"
      >
        <app-plus-icon />
        Station hinzufügen
      </button>
      <p id="station-add-hint" class="field-hint" aria-live="polite">
        {{ isFull() ? 'Es sind höchstens ' + maxStations + ' Stationen möglich.' : '' }}
      </p>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
    }

    .stations {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .station {
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
      padding: var(--space-4);
      border: 1px solid var(--line);
      border-radius: var(--radius-card);
    }

    .top {
      display: flex;
      align-items: flex-end;
      gap: var(--space-2);
    }

    .names {
      flex: 1 1 auto;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: var(--space-3);
    }

    .dates {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: var(--space-2) var(--space-3);
    }

    .dates .field {
      width: 132px;
    }

    .until {
      line-height: 40px;
      color: var(--text-dim);
    }

    /* As tall as the inputs, so the pill sits on their middle. */
    .current {
      display: inline-flex;
      align-items: center;
      height: 40px;
    }

    .pill {
      display: inline-flex;
      align-items: center;
      height: 20px;
      padding: 0 var(--space-2);
      border-radius: var(--radius-pill);
      background: rgba(163, 217, 184, 0.12);
      color: var(--fit-high);
      font-size: var(--text-xs);
      font-weight: 500;
    }

    .field {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
    }

    .label {
      font-size: var(--text-sm);
      font-weight: 500;
      color: var(--text-secondary);
    }

    .add {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-3);
    }
  `,
})
export class StationList {
  readonly rows = input.required<FormArray<StationGroup>>();
  readonly isDisabled = input(false);
  /** An add or a remove, which saves at once. */
  readonly changed = output();

  readonly maxStations = MAX_STATIONS;
  readonly maxEmployer = MAX_EMPLOYER_LENGTH;
  readonly maxRole = MAX_ROLE_LENGTH;
  readonly maxDescription = MAX_DESCRIPTION_LENGTH;
  readonly isMarked = isMarked;

  private readonly injector = inject(Injector);
  private readonly employerInputs = viewChildren<ElementRef<HTMLInputElement>>('employerInput');
  private readonly addButton = viewChild.required<ElementRef<HTMLButtonElement>>('addButton');

  isFull(): boolean {
    return this.rows().length >= MAX_STATIONS;
  }

  /** A date marked on its own, or for the dates together once the user left it. */
  isDateMarked(station: StationGroup, date: FormControl<string>): boolean {
    return isMarked(date) || (date.touched && station.hasError('problem'));
  }

  removeLabel(station: StationGroup, index: number): string {
    const employer = station.controls.employer.value.trim();
    return `Station ${index + 1} entfernen${employer ? ': ' + employer : ''}`;
  }

  add(): void {
    if (this.isFull()) {
      return;
    }
    this.rows().push(stationGroup(null));
    this.changed.emit();
    afterNextRender(() => this.employerInputs().at(-1)?.nativeElement.focus(), {
      injector: this.injector,
    });
  }

  remove(station: StationGroup): void {
    this.rows().removeAt(this.rows().controls.indexOf(station));
    this.changed.emit();
    this.addButton().nativeElement.focus();
  }
}
