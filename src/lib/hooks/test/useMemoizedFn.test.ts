import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useMemoizedFn } from '../useMemoizedFn';

describe('useMemoizedFn', () => {
  it('会保持函数引用稳定，同时读取最新闭包', () => {
    const { result, rerender } = renderHook(
      ({ multiplier }) => useMemoizedFn((value: number) => value * multiplier),
      {
        initialProps: {
          multiplier: 2
        }
      }
    );

    const firstHandler = result.current;

    expect(firstHandler(3)).toBe(6);

    rerender({
      multiplier: 4
    });

    expect(result.current).toBe(firstHandler);
    expect(result.current(3)).toBe(12);
  });
});
