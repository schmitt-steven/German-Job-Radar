/** What the scroll bar measures, all in CSS px. */
export interface ListMeasurements {
  scrollTop: number;
  maxScrollTop: number;
  barHeight: number;
  /** The height of the loaded rows. */
  listHeight: number;
  loadedCount: number;
  totalCount: number;
  /** The middle of the open job's row, from the top of the list. Null if it isn't loaded. */
  openJobMiddle: number | null;
}

/** Where the parts of the scroll bar go, in px from its top. */
export interface ScrollBarPositions {
  loadedHeight: number;
  handleTop: number;
  handleHeight: number;
  markerMiddle: number | null;
}

export const HANDLE_MIN_HEIGHT = 24;
/** Leaves the smallest handle room to move, even when only a sliver of the jobs is loaded. */
export const LOADED_MIN_HEIGHT = 2 * HANDLE_MIN_HEIGHT;

/** Null if there is nothing to scroll or no room for the bar. */
export function placeScrollBar(list: ListMeasurements): ScrollBarPositions | null {
  // The browser rounds heights, so a single px isn't worth a bar.
  if (list.maxScrollTop <= 1 || list.loadedCount === 0 || list.barHeight < LOADED_MIN_HEIGHT) {
    return null;
  }
  // Jobs that aren't loaded count with the average height of the loaded rows.
  const totalHeight = (list.listHeight / list.loadedCount) * list.totalCount;
  const loadedHeight = Math.min(
    list.barHeight,
    Math.max(LOADED_MIN_HEIGHT, (list.listHeight / totalHeight) * list.barHeight),
  );
  const scale = loadedHeight / list.listHeight;

  // With this height a scrolled px moves the handle by `scale`, however many jobs are loaded.
  const handleHeight = Math.max(HANDLE_MIN_HEIGHT, (list.listHeight - list.maxScrollTop) * scale);
  const progress = clampToOne(list.scrollTop / list.maxScrollTop);
  return {
    loadedHeight,
    handleTop: progress * (loadedHeight - handleHeight),
    handleHeight,
    markerMiddle: list.openJobMiddle === null ? null : list.openJobMiddle * scale,
  };
}

/** The scroll position that puts the handle's top there, stopping at both ends of the loaded part. */
export function scrollTopForHandle(
  handleTop: number,
  bar: ScrollBarPositions,
  maxScrollTop: number,
): number {
  return clampToOne(handleTop / (bar.loadedHeight - bar.handleHeight)) * maxScrollTop;
}

function clampToOne(value: number): number {
  return Math.min(1, Math.max(0, value));
}
