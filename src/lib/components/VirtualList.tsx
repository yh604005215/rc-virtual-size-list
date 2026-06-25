import { forwardRef, useMemo } from 'react';
import type { Ref, ReactElement } from 'react';
import type { VirtualKey, VirtualListProps, VirtualListRef } from '../types';
import { BaseVirtualList } from './BaseVirtualList';

function VirtualListInner<TItem>(
  props: VirtualListProps<TItem>,
  ref: Ref<VirtualListRef>
) {
  const emptyExpandedSet = useMemo<ReadonlySet<VirtualKey>>(() => new Set<VirtualKey>(), []);

  return (
    <BaseVirtualList
      {...props}
      expandedKeySet={emptyExpandedSet}
      itemChildren={undefined}
      ref={ref}
      toggleKey={() => undefined}
    />
  );
}

export const VirtualList = forwardRef(VirtualListInner) as <TItem>(
  props: VirtualListProps<TItem> & { ref?: Ref<VirtualListRef> }
) => ReactElement;
