import { memo, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useMemoizedFn } from '../hooks/useMemoizedFn';
import type { VirtualKey } from '../types';

export interface VirtualItemProps {
  itemKey: VirtualKey;
  className?: string;
  style: React.CSSProperties;
  onHeightChange: (key: VirtualKey, height: number) => void;
  children: ReactNode;
}

function VirtualItemInner(props: VirtualItemProps) {
  const { itemKey, className, style, onHeightChange, children } = props;
  const nodeRef = useRef<HTMLDivElement | null>(null);
  const lastMeasuredHeightRef = useRef<number | null>(null);

  const reportHeight = useMemoizedFn((nextHeight: number) => {
    if (nextHeight <= 0) {
      return;
    }

    const safeHeight = Math.max(Math.round(nextHeight), 1);

    if (lastMeasuredHeightRef.current === safeHeight) {
      return;
    }

    lastMeasuredHeightRef.current = safeHeight;
    onHeightChange(itemKey, safeHeight);
  });

  useEffect(() => {
    const node = nodeRef.current;
    if (node === null) {
      return;
    }

    const frameId = window.requestAnimationFrame(() => {
      // 首次测量延后到下一帧，避免大量节点挂载时同步测量把更新链路瞬间打爆。
      reportHeight(node.getBoundingClientRect().height);
    });

    if (typeof ResizeObserver === 'undefined') {
      return () => {
        window.cancelAnimationFrame(frameId);
      };
    }

    // 不定高场景下，真实内容可能在挂载后继续变化，这里只负责采集变化，
    // 真正的渲染提交会在 useVirtualMeasurements 中批量完成。
    const observer = new ResizeObserver((entries) => {
      const firstEntry = entries[0];
      if (!firstEntry) {
        return;
      }

      reportHeight(firstEntry.contentRect.height);
    });

    observer.observe(node);
    return () => {
      window.cancelAnimationFrame(frameId);
      observer.disconnect();
    };
  }, [reportHeight]);

  return (
    <div className={className} data-vsl-key={String(itemKey)} ref={nodeRef} style={style}>
      {children}
    </div>
  );
}

export const VirtualItem = memo(VirtualItemInner);
