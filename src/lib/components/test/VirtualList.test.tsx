import { act, fireEvent, render } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { VirtualListRef } from '../../types';
import { VirtualList } from '../VirtualList';

describe('VirtualList', () => {
  it('scrollToIndex 会驱动真实容器的原生 scrollTop', async () => {
    const ref = createRef<VirtualListRef>();
    const items = Array.from({ length: 30 }, (_, index) => ({
      id: `item-${index}`,
      label: `项目 ${index}`
    }));

    render(
      <VirtualList
        estimatedItemHeight={20}
        height={100}
        itemKey={(item) => item.id}
        items={items}
        ref={ref}
        renderItem={({ item, style }) => <div style={style}>{item.label}</div>}
      />
    );

    const viewport = ref.current?.containerRef.current;
    expect(viewport).toBeInstanceOf(HTMLDivElement);

    Object.defineProperty(viewport, 'clientHeight', {
      configurable: true,
      value: 100
    });
    Object.defineProperty(viewport, 'scrollHeight', {
      configurable: true,
      value: 600
    });
    viewport!.getBoundingClientRect = () =>
      ({
        bottom: 100,
        height: 100,
        left: 0,
        right: 0,
        top: 0,
        width: 320,
        x: 0,
        y: 0,
        toJSON: () => ({})
      });
    viewport!.scrollTo = (optionsOrX?: ScrollToOptions | number, y?: number) => {
      if (typeof optionsOrX === 'number') {
        viewport!.scrollTop = y ?? 0;
        return;
      }

      viewport!.scrollTop = optionsOrX?.top ?? 0;
    };

    const renderedTarget = document.createElement('div');
    renderedTarget.dataset.vslKey = 'item-10';
    renderedTarget.getBoundingClientRect = () =>
      ({
        bottom: 220 - viewport!.scrollTop,
        height: 20,
        left: 0,
        right: 320,
        top: 200 - viewport!.scrollTop,
        width: 320,
        x: 0,
        y: 200 - viewport!.scrollTop,
        toJSON: () => ({})
      });
    viewport!.appendChild(renderedTarget);

    const requestAnimationFrameSpy = vi
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback: FrameRequestCallback) => {
        callback(window.performance.now() + 1000);
        return 1;
      });

    await act(async () => {
      await (ref.current?.scrollToIndex(10, 'start') as unknown as Promise<void> | undefined);
    });

    requestAnimationFrameSpy.mockRestore();

    expect(ref.current?.containerRef.current?.scrollTop).toBe(200);
  });

  it('原生 scroll 事件会同步到 onScrollChange', () => {
    const onScrollChange = vi.fn();
    const items = Array.from({ length: 30 }, (_, index) => ({
      id: `item-${index}`,
      label: `项目 ${index}`
    }));

    const { container } = render(
      <VirtualList
        estimatedItemHeight={20}
        height={100}
        itemKey={(item) => item.id}
        items={items}
        onScrollChange={onScrollChange}
        renderItem={({ item, style }) => <div style={style}>{item.label}</div>}
      />
    );

    const viewport = container.querySelector('.vsl-viewport');
    expect(viewport).toBeInstanceOf(HTMLDivElement);

    act(() => {
      Object.defineProperty(viewport, 'scrollTop', {
        configurable: true,
        value: 80,
        writable: true
      });
      fireEvent.scroll(viewport as HTMLDivElement);
    });

    expect(onScrollChange).toHaveBeenLastCalledWith({
      scrollTop: 80,
      totalHeight: 600,
      viewportHeight: 100
    });
  });

  it('内容超出视口时会渲染模拟滚动条', () => {
    const items = Array.from({ length: 30 }, (_, index) => ({
      id: `item-${index}`,
      label: `项目 ${index}`
    }));

    const { container } = render(
      <VirtualList
        estimatedItemHeight={20}
        height={100}
        itemKey={(item) => item.id}
        items={items}
        renderItem={({ item, style }) => <div style={style}>{item.label}</div>}
      />
    );

    expect(container.querySelector('.vsl-scrollbar')).toBeInstanceOf(HTMLDivElement);
  });
});
