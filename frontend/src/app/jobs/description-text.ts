import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DescriptionBlock } from './description-format';
import { MarkedText } from './marked-text';
import { MarkedSpan } from './text-highlight';

@Component({
  selector: 'app-description-text',
  imports: [MarkedText, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-template #inline let-spans>
      @for (span of spans; track $index) {
        @if (span.href) {
          <a [href]="span.href" target="_blank" rel="noopener noreferrer"
            ><app-marked-text [parts]="span.parts"
          /></a>
        } @else if (span.isBold) {
          <strong><app-marked-text [parts]="span.parts" /></strong>
        } @else {
          <app-marked-text [parts]="span.parts" />
        }
      }
    </ng-template>

    @for (block of blocks(); track $index) {
      @switch (block.kind) {
        @case ('heading') {
          <h4 [class]="'level-' + block.level">
            <ng-container *ngTemplateOutlet="inline; context: { $implicit: block.spans }" />
          </h4>
        }
        @case ('subheading') {
          <h4 class="subheading">
            <ng-container *ngTemplateOutlet="inline; context: { $implicit: block.spans }" />
          </h4>
        }
        @case ('list') {
          <ul>
            @for (item of block.items; track $index) {
              <li>
                <ng-container *ngTemplateOutlet="inline; context: { $implicit: item }" />
              </li>
            }
          </ul>
        }
        @case ('paragraph') {
          <p>
            <ng-container *ngTemplateOutlet="inline; context: { $implicit: block.spans }" />
          </p>
        }
      }
    }
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      gap: var(--space-4);
      font-size: var(--text-md);
      line-height: 1.7;
      color: var(--text);
    }

    p,
    ul,
    h4 {
      margin: 0;
    }

    p {
      white-space: pre-line;
    }

    /* Always the UI font, the display font is only for the app's own headings. */
    h4 {
      margin-top: var(--space-2);
      color: var(--text-strong);
      font-family: var(--font-ui);
      font-size: var(--text-lg);
      font-weight: 600;
      line-height: 1.3;
    }

    h4:first-child {
      margin-top: 0;
    }

    /* Only real Markdown headings get a size, a detected subheading may be wrong. */
    h4.subheading {
      font-size: inherit;
    }

    h4.level-1 {
      font-size: var(--text-xl);
    }

    ul {
      display: flex;
      flex-direction: column;
      gap: var(--space-1-5);
      padding-left: var(--space-6);
      list-style: disc;
    }

    li::marker {
      color: var(--text-dim);
    }

    strong {
      font-weight: 600;
      color: var(--text-strong);
    }

    a {
      text-underline-offset: 3px;
    }
  `,
})
export class DescriptionText {
  readonly blocks = input.required<DescriptionBlock<MarkedSpan>[]>();
}
