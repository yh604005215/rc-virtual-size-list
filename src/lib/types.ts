import type { CSSProperties, ReactNode, RefObject } from 'react';

export type VirtualKey = string;

export type ScrollAlignment = 'start' | 'center' | 'end';

export interface VirtualFlattenItem<TItem> {
  item: TItem;
  key: VirtualKey;
  depth: number;
  index: number;
  hasChildren: boolean;
  isExpanded: boolean;
  parentKey?: VirtualKey;
}

export interface VirtualRange {
  startIndex: number;
  endIndex: number;
  offsetTop: number;
  offsetBottom: number;
  totalHeight: number;
}

export interface VirtualListRenderContext<TItem> {
  item: TItem;
  index: number;
  key: VirtualKey;
  depth: number;
  isExpanded: boolean;
  hasChildren: boolean;
  style: CSSProperties;
  isVisible: boolean;
  toggleExpand: () => void;
}

export interface VirtualItemContainerContext<TItem> {
  item: TItem;
  index: number;
  key: VirtualKey;
  depth: number;
  isExpanded: boolean;
  hasChildren: boolean;
}

export interface VirtualScrollChange {
  scrollTop: number;
  viewportHeight: number;
  totalHeight: number;
}

export interface VirtualListRef {
  containerRef: RefObject<HTMLDivElement | null>;
  scrollToIndex: (index: number, align?: ScrollAlignment) => void;
  scrollToKey: (key: VirtualKey, align?: ScrollAlignment) => void;
  getVisibleRange: () => VirtualRange;
}

export interface BaseVirtualListProps<TItem> {
  items: readonly TItem[];
  height: number;
  width?: number | string;
  className?: string;
  style?: CSSProperties;
  itemClassName?: string | ((context: VirtualItemContainerContext<TItem>) => string | undefined);
  itemStyle?: CSSProperties | ((context: VirtualItemContainerContext<TItem>) => CSSProperties | undefined);
  itemIndent?: number;
  estimatedItemHeight?: number;
  overscan?: number;
  itemKey: (item: TItem) => VirtualKey;
  renderItem: (context: VirtualListRenderContext<TItem>) => ReactNode;
  emptyContent?: ReactNode;
  onScrollChange?: (change: VirtualScrollChange) => void;
  onVisibleRangeChange?: (range: VirtualRange) => void;
}

export interface VirtualListProps<TItem> extends BaseVirtualListProps<TItem> {
  itemChildren?: undefined;
}

export interface VirtualTreeListProps<TItem> extends BaseVirtualListProps<TItem> {
  itemChildren: (item: TItem) => readonly TItem[] | undefined;
  defaultExpandedKeys?: readonly VirtualKey[];
  expandedKeys?: readonly VirtualKey[];
  onExpandedKeysChange?: (keys: VirtualKey[]) => void;
}
