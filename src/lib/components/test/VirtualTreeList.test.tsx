import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { VirtualTreeList } from '../VirtualTreeList';

interface NodeItem {
  id: string;
  label: string;
  children?: NodeItem[];
}

const items: NodeItem[] = [
  {
    id: 'root-1',
    label: '根节点 1',
    children: [
      {
        id: 'child-1',
        label: '子节点 1'
      }
    ]
  },
  {
    id: 'root-2',
    label: '根节点 2'
  }
];

describe('VirtualTreeList', () => {
  it('能够展开树节点并渲染子节点', () => {
    render(
      <VirtualTreeList<NodeItem>
        defaultExpandedKeys={[]}
        estimatedItemHeight={48}
        height={240}
        itemChildren={(item) => item.children}
        itemKey={(item) => item.id}
        items={items}
        renderItem={({ item, hasChildren, isExpanded, toggleExpand }) => (
          <div>
            {hasChildren ? (
              <button onClick={toggleExpand} type="button">
                {isExpanded ? '收起' : '展开'}
              </button>
            ) : null}
            <span>{item.label}</span>
          </div>
        )}
      />
    );

    expect(screen.queryByText('子节点 1')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '展开' }));
    expect(screen.getByText('子节点 1')).toBeInTheDocument();
  });

  it('受控展开模式下会通过回调通知外部状态变化', () => {
    const onExpandedKeysChange = vi.fn();

    const { rerender } = render(
      <VirtualTreeList<NodeItem>
        estimatedItemHeight={48}
        expandedKeys={[]}
        height={240}
        itemChildren={(item) => item.children}
        itemKey={(item) => item.id}
        items={items}
        onExpandedKeysChange={onExpandedKeysChange}
        renderItem={({ item, hasChildren, isExpanded, toggleExpand }) => (
          <div>
            {hasChildren ? (
              <button onClick={toggleExpand} type="button">
                {isExpanded ? '收起' : '展开'}
              </button>
            ) : null}
            <span>{item.label}</span>
          </div>
        )}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: '展开' }));

    expect(onExpandedKeysChange).toHaveBeenCalledWith(['root-1']);
    expect(screen.queryByText('子节点 1')).not.toBeInTheDocument();

    rerender(
      <VirtualTreeList<NodeItem>
        estimatedItemHeight={48}
        expandedKeys={['root-1']}
        height={240}
        itemChildren={(item) => item.children}
        itemKey={(item) => item.id}
        items={items}
        onExpandedKeysChange={onExpandedKeysChange}
        renderItem={({ item, hasChildren, isExpanded, toggleExpand }) => (
          <div>
            {hasChildren ? (
              <button onClick={toggleExpand} type="button">
                {isExpanded ? '收起' : '展开'}
              </button>
            ) : null}
            <span>{item.label}</span>
          </div>
        )}
      />
    );

    expect(screen.getByText('子节点 1')).toBeInTheDocument();
  });
});
