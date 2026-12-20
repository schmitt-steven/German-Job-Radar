import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** An on/off switch, `.sw` in the mock. Named by the element `labelledBy` points to. */
@Component({
  selector: 'app-switch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      role="switch"
      [attr.aria-checked]="isChecked()"
      [attr.aria-labelledby]="labelledBy()"
      [attr.aria-describedby]="describedBy()"
      [disabled]="isDisabled()"
      (click)="toggled.emit(!isChecked())"
    >
      <span class="track"><span class="knob"></span></span>
    </button>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
    }

    /* 44px tall for the hit area, the track is smaller. */
    button {
      display: inline-flex;
      align-items: center;
      height: 44px;
      padding: 0 var(--space-0-5);
      border: none;
      background: none;
      cursor: pointer;
    }

    button:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }

    .track {
      position: relative;
      display: block;
      width: 40px;
      height: 24px;
      border-radius: var(--radius-pill);
      background: rgba(255, 255, 255, 0.16);
      transition: background-color 0.15s;
    }

    .knob {
      position: absolute;
      top: 3px;
      left: 3px;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: var(--text-muted);
      transition:
        transform 0.18s cubic-bezier(0.3, 1.4, 0.5, 1),
        background-color 0.15s;
    }

    button:hover:enabled .track {
      background: rgba(255, 255, 255, 0.24);
    }

    [aria-checked='true'] .track {
      background: var(--text);
    }

    [aria-checked='true'] .knob {
      transform: translateX(16px);
      background: var(--bg-sidebar);
    }

    [aria-checked='true']:hover:enabled .track {
      background: #fbf8f2;
    }
  `,
})
export class Switch {
  readonly isChecked = input.required<boolean>();
  readonly isDisabled = input(false);
  readonly labelledBy = input.required<string>();
  readonly describedBy = input<string | null>(null);
  readonly toggled = output<boolean>();
}
