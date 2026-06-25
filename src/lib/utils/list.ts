import type { VirtualKey } from '../types';

export interface FindIndexByKeyOptions<TItem> {
  items: readonly TItem[];
  targetKey: VirtualKey;
  getKey: (item: TItem) => VirtualKey;
  getChildren?: (item: TItem) => readonly TItem[] | undefined;
  expandedKeys?: ReadonlySet<VirtualKey>;
}

interface FindIndexState {
  currentIndex: number;
}

function walkAndFindIndexByKey<TItem>(
  items: readonly TItem[],
  options: FindIndexByKeyOptions<TItem>,
  state: FindIndexState
): number {
  for (const item of items) {
    const currentKey = options.getKey(item);
    const visibleIndex = state.currentIndex;
    state.currentIndex += 1;

    if (currentKey === options.targetKey) {
      return visibleIndex;
    }

    const children = options.getChildren?.(item) ?? [];
    const isExpanded = children.length > 0 && (options.expandedKeys?.has(currentKey) ?? false);

    if (!isExpanded) {
      continue;
    }

    const childIndex = walkAndFindIndexByKey(children, options, state);
    if (childIndex >= 0) {
      return childIndex;
    }
  }

  return -1;
}

export function findIndexByKey<TItem>(options: FindIndexByKeyOptions<TItem>): number {
  return walkAndFindIndexByKey(options.items, options, { currentIndex: 0 });
}
