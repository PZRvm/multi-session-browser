// 会话内分栏的布局纯函数：布局是一棵二叉树，叶是窗格，分叉是左右（horizontal）或上下（vertical）的切分。
// 本模块零依赖（不引 electron / node / react），主进程与渲染层共用；全部函数纯、不改入参，非法输入抛中文 Error。

/**
 * 分栏预设闭集（2026-12-12 规则收窄）：预设只在单窗格可用，'single'（单屏，无需操作）
 * 与 'three'（三栏，违反逐层交替方向）整体移除——树形状恒为「逐层交替方向、深度 ≤2、
 * 叶 ≤4」，旧落盘数据里的 three 形态（horizontal 根 + 右侧 vertical）天然满足交替，
 * 仍可渲染，只是 UI 不再提供该预设
 */
export type SplitPreset = 'two-columns' | 'two-rows' | 'quad'
export type DropZone = 'left' | 'right' | 'top' | 'bottom' | 'center'
export type SplitDirection = 'horizontal' | 'vertical' // horizontal=左右分栏，vertical=上下分栏

export interface SplitPane {
  type: 'pane'
  paneId: string // 空串 = 空槽位（预设切换后的占位，主进程再分配）
  /**
   * 该窗格激活 Tab id（2026-12-12 增）：纯函数产出不带此字段；主进程构建快照时
   * 按 activeByPane 填充（渲染层每窗格标签栏高亮/工具栏取数的唯一来源），叶在树中
   * 的归属窗格不变时随快照结构共享缓存
   */
  activeTabId?: string | null
}

export interface SplitFork {
  type: 'split'
  nodeId: string
  direction: SplitDirection
  ratio: number // 第一个子树占比，恒在 [SPLIT_RATIO_MIN, SPLIT_RATIO_MAX]
  children: [SplitNode, SplitNode]
}

export type SplitNode = SplitPane | SplitFork

export const SPLIT_MAX_PANES = 4
export const SPLIT_RATIO_MIN = 0.25
export const SPLIT_RATIO_MAX = 0.75

/** 阅读序（先左后右、先上后下）的叶列表。 */
export function leavesInOrder(tree: SplitNode): SplitPane[] {
  assertValidNode(tree)
  const leaves: SplitPane[] = []
  collectLeaves(tree, leaves)
  return leaves
}

/** 叶（窗格）数量。 */
export function leafCount(tree: SplitNode): number {
  assertValidNode(tree)
  return countLeaves(tree)
}

/**
 * 预设的骨架树，叶位都是空串占位，nodeId 按创建序编为 p1、p2…（一次调用内唯一）。
 * 2026-12-12 规则收窄：闭集只剩左右/上下/四宫格三种骨架（全部满足逐层交替方向），
 * single 与未知预设同样抛中文错。
 */
export function presetSkeleton(preset: SplitPreset): SplitFork {
  let seq = 0
  const leaf = (): SplitPane => ({ type: 'pane', paneId: '' })
  const fork = (
    direction: SplitDirection,
    ratio: number,
    first: SplitNode,
    second: SplitNode
  ): SplitFork => {
    seq += 1
    return { type: 'split', nodeId: `p${seq}`, direction, ratio, children: [first, second] }
  }
  switch (preset) {
    case 'two-columns':
      return fork('horizontal', 0.5, leaf(), leaf())
    case 'two-rows':
      return fork('vertical', 0.5, leaf(), leaf())
    case 'quad': {
      const left = fork('horizontal', 0.5, leaf(), leaf())
      const right = fork('horizontal', 0.5, leaf(), leaf())
      return fork('vertical', 0.5, left, right)
    }
    default:
      throw new Error(`未知分栏预设：${String(preset)}`)
  }
}

/**
 * 用预设骨架造树：paneIds 按阅读序填进叶，多余的不丢，作为 absorbedPaneIds 返回
 * （调用方语义：这些标签并入最后一个填上的叶）；不足的叶 paneId 置空串占位。
 * 2026-12-12 规则收窄：预设只在单窗格可用（调用方守卫），单叶出发 absorbed 恒为空。
 */
export function presetTree(
  preset: SplitPreset,
  paneIds: string[]
): { tree: SplitNode; absorbedPaneIds: string[] } {
  for (const id of paneIds) {
    assertId(id, '窗格 id')
  }
  const skeleton = presetSkeleton(preset)
  const leaves: SplitPane[] = []
  collectLeaves(skeleton, leaves)
  const filled = Math.min(leaves.length, paneIds.length)
  // 骨架是本调用新建的，就地填叶不触及任何入参。
  for (let i = 0; i < filled; i += 1) {
    leaves[i].paneId = paneIds[i]
  }
  return { tree: skeleton, absorbedPaneIds: paneIds.slice(filled) }
}

/**
 * 在 paneId 的叶位置原地换 fork，拆出新窗格：left/top 新叶在前，right/bottom 新叶在后，
 * 方向 left/right 取 horizontal、top/bottom 取 vertical，比例默认 0.5。
 * 叶数已达上限、落区是 center 或非法、找不到窗格都抛错。
 */
export function splitPane(
  tree: SplitNode,
  paneId: string,
  zone: DropZone,
  newPaneId: string,
  nodeId: string
): SplitNode {
  assertValidNode(tree)
  assertId(paneId, '窗格 id')
  assertId(newPaneId, '新窗格 id')
  assertId(nodeId, '分叉 id')
  if (zone !== 'left' && zone !== 'right' && zone !== 'top' && zone !== 'bottom') {
    if (zone === 'center') {
      throw new Error('center 落区表示移入该窗格，不拆分')
    }
    throw new Error(`落区非法：${String(zone)}`)
  }
  const direction: SplitDirection = zone === 'left' || zone === 'right' ? 'horizontal' : 'vertical'
  const path = findPanePath(tree, paneId, [])
  if (!path) {
    throw new Error(`找不到窗格：${paneId}`)
  }
  if (countLeaves(tree) >= SPLIT_MAX_PANES) {
    throw new Error(`窗格已达最多 ${SPLIT_MAX_PANES} 个，不能再拆分`)
  }
  const oldPane: SplitPane = { type: 'pane', paneId: path.leaf.paneId }
  const newPane: SplitPane = { type: 'pane', paneId: newPaneId }
  const replacement: SplitFork = {
    type: 'split',
    nodeId,
    direction,
    ratio: 0.5,
    children: zone === 'left' || zone === 'top' ? [newPane, oldPane] : [oldPane, newPane]
  }
  return rebuildAlongPath(path.steps, replacement)
}

/**
 * 移除窗格：先按相邻规则算 adjacentPaneId，再把该叶的父 fork 折叠成兄弟子树
 * （兄弟子树的内部结构与比例原样保留）。该叶是根（唯一窗格）或找不到时抛错。
 */
export function removePane(
  tree: SplitNode,
  paneId: string
): { tree: SplitNode; adjacentPaneId: string | null } {
  assertValidNode(tree)
  assertId(paneId, '窗格 id')
  const path = findPanePath(tree, paneId, [])
  if (!path) {
    throw new Error(`找不到窗格：${paneId}`)
  }
  if (path.steps.length === 0) {
    throw new Error('唯一窗格不能移除')
  }
  const adjacentPaneId = adjacentPane(tree, paneId)
  const step = path.steps[path.steps.length - 1]
  const survivor = step.branch === 0 ? step.node.children[1] : step.node.children[0]
  // 兄弟子树整体顶上，替换父 fork 本身的位置：路径去掉最后一步再重建
  // （重建时深拷贝，与原树隔离，兄弟子树内部结构与比例原样保留）。
  return { tree: rebuildAlongPath(path.steps.slice(0, -1), cloneNode(survivor)), adjacentPaneId }
}

/**
 * 相邻窗格：叶在父分叉的第一子 → 第二子树的第一个叶；第二子 → 第一子树的最后一个叶；
 * 到根没有父分叉 → null。空串占位叶不算命中，找不到的 paneId 也返回 null（不抛错）。
 */
export function adjacentPane(tree: SplitNode, paneId: string): string | null {
  assertValidNode(tree)
  assertId(paneId, '窗格 id')
  const path = findPanePath(tree, paneId, [])
  if (!path || path.steps.length === 0) {
    return null
  }
  const step = path.steps[path.steps.length - 1]
  const sibling = step.branch === 0 ? step.node.children[1] : step.node.children[0]
  const neighbor = step.branch === 0 ? firstLeaf(sibling) : lastLeaf(sibling)
  return neighbor.paneId !== '' ? neighbor.paneId : null
}

/** 把 nodeId 指到的分叉比例钳制到 [SPLIT_RATIO_MIN, SPLIT_RATIO_MAX] 后替换；找不到分叉抛错。 */
export function setRatio(tree: SplitNode, nodeId: string, ratio: number): SplitNode {
  assertValidNode(tree)
  assertId(nodeId, '分叉 id')
  if (typeof ratio !== 'number' || !Number.isFinite(ratio)) {
    throw new Error(`分界比例必须是有限数字：${String(ratio)}`)
  }
  const found = findForkPath(tree, nodeId, [])
  if (!found) {
    throw new Error(`找不到分叉：${nodeId}`)
  }
  const clamped = Math.min(Math.max(ratio, SPLIT_RATIO_MIN), SPLIT_RATIO_MAX)
  const replacement: SplitFork = {
    type: 'split',
    nodeId: found.fork.nodeId,
    direction: found.fork.direction,
    ratio: clamped,
    children: [cloneNode(found.fork.children[0]), cloneNode(found.fork.children[1])]
  }
  return rebuildAlongPath(found.steps, replacement)
}

/**
 * 窗格是否在顶排：从根到该叶的路径上，每个 vertical 分叉都走第一子才算顶排
 * （horizontal 分叉两侧都算）。找不到窗格抛错。
 */
export function isTopRow(tree: SplitNode, paneId: string): boolean {
  assertValidNode(tree)
  assertId(paneId, '窗格 id')
  const path = findPanePath(tree, paneId, [])
  if (!path) {
    throw new Error(`找不到窗格：${paneId}`)
  }
  return path.steps.every((step) => !(step.node.direction === 'vertical' && step.branch === 1))
}

/**
 * 贴底排判定（2026-12-28 分界线到底修复）：从根到叶路径上每个 vertical 分叉都走
 * 最后子——即窗格位于布局最底排，卡片需收 8px 底距（悬浮留白）而分界线贯穿到
 * 窗口底边。horizontal 分叉的左右子树都贯通到底，不影响判定；单叶无路径步骤
 * 恒 true（单窗格不走 .pane-grid，该值无消费方）。找不到窗格抛错（isTopRow 同款
 * 口径）。
 */
export function isBottomRow(tree: SplitNode, paneId: string): boolean {
  assertValidNode(tree)
  assertId(paneId, '窗格 id')
  const path = findPanePath(tree, paneId, [])
  if (!path) {
    throw new Error(`找不到窗格：${paneId}`)
  }
  return path.steps.every((step) => !(step.node.direction === 'vertical' && step.branch === 0))
}

/**
 * 窗格深度（2026-12-12 规则收窄）：从根到该叶途经的分叉数（根叶 = 0，一次拆分的
 * 子窗格 = 1）。深度 ≥2 等价于「已是 1/4」——第二层拆分不允许再拆。找不到窗格
 * 抛错（isTopRow 同款口径）。
 */
export function paneDepth(tree: SplitNode, paneId: string): number {
  assertValidNode(tree)
  assertId(paneId, '窗格 id')
  const path = findPanePath(tree, paneId, [])
  if (!path) {
    throw new Error(`找不到窗格：${paneId}`)
  }
  return path.steps.length
}

/**
 * 该窗格允许的拆分方向（2026-12-12 规则收窄，树的形状恒为「逐层交替方向、深度 ≤2、
 * 叶 ≤4」）：
 * - 叶数已达 SPLIT_MAX_PANES 或深度 ≥2 → []（不可再拆）；
 * - 深度 0（根叶，唯一窗格）→ ['horizontal', 'vertical']（单窗格任拆）；
 * - 深度 1 → 父分叉方向取垂直（horizontal 分叉的子只能上下拆 ['vertical']，
 *   vertical 分叉的子只能左右拆 ['horizontal']）。
 * 找不到窗格抛错。
 */
export function allowedSplitDirections(
  tree: SplitNode,
  paneId: string
): Array<'horizontal' | 'vertical'> {
  assertValidNode(tree)
  assertId(paneId, '窗格 id')
  const path = findPanePath(tree, paneId, [])
  if (!path) {
    throw new Error(`找不到窗格：${paneId}`)
  }
  if (countLeaves(tree) >= SPLIT_MAX_PANES) return []
  if (path.steps.length >= 2) return []
  if (path.steps.length === 0) return ['horizontal', 'vertical']
  const parent = path.steps[path.steps.length - 1].node
  return parent.direction === 'horizontal' ? ['vertical'] : ['horizontal']
}

/**
 * 该窗格允许的拖拽落区（2026-12-12 规则收窄）：allowedSplitDirections 的落区映射
 * ——horizontal → ['left','right']、vertical → ['top','bottom']；不可拆 → []
 * （拖拽裁决把四向一律按 center 移入处理，消费方 dragging.ts）。
 */
export function allowedDropZones(tree: SplitNode, paneId: string): DropZone[] {
  const directions = allowedSplitDirections(tree, paneId)
  const zones: DropZone[] = []
  for (const direction of directions) {
    if (direction === 'horizontal') {
      zones.push('left', 'right')
    } else {
      zones.push('top', 'bottom')
    }
  }
  return zones
}

/** 深拷贝布局树，与原树完全隔离。 */
export function cloneTree(tree: SplitNode): SplitNode {
  assertValidNode(tree)
  return cloneNode(tree)
}

/**
 * 落盘/跨边界输入的布局树形状校验（B9 分栏随恢复集落盘）。递归检查：
 * - pane 节点：type 为 'pane' 且 paneId 为非空字符串（activeTabId 等附加字段忽略）
 * - split 节点：type 为 'split'、nodeId 非空字符串、direction ∈ {horizontal, vertical}、
 *   ratio 为有限数字、children 恰为二
 * - 全局：叶数 ≤ SPLIT_MAX_PANES，paneId 全树唯一
 * 校验不过返回 false 不抛错——落盘恢复的坏数据走「丢布局、保标签」的告警回退，
 * 不走 assertValidNode 的抛错口径。与 assertValidNode 的分叉点：本函数按落盘口径
 * 收紧 paneId 为非空（assertValidNode 允许空串占位叶），两者用途不同勿混用。
 * 纯函数，不改入参。
 */
export function isValidSplitTreeShape(value: unknown): boolean {
  const seenPaneIds = new Set<string>()
  let leafCount = 0
  const visit = (node: unknown): boolean => {
    if (node === null || typeof node !== 'object' || Array.isArray(node)) return false
    const record = node as Record<string, unknown>
    if (record.type === 'pane') {
      leafCount += 1
      if (leafCount > SPLIT_MAX_PANES) return false
      if (typeof record.paneId !== 'string' || record.paneId.length === 0) return false
      if (seenPaneIds.has(record.paneId)) return false
      seenPaneIds.add(record.paneId)
      return true
    }
    if (record.type === 'split') {
      if (typeof record.nodeId !== 'string' || record.nodeId.length === 0) return false
      if (record.direction !== 'horizontal' && record.direction !== 'vertical') return false
      if (typeof record.ratio !== 'number' || !Number.isFinite(record.ratio)) return false
      if (!Array.isArray(record.children) || record.children.length !== 2) return false
      return visit(record.children[0]) && visit(record.children[1])
    }
    return false
  }
  return visit(value)
}

// ---- 以下为内部实现 ----

/** 从根到目标叶途经的分叉与所走分支（0 = 第一子即左/上，1 = 第二子即右/下）。 */
interface PathStep {
  node: SplitFork
  branch: 0 | 1
}

interface PanePath {
  leaf: SplitPane
  steps: PathStep[] // 叶本身是根时为空数组
}

/** 校验节点形状：跨语言调用、坏档恢复等畸形输入在这里统一抛错。 */
function assertValidNode(node: SplitNode): void {
  if (node === null || typeof node !== 'object') {
    throw new Error('布局树节点必须是对象')
  }
  if (node.type === 'pane') {
    if (typeof node.paneId !== 'string') {
      throw new Error('窗格节点的 paneId 必须是字符串')
    }
    return
  }
  if (node.type === 'split') {
    if (typeof node.nodeId !== 'string') {
      throw new Error('分叉节点的 nodeId 必须是字符串')
    }
    if (node.direction !== 'horizontal' && node.direction !== 'vertical') {
      throw new Error('分叉节点的 direction 非法')
    }
    if (typeof node.ratio !== 'number' || !Number.isFinite(node.ratio)) {
      throw new Error('分叉节点的 ratio 必须是有限数字')
    }
    if (!Array.isArray(node.children) || node.children.length !== 2) {
      throw new Error('分叉节点必须恰有两个子节点')
    }
    assertValidNode(node.children[0])
    assertValidNode(node.children[1])
    return
  }
  throw new Error(`布局树节点类型非法：${String((node as { type?: unknown }).type)}`)
}

/** id 类入参的类型护栏：TS 调用方天然是字符串，这里挡住跨语言调用传来的垃圾值。 */
function assertId(value: unknown, label: string): void {
  if (typeof value !== 'string') {
    throw new Error(`${label}必须是字符串`)
  }
}

function cloneNode(node: SplitNode): SplitNode {
  if (node.type === 'pane') {
    return { type: 'pane', paneId: node.paneId }
  }
  return {
    type: 'split',
    nodeId: node.nodeId,
    direction: node.direction,
    ratio: node.ratio,
    children: [cloneNode(node.children[0]), cloneNode(node.children[1])]
  }
}

function collectLeaves(node: SplitNode, out: SplitPane[]): void {
  if (node.type === 'pane') {
    out.push(node)
    return
  }
  collectLeaves(node.children[0], out)
  collectLeaves(node.children[1], out)
}

function countLeaves(node: SplitNode): number {
  return node.type === 'pane' ? 1 : countLeaves(node.children[0]) + countLeaves(node.children[1])
}

function findPanePath(node: SplitNode, paneId: string, steps: PathStep[]): PanePath | null {
  if (node.type === 'pane') {
    // 空串是占位槽位，不算可命中的窗格。
    return node.paneId !== '' && node.paneId === paneId ? { leaf: node, steps } : null
  }
  return (
    findPanePath(node.children[0], paneId, [...steps, { node, branch: 0 }]) ??
    findPanePath(node.children[1], paneId, [...steps, { node, branch: 1 }])
  )
}

function findForkPath(
  node: SplitNode,
  nodeId: string,
  steps: PathStep[]
): { fork: SplitFork; steps: PathStep[] } | null {
  if (node.type === 'pane') {
    return null
  }
  if (node.nodeId === nodeId) {
    return { fork: node, steps }
  }
  return (
    findForkPath(node.children[0], nodeId, [...steps, { node, branch: 0 }]) ??
    findForkPath(node.children[1], nodeId, [...steps, { node, branch: 1 }])
  )
}

function firstLeaf(node: SplitNode): SplitPane {
  return node.type === 'pane' ? node : firstLeaf(node.children[0])
}

function lastLeaf(node: SplitNode): SplitPane {
  return node.type === 'pane' ? node : lastLeaf(node.children[1])
}

/**
 * 沿路径重建树：每一步都按原样重建途经分叉，只把最后一步所走分支的子节点换成
 * replacement（即 replacement 落在最后一级分叉的子槽位上）；路径外子树深拷贝。
 * steps 为空说明目标就是根，直接返回 replacement。
 */
function rebuildAlongPath(steps: PathStep[], replacement: SplitNode): SplitNode {
  if (steps.length === 0) {
    return replacement
  }
  const build = (index: number): SplitNode => {
    const step = steps[index]
    const rebuilt = index === steps.length - 1 ? replacement : build(index + 1)
    const children: [SplitNode, SplitNode] =
      step.branch === 0
        ? [rebuilt, cloneNode(step.node.children[1])]
        : [cloneNode(step.node.children[0]), rebuilt]
    return {
      type: 'split',
      nodeId: step.node.nodeId,
      direction: step.node.direction,
      ratio: step.node.ratio,
      children
    }
  }
  return build(0)
}
