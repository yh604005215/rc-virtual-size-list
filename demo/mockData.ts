export interface DemoTreeNode {
  id: string;
  title: string;
  description: string;
  children?: DemoTreeNode[];
}

export interface DemoListItem {
  id: string;
  title: string;
  category: string;
  description: string;
  tags: string[];
}

export const TREE_ROOT_COUNT = 400;
export const TREE_BRANCH_COUNT = 10;
export const TREE_LEAF_COUNT = 24;
export const LIST_ITEM_COUNT = 100000;
export const DEMO_FLAT_START_TARGET_INDEX = 1024;
export const DEMO_FLAT_DEEP_TARGET_INDEX = 98765;
export const DEMO_TREE_START_TARGET_KEY = 'root-320';
export const DEMO_TREE_DEEP_TARGET_KEY = 'leaf-320-6-17';
export const DEMO_TREE_DEFAULT_EXPANDED_KEYS = [
  'root-0',
  'root-1',
  'root-2',
  'root-48',
  'branch-48-3',
  'root-320',
  'branch-320-6'
] as const;

function buildVariableDescription(baseText: string, seed: number, segmentCount: number): string {
  return Array.from(
    { length: segmentCount },
    (_, segmentIndex) => `${baseText}片段 ${segmentIndex + 1}，长度扰动 ${(seed + segmentIndex * 11) % 19}`
  ).join('，');
}

function createLeaf(groupIndex: number, parentIndex: number, leafIndex: number): DemoTreeNode {
  const repeat = 1 + ((groupIndex * 5 + parentIndex * 3 + leafIndex) % 4);
  const leafSeed = groupIndex * 31 + parentIndex * 17 + leafIndex * 13;

  return {
    id: `leaf-${groupIndex}-${parentIndex}-${leafIndex}`,
    title: `叶子节点 ${groupIndex}-${parentIndex}-${leafIndex}`,
    description: buildVariableDescription('用于制造不定高叶子内容的', leafSeed, repeat)
  };
}

function createBranch(groupIndex: number, branchIndex: number): DemoTreeNode {
  const branchSeed = groupIndex * 23 + branchIndex * 19;
  const repeat = 1 + (branchSeed % 3);

  return {
    id: `branch-${groupIndex}-${branchIndex}`,
    title: `分组 ${groupIndex}-${branchIndex}`,
    description: buildVariableDescription(
      `该节点用于验证树形展开收起与变量高度测量，当前分组包含 ${TREE_LEAF_COUNT} 个叶子节点的`,
      branchSeed,
      repeat
    ),
    children: Array.from({ length: TREE_LEAF_COUNT }, (_, leafIndex) =>
      createLeaf(groupIndex, branchIndex, leafIndex)
    )
  };
}

export function createDemoTreeData(): DemoTreeNode[] {
  return Array.from({ length: TREE_ROOT_COUNT }, (_, groupIndex) => ({
    id: `root-${groupIndex}`,
    title: `业务节点 ${groupIndex + 1}`,
    description:
      groupIndex % 2 === 0
        ? '这是一个较短的说明文案，用于观察基础节点高度。'
        : buildVariableDescription('这是一个较长的说明文案，用于模拟复杂业务场景下的说明信息的', groupIndex * 29, 3),
    children: Array.from({ length: TREE_BRANCH_COUNT }, (_, branchIndex) =>
      createBranch(groupIndex, branchIndex)
    )
  }));
}

export function createDemoListData(): DemoListItem[] {
  return Array.from({ length: LIST_ITEM_COUNT }, (_, index) => {
    const repeat = 1 + ((index * 17 + 13) % 6);
    const tagCount = 1 + (index % 3);

    return {
      id: `list-${index}`,
      title: `平铺列表项 ${index + 1}`,
      category: `分类 ${index % 48}`,
      description: buildVariableDescription(`这是第 ${index + 1} 条记录的可变高度说明`, index * 13, repeat),
      tags: Array.from({ length: tagCount }, (_, tagIndex) => `标签-${(index + tagIndex) % 48}`)
    };
  });
}

export function countTreeNodes(items: readonly DemoTreeNode[]): number {
  let total = 0;

  const walk = (nodes: readonly DemoTreeNode[]): void => {
    for (const node of nodes) {
      total += 1;

      if (node.children !== undefined) {
        walk(node.children);
      }
    }
  };

  walk(items);
  return total;
}
