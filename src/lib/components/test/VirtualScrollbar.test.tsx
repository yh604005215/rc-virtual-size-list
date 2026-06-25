import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { VirtualScrollbar } from '../VirtualScrollbar';

function createPointerEvent(type: string, clientY: number, pointerId = 1): PointerEvent {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientY
  });

  Object.defineProperty(event, 'pointerId', {
    configurable: true,
    value: pointerId
  });

  return event as PointerEvent;
}

describe('VirtualScrollbar', () => {
  it('拖拽过程中会读取最新的滚动度量，避免位置错乱', () => {
    const onScrollTopChange = vi.fn();
    const { container, rerender } = render(
      <VirtualScrollbar
        minThumbSize={20}
        onScrollTopChange={onScrollTopChange}
        scrollTop={0}
        totalHeight={1000}
        viewportHeight={100}
      />
    );

    const thumb = container.querySelector('.vsl-scrollbar__thumb');
    expect(thumb).toBeInstanceOf(HTMLButtonElement);

    thumb?.dispatchEvent(createPointerEvent('pointerdown', 10));

    rerender(
      <VirtualScrollbar
        minThumbSize={20}
        onScrollTopChange={onScrollTopChange}
        scrollTop={0}
        totalHeight={2000}
        viewportHeight={100}
      />
    );

    window.dispatchEvent(createPointerEvent('pointermove', 60));

    expect(onScrollTopChange).toHaveBeenCalled();
    expect(onScrollTopChange.mock.lastCall?.[0]).toBeGreaterThan(1000);

    window.dispatchEvent(createPointerEvent('pointerup', 60));
  });
});
