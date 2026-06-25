import { useCallback, useMemo, useRef, useState } from 'react';
import type { VirtualRange, VirtualScrollChange } from '../src/lib';
import type { VirtualListRef } from '../src/lib';
import { VirtualList, VirtualTreeList } from '../src/lib';
import { findIndexByKey } from '../src/lib/utils/list';
import { flattenTree } from '../src/lib/utils/tree';
import { BenchmarkPanel } from './BenchmarkPanel';
import type { DemoListItem, DemoTreeNode } from './mockData';
import {
  countTreeNodes,
  createDemoListData,
  createDemoTreeData,
  DEMO_FLAT_DEEP_TARGET_INDEX,
  DEMO_FLAT_START_TARGET_INDEX,
  DEMO_TREE_DEFAULT_EXPANDED_KEYS,
  DEMO_TREE_DEEP_TARGET_KEY,
  DEMO_TREE_START_TARGET_KEY
} from './mockData';
import './demo.less';

type DemoPageKey = 'flat' | 'tree';

export function DemoApp() {
  const treeRef = useRef<VirtualListRef>(null);
  const flatListRef = useRef<VirtualListRef>(null);
  const [activePage, setActivePage] = useState<DemoPageKey>('flat');
  const [treeExpandedKeys, setTreeExpandedKeys] = useState<string[]>(() => [...DEMO_TREE_DEFAULT_EXPANDED_KEYS]);
  const [treeVisibleRange, setTreeVisibleRange] = useState('0 - 0');
  const [treeScrollTop, setTreeScrollTop] = useState(0);
  const [listVisibleRange, setListVisibleRange] = useState('0 - 0');
  const [listScrollTop, setListScrollTop] = useState(0);
  const treeData = useMemo(() => createDemoTreeData(), []);
  const flatListData = useMemo(() => createDemoListData(), []);
  const totalTreeNodes = useMemo(() => countTreeNodes(treeData), [treeData]);
  const treeExpandedKeySet = useMemo(() => new Set<string>(treeExpandedKeys), [treeExpandedKeys]);
  const flatStartTargetKey = `list-${DEMO_FLAT_START_TARGET_INDEX}`;
  const flatDeepTargetKey = `list-${DEMO_FLAT_DEEP_TARGET_INDEX}`;
  const treeFlattenedItems = useMemo(
    () =>
      flattenTree({
        items: treeData,
        getKey: (item) => item.id,
        getChildren: (item) => item.children,
        expandedKeys: treeExpandedKeySet
      }),
    [treeData, treeExpandedKeySet]
  );
  const lastTreeVisibleKey = treeFlattenedItems[treeFlattenedItems.length - 1]?.key;
  const allTreeExpandedKeys = useMemo(() => {
    const expandedKeys: string[] = [];

    const walk = (nodes: readonly DemoTreeNode[]): void => {
      for (const node of nodes) {
        if (node.children === undefined || node.children.length === 0) {
          continue;
        }

        expandedKeys.push(node.id);
        walk(node.children);
      }
    };

    walk(treeData);
    return expandedKeys;
  }, [treeData]);
  const flatStartTarget = useMemo(
    () => ({
      align: 'start' as const,
      key: flatStartTargetKey,
      label: `start 跳到第 ${DEMO_FLAT_START_TARGET_INDEX + 1} 项`
    }),
    [flatStartTargetKey]
  );
  const flatCenterTarget = useMemo(
    () => ({
      align: 'center' as const,
      key: flatDeepTargetKey,
      label: `center 跳到第 ${DEMO_FLAT_DEEP_TARGET_INDEX + 1} 项`
    }),
    [flatDeepTargetKey]
  );
  const flatEndTarget = useMemo(
    () => ({
      align: 'end' as const,
      key: flatDeepTargetKey,
      label: `end 跳到第 ${DEMO_FLAT_DEEP_TARGET_INDEX + 1} 项`
    }),
    [flatDeepTargetKey]
  );
  const treeStartVisibleIndex = useMemo(
    () =>
      findIndexByKey({
        items: treeData,
        targetKey: DEMO_TREE_START_TARGET_KEY,
        getKey: (item) => item.id,
        getChildren: (item) => item.children,
        expandedKeys: treeExpandedKeySet
      }),
    [treeData, treeExpandedKeySet]
  );
  const treeDeepVisibleIndex = useMemo(
    () =>
      findIndexByKey({
        items: treeData,
        targetKey: DEMO_TREE_DEEP_TARGET_KEY,
        getKey: (item) => item.id,
        getChildren: (item) => item.children,
        expandedKeys: treeExpandedKeySet
      }),
    [treeData, treeExpandedKeySet]
  );
  const treeStartTarget = useMemo(
    () => ({
      align: 'start' as const,
      key: DEMO_TREE_START_TARGET_KEY,
      label: `start 跳到第 ${treeStartVisibleIndex + 1} 个可见节点`
    }),
    [treeStartVisibleIndex]
  );
  const treeCenterTarget = useMemo(
    () => ({
      align: 'center' as const,
      key: DEMO_TREE_DEEP_TARGET_KEY,
      label: `center 跳到第 ${treeDeepVisibleIndex + 1} 个可见节点`
    }),
    [treeDeepVisibleIndex]
  );
  const treeEndTarget = useMemo(
    () => ({
      align: 'end' as const,
      key: DEMO_TREE_DEEP_TARGET_KEY,
      label: `end 跳到第 ${treeDeepVisibleIndex + 1} 个可见节点`
    }),
    [treeDeepVisibleIndex]
  );
  const treeAnchorTargets = useMemo(
    () => [treeStartTarget, treeCenterTarget, treeEndTarget],
    [treeCenterTarget, treeEndTarget, treeStartTarget]
  );
  const flatAnchorTargets = useMemo(
    () => [flatStartTarget, flatCenterTarget, flatEndTarget],
    [flatCenterTarget, flatEndTarget, flatStartTarget]
  );

  const scrollFlatListToBottom = useCallback(() => {
    const lastItem = flatListData[flatListData.length - 1];
    if (lastItem === undefined) {
      return;
    }

    flatListRef.current?.scrollToKey(lastItem.id, 'end');
  }, [flatListData]);

  const scrollTreeToBottom = useCallback(() => {
    if (lastTreeVisibleKey === undefined) {
      return;
    }

    treeRef.current?.scrollToKey(lastTreeVisibleKey, 'end');
  }, [lastTreeVisibleKey]);

  const expandAllTreeNodes = useCallback(() => {
    setTreeExpandedKeys(allTreeExpandedKeys);
  }, [allTreeExpandedKeys]);

  const handleListScrollChange = useCallback((change: VirtualScrollChange) => {
    setListScrollTop(change.scrollTop);
  }, []);

  const handleListVisibleRangeChange = useCallback((range: VirtualRange) => {
    setListVisibleRange(`${range.startIndex} - ${range.endIndex}`);
  }, []);

  const handleTreeScrollChange = useCallback((change: VirtualScrollChange) => {
    setTreeScrollTop(change.scrollTop);
  }, []);

  const handleTreeVisibleRangeChange = useCallback((range: VirtualRange) => {
    setTreeVisibleRange(`${range.startIndex} - ${range.endIndex}`);
  }, []);

  const activePageMeta = useMemo(
    () =>
      activePage === 'flat'
        ? {
            key: 'flat' as const,
            title: '普通平铺虚拟列表',
            description: '用于观察 100000 条不定高卡片在平铺场景下的滚动、定位和高度测量稳定性。',
            countLabel: `${flatListData.length} 条数据`,
            summary: [
              `数据量：${flatListData.length}`,
              `当前滚动位置：${Math.round(listScrollTop)} px`,
              `可视区索引：${listVisibleRange}`
            ],
            controlTitle: '平铺列表观察',
            anchorTargets: flatAnchorTargets,
            benchmarkBottomTargetKey: flatListData[flatListData.length - 1]?.id,
            benchmarkVariantLabel: '平铺列表',
            anchorActions: [
              {
                key: flatStartTarget.key,
                label: flatStartTarget.label,
                onClick: () => flatListRef.current?.scrollToKey(flatStartTarget.key, 'start')
              },
              {
                key: flatCenterTarget.key,
                label: flatCenterTarget.label,
                onClick: () => flatListRef.current?.scrollToKey(flatCenterTarget.key, 'center')
              },
              {
                key: flatEndTarget.key,
                label: flatEndTarget.label,
                onClick: () => flatListRef.current?.scrollToKey(flatEndTarget.key, 'end')
              },
              {
                key: 'flat-bottom',
                label: '锚点到底部',
                onClick: scrollFlatListToBottom
              }
            ] as const,
            content: (
              <VirtualList<DemoListItem>
                estimatedItemHeight={84}
                height={720}
                itemKey={(item) => item.id}
                items={flatListData}
                overscan={8}
                ref={flatListRef}
                renderItem={({ item, index }) => (
                  <article className="demo-list-card">
                    <header className="demo-list-card__header">
                      <div>
                        <h3>{item.title}</h3>
                        <p>{item.category}</p>
                      </div>
                      <span className="demo-list-card__index">#{index + 1}</span>
                    </header>
                    <p className="demo-list-card__description">{item.description}</p>
                    <footer className="demo-list-card__tags">
                      {item.tags.map((tag) => (
                        <span key={tag}>{tag}</span>
                      ))}
                    </footer>
                  </article>
                )}
                width="100%"
                onScrollChange={handleListScrollChange}
                onVisibleRangeChange={handleListVisibleRangeChange}
              />
            )
          }
        : {
            key: 'tree' as const,
            title: '树形虚拟列表',
            description: '用于观察 100000+ 节点树在展开、收起、深层定位和高度测量下的稳定性。',
            countLabel: `${totalTreeNodes} 个节点`,
            summary: [
              `根节点数量：${treeData.length}`,
              `总节点数量：${totalTreeNodes}`,
              `当前滚动位置：${Math.round(treeScrollTop)} px`,
              `可视区索引：${treeVisibleRange}`
            ],
            controlTitle: '树列表观察',
            anchorTargets: treeAnchorTargets,
            benchmarkBottomTargetKey: lastTreeVisibleKey,
            benchmarkVariantLabel: '树形列表',
            anchorActions: [
              {
                key: 'tree-expand-all',
                label: '全部展开',
                onClick: expandAllTreeNodes
              },
              {
                key: treeStartTarget.key,
                label: treeStartTarget.label,
                onClick: () => treeRef.current?.scrollToKey(treeStartTarget.key, 'start')
              },
              {
                key: treeCenterTarget.key,
                label: treeCenterTarget.label,
                onClick: () => treeRef.current?.scrollToKey(treeCenterTarget.key, 'center')
              },
              {
                key: treeEndTarget.key,
                label: treeEndTarget.label,
                onClick: () => treeRef.current?.scrollToKey(treeEndTarget.key, 'end')
              },
              {
                key: 'tree-bottom',
                label: '锚点到底部',
                onClick: scrollTreeToBottom
              }
            ] as const,
            content: (
              <VirtualTreeList<DemoTreeNode>
                estimatedItemHeight={72}
                expandedKeys={treeExpandedKeys}
                height={720}
                itemChildren={(item) => item.children}
                itemKey={(item) => item.id}
                items={treeData}
                onExpandedKeysChange={setTreeExpandedKeys}
                overscan={8}
                ref={treeRef}
                renderItem={({ item, hasChildren, isExpanded, toggleExpand }) => (
                  <article className="demo-card">
                    <header className="demo-card__header">
                      <button
                        className={`demo-card__toggle${hasChildren ? '' : ' demo-card__toggle--hidden'}`}
                        onClick={toggleExpand}
                        type="button"
                      >
                        {isExpanded ? '-' : '+'}
                      </button>
                      <div>
                        <h3>{item.title}</h3>
                        <p>{item.description}</p>
                      </div>
                    </header>
                    {hasChildren ? (
                      <footer className="demo-card__footer">{isExpanded ? '当前已展开' : '当前已折叠'}</footer>
                    ) : null}
                  </article>
                )}
                width="100%"
                onScrollChange={handleTreeScrollChange}
                onVisibleRangeChange={handleTreeVisibleRangeChange}
              />
            )
          },
    [
      activePage,
      flatAnchorTargets,
      flatCenterTarget.key,
      flatCenterTarget.label,
      flatEndTarget.key,
      flatEndTarget.label,
      flatListData,
      flatStartTarget.key,
      flatStartTarget.label,
      handleListScrollChange,
      handleListVisibleRangeChange,
      handleTreeScrollChange,
      handleTreeVisibleRangeChange,
      lastTreeVisibleKey,
      listScrollTop,
      listVisibleRange,
      scrollFlatListToBottom,
      scrollTreeToBottom,
      totalTreeNodes,
      treeExpandedKeys,
      treeAnchorTargets,
      treeData,
      treeScrollTop,
      treeVisibleRange,
      treeCenterTarget.key,
      treeCenterTarget.label,
      treeEndTarget.key,
      treeEndTarget.label,
      expandAllTreeNodes,
      treeStartTarget.key,
      treeStartTarget.label
    ]
  );

  return (
    <div className="demo-page">
      <header className="demo-page-header">
        <div>
          <h1>虚拟滚动列表组件库 Demo</h1>
          <p>当前页面拆成三列：左侧看观察信息和锚点操作，中间看虚拟列表，右侧看性能基准测试。</p>
        </div>
        <nav className="demo-page-tabs" aria-label="demo 页面切换">
          <button
            className={activePage === 'flat' ? 'demo-page-tabs__button demo-page-tabs__button--active' : 'demo-page-tabs__button'}
            onClick={() => setActivePage('flat')}
            type="button"
          >
            平铺列表页
          </button>
          <button
            className={activePage === 'tree' ? 'demo-page-tabs__button demo-page-tabs__button--active' : 'demo-page-tabs__button'}
            onClick={() => setActivePage('tree')}
            type="button"
          >
            树列表页
          </button>
        </nav>
      </header>

      <main className="demo-layout">
        <section className="demo-side-column">
          <section className="demo-control-panel">
            <div className="demo-control-panel__header">
              <div>
                <h3>{activePageMeta.controlTitle}</h3>
                <p>这一列只放观察信息和手动定位入口，便于单独盯滚动位置、可视区和锚点行为。</p>
              </div>
            </div>

            <div className="demo-summary">
              {activePageMeta.summary.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </div>
          </section>

          <section className="demo-anchor-panel">
            <div className="demo-control-panel__header">
              <div>
                <h3>锚点操作</h3>
                <p>把 start / center / end / bottom 单独放一块，方便和中间虚拟列表联动观察。</p>
              </div>
            </div>

            <div className="demo-actions">
              {activePageMeta.anchorActions.map((action) => (
                <button key={action.key} onClick={action.onClick} type="button">
                  {action.label}
                </button>
              ))}
            </div>
          </section>
        </section>

        <section className="demo-stage__section">
          <header className="demo-stage__header">
            <div>
              <h2>{activePageMeta.title}</h2>
              <p>{activePageMeta.description}</p>
            </div>
            <span>{activePageMeta.countLabel}</span>
          </header>

          <div className="demo-component-stage">{activePageMeta.content}</div>
        </section>

        <section className="demo-benchmark-column">
        <BenchmarkPanel
          anchorTargets={activePageMeta.anchorTargets}
          bottomTargetKey={activePageMeta.benchmarkBottomTargetKey}
          listRef={activePage === 'flat' ? flatListRef : treeRef}
          variantLabel={activePageMeta.benchmarkVariantLabel}
        />
        </section>
      </main>
    </div>
  );
}
