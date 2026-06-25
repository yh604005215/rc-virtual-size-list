import { useEffect, useMemo, useRef } from 'react';
import { clamp } from '../utils/range';

export interface VirtualScrollbarProps {
  viewportHeight: number;
  totalHeight: number;
  scrollTop: number;
  minThumbSize: number;
  onScrollTopChange: (nextScrollTop: number) => void;
}

export function VirtualScrollbar(props: VirtualScrollbarProps) {
  const { viewportHeight, totalHeight, scrollTop, minThumbSize, onScrollTopChange } = props;
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef({
    pointerStartY: 0,
    scrollTopStart: 0
  });

  const metrics = useMemo(() => {
    const maxScrollTop = Math.max(totalHeight - viewportHeight, 0);
    const thumbHeight = totalHeight <= 0
      ? viewportHeight
      : clamp((viewportHeight / totalHeight) * viewportHeight, minThumbSize, viewportHeight);
    const availableTrack = Math.max(viewportHeight - thumbHeight, 0);
    const thumbTop = maxScrollTop === 0 ? 0 : (scrollTop / maxScrollTop) * availableTrack;

    return {
      maxScrollTop,
      thumbHeight,
      availableTrack,
      thumbTop
    };
  }, [minThumbSize, scrollTop, totalHeight, viewportHeight]);

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      if (trackRef.current === null) {
        return;
      }

      const deltaY = event.clientY - dragStateRef.current.pointerStartY;
      const ratio = metrics.availableTrack === 0 ? 0 : deltaY / metrics.availableTrack;
      onScrollTopChange(dragStateRef.current.scrollTopStart + ratio * metrics.maxScrollTop);
    };

    const handlePointerUp = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };

    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [metrics.availableTrack, metrics.maxScrollTop, onScrollTopChange]);

  if (totalHeight <= viewportHeight || viewportHeight <= 0) {
    return null;
  }

  return (
    <div className="vsl-scrollbar" ref={trackRef}>
      <button
        aria-label="虚拟列表滚动条"
        className="vsl-scrollbar__thumb"
        style={{
          height: `${metrics.thumbHeight}px`,
          transform: `translateY(${metrics.thumbTop}px)`
        }}
        type="button"
        onPointerDown={(event) => {
          dragStateRef.current = {
            pointerStartY: event.clientY,
            scrollTopStart: scrollTop
          };

          const handlePointerMove = (pointerEvent: PointerEvent) => {
            const deltaY = pointerEvent.clientY - dragStateRef.current.pointerStartY;
            const ratio = metrics.availableTrack === 0 ? 0 : deltaY / metrics.availableTrack;
            onScrollTopChange(dragStateRef.current.scrollTopStart + ratio * metrics.maxScrollTop);
          };

          const handlePointerUp = () => {
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerup', handlePointerUp);
          };

          window.addEventListener('pointermove', handlePointerMove);
          window.addEventListener('pointerup', handlePointerUp);
        }}
      />
    </div>
  );
}
