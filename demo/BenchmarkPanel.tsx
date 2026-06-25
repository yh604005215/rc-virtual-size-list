import { useState } from 'react';
import type { RefObject } from 'react';
import type { ScrollAlignment } from '../src/lib';
import type { VirtualListRef } from '../src/lib';

export interface BenchmarkAnchorTarget {
  align: ScrollAlignment;
  key: string;
  label: string;
}

interface BenchmarkPanelProps {
  anchorTargets: readonly BenchmarkAnchorTarget[];
  bottomTargetKey: string | undefined;
  listRef: RefObject<VirtualListRef | null>;
  variantLabel: string;
}

interface BenchmarkMetrics {
  averageStepMs: number;
  endRangeLabel: string;
  endScrollTop: number;
  maxStepMs: number;
  sampleCount: number;
  startScrollTop: number;
  targetLabel: string;
  totalDurationMs: number;
}

interface BenchmarkScenario {
  id: string;
  title: string;
  targetLabel: string;
}

type BenchmarkState = Record<string, BenchmarkMetrics | null>;

const SWEEP_SAMPLE_COUNT = 18;
const BOUNCE_SAMPLE_RATIOS = [0, 1, 0.2, 0.8, 0.4, 0.9, 0.1, 1, 0.5];
const SCROLL_SETTLE_MAX_FRAMES = 180;
const SCROLL_SETTLE_STABLE_FRAMES = 6;

const BENCHMARK_SCENARIOS: BenchmarkScenario[] = [
  {
    id: 'sweep',
    title: '顺序扫底',
    targetLabel: '按固定采样点从顶部扫到底部'
  },
  {
    id: 'bounce',
    title: '往返抖动',
    targetLabel: '反复切换顶部/中部/底部位置'
  },
  {
    id: 'anchor',
    title: '锚点压测',
    targetLabel: '顺序执行 start / center / end / bottom'
  }
];

function buildEmptyMetricsState(): BenchmarkState {
  return BENCHMARK_SCENARIOS.reduce<BenchmarkState>((result, scenario) => {
    result[scenario.id] = null;
    return result;
  }, {});
}

function formatMs(value: number): string {
  return `${value.toFixed(2)} ms`;
}

async function waitForNextFrame(): Promise<void> {
  await new Promise<void>((resolve) => {
    window.requestAnimationFrame(() => resolve());
  });
}

async function waitForFrames(frameCount: number): Promise<void> {
  for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
    await waitForNextFrame();
  }
}

async function waitForScrollSettled(container: HTMLDivElement): Promise<void> {
  let stableFrameCount = 0;
  let previousScrollTop = container.scrollTop;

  for (let frameIndex = 0; frameIndex < SCROLL_SETTLE_MAX_FRAMES; frameIndex += 1) {
    await waitForNextFrame();

    const currentScrollTop = container.scrollTop;
    if (Math.abs(currentScrollTop - previousScrollTop) <= 0.5) {
      stableFrameCount += 1;
    } else {
      stableFrameCount = 0;
    }

    if (stableFrameCount >= SCROLL_SETTLE_STABLE_FRAMES) {
      return;
    }

    previousScrollTop = currentScrollTop;
  }
}

function getBenchmarkContext(listRef: RefObject<VirtualListRef | null>) {
  const instance = listRef.current;
  const container = instance?.containerRef.current;

  if (instance === null || instance === undefined || container === null || container === undefined) {
    return null;
  }

  return {
    container,
    instance
  };
}

function buildMetrics(
  targetLabel: string,
  stepDurations: number[],
  startScrollTop: number,
  endScrollTop: number,
  endRangeLabel: string
): BenchmarkMetrics {
  const totalDurationMs = stepDurations.reduce((total, current) => total + current, 0);

  return {
    averageStepMs: totalDurationMs / Math.max(stepDurations.length, 1),
    endRangeLabel,
    endScrollTop,
    maxStepMs: Math.max(...stepDurations, 0),
    sampleCount: stepDurations.length,
    startScrollTop,
    targetLabel,
    totalDurationMs
  };
}

async function runSequentialScrollBenchmark(
  targetLabel: string,
  listRef: RefObject<VirtualListRef | null>,
  ratios: readonly number[]
): Promise<BenchmarkMetrics | null> {
  const context = getBenchmarkContext(listRef);
  if (context === null) {
    return null;
  }

  const { container, instance } = context;
  const maxScrollTop = Math.max(container.scrollHeight - container.clientHeight, 0);
  const startScrollTop = container.scrollTop;
  const stepDurations: number[] = [];

  for (const ratio of ratios) {
    const stepStartTime = window.performance.now();
    container.scrollTop = Math.round(maxScrollTop * ratio);
    await waitForNextFrame();
    stepDurations.push(window.performance.now() - stepStartTime);
  }

  const endRange = instance.getVisibleRange();

  return buildMetrics(
    targetLabel,
    stepDurations,
    startScrollTop,
    container.scrollTop,
    `${endRange.startIndex} - ${endRange.endIndex}`
  );
}

async function runSweepBenchmark(
  targetLabel: string,
  listRef: RefObject<VirtualListRef | null>
): Promise<BenchmarkMetrics | null> {
  const ratios = Array.from(
    { length: SWEEP_SAMPLE_COUNT },
    (_, sampleIndex) => sampleIndex / (SWEEP_SAMPLE_COUNT - 1)
  );

  return runSequentialScrollBenchmark(targetLabel, listRef, ratios);
}

async function runBounceBenchmark(
  targetLabel: string,
  listRef: RefObject<VirtualListRef | null>
): Promise<BenchmarkMetrics | null> {
  return runSequentialScrollBenchmark(targetLabel, listRef, BOUNCE_SAMPLE_RATIOS);
}

async function runAnchorBenchmark(
  targetLabel: string,
  listRef: RefObject<VirtualListRef | null>,
  targets: readonly BenchmarkAnchorTarget[],
  bottomTargetKey?: string
): Promise<BenchmarkMetrics | null> {
  const context = getBenchmarkContext(listRef);
  if (context === null) {
    return null;
  }

  const { container, instance } = context;
  const startScrollTop = container.scrollTop;
  const stepDurations: number[] = [];
  const benchmarkTargets = [...targets];

  if (bottomTargetKey !== undefined) {
    benchmarkTargets.push({
      align: 'end',
      key: bottomTargetKey,
      label: 'end 锚点到底部'
    });
  }

  for (const target of benchmarkTargets) {
    if (target.key.length === 0) {
      continue;
    }

    container.scrollTop = 0;
    await waitForFrames(2);

    const stepStartTime = window.performance.now();
    instance.scrollToKey(target.key, target.align);
    await waitForScrollSettled(container);
    stepDurations.push(window.performance.now() - stepStartTime);
  }

  const endRange = instance.getVisibleRange();

  return buildMetrics(
    `${targetLabel}：${benchmarkTargets.map((target) => target.label).join(' / ')}`,
    stepDurations,
    startScrollTop,
    container.scrollTop,
    `${endRange.startIndex} - ${endRange.endIndex}`
  );
}

function renderMetricCard(title: string, metrics: BenchmarkMetrics | null, highlight = false) {
  return (
    <article className={`demo-benchmark__metric-card${highlight ? ' demo-benchmark__metric-card--highlight' : ''}`}>
      <h3>{title}</h3>
      {metrics === null ? (
        <span>尚未执行基准测试</span>
      ) : (
        <>
          <span>测试场景：{metrics.targetLabel}</span>
          <span>总耗时：{formatMs(metrics.totalDurationMs)}</span>
          <span>平均单步：{formatMs(metrics.averageStepMs)}</span>
          <span>最慢单步：{formatMs(metrics.maxStepMs)}</span>
          <span>采样次数：{metrics.sampleCount}</span>
          <span>
            滚动位移：{Math.round(metrics.startScrollTop)} px {'->'} {Math.round(metrics.endScrollTop)} px
          </span>
          <span>结束可视区：{metrics.endRangeLabel}</span>
        </>
      )}
    </article>
  );
}

export function BenchmarkPanel(props: BenchmarkPanelProps) {
  const { anchorTargets, bottomTargetKey, listRef, variantLabel } = props;
  const [isRunning, setIsRunning] = useState(false);
  const [lastRunLabel, setLastRunLabel] = useState('尚未执行');
  const [metrics, setMetrics] = useState<BenchmarkState>(() => buildEmptyMetricsState());

  const getScenarioRunner = (scenarioId: string) => {
    switch (scenarioId) {
      case 'sweep':
        return () => runSweepBenchmark(`${variantLabel}顺序扫底`, listRef);
      case 'bounce':
        return () => runBounceBenchmark(`${variantLabel}往返抖动`, listRef);
      case 'anchor':
        return () => runAnchorBenchmark(`${variantLabel}锚点压测`, listRef, anchorTargets, bottomTargetKey);
      default:
        return null;
    }
  };

  const runSingleBenchmark = async (scenario: BenchmarkScenario) => {
    setIsRunning(true);
    setLastRunLabel(`${scenario.title} 进行中`);

    try {
      const runScenario = getScenarioRunner(scenario.id);
      const result = runScenario === null ? null : await runScenario();

      setMetrics((current) => ({
        ...current,
        [scenario.id]: result
      }));

      setLastRunLabel(result === null ? `${scenario.title} 失败：列表尚未挂载` : `${scenario.title} 已完成`);
    } finally {
      setIsRunning(false);
    }
  };

  const runAllBenchmarks = async () => {
    setIsRunning(true);
    setLastRunLabel('正在顺序执行全部基准测试');

    try {
      const nextMetrics = buildEmptyMetricsState();

      for (const scenario of BENCHMARK_SCENARIOS) {
        const runScenario = getScenarioRunner(scenario.id);
        const result = runScenario === null ? null : await runScenario();

        nextMetrics[scenario.id] = result;
        setMetrics({ ...nextMetrics });
        setLastRunLabel(result === null ? `${scenario.title} 失败：列表尚未挂载` : `${scenario.title} 已完成`);
      }

      setLastRunLabel('全部基准测试已完成');
    } finally {
      setIsRunning(false);
    }
  };

  const handleBenchmarkError = (scenarioTitle: string, error: unknown) => {
    const errorMessage = error instanceof Error ? error.message : '未知错误';

    console.error(`${variantLabel}${scenarioTitle}执行失败`, error);
    setLastRunLabel(`${scenarioTitle} 失败：${errorMessage}`);
    setIsRunning(false);
  };

  const handleRunAllBenchmarks = () => {
    runAllBenchmarks().catch((error: unknown) => {
      handleBenchmarkError('全部基准测试', error);
    });
  };

  const handleRunSingleBenchmark = (scenario: BenchmarkScenario) => {
    runSingleBenchmark(scenario).catch((error: unknown) => {
      handleBenchmarkError(scenario.title, error);
    });
  };

  return (
    <section className="demo-benchmark">
      <header className="demo-benchmark__header">
        <div>
          <h2>性能基准测试</h2>
          <p>{variantLabel}页面只保留当前组件的三类基准场景，便于右侧盯性能数据、左侧盯真实滚动和锚点表现。</p>
        </div>
        <div className="demo-benchmark__actions">
          <button disabled={isRunning} onClick={handleRunAllBenchmarks} type="button">
            运行全部基准
          </button>
          {BENCHMARK_SCENARIOS.map((scenario) => (
            <button disabled={isRunning} key={scenario.id} onClick={() => handleRunSingleBenchmark(scenario)} type="button">
              {scenario.title}
            </button>
          ))}
        </div>
      </header>

      <div className="demo-benchmark__metrics">
        {BENCHMARK_SCENARIOS.map((scenario, index) =>
          renderMetricCard(scenario.title, metrics[scenario.id] ?? null, index === 0)
        )}
      </div>

      <div className="demo-benchmark__stage">
        <section className="demo-benchmark__list">
          <h3>当前状态</h3>
          <article className="demo-benchmark-card">
            <div className="demo-benchmark-card__header">
              <div>
                <h4>最近一次执行</h4>
                <p>{lastRunLabel}</p>
              </div>
              <span>{isRunning ? '运行中' : '空闲'}</span>
            </div>
            <p>顺序扫底默认使用 `18` 个采样点；锚点压测会顺序执行 `start / center / end / bottom` 并等待滚动稳定。</p>
          </article>
        </section>

        <section className="demo-benchmark__list">
          <h3>使用建议</h3>
          <article className="demo-benchmark-card">
            <div className="demo-benchmark-card__header">
              <div>
                <h4>观察方式</h4>
                <p>先看顺序扫底，再看往返抖动，最后重点看锚点压测，能更快定位是普通滚动还是定位修正导致的抖动。</p>
              </div>
              <span>建议</span>
            </div>
            <p>如果要对比不同实现，重点看最慢单步、结束可视区是否异常，以及锚点压测在靠近底部时是否明显变慢。</p>
          </article>
        </section>
      </div>
    </section>
  );
}
