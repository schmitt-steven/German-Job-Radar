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
  MAX_SKILL_LENGTH,
  SKILL_LEVEL_OPTIONS,
  SkillGroup,
  isMarked,
  skillGroup,
  skillKey,
} from './profile-form';
import { SkillLevel } from './profile-types';

/** The skills of the profile, each name once regardless of case. */
@Component({
  selector: 'app-skill-list',
  imports: [ReactiveFormsModule, PlusIcon, TrashIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (rows().length) {
      <ul class="list-rows">
        @for (row of rows().controls; track row; let i = $index) {
          <li class="list-row">
            <div class="input-pair">
              <input
                type="text"
                aria-label="Skill"
                placeholder="Skill"
                [maxLength]="maxLength"
                [formControl]="row.controls.name"
                [attr.aria-invalid]="isMarked(row.controls.name) || isRepeated(i)"
              />
              <select
                [attr.aria-label]="'Level für ' + row.controls.name.value"
                [formControl]="row.controls.level"
                (change)="changed.emit()"
              >
                @for (option of levelOptions; track option.value) {
                  <option [value]="option.value">{{ option.label }}</option>
                }
              </select>
            </div>
            <button
              type="button"
              class="icon-btn"
              [attr.aria-label]="'Skill entfernen: ' + row.controls.name.value"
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
        <input
          #newNameInput
          type="text"
          aria-label="Skill hinzufügen"
          placeholder="Skill hinzufügen, z. B. Docker"
          aria-describedby="skill-add-hint"
          [maxLength]="maxLength"
          [value]="newName()"
          [disabled]="isDisabled()"
          (input)="newName.set($any($event.target).value)"
          (keydown.enter)="add()"
        />
        <select
          aria-label="Level des neuen Skills"
          [disabled]="isDisabled()"
          (change)="newLevel.set($any($event.target).value)"
        >
          @for (option of levelOptions; track option.value) {
            <option [value]="option.value" [selected]="option.value === newLevel()">
              {{ option.label }}
            </option>
          }
        </select>
      </div>
      <button type="button" class="btn-soft btn-row" [disabled]="!canAdd()" (click)="add()">
        <app-plus-icon />
        Hinzufügen
      </button>
    </div>
    <p id="skill-add-hint" class="field-hint" aria-live="polite">{{ addHint() }}</p>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
    }
  `,
})
export class SkillList {
  readonly rows = input.required<FormArray<SkillGroup>>();
  readonly isDisabled = input(false);
  /** A pick, an add or a remove, which saves at once. */
  readonly changed = output();

  readonly levelOptions = SKILL_LEVEL_OPTIONS;
  readonly maxLength = MAX_SKILL_LENGTH;
  readonly isMarked = isMarked;
  readonly newName = signal('');
  readonly newLevel = signal<SkillLevel>('BASICS');
  private readonly newNameInput = viewChild.required<ElementRef<HTMLInputElement>>('newNameInput');

  // Methods, not computed: the rows aren't signals, and every change to them runs change detection here.
  private isNewRepeated(): boolean {
    const key = skillKey({ name: this.newName() });
    return this.rows()
      .getRawValue()
      .some((skill) => skillKey(skill) === key);
  }

  canAdd(): boolean {
    return !this.isDisabled() && this.newName().trim() !== '' && !this.isNewRepeated();
  }

  addHint(): string {
    return this.newName().trim() !== '' && this.isNewRepeated()
      ? 'Diesen Skill gibt es schon.'
      : '';
  }

  /** The row repeats an earlier one. */
  isRepeated(index: number): boolean {
    const values = this.rows().getRawValue();
    const key = skillKey(values[index]);
    return values.slice(0, index).some((skill) => skillKey(skill) === key);
  }

  add(): void {
    if (!this.canAdd()) {
      return;
    }
    this.rows().push(skillGroup({ name: this.newName().trim(), level: this.newLevel() }));
    this.newName.set('');
    this.changed.emit();
  }

  remove(row: SkillGroup): void {
    this.rows().removeAt(this.rows().controls.indexOf(row));
    this.changed.emit();
    this.newNameInput().nativeElement.focus();
  }
}
