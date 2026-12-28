import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { ListMeasurements, placeScrollBar, scrollTopForHandle } from './list-scroll-bar-positions';

/** Free space below the bar, `--space-4`. */
const SPACE_BELOW = 16;
/** A press that moves less is still a click. */
const DRAG_THRESHOLD = 3;

interface Drag {
  startY: number;
  /** Where on the handle it was grabbed. */
  grabOffset: number;
  hasMoved: boolean;
}

/**
 * The scroll bar beside the job list. It stands for all jobs of the view, loaded or not, and marks the open one.
 * The list keeps scrolling natively. Goes right before the `ul`, inside the element that scrolls.
 */
@Component({
  selector: 'app-list-scroll-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.top.px]': 'listTop()' },
  template: `
    @if (positions(); as bar) {
      <div
        #barElement
        class="bar"
        [style.height.px]="measurements()?.barHeight"
        (pointerdown)="startDrag($event)"
        (pointermove)="moveDrag($event)"
        (lostpointercapture)="isDragging = false"
      >
        <div class="track" aria-hidden="true">
          <span class="loaded" [style.height.px]="bar.loadedHeight"></span>
          <span class="not-loaded" [style.top.px]="bar.loadedHeight"></span>
          <span
            class="handle"
            [style.top.px]="bar.handleTop"
            [style.height.px]="bar.handleHeight"
          ></span>
        </div>
        @if (bar.markerMiddle !== null) {
          <button
            class="marker"
            type="button"
            aria-label="Zum offenen Job"
            title="Zum offenen Job"
            [style.top.px]="bar.markerMiddle"
            (click)="scrollToOpenJob($event)"
          ></button>
        }
      </div>
    }
  `,
  styles: `
    /* Below 1220px the window scrolls, not the list. */
    :host {
      display: none;
    }

    /* Takes no space: no height, and the margin takes back the list's flex gap. */
    @media (min-width: 1220px) {
      :host {
        display: block;
        position: sticky;
        height: 0;
        margin-bottom: calc(-1 * var(--space-4));
      }
    }

    /* Centered between the cards and the details panel. */
    .bar {
      position: absolute;
      top: 0;
      left: calc(100% + (var(--tab-reach) - var(--space-6)) / 2);
      width: var(--space-6);
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
    }

    .track span {
      position: absolute;
      left: 50%;
      width: 4px;
      border-radius: var(--radius-pill);
      transform: translateX(-50%);
    }

    .track .loaded {
      top: 0;
      background: var(--line-strong);
      transition: height 0.4s ease-out;
    }

    .track .not-loaded {
      bottom: 0;
      width: 2px;
      margin-top: var(--space-1);
      background: var(--line);
      transition: top 0.4s ease-out;
    }

    .track .handle {
      background: var(--text-dim);
    }

    /* Larger than the mark it shows, so it is easy to hit. */
    .marker {
      position: absolute;
      left: 0;
      display: grid;
      place-items: center;
      width: 24px;
      height: 24px;
      padding: 0;
      border: 0;
      border-radius: var(--radius-control);
      background: none;
      transform: translateY(-50%);
      cursor: pointer;
    }

    .marker::before {
      content: '';
      width: 14px;
      height: 5px;
      border-radius: var(--radius-pill);
      background: var(--fit-high);
    }

    .marker:focus-visible {
      outline-offset: 0;
    }

    @media (prefers-reduced-motion: reduce) {
      .track span {
        transition: none;
      }
    }
  `,
})
export class ListScrollBar {
  readonly list = input.required<HTMLElement>();
  readonly loadedCount = input.required<number>();
  readonly totalCount = input.required<number>();
  /** The open job's place among the loaded rows, -1 if it isn't there. */
  readonly openJobIndex = input.required<number>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly destroyRef = inject(DestroyRef);
  private readonly barElement = viewChild<ElementRef<HTMLElement>>('barElement');

  /** Where the list starts before any scrolling. The bar stays there, clear of the sticky toolbar. */
  protected readonly listTop = signal(0);
  protected readonly measurements = signal<ListMeasurements | null>(null);
  protected readonly positions = computed(() => {
    const measurements = this.measurements();
    return measurements && placeScrollBar(measurements);
  });

  private drag: Drag = { startY: 0, grabOffset: 0, hasMoved: false };
  protected isDragging = false;

  constructor() {
    // Runs again when the rows or the open job change.
    afterRenderEffect({ read: () => this.measure() });
    afterNextRender(() => this.watchLayout());
  }

  /** The element that scrolls. */
  private get container(): HTMLElement {
    return this.host.parentElement!;
  }

  private watchLayout(): void {
    const container = this.container;
    const measure = () => this.measure();
    container.addEventListener('scroll', measure, { passive: true });
    this.destroyRef.onDestroy(() => container.removeEventListener('scroll', measure));

    // jsdom in the tests has no ResizeObserver
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(measure);
    // The heading and the toolbar above the list move it when they wrap.
    [container, ...container.children].forEach((element) => observer.observe(element));
    this.destroyRef.onDestroy(() => observer.disconnect());
  }

  private measure(): void {
    const list = this.list();
    const container = this.container;
    const listTop = list.offsetTop - container.offsetTop;
    this.listTop.set(listTop);
    this.measurements.set({
      scrollTop: container.scrollTop,
      maxScrollTop: container.scrollHeight - container.clientHeight,
      barHeight: container.clientHeight - listTop - SPACE_BELOW,
      listHeight: list.offsetHeight,
      loadedCount: this.loadedCount(),
      totalCount: this.totalCount(),
      openJobMiddle: this.openJobMiddle(),
    });
  }

  /** From the top of the list. */
  private openJobMiddle(): number | null {
    const row = this.list().children[this.openJobIndex()] as HTMLElement | undefined;
    return row ? row.offsetTop - this.list().offsetTop + row.offsetHeight / 2 : null;
  }

  protected startDrag(event: PointerEvent): void {
    const bar = this.positions();
    if (!bar || event.button !== 0) {
      return;
    }
    const y = this.toBarY(event);
    const isOnHandle = y >= bar.handleTop && y <= bar.handleTop + bar.handleHeight;
    const target = event.target as HTMLElement;
    const grabOffset = isOnHandle ? y - bar.handleTop : bar.handleHeight / 2;
    this.drag = { startY: y, grabOffset, hasMoved: false };
    // The marker can lie on the handle, there it takes both clicks and drags.
    if (!isOnHandle && target.closest('.marker')) {
      return;
    }
    this.isDragging = true;
    target.setPointerCapture(event.pointerId);
    if (!isOnHandle) {
      this.moveHandle(y - grabOffset);
    }
  }

  protected moveDrag(event: PointerEvent): void {
    if (!this.isDragging) {
      return;
    }
    const y = this.toBarY(event);
    this.drag.hasMoved ||= Math.abs(y - this.drag.startY) >= DRAG_THRESHOLD;
    if (this.drag.hasMoved) {
      this.moveHandle(y - this.drag.grabOffset);
    }
  }

  private moveHandle(top: number): void {
    const bar = this.positions();
    const measurements = this.measurements();
    if (bar && measurements) {
      this.container.scrollTop = scrollTopForHandle(top, bar, measurements.maxScrollTop);
    }
  }

  protected scrollToOpenJob(event: MouseEvent): void {
    const middle = this.openJobMiddle();
    // A drag that began on the marker ends with a click, one from the keyboard has no detail.
    const isEndOfDrag = event.detail > 0 && this.drag.hasMoved;
    if (middle === null || isEndOfDrag) {
      return;
    }
    const isMotionReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.container.scrollTo({
      top: this.listTop() + middle - this.container.clientHeight / 2,
      behavior: isMotionReduced ? 'auto' : 'smooth',
    });
  }

  /**
   * The pointer's place on the bar in its own px. The pointer is in zoomed px, while the rect is zoomed
   * in some engines and not in others, so each gets its own factor.
   */
  private toBarY(event: PointerEvent): number {
    const element = this.barElement()!.nativeElement;
    const rect = element.getBoundingClientRect();
    const zoom = Number(getComputedStyle(element).getPropertyValue('--zoom')) || 1;
    return event.clientY / zoom - rect.top * (element.offsetHeight / rect.height);
  }
}
