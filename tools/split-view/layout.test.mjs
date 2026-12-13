/* eslint @typescript-eslint/explicit-function-return-type: off -- Node 布局纯函数测试 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { build } from 'esbuild'

const { outputFiles } = await build({
  stdin: {
    contents: `export * from './splitLayout'`,
    resolveDir: 'src/shared'
  },
  bundle: true,
  format: 'esm',
  write: false
})
const layout = await import(
  `data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`
)
const {
  SPLIT_MAX_PANES,
  SPLIT_RATIO_MIN,
  SPLIT_RATIO_MAX,
  leavesInOrder,
  leafCount,
  presetSkeleton,
  presetTree,
  splitPane,
  removePane,
  adjacentPane,
  setRatio,
  isTopRow,
  cloneTree,
  paneDepth,
  allowedSplitDirections,
  allowedDropZones,
  isValidSplitTreeShape
} = layout

const pane = (paneId) => ({ type: 'pane', paneId })
const fork = (nodeId, direction, ratio, first, second) => ({
  type: 'split',
  nodeId,
  direction,
  ratio,
  children: [first, second]
})
// 阅读序的叶 id 列表
const idsInOrder = (tree) => leavesInOrder(tree).map((leaf) => leaf.paneId)
// 先序的 fork id 列表（根 → 左子树 → 右子树）
const forkIds = (tree, acc = []) => {
  if (tree.type === 'split') {
    acc.push(tree.nodeId)
    forkIds(tree.children[0], acc)
    forkIds(tree.children[1], acc)
  }
  return acc
}
// 不含 fork nodeId 的形状串：断言树形与比例时不绑死骨架内部生成的 id
const shapeOf = (node) =>
  node.type === 'pane'
    ? `p(${node.paneId})`
    : `${node.direction}@${node.ratio}[${shapeOf(node.children[0])}|${shapeOf(node.children[1])}]`

test('导出齐全，常量与阅读序遍历正确', () => {
  for (const name of [
    'leavesInOrder',
    'leafCount',
    'presetSkeleton',
    'presetTree',
    'splitPane',
    'removePane',
    'adjacentPane',
    'setRatio',
    'isTopRow',
    'cloneTree',
    'paneDepth',
    'allowedSplitDirections',
    'allowedDropZones',
    'isValidSplitTreeShape'
  ]) {
    assert.equal(typeof layout[name], 'function', name)
  }
  assert.equal(SPLIT_MAX_PANES, 4)
  assert.equal(SPLIT_RATIO_MIN, 0.25)
  assert.equal(SPLIT_RATIO_MAX, 0.75)

  // 阅读序：先上后下、同一排内先左后右
  const quad = fork(
    'q1',
    'vertical',
    0.5,
    fork('q2', 'horizontal', 0.5, pane('a'), pane('b')),
    fork('q3', 'horizontal', 0.5, pane('c'), pane('d'))
  )
  assert.deepEqual(idsInOrder(quad), ['a', 'b', 'c', 'd'])
  assert.equal(leafCount(quad), 4)

  // 跨层嵌套：先整棵左子树深度优先，再右子树
  const nested = fork(
    'n1',
    'horizontal',
    0.5,
    fork('n2', 'vertical', 0.5, pane('a'), pane('b')),
    pane('c')
  )
  assert.deepEqual(idsInOrder(nested), ['a', 'b', 'c'])
  assert.equal(leafCount(nested), 3)

  assert.deepEqual(idsInOrder(pane('only')), ['only'])
  assert.equal(leafCount(pane('only')), 1)
})

test('presetSkeleton：三种骨架形状（逐层交替方向），single/three 与未知预设拒绝', () => {
  const columns = presetSkeleton('two-columns')
  assert.deepEqual(columns, {
    type: 'split',
    nodeId: columns.nodeId,
    direction: 'horizontal',
    ratio: 0.5,
    children: [pane(''), pane('')]
  })

  const rows = presetSkeleton('two-rows')
  assert.deepEqual(
    shapeOf(rows),
    shapeOf(fork('x', 'vertical', 0.5, pane(''), pane(''))),
    '上下应是纵切对半'
  )

  // 四宫格：纵切对半后两半各横切对半
  const quad = presetSkeleton('quad')
  assert.equal(quad.direction, 'vertical')
  assert.equal(quad.ratio, 0.5)
  for (const half of quad.children) {
    assert.equal(half.type, 'split')
    assert.equal(half.direction, 'horizontal')
    assert.equal(half.ratio, 0.5)
    assert.deepEqual(half.children, [pane(''), pane('')])
  }
  assert.equal(forkIds(quad).length, 3)

  // 叶位都是空串占位；nodeId 是 p 序号且一次调用内唯一
  for (const skeleton of [columns, rows, quad]) {
    for (const id of forkIds(skeleton)) {
      assert.match(id, /^p\d+$/)
    }
    assert.equal(new Set(forkIds(skeleton)).size, forkIds(skeleton).length)
  }

  // 2026-12-12 规则收窄：single 与 three 从预设闭集移除，运行期与未知预设同样拒绝
  assert.throws(() => presetSkeleton('single'), /未知分栏预设/)
  assert.throws(() => presetSkeleton('three'), /未知分栏预设/)
  assert.throws(() => presetSkeleton('nope'), /未知分栏预设/)

  // 两次调用不共享对象
  assert.notEqual(presetSkeleton('quad'), presetSkeleton('quad'))
})

test('presetTree：富余并入 absorbedPaneIds，不足置空串占位，single/three 拒绝', () => {
  // 富余：多余 id 不丢，按「并入最后一个填上的叶」的语义交还调用方
  const rich = presetTree('two-columns', ['a', 'b', 'c'])
  assert.deepEqual(idsInOrder(rich.tree), ['a', 'b'])
  assert.deepEqual(rich.absorbedPaneIds, ['c'])

  const quadRich = presetTree('quad', ['a', 'b', 'c', 'd', 'e'])
  assert.deepEqual(idsInOrder(quadRich.tree), ['a', 'b', 'c', 'd'])
  assert.deepEqual(quadRich.absorbedPaneIds, ['e'])

  // 恰好（四宫格满配）
  const exact = presetTree('quad', ['a', 'b', 'c', 'd'])
  assert.deepEqual(idsInOrder(exact.tree), ['a', 'b', 'c', 'd'])
  assert.deepEqual(exact.absorbedPaneIds, [])

  // 不足：空出的叶置空串占位
  const poor = presetTree('two-columns', ['a'])
  assert.deepEqual(idsInOrder(poor.tree), ['a', ''])
  assert.deepEqual(poor.absorbedPaneIds, [])

  const empty = presetTree('quad', [])
  assert.deepEqual(idsInOrder(empty.tree), ['', '', '', ''])
  assert.deepEqual(empty.absorbedPaneIds, [])

  // 2026-12-12 规则收窄：single 与 three 不在预设闭集，运行期按未知预设拒绝
  assert.throws(() => presetTree('single', ['a', 'b']), /未知分栏预设/)
  assert.throws(() => presetTree('three', ['a']), /未知分栏预设/)

  // 入参数组只读
  const input = ['a', 'b']
  presetTree('two-rows', input)
  assert.deepEqual(input, ['a', 'b'])
})

test('splitPane：四向拆分的方向、新叶位置与 0.5 比例', () => {
  const base = pane('a')
  assert.deepEqual(
    splitPane(base, 'a', 'right', 'b', 'n1'),
    fork('n1', 'horizontal', 0.5, pane('a'), pane('b'))
  )
  assert.deepEqual(
    splitPane(base, 'a', 'left', 'b', 'n1'),
    fork('n1', 'horizontal', 0.5, pane('b'), pane('a'))
  )
  assert.deepEqual(
    splitPane(base, 'a', 'top', 'b', 'n1'),
    fork('n1', 'vertical', 0.5, pane('b'), pane('a'))
  )
  assert.deepEqual(
    splitPane(base, 'a', 'bottom', 'b', 'n1'),
    fork('n1', 'vertical', 0.5, pane('a'), pane('b'))
  )

  // 嵌套：在子树里拆，外层结构、比例与 nodeId 原样保留
  const two = fork('n0', 'horizontal', 0.6, pane('a'), pane('b'))
  const nested = splitPane(two, 'b', 'bottom', 'c', 'n1')
  assert.deepEqual(
    nested,
    fork('n0', 'horizontal', 0.6, pane('a'), fork('n1', 'vertical', 0.5, pane('b'), pane('c')))
  )
  // 输入树不被改动
  assert.deepEqual(two, fork('n0', 'horizontal', 0.6, pane('a'), pane('b')))
})

test('splitPane：满 4 个、center、非法落区、找不到都拒绝', () => {
  const quad = presetTree('quad', ['a', 'b', 'c', 'd']).tree
  assert.throws(() => splitPane(quad, 'a', 'left', 'e', 'n9'), /最多/, '满 4 个不能再拆')
  // center 在叶数校验之前就拒绝
  assert.throws(() => splitPane(quad, 'a', 'center', 'e', 'n9'), /center/)
  assert.throws(() => splitPane(quad, 'a', 'diagonal', 'e', 'n9'), /落区非法/)

  const two = presetTree('two-columns', ['a', 'b']).tree
  assert.throws(() => splitPane(two, 'missing', 'top', 'e', 'n9'), /找不到窗格/)
  // 空串占位叶不可被命中，当作找不到
  assert.throws(() => splitPane(two, '', 'top', 'e', 'n9'), /找不到窗格/)
})

test('removePane：兄弟子树接上、内部比例保留、adjacentPaneId 正确', () => {
  const quad = presetTree('quad', ['a', 'b', 'c', 'd']).tree
  const [quadRootId, , quadRightId] = forkIds(quad)

  // 先把右半比例改成 0.4，验证移除后兄弟子树内部比例原样保留
  const tweaked = setRatio(quad, quadRightId, 0.4)
  const removedB = removePane(tweaked, 'b')
  assert.equal(removedB.adjacentPaneId, 'a', 'b 在左半第二子，相邻是左半第一子 a')
  assert.equal(
    shapeOf(removedB.tree),
    shapeOf(
      fork('x', 'vertical', 0.5, pane('a'), fork('x', 'horizontal', 0.4, pane('c'), pane('d')))
    )
  )
  assert.deepEqual(
    forkIds(removedB.tree),
    [quadRootId, quadRightId],
    '左半 fork 消失，根与右半保留'
  )
  assert.deepEqual(idsInOrder(removedB.tree), ['a', 'c', 'd'])

  // a 在左半第一子：相邻是右半第一个叶 b
  const removedA = removePane(quad, 'a')
  assert.equal(removedA.adjacentPaneId, 'b')
  assert.deepEqual(idsInOrder(removedA.tree), ['b', 'c', 'd'])

  // 嵌套三叶（横根 + 右侧纵切）：b 在右半 vertical 的第一子，相邻是 c；
  // 根 fork 的比例与 nodeId 保留
  const nested = fork(
    't0',
    'horizontal',
    0.6,
    pane('a'),
    fork('t1', 'vertical', 0.5, pane('b'), pane('c'))
  )
  const removedBInNested = removePane(nested, 'b')
  assert.equal(removedBInNested.adjacentPaneId, 'c')
  assert.equal(removedBInNested.tree.type, 'split')
  assert.equal(removedBInNested.tree.nodeId, 't0')
  assert.equal(removedBInNested.tree.ratio, 0.6)
  assert.deepEqual(idsInOrder(removedBInNested.tree), ['a', 'c'])

  // 逐个移除到只剩一叶，再移除被拒
  let current = presetTree('two-columns', ['p', 'q']).tree
  const step1 = removePane(current, 'q')
  assert.equal(step1.adjacentPaneId, 'p')
  assert.deepEqual(step1.tree, pane('p'))
  assert.throws(() => removePane(step1.tree, 'p'), /唯一窗格/)

  assert.throws(() => removePane(quad, 'missing'), /找不到窗格/)
  // 输入树不被改动
  assert.deepEqual(idsInOrder(quad), ['a', 'b', 'c', 'd'])
  assert.equal(leafCount(quad), 4)
})

test('setRatio：两端钳制、区间内原样、深层目标、非法输入拒绝', () => {
  const tree = fork(
    'n1',
    'horizontal',
    0.5,
    pane('a'),
    fork('n2', 'vertical', 0.5, pane('b'), pane('c'))
  )

  assert.equal(setRatio(tree, 'n1', 0.1).ratio, 0.25, '低于下限钳到 0.25')
  assert.equal(setRatio(tree, 'n1', 0.9).ratio, 0.75, '高于上限钳到 0.75')
  assert.equal(setRatio(tree, 'n1', 0.25).ratio, 0.25)
  assert.equal(setRatio(tree, 'n1', 0.75).ratio, 0.75)
  assert.equal(setRatio(tree, 'n1', 0.618).ratio, 0.618)

  // 目标分叉自身 nodeId、方向与子树原样
  const inRange = setRatio(tree, 'n1', 0.618)
  assert.equal(inRange.nodeId, 'n1')
  assert.equal(inRange.direction, 'horizontal')
  assert.deepEqual(inRange.children, [pane('a'), fork('n2', 'vertical', 0.5, pane('b'), pane('c'))])

  // 深层目标：只动 n2
  const deep = setRatio(tree, 'n2', 0.4)
  assert.deepEqual(
    deep,
    fork('n1', 'horizontal', 0.5, pane('a'), fork('n2', 'vertical', 0.4, pane('b'), pane('c')))
  )

  assert.throws(() => setRatio(tree, 'n1', Number.NaN), /有限数字/)
  assert.throws(() => setRatio(tree, 'n1', Number.NEGATIVE_INFINITY), /有限数字/)
  assert.throws(() => setRatio(tree, 'missing', 0.4), /找不到分叉/)

  // 输入树不被改动
  assert.deepEqual(
    tree,
    fork('n1', 'horizontal', 0.5, pane('a'), fork('n2', 'vertical', 0.5, pane('b'), pane('c')))
  )
})

test('isTopRow：vertical 走第一子才算顶排，horizontal 两侧都算', () => {
  const rows = presetTree('two-rows', ['t', 'b']).tree
  assert.equal(isTopRow(rows, 't'), true)
  assert.equal(isTopRow(rows, 'b'), false)

  // 嵌套三叶（横根 + 右侧纵切）：左叶顶排，右半两叶分属上、下
  const nested = fork(
    't0',
    'horizontal',
    0.6,
    pane('a'),
    fork('t1', 'vertical', 0.5, pane('b'), pane('c'))
  )
  assert.deepEqual(
    ['a', 'b', 'c'].map((id) => isTopRow(nested, id)),
    [true, true, false]
  )

  // quad 四叶 = 顶/顶/底/底：根是 vertical，走到第二子（右半）的叶都是底排；
  // 右半自身是 horizontal，两侧不影响顶排判定。
  const quad = presetTree('quad', ['a', 'b', 'c', 'd']).tree
  assert.deepEqual(
    ['a', 'b', 'c', 'd'].map((id) => isTopRow(quad, id)),
    [true, true, false, false]
  )

  // 单叶（根）没有任何 vertical 分叉途经，算顶排
  assert.equal(isTopRow(pane('only'), 'only'), true)

  assert.throws(() => isTopRow(rows, 'missing'), /找不到窗格/)
})

test('规则收窄矩阵（2026-12-12）：paneDepth / allowedSplitDirections / allowedDropZones', () => {
  // 根叶（唯一窗格）：深度 0，两向皆可拆，四向落区全开
  const root = pane('only')
  assert.equal(paneDepth(root, 'only'), 0)
  assert.deepEqual(allowedSplitDirections(root, 'only'), ['horizontal', 'vertical'])
  assert.deepEqual(allowedDropZones(root, 'only'), ['left', 'right', 'top', 'bottom'])

  // 深度 1 横分叉的子（左右分栏窗格）：只能上下拆，落区只留 top/bottom
  const columns = presetTree('two-columns', ['a', 'b']).tree
  for (const id of ['a', 'b']) {
    assert.equal(paneDepth(columns, id), 1)
    assert.deepEqual(allowedSplitDirections(columns, id), ['vertical'])
    assert.deepEqual(allowedDropZones(columns, id), ['top', 'bottom'])
  }

  // 深度 1 纵分叉的子（上下分栏窗格）：只能左右拆，落区只留 left/right
  const rows = presetTree('two-rows', ['a', 'b']).tree
  for (const id of ['a', 'b']) {
    assert.equal(paneDepth(rows, id), 1)
    assert.deepEqual(allowedSplitDirections(rows, id), ['horizontal'])
    assert.deepEqual(allowedDropZones(rows, id), ['left', 'right'])
  }

  // 深度 2（四宫格叶，等价「已是 1/4」）：不可再拆，落区空集
  const quad = presetTree('quad', ['a', 'b', 'c', 'd']).tree
  for (const id of ['a', 'b', 'c', 'd']) {
    assert.equal(paneDepth(quad, id), 2)
    assert.deepEqual(allowedSplitDirections(quad, id), [])
    assert.deepEqual(allowedDropZones(quad, id), [])
  }

  // 叶数 4 恒不可拆（即使某窗格深度只有 1）
  const fourLeaf = fork(
    'f1',
    'horizontal',
    0.5,
    pane('a'),
    fork('f2', 'vertical', 0.5, pane('b'), fork('f3', 'horizontal', 0.5, pane('c'), pane('d')))
  )
  assert.equal(leafCount(fourLeaf), SPLIT_MAX_PANES)
  assert.equal(paneDepth(fourLeaf, 'a'), 1)
  assert.deepEqual(allowedSplitDirections(fourLeaf, 'a'), [])
  assert.deepEqual(allowedDropZones(fourLeaf, 'a'), [])

  // 交替推进：单叶横拆出深度 1 子后，允许方向随之交替（横分叉子 → 上下拆）
  const afterSplit = splitPane(pane('a'), 'a', 'right', 'b', 'n1')
  assert.deepEqual(allowedSplitDirections(afterSplit, 'a'), ['vertical'])
  assert.deepEqual(allowedDropZones(afterSplit, 'a'), ['top', 'bottom'])

  // 找不到窗格：三个函数同口径抛错；paneId 非字符串同样拒绝
  for (const fn of [paneDepth, allowedSplitDirections, allowedDropZones]) {
    assert.throws(() => fn(root, 'missing'), /找不到窗格/)
    assert.throws(() => fn(root, ''), /找不到窗格/, '空串占位叶不可命中')
    assert.throws(() => fn(root, 42), /必须是字符串/)
  }

  // 旧 three 形态（横根 + 右侧纵切）仍合法可渲染：形状校验通过；左叶深度 1 按交替
  // 只可上下拆，右侧两叶深度 2 不可拆（UI 不再提供该预设，但落盘数据不拒绝）
  const legacyThree = fork(
    't0',
    'horizontal',
    1.2 / 2.2,
    pane('a'),
    fork('t1', 'vertical', 0.5, pane('b'), pane('c'))
  )
  assert.equal(isValidSplitTreeShape(legacyThree), true)
  assert.equal(leafCount(legacyThree), 3)
  assert.deepEqual(idsInOrder(legacyThree), ['a', 'b', 'c'])
  assert.deepEqual(allowedSplitDirections(legacyThree, 'a'), ['vertical'])
  assert.deepEqual(allowedSplitDirections(legacyThree, 'b'), [])
  assert.deepEqual(allowedSplitDirections(legacyThree, 'c'), [])
  assert.deepEqual(allowedDropZones(legacyThree, 'a'), ['top', 'bottom'])
  assert.deepEqual(allowedDropZones(legacyThree, 'b'), [])

  // 输入树不被改动
  const before = cloneTree(columns)
  allowedSplitDirections(columns, 'a')
  allowedDropZones(columns, 'a')
  paneDepth(columns, 'a')
  assert.deepEqual(columns, before)
})

test('adjacentPane：跨层嵌套取兄弟子树的边缘叶，占位不算命中', () => {
  const tree = fork(
    'n1',
    'horizontal',
    0.5,
    fork('n2', 'vertical', 0.5, pane('a'), pane('b')),
    pane('c')
  )
  assert.equal(adjacentPane(tree, 'a'), 'b', 'a 在 n2 第一子，相邻是 n2 第二子树首叶 b')
  assert.equal(adjacentPane(tree, 'b'), 'a', 'b 在 n2 第二子，相邻是 n2 第一子树末叶 a')
  assert.equal(adjacentPane(tree, 'c'), 'b', 'c 在 n1 第二子，相邻是第一子树（整个 n2）的末叶 b')

  // 根叶没有相邻；找不到返回 null（本函数不抛错）
  assert.equal(adjacentPane(pane('only'), 'only'), null)
  assert.equal(adjacentPane(tree, 'missing'), null)

  // 空串占位叶不算命中：两栏只填了一个时右侧是占位
  const withHole = presetTree('two-columns', ['a']).tree
  assert.equal(adjacentPane(withHole, 'a'), null)
  assert.equal(adjacentPane(withHole, ''), null)
})

test('cloneTree：深拷贝与原树隔离，各变换不改入参', () => {
  const tree = fork(
    'n1',
    'horizontal',
    0.6,
    pane('a'),
    fork('n2', 'vertical', 0.5, pane('b'), pane('c'))
  )
  const copy = cloneTree(tree)
  assert.deepEqual(copy, tree)
  assert.notEqual(copy, tree)
  assert.notEqual(copy.children, tree.children)
  assert.notEqual(copy.children[1], tree.children[1])
  assert.notEqual(copy.children[1].children[0], tree.children[1].children[0])

  // 改副本不影响原树
  copy.children[1].ratio = 0.3
  copy.children[1].children[0].paneId = 'mutated'
  assert.equal(tree.children[1].ratio, 0.5)
  assert.equal(tree.children[1].children[0].paneId, 'b')

  // splitPane / setRatio / removePane 都不触碰入参
  const before = cloneTree(tree)
  splitPane(tree, 'a', 'right', 'z', 'nx')
  setRatio(tree, 'n2', 0.75)
  removePane(tree, 'c')
  assert.deepEqual(tree, before)
})

test('畸形输入抛中文错误', () => {
  assert.throws(() => leavesInOrder(null), /布局树/)
  assert.throws(() => leafCount(undefined), /布局树/)
  assert.throws(() => leavesInOrder({ type: 'nope' }), /类型非法/)
  assert.throws(
    () =>
      cloneTree({
        type: 'split',
        nodeId: 'n',
        direction: 'horizontal',
        ratio: 0.5,
        children: [pane('a')]
      }),
    /两个子节点/
  )
  assert.throws(
    () =>
      leafCount({
        type: 'split',
        nodeId: 'n',
        direction: 'horizontal',
        ratio: Number.NaN,
        children: [pane('a'), pane('b')]
      }),
    /有限数字/
  )
})
