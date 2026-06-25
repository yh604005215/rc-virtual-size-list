import type { ScrollAlignment, VirtualFlattenItem, VirtualKey, VirtualRange } from '../types';

export interface MeasurementSnapshot<TItem> {
  flattenedItems: VirtualFlattenItem<TItem>[];
  offsets: number[];
  sizes: number[];
  totalHeight: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function buildMeasurementSnapshot<TItem>(
  flattenedItems: VirtualFlattenItem<TItem>[],
  getSize: (key: VirtualKey) => number
): MeasurementSnapshot<TItem> {
  const offsets = Array.from({ length: flattenedItems.length }, () => 0);
  const sizes = Array.from({ length: flattenedItems.length }, () => 0);
  let cursor = 0;

  // 这里预先构建偏移量快照，避免滚动时反复走 DOM 查询。
  flattenedItems.forEach((item, index) => {
    offsets[index] = cursor;
    const size = getSize(item.key);
    sizes[index] = size;
    cursor += size;
  });

  return {
    flattenedItems,
    offsets,
    sizes,
    totalHeight: cursor
  };
}

export function findNearestItem(offsets: readonly number[], scrollTop: number): number {
  if (offsets.length === 0) {
    return 0;
  }

  let low = 0;
  let high = offsets.length - 1;
  let answer = 0;

  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const value = offsets[middle] ?? 0;

    if (value <= scrollTop) {
      answer = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }

  return answer;
}

export function calculateVisibleRange<TItem>(
  snapshot: MeasurementSnapshot<TItem>,
  viewportHeight: number,
  scrollTop: number,
  overscan: number
): VirtualRange {
  if (snapshot.flattenedItems.length === 0) {
    return {
      startIndex: 0,
      endIndex: -1,
      offsetTop: 0,
      offsetBottom: 0,
      totalHeight: 0
    };
  }

  const safeScrollTop = clamp(scrollTop, 0, Math.max(snapshot.totalHeight - viewportHeight, 0));
  const startIndex = findNearestItem(snapshot.offsets, safeScrollTop);
  const endBoundary = safeScrollTop + viewportHeight;

  let endIndex = startIndex;
  while (endIndex < snapshot.sizes.length && (snapshot.offsets[endIndex] ?? 0) < endBoundary) {
    endIndex += 1;
  }

  const overscannedStart = clamp(startIndex - overscan, 0, snapshot.flattenedItems.length - 1);
  const overscannedEnd = clamp(endIndex - 1 + overscan, 0, snapshot.flattenedItems.length - 1);
  const offsetTop = snapshot.offsets[overscannedStart] ?? 0;
  const bottomStart = (snapshot.offsets[overscannedEnd] ?? 0) + (snapshot.sizes[overscannedEnd] ?? 0);

  return {
    startIndex: overscannedStart,
    endIndex: overscannedEnd,
    offsetTop,
    offsetBottom: Math.max(snapshot.totalHeight - bottomStart, 0),
    totalHeight: snapshot.totalHeight
  };
}

export function getScrollTopForIndex<TItem>(
  snapshot: MeasurementSnapshot<TItem>,
  viewportHeight: number,
  targetIndex: number,
  align: ScrollAlignment
): number {
  if (snapshot.flattenedItems.length === 0) {
    return 0;
  }

  const safeIndex = clamp(targetIndex, 0, snapshot.flattenedItems.length - 1);
  const itemTop = snapshot.offsets[safeIndex] ?? 0;
  const itemHeight = snapshot.sizes[safeIndex] ?? 0;
  const itemBottom = itemTop + itemHeight;
  const maxScrollTop = Math.max(snapshot.totalHeight - viewportHeight, 0);

  if (align === 'center') {
    return clamp(itemTop - viewportHeight / 2 + itemHeight / 2, 0, maxScrollTop);
  }

  if (align === 'end') {
    return clamp(itemBottom - viewportHeight, 0, maxScrollTop);
  }

  return clamp(itemTop, 0, maxScrollTop);
}
