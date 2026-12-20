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
  LANGUAGE_LABELS,
  LANGUAGE_LEVEL_OPTIONS,
  LANGUAGE_OPTIONS,
  LanguageGroup,
  Option,
  languageGroup,
} from './profile-form';
import { LanguageLevel, LanguageName } from './profile-types';

/** The languages of the profile. Each language once, so a dropdown offers only the unused ones. */
@Component({
  selector: 'app-language-list',
  imports: [ReactiveFormsModule, PlusIcon, TrashIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (rows().length) {
      <ul class="list-rows">
        @for (row of rows().controls; track row) {
          <li class="list-row">
            <div class="input-pair">
              <select
                class="is-wide"
                aria-label="Sprache"
                [formControl]="row.controls.name"
                (change)="changed.emit()"
              >
                @for (option of nameOptions(row.controls.name.value); track option.value) {
                  <option [value]="option.value">{{ option.label }}</option>
                }
              </select>
              <select
                class="level"
                [attr.aria-label]="'Niveau für ' + label(row.controls.name.value)"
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
              [attr.aria-label]="'Sprache entfernen: ' + label(row.controls.name.value)"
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
          #newNameSelect
          class="is-wide"
          aria-label="Sprache hinzufügen"
          [disabled]="isDisabled()"
          (change)="newName.set($any($event.target).value)"
        >
          <option value="" [selected]="newName() === ''">Sprache wählen</option>
          @for (option of nameOptions(null); track option.value) {
            <option [value]="option.value" [selected]="option.value === newName()">
              {{ option.label }}
            </option>
          }
        </select>
        <select
          class="level"
          aria-label="Niveau der neuen Sprache"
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
      <button
        type="button"
        class="btn-soft btn-row"
        [disabled]="isDisabled() || newName() === ''"
        (click)="add()"
      >
        <app-plus-icon />
        Hinzufügen
      </button>
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
    }

    .input-pair select.level {
      width: 272px;
    }
  `,
})
export class LanguageList {
  readonly rows = input.required<FormArray<LanguageGroup>>();
  readonly isDisabled = input(false);
  /** A pick, an add or a remove, which saves at once. */
  readonly changed = output();

  readonly levelOptions = LANGUAGE_LEVEL_OPTIONS;
  readonly newName = signal<LanguageName | ''>('');
  readonly newLevel = signal<LanguageLevel>('ADVANCED');

  private readonly newNameSelect =
    viewChild.required<ElementRef<HTMLSelectElement>>('newNameSelect');

  label(name: LanguageName): string {
    return LANGUAGE_LABELS[name];
  }

  /** The languages not in another row, plus the row's own. */
  nameOptions(own: LanguageName | null): Option<LanguageName>[] {
    const used = new Set(
      this.rows()
        .getRawValue()
        .map((language) => language.name),
    );
    return LANGUAGE_OPTIONS.filter((option) => option.value === own || !used.has(option.value));
  }

  add(): void {
    const name = this.newName();
    if (name === '') {
      return;
    }
    this.rows().push(languageGroup({ name, level: this.newLevel() }));
    this.newName.set('');
    this.changed.emit();
  }

  remove(row: LanguageGroup): void {
    this.rows().removeAt(this.rows().controls.indexOf(row));
    this.changed.emit();
    this.newNameSelect().nativeElement.focus();
  }
}
