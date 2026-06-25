export function getDomHeight(element: HTMLElement): number {
  return element.getBoundingClientRect().height;
}

export interface ScrollToByRafOptions {
  duration?: number;
  easing?: (progress: number) => number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function easeOutCubic(progress: number): number {
  return 1 - (1 - progress) ** 3;
}

export function scrollToByRaf(
  element: HTMLElement,
  targetScrollTop: number,
  options?: ScrollToByRafOptions
): Promise<void> {
  const duration = Math.max(options?.duration ?? 300, 0);
  const easing = options?.easing ?? easeOutCubic;
  const maxScrollTop = Math.max(element.scrollHeight - element.clientHeight, 0);
  const startScrollTop = element.scrollTop;
  const nextScrollTop = clamp(targetScrollTop, 0, maxScrollTop);

  if (duration === 0 || Math.abs(nextScrollTop - startScrollTop) <= 0.5) {
    element.scrollTop = nextScrollTop;
    return Promise.resolve();
  }

  return new Promise<void>((resolve) => {
    const startTime = performance.now();

    const step = (timestamp: number): void => {
      const elapsed = timestamp - startTime;
      const progress = clamp(elapsed / duration, 0, 1);
      const easedProgress = easing(progress);
      element.scrollTop = startScrollTop + (nextScrollTop - startScrollTop) * easedProgress;

      if (progress >= 1) {
        element.scrollTop = nextScrollTop;
        resolve();
        return;
      }

      window.requestAnimationFrame(step);
    };

    window.requestAnimationFrame(step);
  });
}
