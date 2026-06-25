import { useEffect, useRef, useState } from 'react';
import { useMemoizedFn } from './useMemoizedFn';
import { clamp } from '../utils/range';

export interface UseScrollControllerOptions {
  scrollSpeed: number;
  maxWheelStep: number;
  viewportHeight: number;
  totalHeight: number;
}

export interface ScrollControllerApi {
  scrollTop: number;
  setImmediateScrollTop: (nextScrollTop: number) => void;
  handleWheel: (event: React.WheelEvent<HTMLDivElement>) => void;
}

export function useScrollController(options: UseScrollControllerOptions): ScrollControllerApi {
  const { scrollSpeed, maxWheelStep, viewportHeight, totalHeight } = options;
  const [scrollTop, setScrollTop] = useState(0);
  // 最大可滚动距离始终由“内容总高 - 视口高”决定，内容不足一屏时固定为 0。
  const maxScrollTop = Math.max(totalHeight - viewportHeight, 0);
  // targetRef 表示“期望滚动到的位置”，它不一定等于当前 scrollTop。
  // 这样做的原因是：滚轮输入可以先不断累积目标值，再由动画逐步追上，
  // 从而把突发的大滚动量拆成多个小步，减少白屏和跳跃感。
  const targetRef = useRef(0);
  // frameRef 用来保证同一时刻只存在一个 requestAnimationFrame 循环，
  // 否则频繁滚轮输入会启动多个动画，造成滚动状态相互覆盖。
  const frameRef = useRef<number | null>(null);

  const animate = useMemoizedFn(() => {
    setScrollTop((current) => {
      // 当前帧只关心“当前位置距离目标位置还有多远”，
      // 后面的所有动画行为都围绕这个 distance 展开。
      const distance = targetRef.current - current;

      // 当距离已经足够小，就直接吸附到目标值并停止动画。
      // 这里的 0.5 是一个停止阈值，避免永远以极小步长逼近而不结束。
      if (Math.abs(distance) < 0.5) {
        frameRef.current = null;
        return targetRef.current;
      }

      // 只要还没到目标位置，就继续请求下一帧。
      // 这里使用“剩余距离的固定比例”逼近目标，
      // 本质上是一个非常轻量的缓动模型，而不是物理滚动模拟。
      frameRef.current = window.requestAnimationFrame(animate);
      return current + distance * 0.28;
    });
  });

  const schedule = useMemoizedFn(() => {
    // 如果动画已经在跑，就不要重复启动新的 raf 循环，
    // 否则多个循环会并发修改 scrollTop，导致抖动或不可预测行为。
    if (frameRef.current !== null) {
      return;
    }

    frameRef.current = window.requestAnimationFrame(animate);
  });

  const setImmediateScrollTop = useMemoizedFn((nextScrollTop: number) => {
    // 这个方法用于“立即跳转”，例如点击滚动条、scrollToIndex、scrollToKey。
    // 与滚轮缓动不同，这里会同步更新 targetRef 和 scrollTop，
    // 让视图立刻到达目标位置，而不是走缓动过程。
    targetRef.current = clamp(nextScrollTop, 0, maxScrollTop);
    setScrollTop(targetRef.current);
  });

  const handleWheel = useMemoizedFn((event: React.WheelEvent<HTMLDivElement>) => {
    // 阻止浏览器默认滚动，避免页面外层容器接管滚动链。
    event.preventDefault();
    // 阻止事件继续冒泡，避免最外层页面滚动条跟着一起滚动。
    event.stopPropagation();
    // 先根据 scrollSpeed 放大或缩小用户滚轮输入，再用 maxWheelStep 截断单次位移。
    // 这样可以限制“单帧目标位移”不要过大，给虚拟列表留出渲染追赶时间。
    const delta = clamp(event.deltaY * scrollSpeed, -maxWheelStep, maxWheelStep);
    // 注意这里累加的是 targetRef，而不是当前 scrollTop。
    // 这意味着连续滚轮输入不会打断滚动，只会不断推远“目标位置”。
    targetRef.current = clamp(targetRef.current + delta, 0, maxScrollTop);
    // 触发动画，让当前滚动位置向目标位置逼近。
    schedule();
  });

  useEffect(() => {
    // 当 totalHeight 或 viewportHeight 变化时，maxScrollTop 也会变化。
    // 这时必须把 targetRef 和当前 scrollTop 都重新裁剪到合法范围内，
    // 否则会出现“目标位置已经超出新边界”，导致滚动状态不一致。
    targetRef.current = clamp(targetRef.current, 0, maxScrollTop);
    setScrollTop((current) => clamp(current, 0, maxScrollTop));
  }, [maxScrollTop]);

  useEffect(
    () => () => {
      // 组件卸载时取消未完成的动画帧，避免卸载后继续 setState。
      if (frameRef.current !== null) {
        window.cancelAnimationFrame(frameRef.current);
      }
    },
    []
  );

  return {
    scrollTop,
    setImmediateScrollTop,
    handleWheel
  };
}
