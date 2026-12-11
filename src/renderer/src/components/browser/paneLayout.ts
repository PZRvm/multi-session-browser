import type { SplitNode, SplitPane, SplitPreset } from '../../../../shared/splitLayout'
import { isTopRow, leafCount, leavesInOrder } from '../../../../shared/splitLayout'

// 分栏布局树的渲染层取数辅助（B3 渲染层分栏骨架）：shared/splitLayout 只出纯函数，
// 本模块在其上封装「组件读快照」的常用问法——某窗格的激活 Tab、顶排/左上/右上窗格
// 判定。全部为纯函数，layout 镜像由调用方（zustand selector / SplitView）传入，
// 这里不触碰 store。

/** 找到 paneId 指到的叶；树里没有该窗格（含空串占位叶）返回 null。 */
export function paneLeaf(tree: SplitNode, paneId: string): SplitPane | null {
  if (paneId === '') return null
  const found = leavesInOrder(tree).find((leaf) => leaf.paneId === paneId)
  return found ?? null
}

/** 窗格的激活 Tab id（快照 layout 叶的 activeTabId）：渲染层每窗格标签栏高亮与
 *  工具栏取数的唯一来源（B2 契约）；叶缺该字段或窗格不存在时返回 null。 */
export function paneActiveTabId(tree: SplitNode, paneId: string): string | null {
  const leaf = paneLeaf(tree, paneId)
  if (!leaf) return null
  return leaf.activeTabId ?? null
}

/** 阅读序（先左后右、先上后下）的窗格 id 列表。 */
export function paneIdsInReadingOrder(tree: SplitNode): string[] {
  return leavesInOrder(tree)
    .map((leaf) => leaf.paneId)
    .filter((paneId) => paneId !== '')
}

/** 顶排窗格 id 集合：从根到叶的路径上每个 vertical 分叉都走第一子才算顶排。 */
export function topRowPaneIds(tree: SplitNode): string[] {
  return paneIdsInReadingOrder(tree).filter((paneId) => {
    try {
      return isTopRow(tree, paneId)
    } catch {
      return false
    }
  })
}

/** 左上角窗格：阅读序第一个叶（任何布局下阅读序首叶都落在左上）。 */
export function topLeftPaneId(tree: SplitNode): string | null {
  return paneIdsInReadingOrder(tree)[0] ?? null
}

/** 最右上窗格：顶排窗格里阅读序最后的一个（独立窗「合并回主窗」按钮的落点语义，
 *  见分栏计划 Phase 2 渲染层节）。无顶排窗格（畸形树）返回 null。 */
export function topRightPaneId(tree: SplitNode): string | null {
  const topRow = topRowPaneIds(tree)
  return topRow.length > 0 ? (topRow[topRow.length - 1] ?? null) : null
}

/**
 * 布局树 → 预设枚举（分栏 B7，布局选择器「当前项打勾」的判定源）：按形状映射——
 * 单叶 → single；双叶按根分叉方向 → two-columns / two-rows；三叶 → three（预设闭集
 * 中唯一的三窗格形态，镜像三栏 vertical(leaf, horizontal) 等嵌套变体同样落在它）；
 * 四叶 → quad（同理闭集中唯一四窗格形态）。比例调整不改形状，嵌套 ratio 后的树仍按
 * 上述叶数+方向映射；叶数超出闭集或树形状非法（leafCount 抛错）兜底 single。
 */
export function derivePreset(tree: SplitNode): SplitPreset {
  let count: number
  try {
    count = leafCount(tree)
  } catch {
    return 'single'
  }
  if (count <= 1) return 'single'
  if (count === 2) {
    return tree.type === 'split' && tree.direction === 'vertical' ? 'two-rows' : 'two-columns'
  }
  if (count === 3) return 'three'
  if (count === 4) return 'quad'
  return 'single'
}
