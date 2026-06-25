import { useRef } from 'react';

export function useMemoizedFn<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => TResult
): (...args: TArgs) => TResult {
  const fnRef = useRef(fn);
  const memoizedFnRef = useRef<((...args: TArgs) => TResult) | null>(null);

  fnRef.current = fn;

  if (memoizedFnRef.current === null) {
    memoizedFnRef.current = (...args: TArgs) => fnRef.current(...args);
  }

  return memoizedFnRef.current;
}
