import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useScrollController } from '../useScrollController';

let frameQueue: FrameRequestCallback[] = [];

function flushAnimationFrames(): void {
  let safeGuard = 0;

  while (frameQueue.length > 0 && safeGuard < 30) {
    const callback = frameQueue.shift();
    callback?.(performance.now());
    safeGuard += 1;
  }
}

describe('useScrollController', () => {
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

  it('setImmediateScrollTop 会做边界裁剪', () => {
    const { result } = renderHook(() =>
      useScrollController({
        scrollSpeed: 1,
        maxWheelStep: 100,
        viewportHeight: 100,
        totalHeight: 280
      })
    );

    act(() => {
      result.current.setImmediateScrollTop(300);
    });

    expect(result.current.scrollTop).toBe(180);
  });

  it('wheel 滚动会限制单次位移并通过动画逼近目标值', () => {
    const preventDefault = vi.fn();
    const stopPropagation = vi.fn();
    const { result } = renderHook(() =>
      useScrollController({
        scrollSpeed: 2,
        maxWheelStep: 120,
        viewportHeight: 100,
        totalHeight: 600
      })
    );

    act(() => {
      result.current.handleWheel({
        deltaY: 400,
        preventDefault,
        stopPropagation
      } as unknown as React.WheelEvent<HTMLDivElement>);
    });

    act(() => {
      flushAnimationFrames();
    });

    expect(preventDefault).toHaveBeenCalled();
    expect(stopPropagation).toHaveBeenCalled();
    expect(result.current.scrollTop).toBeGreaterThan(0);
    expect(result.current.scrollTop).toBeLessThanOrEqual(120);
  });
});
