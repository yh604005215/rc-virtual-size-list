import type { VirtualFlattenItem, VirtualKey } from '../types';

export interface FlattenTreeOptions<TItem> {
  items: readonly TItem[];
  getKey: (item: TItem) => VirtualKey;
  getChildren?: (item: TItem) => readonly TItem[] | undefined;
  expandedKeys: ReadonlySet<VirtualKey>;
}

function walkTree<TItem>(
  items: readonly TItem[],
  options: FlattenTreeOptions<TItem>,
  depth: number,
  parentKey: VirtualKey | undefined,
  output: VirtualFlattenItem<TItem>[]
): void {
  for (const item of items) {
    const key = options.getKey(item);
    const children = options.getChildren?.(item) ?? [];
    const hasChildren = children.length > 0;
    const isExpanded = hasChildren && options.expandedKeys.has(key);

    const nextNode: VirtualFlattenItem<TItem> = {
      item,
      key,
      depth,
      index: output.length,
      hasChildren,
      isExpanded
    };

    if (parentKey !== undefined) {
      nextNode.parentKey = parentKey;
    }

    output.push(nextNode);

    if (isExpanded) {
      // 只有展开链路才继续下钻，避免树形虚拟列表把不可见分支也加入计算。
      walkTree(children, options, depth + 1, key, output);
    }
  }
}

export function flattenTree<TItem>(options: FlattenTreeOptions<TItem>): VirtualFlattenItem<TItem>[] {
  const output: VirtualFlattenItem<TItem>[] = [];
  walkTree(options.items, options, 0, undefined, output);
  return output;
}
