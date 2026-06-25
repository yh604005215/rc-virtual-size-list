import { act, fireEvent, render } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { VirtualListRef } from '../../types';
import { VirtualList } from '../VirtualList';

describe('VirtualList', () => {
  it('scrollToIndex 会驱动真实容器的原生 scrollTop', () => {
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

    act(() => {
      ref.current?.scrollToIndex(10, 'start');
    });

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
});
