import { renderHook, act } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useControllableExpandedKeys } from '../useControllableExpandedKeys';

describe('useControllableExpandedKeys', () => {
  it('在非受控模式下可以切换展开状态', () => {
    const { result } = renderHook(() =>
      useControllableExpandedKeys({
        defaultValue: ['root-1']
      })
    );

    act(() => {
      result.current.toggleKey('child-1');
    });

    expect(Array.from(result.current.expandedKeySet)).toEqual(['root-1', 'child-1']);
  });

  it('在受控模式下只通过 onChange 通知外部，不直接修改内部状态', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() =>
      useControllableExpandedKeys({
        value: ['root-1'],
        onChange
      })
    );

    act(() => {
      result.current.toggleKey('child-1');
    });

    expect(Array.from(result.current.expandedKeySet)).toEqual(['root-1']);
    expect(onChange).toHaveBeenCalledWith(['root-1', 'child-1']);
  });
});
