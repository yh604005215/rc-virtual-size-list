import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
  const thumbRef = useRef<HTMLButtonElement | null>(null);
  const [trackHeight, setTrackHeight] = useState(viewportHeight);
  const dragStateRef = useRef({
    activePointerId: null as number | null,
    pointerStartY: 0,
    scrollTopStart: 0
  });
  const metricsRef = useRef({
    availableTrack: 0,
    maxScrollTop: 0
  });
  const onScrollTopChangeRef = useRef(onScrollTopChange);

  const metrics = useMemo(() => {
    const effectiveTrackHeight = trackHeight > 0 ? trackHeight : viewportHeight;
    const maxScrollTop = Math.max(totalHeight - viewportHeight, 0);
    const thumbHeight = totalHeight <= 0
      ? effectiveTrackHeight
      : clamp(
        (effectiveTrackHeight / totalHeight) * effectiveTrackHeight,
        minThumbSize,
        effectiveTrackHeight
      );
    const availableTrack = Math.max(effectiveTrackHeight - thumbHeight, 0);
    const thumbTop = maxScrollTop === 0 ? 0 : (scrollTop / maxScrollTop) * availableTrack;

    return {
      maxScrollTop,
      thumbHeight,
      availableTrack,
      thumbTop
    };
  }, [minThumbSize, scrollTop, totalHeight, trackHeight, viewportHeight]);

  useLayoutEffect(() => {
    const track = trackRef.current;

    if (track === null) {
      return;
    }

    const syncTrackHeight = () => {
      const nextTrackHeight = track.clientHeight;

      if (nextTrackHeight > 0) {
        setTrackHeight(nextTrackHeight);
      }
    };

    syncTrackHeight();

    if (typeof ResizeObserver === 'undefined') {
      return;
    }

    const observer = new ResizeObserver(() => {
      syncTrackHeight();
    });

    observer.observe(track);
    return () => {
      observer.disconnect();
    };
  }, [viewportHeight]);

  useEffect(() => {
    metricsRef.current = {
      availableTrack: metrics.availableTrack,
      maxScrollTop: metrics.maxScrollTop
    };
    onScrollTopChangeRef.current = onScrollTopChange;
  }, [metrics.availableTrack, metrics.maxScrollTop, onScrollTopChange]);

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      const dragState = dragStateRef.current;
      if (dragState.activePointerId !== event.pointerId) {
        return;
      }

      event.preventDefault();

      const deltaY = event.clientY - dragState.pointerStartY;
      const { availableTrack, maxScrollTop } = metricsRef.current;
      const ratio = availableTrack === 0 ? 0 : deltaY / availableTrack;
      onScrollTopChangeRef.current(dragState.scrollTopStart + ratio * maxScrollTop);
    };

    const finishDrag = (pointerId: number) => {
      if (dragStateRef.current.activePointerId !== pointerId) {
        return;
      }

      if (thumbRef.current?.hasPointerCapture?.(pointerId)) {
        thumbRef.current.releasePointerCapture(pointerId);
      }

      dragStateRef.current.activePointerId = null;
    };

    const handlePointerUp = (event: PointerEvent) => {
      finishDrag(event.pointerId);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, []);

  if (totalHeight <= viewportHeight || viewportHeight <= 0) {
    return null;
  }

  return (
    <div className="vsl-scrollbar" ref={trackRef}>
      <button
        aria-label="虚拟列表滚动条"
        className="vsl-scrollbar__thumb"
        ref={thumbRef}
        style={{
          height: `${metrics.thumbHeight}px`,
          transform: `translateY(${metrics.thumbTop}px)`
        }}
        type="button"
        onPointerDown={(event) => {
          if (event.button !== 0) {
            return;
          }

          dragStateRef.current = {
            activePointerId: event.pointerId,
            pointerStartY: event.clientY,
            scrollTopStart: scrollTop
          };

          event.preventDefault();
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }}
      />
    </div>
  );
}
