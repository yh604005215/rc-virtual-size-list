# 虚拟滚动列表组件库

一个基于 `React + TypeScript + Vite + Vitest + pnpm` 构建的虚拟滚动组件库，面向生产场景，重点解决以下问题：

- 支持不定高列表
- 支持树形列表展开/收起
- 使用原生滚动容器作为真实滚动数据源，并提供同步的自定义滚动条 UI
- 提供完整的中文文档、示例与单元测试

## 特性介绍

### 1. 不定高虚拟列表

组件不会假设所有节点高度一致，而是通过 `ResizeObserver` 和首屏测量结果动态维护每一项的真实高度，再结合偏移量快照计算可视区间。

适用场景：

- 富文本卡片列表
- 高度受异步数据影响的消息流
- 展开后高度变化的业务卡片

### 2. 树形虚拟列表

`VirtualTreeList` 内置树形扁平化逻辑，仅渲染当前展开分支中的可见节点。这样可以在深层树结构下保持较低的渲染成本。

### 3. 原生滚动容器 + 自定义滚动条 UI

组件内部仍然以真实滚动容器的 `scrollTop` 作为唯一数据源，虚拟区间、滚动定位和边界裁剪都基于原生滚动位置计算。与此同时，组件会渲染一套同步的自定义滚动条，用于统一视觉风格并提供拖拽交互。

这样做的主要收益是：

- 滚动到底部时边界更稳定
- `scrollToIndex()` / `scrollToKey()` 与真实滚动位置更一致
- 降低内部受控滚动状态和真实 DOM 状态不一致带来的漂移问题
- 保留自定义滚动条在视觉和交互上的可扩展能力

## 安装与启动

```bash
pnpm install
pnpm dev
```

本地调试页默认通过 `Vite` 启动。

## 项目结构

```text
src/
  lib/
    components/    # 组件实现
    hooks/         # 内部 hooks
    utils/         # 工具方法与缓存实现
    styles/        # less 样式
demo/
  DemoApp.tsx      # 调试页面
```

## 快速开始

### 基础列表示例

```tsx
import { useMemo, useRef } from 'react';
import type { VirtualListRef } from '@local/virtual-size-list';
import { VirtualList } from '@local/virtual-size-list';
import '@local/virtual-size-list/styles.css';

interface ListItem {
  id: string;
  title: string;
  description: string;
}

export function BasicExample() {
  const listRef = useRef<VirtualListRef>(null);

  const items = useMemo<ListItem[]>(
    () =>
      Array.from({ length: 1000 }, (_, index) => ({
        id: `item-${index}`,
        title: `列表项 ${index + 1}`,
        description:
          index % 2 === 0
            ? '短文本'
            : '这是一个更长的说明文本，用于模拟不定高列表中高度不一致的常见业务场景。'
      })),
    []
  );

  return (
    <VirtualList<ListItem>
      estimatedItemHeight={64}
      height={560}
      itemKey={(item) => item.id}
      items={items}
      overscan={6}
      ref={listRef}
      renderItem={({ item }) => (
        <div style={{ padding: 16, borderBottom: '1px solid #e2e8f0' }}>
          <h3>{item.title}</h3>
          <p>{item.description}</p>
        </div>
      )}
    />
  );
}
```

### 树列表示例

```tsx
import { useMemo } from 'react';
import { VirtualTreeList } from '@local/virtual-size-list';

interface TreeNode {
  id: string;
  title: string;
  children?: TreeNode[];
}

export function TreeExample() {
  const items = useMemo<TreeNode[]>(
    () => [
      {
        id: 'root-1',
        title: '根节点 1',
        children: [
          { id: 'child-1', title: '子节点 1' },
          { id: 'child-2', title: '子节点 2' }
        ]
      },
      {
        id: 'root-2',
        title: '根节点 2'
      }
    ],
    []
  );

  return (
    <VirtualTreeList<TreeNode>
      defaultExpandedKeys={['root-1']}
      estimatedItemHeight={52}
      height={480}
      itemChildren={(item) => item.children}
      itemKey={(item) => item.id}
      items={items}
      renderItem={({ item, hasChildren, isExpanded, toggleExpand }) => (
        <div style={{ display: 'flex', gap: 8, padding: 12 }}>
          {hasChildren ? (
            <button onClick={toggleExpand} type="button">
              {isExpanded ? '收起' : '展开'}
            </button>
          ) : null}
          <span>{item.title}</span>
        </div>
      )}
    />
  );
}
```

### 通过 ref 控制滚动

```tsx
import { useRef } from 'react';
import type { VirtualListRef } from '@local/virtual-size-list';
import { VirtualTreeList } from '@local/virtual-size-list';

export function RefExample() {
  const listRef = useRef<VirtualListRef>(null);

  return (
    <>
      <button onClick={() => listRef.current?.scrollToKey('node-42', 'center')} type="button">
        滚动到目标节点
      </button>

      <VirtualTreeList
        ref={listRef}
        // 其他 props
      />
    </>
  );
}
```

## API 说明

### 导出总览

当前入口 `@local/virtual-size-list` 导出以下内容：

- 组件：`VirtualList`、`VirtualTreeList`
- 类型：`BaseVirtualListProps`、`ScrollAlignment`、`VirtualFlattenItem`、`VirtualItemContainerContext`
- 类型：`VirtualKey`、`VirtualListProps`、`VirtualListRef`、`VirtualListRenderContext`
- 类型：`VirtualRange`、`VirtualScrollChange`、`VirtualTreeListProps`

样式入口：

- `@local/virtual-size-list/styles.css`

### `VirtualList`

用于普通虚拟列表。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `items` | `readonly TItem[]` | - | 数据源 |
| `height` | `number` | - | 视口高度 |
| `width` | `number \| string` | `'100%'` | 组件宽度 |
| `className` | `string` | - | 根节点 class |
| `style` | `CSSProperties` | - | 根节点样式 |
| `itemClassName` | `string \| ((context) => string \| undefined)` | - | 列表项外层 class，支持按项动态返回 |
| `itemStyle` | `CSSProperties \| ((context) => CSSProperties \| undefined)` | - | 列表项外层样式，默认会带树缩进，可按项覆盖 |
| `itemIndent` | `number` | `20` | 树节点每层缩进像素值 |
| `estimatedItemHeight` | `number` | `56` | 预估高度，影响首屏计算精度 |
| `overscan` | `number` | `4` | 额外渲染缓冲项数，值越大越不容易在高速滚动时出现空白，但渲染成本也会提高 |
| `itemKey` | `(item: TItem) => VirtualKey` | - | 列表项唯一 key |
| `renderItem` | `(context) => ReactNode` | - | 列表项渲染函数 |
| `emptyContent` | `ReactNode` | `'暂无数据'` | 空态内容 |
| `onScrollChange` | `(change) => void` | - | 滚动信息回调 |
| `onVisibleRangeChange` | `(range) => void` | - | 可视区间变更回调 |

### `VirtualTreeList`

在 `VirtualList` 基础上新增树形能力。

| 属性 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `itemChildren` | `(item: TItem) => readonly TItem[] \| undefined` | - | 返回当前节点子节点 |
| `defaultExpandedKeys` | `readonly VirtualKey[]` | `[]` | 默认展开节点 |
| `expandedKeys` | `readonly VirtualKey[]` | - | 受控展开节点 |
| `onExpandedKeysChange` | `(keys: VirtualKey[]) => void` | - | 展开状态变化回调 |

补充说明：

- `VirtualList` 不支持树形数据，`renderItem` 中的 `toggleExpand` 在普通列表场景下会是一个空操作。
- `VirtualTreeList` 同时支持 `defaultExpandedKeys` 非受控模式和 `expandedKeys` + `onExpandedKeysChange` 受控模式。

### `renderItem` 回调上下文

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `item` | `TItem` | 当前数据项 |
| `index` | `number` | 扁平化后的索引 |
| `key` | `VirtualKey` | 当前节点 key |
| `depth` | `number` | 树节点深度 |
| `isExpanded` | `boolean` | 当前节点是否已展开 |
| `hasChildren` | `boolean` | 当前节点是否包含子节点 |
| `isVisible` | `boolean` | 当前节点是否位于当前渲染片段 |
| `style` | `CSSProperties` | 当前节点建议样式 |
| `toggleExpand` | `() => void` | 切换展开状态 |

补充说明：当前组件库中的 `VirtualKey` 固定为 `string`，不支持 `number` 类型 key。

### `itemClassName` / `itemStyle` 上下文

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `item` | `TItem` | 当前数据项 |
| `index` | `number` | 扁平化后的索引 |
| `key` | `VirtualKey` | 当前节点 key |
| `depth` | `number` | 树节点深度 |
| `isExpanded` | `boolean` | 当前节点是否已展开 |
| `hasChildren` | `boolean` | 当前节点是否包含子节点 |

### `VirtualListRef`

| 方法 | 类型 | 说明 |
| --- | --- | --- |
| `scrollToIndex` | `(index, align?) => void` | 按索引滚动 |
| `scrollToKey` | `(key, align?) => void` | 按 key 滚动 |
| `getVisibleRange` | `() => VirtualRange` | 获取当前可视区间 |
| `containerRef` | `RefObject<HTMLDivElement \| null>` | 视口 DOM 引用 |

### `VirtualScrollChange`

滚动回调 `onScrollChange` 的入参结构如下：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `scrollTop` | `number` | 当前真实滚动位置 |
| `viewportHeight` | `number` | 当前视口高度 |
| `totalHeight` | `number` | 当前测量快照下的总内容高度 |

### `VirtualRange`

可视区间相关回调和 ref 方法返回的结构如下：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `startIndex` | `number` | 当前渲染片段起始索引 |
| `endIndex` | `number` | 当前渲染片段结束索引 |
| `offsetTop` | `number` | 当前渲染片段距离画布顶部的偏移量 |
| `offsetBottom` | `number` | 当前渲染片段距离画布底部的剩余占位高度 |
| `totalHeight` | `number` | 当前测量快照下的总内容高度 |

## 设计取舍

### 为什么以原生 `scrollTop` 作为唯一事实来源

组件当前采用“原生滚动容器 + 自定义滚动条 UI”的组合方案：

- 真实滚动发生在原生容器上
- 虚拟区间计算读取真实容器 `scrollTop`
- 自定义滚动条只负责展示当前位置和接收拖拽输入

这样做的主要原因是，完全受控的滚动方案通常需要额外维护一套内部 `scrollTop` 状态，在边界场景下容易和真实 DOM 滚动位置出现偏差，直接影响到底部判定和滚动定位精度。

在不定高场景下，滚动稳定性的核心仍然是：

- 预估高度作为首屏占位
- 异步批量校正真实高度
- 用测量快照计算可视区间

补充说明：

- 自定义滚动条的职责是视觉统一和交互增强，不承担“限制滚动速度来避免白屏”的职责。
- 如果出现快速滚动白屏，应该优先从 `overscan`、预估高度精度、渲染成本和占位策略上优化，而不是改变原生滚动行为。

## 开发命令

```bash
pnpm dev
pnpm test
pnpm lint
pnpm build
pnpm check
```

## 测试说明

测试文件已按目录下沉到各自的 `test` 子目录，覆盖以下重点：

- 树形扁平化与展开逻辑
- 虚拟区间和滚动定位算法
- 受控/非受控展开行为
- 原生滚动与滚动定位行为

## 后续可扩展方向

- 支持横向虚拟滚动
- 支持吸顶分组
- 支持滚动到指定 key 时自动展开祖先链
- 支持更细粒度的测量缓存失效策略
