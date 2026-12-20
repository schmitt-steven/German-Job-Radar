import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The trash can of a list row, as in the mock. */
@Component({
  selector: 'app-trash-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', style: 'display: contents' },
  template: `
    <svg width="16" height="16" viewBox="0 0 20 20">
      <path
        d="M4 6h12M8 6V4.5h4V6M6 6l.7 9h6.6L14 6M8.5 9v4M11.5 9v4"
        fill="none"
        stroke="currentColor"
        stroke-width="1.4"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  `,
})
export class TrashIcon {}

/** The plus of an add button, as in the mock. */
@Component({
  selector: 'app-plus-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', style: 'display: contents' },
  template: `
    <svg width="13" height="13" viewBox="0 0 14 14">
      <path d="M7 2.5v9M2.5 7h9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
    </svg>
  `,
})
export class PlusIcon {}
