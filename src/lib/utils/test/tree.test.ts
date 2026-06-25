import { describe, expect, it } from 'vitest';
import { flattenTree } from '../tree';

interface TestNode {
  id: string;
  children?: TestNode[];
}

const items: TestNode[] = [
  {
    id: 'root',
    children: [
      {
        id: 'child-1'
      },
      {
        id: 'child-2',
        children: [{ id: 'leaf-1' }]
      }
    ]
  }
];

describe('flattenTree', () => {
  it('只展开 expandedKeys 中声明的节点', () => {
    const result = flattenTree({
      items,
      getKey: (item) => item.id,
      getChildren: (item) => item.children,
      expandedKeys: new Set(['root'])
    });

    expect(result.map((item) => item.key)).toEqual(['root', 'child-1', 'child-2']);
    expect(result[0]?.depth).toBe(0);
    expect(result[1]?.depth).toBe(1);
  });

  it('会正确记录父子关系与深度信息', () => {
    const result = flattenTree({
      items,
      getKey: (item) => item.id,
      getChildren: (item) => item.children,
      expandedKeys: new Set(['root', 'child-2'])
    });

    expect(result.map((item) => item.key)).toEqual(['root', 'child-1', 'child-2', 'leaf-1']);
    expect(result[2]?.parentKey).toBe('root');
    expect(result[3]?.parentKey).toBe('child-2');
    expect(result[3]?.depth).toBe(2);
  });

  it('在非树模式下也能扁平化为普通列表', () => {
    const result = flattenTree({
      items: [{ id: 'a' }, { id: 'b' }],
      getKey: (item) => item.id,
      expandedKeys: new Set()
    });

    expect(result.map((item) => item.key)).toEqual(['a', 'b']);
    expect(result.every((item) => item.hasChildren === false)).toBe(true);
  });
});
