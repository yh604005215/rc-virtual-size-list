import { describe, expect, it } from 'vitest';
import { findIndexByKey } from '../list';

interface FlatItem {
  id: string;
}

interface TreeItem {
  code: string;
  nodes?: TreeItem[];
}

const flatItems: FlatItem[] = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

const treeItems: TreeItem[] = [
  {
    code: 'root',
    nodes: [
      { code: 'child-1' },
      {
        code: 'child-2',
        nodes: [{ code: 'leaf-1' }]
      }
    ]
  }
];

describe('list helpers', () => {
  it('能够在平铺数据中通过 key 找到对应索引', () => {
    expect(
      findIndexByKey({
        items: flatItems,
        targetKey: 'b',
        getKey: (item) => item.id
      })
    ).toBe(1);
  });

  it('找不到 key 时返回 -1', () => {
    expect(
      findIndexByKey({
        items: flatItems,
        targetKey: 'missing',
        getKey: (item) => item.id
      })
    ).toBe(-1);
  });

  it('能够在树数据中按自定义 key 与 children 字段找到当前可见索引', () => {
    expect(
      findIndexByKey({
        items: treeItems,
        targetKey: 'leaf-1',
        getKey: (item) => item.code,
        getChildren: (item) => item.nodes,
        expandedKeys: new Set(['root', 'child-2'])
      })
    ).toBe(3);
  });

  it('折叠分支下的节点不应命中当前可见索引', () => {
    expect(
      findIndexByKey({
        items: treeItems,
        targetKey: 'leaf-1',
        getKey: (item) => item.code,
        getChildren: (item) => item.nodes,
        expandedKeys: new Set(['root'])
      })
    ).toBe(-1);
  });
});
