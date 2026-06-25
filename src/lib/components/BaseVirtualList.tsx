import { forwardRef, useCallback, useEffect, useImperativeHandle } from 'react';
import type { CSSProperties, ForwardedRef, ReactElement, Ref } from 'react';
import type { BaseVirtualListProps, VirtualKey, VirtualListRef } from '../types';
import { useVirtualList } from '../hooks/useVirtualList';
import { clamp } from '../utils/range';
import { VirtualItem } from './VirtualItem';
import { VirtualScrollbar } from './VirtualScrollbar';

interface BaseVirtualListInnerProps<TItem> extends BaseVirtualListProps<TItem> {
  itemChildren: ((item: TItem) => readonly TItem[] | undefined) | undefined;
  expandedKeySet: ReadonlySet<VirtualKey>;
  toggleKey: (key: VirtualKey) => void;
}

function BaseVirtualListInner<TItem>(
  props: BaseVirtualListInnerProps<TItem>,
  ref: ForwardedRef<VirtualListRef>
) {
  const {
    items,
    height,
    width = '100%',
    className,
    style,
    itemClassName,
    itemStyle,
    itemIndent = 20,
    estimatedItemHeight = 56,
    overscan = 4,
    itemKey,
    itemChildren,
    renderItem,
    emptyContent,
    onScrollChange,
    onVisibleRangeChange
  } = props;
  const {
    canvasHeight,
    containerRef,
    flattenedItems,
    scrollTop,
    scrollToIndex,
    scrollToKey,
    setSize,
    snapshot,
    visibleItems,
    visibleRange,
    handleScroll,
    windowTranslateY
  } = useVirtualList({
    items,
    height,
    estimatedItemHeight,
    overscan,
    itemKey,
    itemChildren,
    expandedKeySet: props.expandedKeySet
  });

  useImperativeHandle(
    ref,
    () => ({
      containerRef,
      scrollToIndex,
      scrollToKey,
      getVisibleRange: () => visibleRange
    }),
    [scrollToIndex, scrollToKey, visibleRange, containerRef]
  );

  const rangeSignature = `${visibleRange.startIndex}-${visibleRange.endIndex}-${visibleRange.totalHeight}`;

  useEffect(() => {
    onScrollChange?.({
      scrollTop,
      viewportHeight: height,
      totalHeight: snapshot.totalHeight
    });
  }, [height, onScrollChange, scrollTop, snapshot.totalHeight]);

  useEffect(() => {
    onVisibleRangeChange?.(visibleRange);
  }, [onVisibleRangeChange, rangeSignature, visibleRange]);

  const handleScrollbarScrollTopChange = useCallback(
    (nextScrollTop: number) => {
      const container = containerRef.current;
      if (container === null) {
        return;
      }

      const maxScrollTop = Math.max(snapshot.totalHeight - height, 0);
      const clampedScrollTop = clamp(nextScrollTop, 0, maxScrollTop);

      if (Math.abs(container.scrollTop - clampedScrollTop) <= 0.5) {
        return;
      }

      container.scrollTop = clampedScrollTop;
    },
    [containerRef, height, snapshot.totalHeight]
  );

  const resolveItemClassName = (
    entry: (typeof visibleItems)[number]
  ): string => {
    const customClassName =
      typeof itemClassName === 'function'
        ? itemClassName({
            item: entry.item,
            index: entry.index,
            key: entry.key,
            depth: entry.depth,
            isExpanded: entry.isExpanded,
            hasChildren: entry.hasChildren
          })
        : itemClassName;

    return customClassName === undefined || customClassName.length === 0
      ? 'vsl-item'
      : `vsl-item ${customClassName}`;
  };

  const resolveItemStyle = (
    entry: (typeof visibleItems)[number]
  ): CSSProperties => {
    const customStyle =
      typeof itemStyle === 'function'
        ? itemStyle({
            item: entry.item,
            index: entry.index,
            key: entry.key,
            depth: entry.depth,
            isExpanded: entry.isExpanded,
            hasChildren: entry.hasChildren
          })
        : itemStyle;

    return {
      paddingInlineStart: `${entry.depth * itemIndent}px`,
      ...customStyle
    };
  };

  return (
    <div className={`vsl-root${className ? ` ${className}` : ''}`} style={{ ...style, height, width }}>
      <div
        className="vsl-viewport"
        ref={containerRef}
        onScroll={handleScroll}
      >
        {flattenedItems.length === 0 ? (
          <div className="vsl-empty">{emptyContent ?? '暂无数据'}</div>
        ) : (
          // 画布高度只在测量或数据变化时更新，滚动阶段仅平移当前渲染窗口。
          <div className="vsl-canvas" style={{ height: `${canvasHeight}px` }}>
            <div className="vsl-window" style={{ transform: `translate3d(0, ${windowTranslateY}px, 0)` }}>
              {visibleItems.map((entry) => (
                <VirtualItem
                  key={entry.key}
                  className={resolveItemClassName(entry)}
                  itemKey={entry.key}
                  onHeightChange={setSize}
                  style={resolveItemStyle(entry)}
                >
                  {renderItem({
                    item: entry.item,
                    index: entry.index,
                    key: entry.key,
                    depth: entry.depth,
                    isExpanded: entry.isExpanded,
                    hasChildren: entry.hasChildren,
                    isVisible: true,
                    style: {
                      minHeight: `${snapshot.sizes[entry.index] ?? estimatedItemHeight}px`
                    },
                    toggleExpand: () => props.toggleKey(entry.key)
                  })}
                </VirtualItem>
              ))}
            </div>
          </div>
        )}
      </div>
      <VirtualScrollbar
        minThumbSize={40}
        onScrollTopChange={handleScrollbarScrollTopChange}
        scrollTop={scrollTop}
        totalHeight={snapshot.totalHeight}
        viewportHeight={height}
      />
    </div>
  );
}

const BaseVirtualList = forwardRef(BaseVirtualListInner) as <TItem>(
  props: BaseVirtualListInnerProps<TItem> & { ref?: Ref<VirtualListRef> }
) => ReactElement;

export { BaseVirtualList };
