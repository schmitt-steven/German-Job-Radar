import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TextPart } from './text-highlight';

/** Text with its highlighted parts. */
@Component({
  selector: 'app-marked-text',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (part of parts(); track $index) {
      @if (part.mark; as mark) {
        <mark [class]="mark.tone" [class.is-start]="mark.isStart" [class.is-end]="mark.isEnd">{{
          part.text
        }}</mark>
      } @else {
        <!-- No whitespace around the text, it would show next to the marks. -->
        <ng-container>{{ part.text }}</ng-container>
      }
    }
  `,
  styles: `
    :host {
      display: contents;
    }

    /* Takes no width, so the text doesn't move. */
    mark {
      --fill: rgba(var(--tone-highlight), 0.25);

      padding: var(--space-1) 0;
      background: var(--fill);
      color: var(--text-strong);
      -webkit-box-decoration-break: clone;
      box-decoration-break: clone;
      /* Room to the edge when it is scrolled into view. Not sideways, that would scroll the panel too. */
      scroll-margin-block: calc(2 * var(--space-12));
    }

    mark.conflict {
      --fill: rgba(var(--tone-conflict), 0.24);
    }

    mark.match {
      --fill: rgba(var(--tone-match), 0.26);
    }

    /* The spread would overlap where a match goes on in the next span, so only a whole one has it. */
    mark.is-start.is-end {
      padding: var(--space-0-5) 0;
      box-shadow: 0 0 0 2px var(--fill);
    }

    /* The lines of a title are closer than its letters are high, so the fill is cut to one line. */
    :host-context(h2) mark.is-start.is-end {
      padding: 0;
      background: linear-gradient(var(--fill), var(--fill)) center / 100% 1.1em no-repeat;
      box-shadow: none;
    }

    mark.is-start {
      border-top-left-radius: var(--radius-badge);
      border-bottom-left-radius: var(--radius-badge);
    }

    mark.is-end {
      border-top-right-radius: var(--radius-badge);
      border-bottom-right-radius: var(--radius-badge);
    }
  `,
})
export class MarkedText {
  readonly parts = input.required<TextPart[]>();
}
