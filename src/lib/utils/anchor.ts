import type { ScrollAlignment, VirtualKey } from '../types';
import { getScrollTopForIndex, type MeasurementSnapshot } from './range';
import { waitFrame } from './frame';

export const MAX_ANCHOR_CORRECTION_FRAMES = 8;
export const ANCHOR_POSITION_EPSILON = 0.5;
export const ANCHOR_CORRECTION_DELAY_FRAMES = 3;
export const ANCHOR_SEARCH_DELAY_FRAMES = 1;
export const SCROLL_DIRECTION_EPSILON = 0.5;
// 连续多次滚动位置都没有变化，说明已经触边或当前策略无法再推进，继续尝试只会空转。
export const MAX_ANCHOR_SEARCH_STALL_COUNT = 2;

export type ScrollDirection = 'up' | 'down' | 'none';

export interface CorrectAnchorScrollPositionOptions {
  container: HTMLElement;
  targetKey: VirtualKey;
  align: ScrollAlignment;
  scrollDirection: ScrollDirection;
  correctionStep: number;
}

export function getScrollDirection(
  previousScrollTop: number,
  currentScrollTop: number,
  epsilon: number = SCROLL_DIRECTION_EPSILON
): ScrollDirection {
  const delta = currentScrollTop - previousScrollTop;

  if (Math.abs(delta) <= epsilon) {
    return 'none';
  }

  return delta > 0 ? 'down' : 'up';
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function getNextSearchScrollTop(
  container: HTMLElement,
  scrollDirection: ScrollDirection,
  correctionStep: number
): number {
  const maxScrollTop = Math.max(container.scrollHeight - container.clientHeight, 0);
  const nextScrollTop =
    scrollDirection === 'up'
      ? container.scrollTop - correctionStep
      : container.scrollTop + correctionStep;

  return clamp(nextScrollTop, 0, maxScrollTop);
}

// 目标节点还没进入 DOM 时，先按方向分步推进滚动，直到目标出现或确认已经无法继续推进。
async function findTargetNodeByDirectionalScroll(
  container: HTMLElement,
  targetKey: VirtualKey,
  scrollDirection: ScrollDirection,
  correctionStep: number
): Promise<HTMLElement | null> {
  if (scrollDirection === 'none') {
    return findRenderedItemNode(container, targetKey);
  }

  let stalledCount = 0;
  let previousScrollTop = container.scrollTop;

  while (true) {
    const targetNode = findRenderedItemNode(container, targetKey);
    if (targetNode !== null) {
      return targetNode;
    }

    const nextScrollTop = getNextSearchScrollTop(container, scrollDirection, correctionStep);
    // 已经到达可滚动边界时直接结束，避免在顶部或底部死循环。
    if (Math.abs(nextScrollTop - container.scrollTop) <= ANCHOR_POSITION_EPSILON) {
      return null;
    }

    container.scrollTo({
      top: nextScrollTop
    });

    // 找节点阶段优先保证推进速度，只等待一帧让虚拟列表完成下一轮渲染。
    await waitFrame(ANCHOR_SEARCH_DELAY_FRAMES);

    const currentScrollTop = container.scrollTop;
    if (Math.abs(currentScrollTop - previousScrollTop) <= ANCHOR_POSITION_EPSILON) {
      stalledCount += 1;
    } else {
      stalledCount = 0;
    }

    // 浏览器侧 scrollTop 连续没有推进，说明继续查找已经没有意义。
    if (stalledCount >= MAX_ANCHOR_SEARCH_STALL_COUNT) {
      return null;
    }

    previousScrollTop = currentScrollTop;
  }
}

export function findRenderedItemNode(container: HTMLElement, targetKey: VirtualKey): HTMLElement | null {
  const targetKeyText = String(targetKey);
  const nodes = container.querySelectorAll<HTMLElement>('[data-vsl-key]');

  for (const node of nodes) {
    if (node.dataset.vslKey === targetKeyText) {
      return node;
    }
  }

  return null;
}

export function getAnchorDeltaFromDom(
  container: HTMLElement,
  targetNode: HTMLElement,
  align: ScrollAlignment
): number {
  const containerRect = container.getBoundingClientRect();
  const targetRect = targetNode.getBoundingClientRect();
  const targetCenterY = targetRect.top + targetRect.height / 2;
  const containerCenterY = containerRect.top + containerRect.height / 2;

  if (align === 'start') {
    return targetRect.top - containerRect.top;
  }

  if (align === 'center') {
    return targetCenterY - containerCenterY;
  }

  if (align === 'end') {
    return targetRect.bottom - containerRect.bottom;
  }

  if (targetRect.top < containerRect.top) {
    return targetRect.top - containerRect.top;
  }

  if (targetRect.bottom > containerRect.bottom) {
    return targetRect.bottom - containerRect.bottom;
  }

  return 0;
}

export function isAnchorPositionReached<TItem>(
  snapshot: MeasurementSnapshot<TItem>,
  viewportHeight: number,
  currentScrollTop: number,
  targetIndex: number,
  align: ScrollAlignment
): boolean {
  const targetScrollTop = getScrollTopForIndex(snapshot, viewportHeight, targetIndex, align);
  return Math.abs(currentScrollTop - targetScrollTop) <= ANCHOR_POSITION_EPSILON;
}

export async function correctAnchorScrollPosition(
  options: CorrectAnchorScrollPositionOptions
): Promise<void> {
  const { container, targetKey, align, scrollDirection, correctionStep } = options;

  // 第一阶段只负责把目标节点滚进已渲染区，没找到时不做位置精修。
  const targetNode = await findTargetNodeByDirectionalScroll(
    container,
    targetKey,
    scrollDirection,
    correctionStep
  );

  if (targetNode === null) {
    return;
  }

  for (let attempt = 0; attempt < MAX_ANCHOR_CORRECTION_FRAMES; attempt += 1) {
    // 目标节点可能会因为再次滚动而被回收，所以每轮都重新查询一次真实节点。
    const currentTargetNode = findRenderedItemNode(container, targetKey);
    if (currentTargetNode === null) {
      return;
    }

    const anchorDelta = getAnchorDeltaFromDom(container, currentTargetNode, align);
    // DOM 位置已经命中目标时立即停止，避免继续微调造成抖动。
    if (Math.abs(anchorDelta) <= ANCHOR_POSITION_EPSILON) {
      return;
    }

    container.scrollTo({
      top: container.scrollTop + anchorDelta
    });

    // 再等几帧，让浏览器完成滚动和下一轮虚拟渲染后再判断是否需要继续修正。
    await waitFrame(ANCHOR_CORRECTION_DELAY_FRAMES);
  }
}
