import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { VirtualListRef } from '../../types';
import { useVirtualList } from '../useVirtualList';

interface ListItem {
  id: string;
  label: string;
}

interface TreeItem {
  id: string;
  children?: TreeItem[];
}

let frameIdSeed = 0;
let frameTimestamp = 0;
let frameQueue: Array<{
  callback: FrameRequestCallback;
  id: number;
}> = [];

function flushAnimationFrames(maxFrames = Number.POSITIVE_INFINITY): void {
  let safeGuard = 0;

  while (frameQueue.length > 0 && safeGuard < 30 && safeGuard < maxFrames) {
    const currentFrame = frameQueue.shift();
    frameTimestamp += 100;
    currentFrame?.callback(frameTimestamp);
    safeGuard += 1;
  }
}

async function runAnimationTask(
  task: () => void | Promise<unknown>,
  maxCycles = 80
): Promise<void> {
  let taskResult: void | Promise<unknown>;
  await act(async () => {
    taskResult = task();
    await Promise.resolve();
  });

  await act(async () => {
    const taskPromise = taskResult instanceof Promise ? taskResult : undefined;
    let isSettled = taskPromise === undefined;

    taskPromise?.finally(() => {
      isSettled = true;
    });

    let idleCycles = 0;
    for (let cycle = 0; cycle < maxCycles; cycle += 1) {
      if (frameQueue.length > 0) {
        flushAnimationFrames(1);
        idleCycles = 0;
      } else {
        idleCycles += 1;
      }

      await Promise.resolve();

      if (isSettled && idleCycles >= 2 && frameQueue.length === 0) {
        break;
      }
    }

    if (taskPromise !== undefined) {
      await taskPromise;
    }

    await Promise.resolve();
    await Promise.resolve();
  });
}

function attachContainer(
  ref: VirtualListRef['containerRef'],
  options: {
    clientHeight: number;
    scrollHeight: number;
    top?: number;
    scrollTop?: number;
  }
): HTMLDivElement {
  const container = document.createElement('div');
  let currentScrollTop = options.scrollTop ?? 0;
  const top = options.top ?? 0;

  Object.defineProperty(container, 'scrollTop', {
    configurable: true,
    get: () => currentScrollTop,
    set: (nextValue: number) => {
      currentScrollTop = nextValue;
    }
  });
  Object.defineProperty(container, 'scrollHeight', {
    configurable: true,
    value: options.scrollHeight
  });
  Object.defineProperty(container, 'clientHeight', {
    configurable: true,
    value: options.clientHeight
  });
  Object.defineProperty(container, 'getBoundingClientRect', {
    configurable: true,
    value: () =>
      ({
        bottom: top + options.clientHeight,
        height: options.clientHeight,
        left: 0,
        right: 100,
        top,
        width: 100,
        x: 0,
        y: top
      }) as DOMRect
  });
  container.scrollTo = (optionsOrX?: ScrollToOptions | number, y?: number) => {
    if (typeof optionsOrX === 'number') {
      currentScrollTop = y ?? 0;
      return;
    }

    currentScrollTop = optionsOrX?.top ?? currentScrollTop;
  };

  (ref as { current: HTMLDivElement | null }).current = container;
  return container;
}

function attachRenderedItemNode(
  container: HTMLDivElement,
  options: {
    height: number;
    key: string;
    top: number | ((container: HTMLDivElement) => number);
  }
): HTMLDivElement {
  const node = document.createElement('div');
  node.dataset.vslKey = options.key;

  Object.defineProperty(node, 'getBoundingClientRect', {
    configurable: true,
    value: () => {
      const resolvedTop = typeof options.top === 'function' ? options.top(container) : options.top;

      return {
        bottom: resolvedTop + options.height,
        height: options.height,
        left: 0,
        right: 100,
        top: resolvedTop,
        width: 100,
        x: 0,
        y: resolvedTop
      } as DOMRect;
    }
  });

  container.appendChild(node);
  return node;
}

describe('useVirtualList', () => {
  beforeEach(() => {
    frameIdSeed = 0;
    frameTimestamp = 0;
    frameQueue = [];

    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frameIdSeed += 1;
      frameQueue.push({
        callback,
        id: frameIdSeed
      });
      return frameIdSeed;
    });

    vi.stubGlobal('cancelAnimationFrame', (id: number) => {
      frameQueue = frameQueue.filter((frame) => frame.id !== id);
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('scrollToIndex 会同步真实容器 scrollTop 和可视区', async () => {
    const items: ListItem[] = Array.from({ length: 5 }, (_, index) => ({
      id: `item-${index}`,
      label: `项目 ${index}`
    }));

    const { result } = renderHook(() =>
      useVirtualList<ListItem>({
        items,
        height: 80,
        estimatedItemHeight: 40,
        overscan: 0,
        itemKey: (item) => item.id,
        itemChildren: undefined,
        expandedKeySet: new Set()
      })
    );

    const container = attachContainer(result.current.containerRef, {
      clientHeight: 80,
      scrollHeight: 200
    });

    await runAnimationTask(() => result.current.scrollToIndex(3, 'start'));

    expect(container.scrollTop).toBe(120);
    expect(result.current.scrollTop).toBe(120);
    expect(result.current.visibleRange.startIndex).toBe(3);
    expect(result.current.visibleRange.endIndex).toBe(4);
    expect(result.current.visibleItems.map((item) => item.key)).toEqual(['item-3', 'item-4']);
  });

  it('命中目标位置后会停止继续校正锚点', async () => {
    const items: ListItem[] = Array.from({ length: 5 }, (_, index) => ({
      id: `item-${index}`,
      label: `项目 ${index}`
    }));

    const { result } = renderHook(() =>
      useVirtualList<ListItem>({
        items,
        height: 80,
        estimatedItemHeight: 40,
        overscan: 0,
        itemKey: (item) => item.id,
        itemChildren: undefined,
        expandedKeySet: new Set()
      })
    );

    const container = attachContainer(result.current.containerRef, {
      clientHeight: 80,
      scrollHeight: 200
    });

    await runAnimationTask(() => result.current.scrollToIndex(3, 'start'));

    expect(container.scrollTop).toBe(120);
    expect(result.current.scrollTop).toBe(120);
    expect(frameQueue).toHaveLength(0);
  });

  it('目标节点已渲染时会基于 getBoundingClientRect 做 DOM 级纠偏', async () => {
    const items: ListItem[] = Array.from({ length: 6 }, (_, index) => ({
      id: `item-${index}`,
      label: `项目 ${index}`
    }));

    const { result } = renderHook(() =>
      useVirtualList<ListItem>({
        items,
        height: 80,
        estimatedItemHeight: 40,
        overscan: 0,
        itemKey: (item) => item.id,
        itemChildren: undefined,
        expandedKeySet: new Set()
      })
    );

    const container = attachContainer(result.current.containerRef, {
      clientHeight: 80,
      scrollHeight: 240,
      scrollTop: 120
    });

    attachRenderedItemNode(container, {
      height: 40,
      key: 'item-3',
      top: (currentContainer) => 18 - (currentContainer.scrollTop - 120)
    });

    await runAnimationTask(() => result.current.scrollToIndex(3, 'start'));

    expect(container.scrollTop).toBe(138);
    expect(result.current.scrollTop).toBe(138);
  });

  it('不定高场景下 scrollToIndex 会在后续帧按最新测量结果继续校正', async () => {
    const items: ListItem[] = Array.from({ length: 5 }, (_, index) => ({
      id: `item-${index}`,
      label: `项目 ${index}`
    }));

    const { result } = renderHook(() =>
      useVirtualList<ListItem>({
        items,
        height: 80,
        estimatedItemHeight: 40,
        overscan: 0,
        itemKey: (item) => item.id,
        itemChildren: undefined,
        expandedKeySet: new Set()
      })
    );

    const container = attachContainer(result.current.containerRef, {
      clientHeight: 80,
      scrollHeight: 260
    });

    await runAnimationTask(() => {
      const scrollTask = result.current.scrollToIndex(3, 'start');
      result.current.setSize('item-0', 100);
      return scrollTask;
    });

    expect(container.scrollTop).toBe(180);
    expect(result.current.scrollTop).toBe(180);
    expect(result.current.snapshot.sizes[0]).toBe(100);
    expect(result.current.visibleItems.map((item) => item.key)).toEqual(['item-3', 'item-4']);
  });

  it('树模式下 scrollToKey 会基于扁平化索引定位并做边界裁剪', async () => {
    const items: TreeItem[] = [
      {
        id: 'root',
        children: [
          { id: 'child-1' },
          {
            id: 'child-2',
            children: [{ id: 'leaf-1' }]
          }
        ]
      }
    ];

    const expandedKeySet = new Set(['root', 'child-2']);

    const { result } = renderHook(() =>
      useVirtualList<TreeItem>({
        items,
        height: 60,
        estimatedItemHeight: 30,
        overscan: 0,
        itemKey: (item) => item.id,
        itemChildren: (item) => item.children,
        expandedKeySet
      })
    );

    const container = attachContainer(result.current.containerRef, {
      clientHeight: 60,
      scrollHeight: 120
    });

    await runAnimationTask(() => result.current.scrollToKey('leaf-1', 'start'));

    expect(result.current.flattenedItems.map((item) => item.key)).toEqual(['root', 'child-1', 'child-2', 'leaf-1']);
    expect(container.scrollTop).toBe(60);
    expect(result.current.scrollTop).toBe(60);
    expect(result.current.visibleItems.map((item) => item.key)).toEqual(['child-2', 'leaf-1']);
  });

  it('expandedKeySet 变化后会同步更新扁平化结果和画布高度', () => {
    const items: TreeItem[] = [
      {
        id: 'root',
        children: [
          { id: 'child-1' },
          {
            id: 'child-2',
            children: [{ id: 'leaf-1' }]
          }
        ]
      }
    ];

    const { result, rerender } = renderHook(
      ({ nextExpandedKeys }) =>
        useVirtualList<TreeItem>({
          items,
          height: 60,
          estimatedItemHeight: 30,
          overscan: 0,
          itemKey: (item) => item.id,
          itemChildren: (item) => item.children,
          expandedKeySet: nextExpandedKeys
        }),
      {
        initialProps: {
          nextExpandedKeys: new Set<string>(['root'])
        }
      }
    );

    expect(result.current.flattenedItems.map((item) => item.key)).toEqual(['root', 'child-1', 'child-2']);
    expect(result.current.canvasHeight).toBe(90);

    rerender({
      nextExpandedKeys: new Set(['root', 'child-2'])
    });

    expect(result.current.flattenedItems.map((item) => item.key)).toEqual(['root', 'child-1', 'child-2', 'leaf-1']);
    expect(result.current.canvasHeight).toBe(120);
  });
});
