import { forwardRef } from 'react';
import type { ReactElement, Ref } from 'react';
import type { VirtualListRef, VirtualTreeListProps } from '../types';
import { useControllableExpandedKeys } from '../hooks/useControllableExpandedKeys';
import { BaseVirtualList } from './BaseVirtualList';

function VirtualTreeListInner<TItem>(
  props: VirtualTreeListProps<TItem>,
  ref: Ref<VirtualListRef>
) {
  const { expandedKeySet, toggleKey } = useControllableExpandedKeys({
    ...(props.expandedKeys === undefined ? {} : { value: props.expandedKeys }),
    ...(props.defaultExpandedKeys === undefined ? {} : { defaultValue: props.defaultExpandedKeys }),
    ...(props.onExpandedKeysChange === undefined ? {} : { onChange: props.onExpandedKeysChange })
  });

  return (
    <BaseVirtualList
      {...props}
      expandedKeySet={expandedKeySet}
      ref={ref}
      toggleKey={toggleKey}
    />
  );
}

export const VirtualTreeList = forwardRef(VirtualTreeListInner) as <TItem>(
  props: VirtualTreeListProps<TItem> & { ref?: Ref<VirtualListRef> }
) => ReactElement;
