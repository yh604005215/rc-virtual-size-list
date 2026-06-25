import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { VirtualFlattenItem, VirtualKey } from '../types';
import { useMemoizedFn } from './useMemoizedFn';
import { buildMeasurementSnapshot, type MeasurementSnapshot } from '../utils/range';

export interface VirtualMeasurementsApi<TItem> {
  snapshot: MeasurementSnapshot<TItem>;
  getSize: (key: VirtualKey) => number;
  setSize: (key: VirtualKey, size: number) => void;
}

export function useVirtualMeasurements<TItem>(
  flattenedItems: VirtualFlattenItem<TItem>[],
  estimatedItemHeight: number
): VirtualMeasurementsApi<TItem> {
  const sizesRef = useRef(new Map<VirtualKey, number>());
  const pendingSizesRef = useRef(new Map<VirtualKey, number>());
  const frameRef = useRef<number | null>(null);
  const [measurementVersion, setMeasurementVersion] = useState(0);

  const getSize = useCallback(
    (key: VirtualKey) => sizesRef.current.get(key) ?? estimatedItemHeight,
    [estimatedItemHeight]
  );

  const flushPendingSizes = useMemoizedFn(() => {
    frameRef.current = null;

    if (pendingSizesRef.current.size === 0) {
      return;
    }

    let hasChanges = false;

    for (const [key, size] of pendingSizesRef.current) {
      const prevSize = sizesRef.current.get(key) ?? estimatedItemHeight;

      if (prevSize === size) {
        continue;
      }

      sizesRef.current.set(key, size);
      hasChanges = true;
    }

    pendingSizesRef.current.clear();

    if (hasChanges) {
      // 一帧内无论收集到多少条高度变化，最终都只提交一次版本更新。
      setMeasurementVersion((value) => value + 1);
    }
  });

  const scheduleFlush = useMemoizedFn(() => {
    if (frameRef.current !== null) {
      return;
    }

    frameRef.current = window.requestAnimationFrame(flushPendingSizes);
  });

  const setSize = useMemoizedFn((key: VirtualKey, nextSize: number) => {
    if (nextSize <= 0) {
      return;
    }

    // 测量值统一归一化为整数，降低亚像素抖动导致的重复更新。
    const safeSize = Math.max(Math.round(nextSize), 1);
    const prevSize = pendingSizesRef.current.get(key) ?? sizesRef.current.get(key) ?? estimatedItemHeight;

    if (prevSize === safeSize) {
      return;
    }

    // 先把测量结果写入待提交队列，真正的缓存落库与渲染更新统一在下一帧完成。
    pendingSizesRef.current.set(key, safeSize);
    scheduleFlush();
  });

  const snapshot = useMemo(
    () => {
      // measurementVersion 只用于声明“缓存内容已在异步批处理中发生变化，需要重建快照”。
      return buildMeasurementSnapshot(flattenedItems, getSize);
    },
    [flattenedItems, getSize, measurementVersion]
  );

  useEffect(
    () => () => {
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
      }
    },
    []
  );

  return {
    snapshot,
    getSize,
    setSize
  };
}
