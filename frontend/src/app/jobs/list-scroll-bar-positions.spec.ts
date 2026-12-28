import { describe, expect, it } from 'vitest';
import {
  HANDLE_MIN_HEIGHT,
  LOADED_MIN_HEIGHT,
  ListMeasurements,
  placeScrollBar,
  scrollTopForHandle,
} from './list-scroll-bar-positions';

const ROW_HEIGHT = 100;
/** The part of the column's height the rows don't get, e.g. the toolbar and "Mehr laden". */
const OTHER_HEIGHT = 200;
const COLUMN_HEIGHT = 800;

function list(
  loadedCount: number,
  totalCount: number,
  overrides: Partial<ListMeasurements> = {},
): ListMeasurements {
  const listHeight = loadedCount * ROW_HEIGHT;
  return {
    scrollTop: 0,
    maxScrollTop: Math.max(0, listHeight + OTHER_HEIGHT - COLUMN_HEIGHT),
    barHeight: 600,
    listHeight,
    loadedCount,
    totalCount,
    openJobMiddle: null,
    ...overrides,
  };
}

describe('placeScrollBar', () => {
  it('shows nothing when everything fits', () => {
    expect(placeScrollBar(list(3, 3))).toBeNull();
  });

  it('shows nothing for an empty list or without room', () => {
    expect(placeScrollBar(list(0, 0, { maxScrollTop: 100 }))).toBeNull();
    expect(placeScrollBar(list(50, 50, { barHeight: LOADED_MIN_HEIGHT - 1 }))).toBeNull();
  });

  it('fills the whole bar when all jobs are loaded', () => {
    expect(placeScrollBar(list(50, 50))?.loadedHeight).toBe(600);
  });

  it('fills only the share of the loaded jobs', () => {
    expect(placeScrollBar(list(50, 200))?.loadedHeight).toBeCloseTo(150);
  });

  it('starts at the top and ends where the loaded part ends', () => {
    const { maxScrollTop } = list(50, 200);
    const top = placeScrollBar(list(50, 200))!;
    const bottom = placeScrollBar(list(50, 200, { scrollTop: maxScrollTop }))!;

    expect(top.handleTop).toBe(0);
    expect(bottom.handleTop + bottom.handleHeight).toBeCloseTo(bottom.loadedHeight);
  });

  it('sizes the handle by the visible share, but not below its minimum', () => {
    expect(placeScrollBar(list(12, 12))?.handleHeight).toBeCloseTo(300);
    expect(placeScrollBar(list(50, 500))?.handleHeight).toBe(HANDLE_MIN_HEIGHT);
  });

  it('leaves the handle room to move when hardly any of the jobs are loaded', () => {
    const { maxScrollTop } = list(50, 5000);
    const bar = placeScrollBar(list(50, 5000, { scrollTop: maxScrollTop }))!;

    expect(bar.loadedHeight).toBe(LOADED_MIN_HEIGHT);
    expect(bar.handleTop).toBe(LOADED_MIN_HEIGHT - HANDLE_MIN_HEIGHT);
  });

  it('puts the marker at the open job, and none without a loaded one', () => {
    expect(placeScrollBar(list(50, 100, { openJobMiddle: 2500 }))?.markerMiddle).toBeCloseTo(150);
    expect(placeScrollBar(list(50, 100))?.markerMiddle).toBeNull();
  });

  it('keeps the handle and the marker in place when more jobs load', () => {
    const position = { scrollTop: 3000, openJobMiddle: 2500 };
    const before = placeScrollBar(list(50, 150, position))!;
    const after = placeScrollBar(list(100, 150, position))!;

    expect(after.loadedHeight).toBeCloseTo(2 * before.loadedHeight);
    expect(after.handleTop).toBeCloseTo(before.handleTop);
    expect(after.handleHeight).toBeCloseTo(before.handleHeight);
    expect(after.markerMiddle).toBeCloseTo(before.markerMiddle!);
  });

  it('hardly moves the smallest handle when more jobs load', () => {
    const before = placeScrollBar(list(50, 500, { scrollTop: 4400 }))!;
    const after = placeScrollBar(list(100, 500, { scrollTop: 4400 }))!;

    expect(before.handleHeight).toBe(HANDLE_MIN_HEIGHT);
    expect(Math.abs(after.handleTop - before.handleTop)).toBeLessThan(HANDLE_MIN_HEIGHT / 2);
  });
});

describe('scrollTopForHandle', () => {
  const measured = list(50, 200, { scrollTop: 1234 });
  const bar = placeScrollBar(measured)!;

  it('is the way back from the handle to the scroll position', () => {
    expect(scrollTopForHandle(bar.handleTop, bar, measured.maxScrollTop)).toBeCloseTo(1234);
  });

  it('stops at both ends of the loaded list', () => {
    expect(scrollTopForHandle(-50, bar, measured.maxScrollTop)).toBe(0);
    expect(scrollTopForHandle(500, bar, measured.maxScrollTop)).toBe(measured.maxScrollTop);
  });
});
