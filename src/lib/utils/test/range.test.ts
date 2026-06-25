import { describe, expect, it } from 'vitest';
import {
  buildMeasurementSnapshot,
  calculateVisibleRange,
  clamp,
  findNearestItem,
  getScrollTopForIndex
} from '../range';

const items = [
  { item: 'a', key: 'a', depth: 0, index: 0, hasChildren: false, isExpanded: false },
  { item: 'b', key: 'b', depth: 0, index: 1, hasChildren: false, isExpanded: false },
  { item: 'c', key: 'c', depth: 0, index: 2, hasChildren: false, isExpanded: false }
] as const;

describe('range helpers', () => {
  it('能够根据滚动位置计算可视区间', () => {
    const snapshot = buildMeasurementSnapshot([...items], () => 50);
    const range = calculateVisibleRange(snapshot, 60, 55, 1);

    expect(range.startIndex).toBe(0);
    expect(range.endIndex).toBe(2);
    expect(range.totalHeight).toBe(150);
  });

  it('会对滚动位置进行边界裁剪', () => {
    const snapshot = buildMeasurementSnapshot([...items], () => 40);
    const range = calculateVisibleRange(snapshot, 80, -100, 0);

    expect(range.startIndex).toBe(0);
    expect(range.endIndex).toBe(1);
  });

  it('支持不同对齐方式的滚动位置换算', () => {
    const snapshot = buildMeasurementSnapshot([...items], () => 40);

    expect(getScrollTopForIndex(snapshot, 80, 2, 'start')).toBe(40);
    expect(getScrollTopForIndex(snapshot, 80, 2, 'center')).toBe(40);
    expect(getScrollTopForIndex(snapshot, 80, 2, 'end')).toBe(40);
  });

  it('在未触发边界裁剪时能够正确计算 center 与 end 对齐位置', () => {
    const extendedItems = [
      ...items,
      { item: 'd', key: 'd', depth: 0, index: 3, hasChildren: false, isExpanded: false },
      { item: 'e', key: 'e', depth: 0, index: 4, hasChildren: false, isExpanded: false }
    ] as const;
    const snapshot = buildMeasurementSnapshot([...extendedItems], () => 40);

    expect(getScrollTopForIndex(snapshot, 80, 3, 'start')).toBe(120);
    expect(getScrollTopForIndex(snapshot, 80, 3, 'center')).toBe(100);
    expect(getScrollTopForIndex(snapshot, 80, 3, 'end')).toBe(80);
  });

  it('支持基础工具函数行为', () => {
    expect(clamp(10, 0, 5)).toBe(5);
    expect(findNearestItem([0, 30, 60, 90], 61)).toBe(2);
  });
});
