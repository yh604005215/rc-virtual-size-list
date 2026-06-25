import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useVirtualMeasurements } from '../useVirtualMeasurements';

const flattenedItems: Array<{
  item: string;
  key: string;
  depth: number;
  index: number;
  hasChildren: boolean;
  isExpanded: boolean;
}> = [
  { item: 'a', key: 'a', depth: 0, index: 0, hasChildren: false, isExpanded: false },
  { item: 'b', key: 'b', depth: 0, index: 1, hasChildren: false, isExpanded: false },
  { item: 'c', key: 'c', depth: 0, index: 2, hasChildren: false, isExpanded: false }
];

let frameQueue: FrameRequestCallback[] = [];

function flushAnimationFrames(): void {
  while (frameQueue.length > 0) {
    const callback = frameQueue.shift();
    callback?.(performance.now());
  }
}

describe('useVirtualMeasurements', () => {
  beforeEach(() => {
    frameQueue = [];

    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frameQueue.push(callback);
      return frameQueue.length;
    });

    vi.stubGlobal('cancelAnimationFrame', (id: number) => {
      frameQueue = frameQueue.filter((_, index) => index !== id - 1);
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('会先使用估算高度，再在下一帧批量提交真实高度', () => {
    const { result } = renderHook(() => useVirtualMeasurements([...flattenedItems], 40));

    expect(result.current.snapshot.sizes).toEqual([40, 40, 40]);

    act(() => {
      result.current.setSize('a', 60);
      result.current.setSize('b', 80);
    });

    // 提交前仍然保持旧快照，避免每次测量都同步触发一次渲染。
    expect(result.current.snapshot.sizes).toEqual([40, 40, 40]);

    act(() => {
      flushAnimationFrames();
    });

    expect(result.current.snapshot.sizes).toEqual([60, 80, 40]);
    expect(result.current.snapshot.offsets).toEqual([0, 60, 140]);
    expect(result.current.snapshot.totalHeight).toBe(180);
  });

  it('会复用已缓存高度并忽略同一帧内的重复值', () => {
    const { result, rerender } = renderHook(
      ({ items }) => useVirtualMeasurements(items, 40),
      {
        initialProps: {
          items: [...flattenedItems]
        }
      }
    );

    act(() => {
      result.current.setSize('b', 80.2);
      result.current.setSize('b', 80.4);
      flushAnimationFrames();
    });

    expect(result.current.snapshot.sizes).toEqual([40, 80, 40]);

    rerender({
      items: [
        { item: 'b', key: 'b', depth: 0, index: 0, hasChildren: false, isExpanded: false },
        { item: 'd', key: 'd', depth: 0, index: 1, hasChildren: false, isExpanded: false }
      ]
    });

    expect(result.current.snapshot.sizes).toEqual([80, 40]);
    expect(result.current.snapshot.totalHeight).toBe(120);
  });

  it('会忽略非正数高度，避免异常测量值污染缓存', () => {
    const { result } = renderHook(() => useVirtualMeasurements([...flattenedItems], 40));

    act(() => {
      result.current.setSize('a', 0);
      result.current.setSize('b', -10);
      flushAnimationFrames();
    });

    expect(result.current.snapshot.sizes).toEqual([40, 40, 40]);
    expect(result.current.snapshot.totalHeight).toBe(120);
  });
});
