import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormArray, ReactiveFormsModule } from '@angular/forms';
import { PlusIcon, TrashIcon } from './list-icons';
import {
  DEGREE_OPTIONS,
  EducationGroup,
  MAX_EDUCATIONS,
  MAX_FIELD_OF_STUDY_LENGTH,
  educationGroup,
  educationKey,
  isMarked,
} from './profile-form';
import { DegreeType } from './profile-types';

/** The degrees of the profile, each degree type and subject once, at most 10. */
@Component({
  selector: 'app-education-list',
  imports: [ReactiveFormsModule, PlusIcon, TrashIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (rows().length) {
      <ul class="list-rows">
        @for (row of rows().controls; track row; let i = $index) {
          <li class="list-row">
            <div class="input-pair">
              <select
                class="degree"
                aria-label="Abschluss"
                [formControl]="row.controls.degreeType"
                (change)="changed.emit()"
              >
                @for (option of degreeOptions; track option.value) {
                  <option [value]="option.value">{{ option.label }}</option>
                }
              </select>
              <input
                type="text"
                aria-label="Fach"
                placeholder="Fach"
                [maxLength]="maxLength"
                [formControl]="row.controls.fieldOfStudy"
                [attr.aria-invalid]="isMarked(row.controls.fieldOfStudy) || isRepeated(i)"
              />
            </div>
            <button
              type="button"
              class="icon-btn"
              [attr.aria-label]="'Abschluss entfernen: ' + row.controls.fieldOfStudy.value"
              [disabled]="isDisabled()"
              (click)="remove(row)"
            >
              <app-trash-icon />
            </button>
          </li>
        }
      </ul>
    }
    <div class="list-row">
      <div class="input-pair">
        <select
          class="degree"
          aria-label="Abschluss des neuen Eintrags"
          [disabled]="isDisabled()"
          (change)="newDegree.set($any($event.target).value)"
        >
          @for (option of degreeOptions; track option.value) {
            <option [value]="option.value" [selected]="option.value === newDegree()">
              {{ option.label }}
            </option>
          }
        </select>
        <input
          #newFieldInput
          type="text"
          aria-label="Fach hinzufügen"
          placeholder="Fach, z. B. Informatik"
          aria-describedby="education-add-hint"
          [maxLength]="maxLength"
          [value]="newField()"
          [disabled]="isDisabled()"
          (input)="newField.set($any($event.target).value)"
          (keydown.enter)="add()"
        />
      </div>
      <button type="button" class="btn-soft btn-row" [disabled]="!canAdd()" (click)="add()">
        <app-plus-icon />
        Hinzufügen
      </button>
    </div>
    <p id="education-add-hint" class="field-hint" aria-live="polite">{{ addHint() }}</p>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
    }

    .input-pair select.degree {
      width: 140px;
    }
  `,
})
export class EducationList {
  readonly rows = input.required<FormArray<EducationGroup>>();
  readonly isDisabled = input(false);
  /** A pick, an add or a remove, which saves at once. */
  readonly changed = output();

  readonly degreeOptions = DEGREE_OPTIONS;
  readonly maxLength = MAX_FIELD_OF_STUDY_LENGTH;
  readonly isMarked = isMarked;
  readonly newDegree = signal<DegreeType>('BACHELOR');
  readonly newField = signal('');
  private readonly newFieldInput =
    viewChild.required<ElementRef<HTMLInputElement>>('newFieldInput');

  // Methods, not computed: the rows aren't signals, and every change to them runs change detection here.
  private isNewRepeated(): boolean {
    const key = educationKey({ degreeType: this.newDegree(), fieldOfStudy: this.newField() });
    return this.rows()
      .getRawValue()
      .some((education) => educationKey(education) === key);
  }

  private isFull(): boolean {
    return this.rows().length >= MAX_EDUCATIONS;
  }

  canAdd(): boolean {
    return (
      !this.isDisabled() && this.newField().trim() !== '' && !this.isNewRepeated() && !this.isFull()
    );
  }

  addHint(): string {
    if (this.isFull()) {
      return `Es sind höchstens ${MAX_EDUCATIONS} Abschlüsse möglich.`;
    }
    return this.newField().trim() !== '' && this.isNewRepeated()
      ? 'Diesen Abschluss gibt es schon.'
      : '';
  }

  /** The row repeats an earlier one. */
  isRepeated(index: number): boolean {
    const values = this.rows().getRawValue();
    const key = educationKey(values[index]);
    return values.slice(0, index).some((education) => educationKey(education) === key);
  }

  add(): void {
    if (!this.canAdd()) {
      return;
    }
    this.rows().push(
      educationGroup({ degreeType: this.newDegree(), fieldOfStudy: this.newField().trim() }),
    );
    this.newField.set('');
    this.changed.emit();
  }

  remove(row: EducationGroup): void {
    this.rows().removeAt(this.rows().controls.indexOf(row));
    this.changed.emit();
    this.newFieldInput().nativeElement.focus();
  }
}
