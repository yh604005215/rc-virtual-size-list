import { useMemo, useRef, useState } from 'react';
import type { UIEvent } from 'react';
import type { ScrollAlignment, VirtualFlattenItem, VirtualKey, VirtualRange } from '../types';
import {
  calculateVisibleRange,
  getScrollTopForIndex,
  type MeasurementSnapshot,
} from '../utils/range';
import { correctAnchorScrollPosition } from '../utils/anchor';
import { findIndexByKey } from '../utils/list';
import { flattenTree } from '../utils/tree';
import { useMemoizedFn } from './useMemoizedFn';
import { useVirtualMeasurements } from './useVirtualMeasurements';
import { getDomHeight, scrollToByRaf } from '../utils/domUtil';

const UPWARD_SCROLL_CORRECTION_FACTOR = 1.05;
const DOWNWARD_SCROLL_CORRECTION_FACTOR = 0.95;
const MAX_DIRECTIONAL_SCROLL_CORRECTION_OFFSET = 720;
const SCROLL_TOP_UPDATE_THRESHOLD = 3;

export interface UseVirtualListOptions<TItem> {
  items: readonly TItem[];
  height: number;
  estimatedItemHeight: number;
  overscan: number;
  itemKey: (item: TItem) => VirtualKey;
  itemChildren: ((item: TItem) => readonly TItem[] | undefined) | undefined;
  expandedKeySet: ReadonlySet<VirtualKey>;
}

export interface UseVirtualListApi<TItem> {
  containerRef: React.RefObject<HTMLDivElement | null>;
  handleScroll: (event: UIEvent<HTMLDivElement>) => void;
  flattenedItems: VirtualFlattenItem<TItem>[];
  snapshot: MeasurementSnapshot<TItem>;
  scrollTop: number;
  visibleRange: VirtualRange;
  visibleItems: VirtualFlattenItem<TItem>[];
  canvasHeight: number;
  windowTranslateY: number;
  setSize: (key: VirtualKey, size: number) => void;
  scrollToIndex: (index: number, align?: ScrollAlignment) => Promise<void>;
  scrollToKey: (key: VirtualKey, align?: ScrollAlignment) => void;
}

export function useVirtualList<TItem>(
  options: UseVirtualListOptions<TItem>
): UseVirtualListApi<TItem> {
  const { items, height, estimatedItemHeight, overscan, itemKey, itemChildren, expandedKeySet } =
    options;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const rafRef = useRef<number | null>(null);
  const lastTrackedScrollTopRef = useRef(0);

  const handleScroll = useMemoizedFn(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = requestAnimationFrame(() => {
      const currentScrollTop = containerRef.current?.scrollTop || 0;
      if (
        Math.abs(currentScrollTop - lastTrackedScrollTopRef.current) <= SCROLL_TOP_UPDATE_THRESHOLD
      ) {
        return;
      }
      lastTrackedScrollTopRef.current = currentScrollTop;
      setScrollTop(currentScrollTop);
    });
  });

  const flattenedItems = useMemo(() => {
    // 仅在树形模式下透传 children getter，避免 exactOptionalPropertyTypes 下的类型污染。
    const flattenOptions =
      itemChildren === undefined
        ? {
            items,
            getKey: itemKey,
            expandedKeys: new Set<VirtualKey>(),
          }
        : {
            items,
            getKey: itemKey,
            getChildren: itemChildren,
            expandedKeys: expandedKeySet,
          };

    return flattenTree(flattenOptions);
  }, [expandedKeySet, itemChildren, itemKey, items]);

  const { snapshot, setSize } = useVirtualMeasurements(flattenedItems, estimatedItemHeight);

  const visibleRange = useMemo(
    () => calculateVisibleRange(snapshot, height, scrollTop, overscan),
    [height, overscan, scrollTop, snapshot]
  );

  const visibleItems = useMemo(() => {
    if (visibleRange.endIndex < visibleRange.startIndex) {
      return [];
    }

    return flattenedItems.slice(visibleRange.startIndex, visibleRange.endIndex + 1);
  }, [flattenedItems, visibleRange.endIndex, visibleRange.startIndex]);

  const getAdjustedTargetScrollTop = useMemoizedFn(
    (targetScrollTop: number, scrollDirection: 'up' | 'down' | 'none') => {
      if (scrollDirection === 'up') {
        const correctionOffset = Math.min(
          targetScrollTop * (UPWARD_SCROLL_CORRECTION_FACTOR - 1),
          MAX_DIRECTIONAL_SCROLL_CORRECTION_OFFSET
        );

        return targetScrollTop + correctionOffset;
      }

      if (scrollDirection === 'down') {
        const correctionOffset = Math.min(
          targetScrollTop * (1 - DOWNWARD_SCROLL_CORRECTION_FACTOR),
          MAX_DIRECTIONAL_SCROLL_CORRECTION_OFFSET
        );

        return Math.max(targetScrollTop - correctionOffset, 0);
      }

      return targetScrollTop;
    }
  );

  const scrollToIndex = useMemoizedFn(async (index: number, align: ScrollAlignment = 'start') => {
    if (containerRef.current === null) {
      return;
    }

    const targetItem = flattenedItems[index];
    if (targetItem === undefined) {
      return;
    }

    const container = containerRef.current;
    const containerHeight = getDomHeight(container);
    const targetScrollTop = getScrollTopForIndex(snapshot, containerHeight, index, align);
    const correctionStep = Math.max(containerHeight * 0.5, estimatedItemHeight);
    const scrollDirection =
      index < visibleRange.startIndex ? 'up' : index > visibleRange.endIndex ? 'down' : 'none';
    const adjustedTargetScrollTop = getAdjustedTargetScrollTop(targetScrollTop, scrollDirection);

    await scrollToByRaf(container, adjustedTargetScrollTop);
    setScrollTop(container.scrollTop);
    await correctAnchorScrollPosition({
      container,
      targetKey: targetItem.key,
      align,
      scrollDirection,
      correctionStep,
    });
    setScrollTop(container.scrollTop);
  });

  const scrollToKey = useMemoizedFn((key: VirtualKey, align: ScrollAlignment = 'start') => {
    const targetIndex = findIndexByKey(
      itemChildren === undefined
        ? {
            items,
            targetKey: key,
            getKey: itemKey,
          }
        : {
            items,
            targetKey: key,
            getKey: itemKey,
            getChildren: itemChildren,
            expandedKeys: expandedKeySet,
          }
    );
    if (targetIndex < 0) {
      return;
    }

    scrollToIndex(targetIndex, align);
  });

  const canvasHeight = Math.max(snapshot.totalHeight, height);
  const windowTranslateY = visibleRange.offsetTop;

  return {
    containerRef,
    flattenedItems,
    snapshot,
    scrollTop,
    visibleRange,
    visibleItems,
    canvasHeight,
    windowTranslateY,
    setSize,
    scrollToIndex,
    scrollToKey,
    handleScroll,
  };
}
