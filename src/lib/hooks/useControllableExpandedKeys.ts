import { useCallback, useMemo, useState } from 'react';
import type { VirtualKey } from '../types';

export interface ExpandedKeysApi {
  expandedKeySet: ReadonlySet<VirtualKey>;
  toggleKey: (key: VirtualKey) => void;
}

export interface UseControllableExpandedKeysOptions {
  value?: readonly VirtualKey[];
  defaultValue?: readonly VirtualKey[];
  onChange?: (keys: VirtualKey[]) => void;
}

export function useControllableExpandedKeys(options: UseControllableExpandedKeysOptions): ExpandedKeysApi {
  const { value, defaultValue, onChange } = options;
  const [innerValue, setInnerValue] = useState<readonly VirtualKey[]>(defaultValue ?? []);
  const expandedKeys = value ?? innerValue;
  const expandedKeySet = useMemo(() => new Set(expandedKeys), [expandedKeys]);

  const update = useCallback(
    (nextKeys: VirtualKey[]) => {
      if (value === undefined) {
        setInnerValue(nextKeys);
      }

      onChange?.(nextKeys);
    },
    [onChange, value]
  );

  const toggleKey = useCallback(
    (key: VirtualKey) => {
      const nextSet = new Set(expandedKeySet);

      if (nextSet.has(key)) {
        nextSet.delete(key);
      } else {
        nextSet.add(key);
      }

      update(Array.from(nextSet));
    },
    [expandedKeySet, update]
  );

  return {
    expandedKeySet,
    toggleKey
  };
}
