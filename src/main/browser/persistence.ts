import { completeUpdateRestore } from '../updatePreparation'
// 会话持久化上报与恢复集（阶段 6 自 registry 抽出，复审 L7 定案）：写侧（快照 →
// 去抖落盘 pageTitle/lastUrl/tabs/activeTabIndex）与读侧（落盘恢复集 → manager 多开
// Tab）的唯一事实源，registry 只做生命周期编排。本模块不含 IPC；落盘读写一律经
// store.ts 的 loadSnapshot / mutateSnapshot，不自行组合。
// 阶段 10 起落盘为归并口径：恢复集 = 该会话全部作用域的归并视图（主窗 Tab 在先 +
// 独立窗按创建序并入，composePersistView 单一出口——recordSnapshot 去抖判据与
// flushReport 写盘同口径）；退出链先冲刷后封笔（sealed），关窗级联的收缩重算不再
// 抢写（时序语义见 registry.closeSession 与 index.ts 的 before-quit）。
// B9（2026-12-12）起分栏随恢复集落盘：恢复集增 split（主窗作用域布局树 + 焦点窗格，
// 取归并视图首项）与 tab paneId，指纹随 paneId/split 变化；applyRestore 落盘 split
// 有效时先 restoreLayout 重建主窗布局再逐条按落盘窗格建标签（schema v6，见 store.ts）。

import { WINDOW_ID_MAIN, type BrowserSnapshot, type BrowserTabState } from '../../shared/browser'
import {
  PAGE_TITLE_MAX,
  cloneSplit,
  cloneTabs,
  type SessionAnchorUpdate,
  type SessionsSnapshot,
  type StoredSession,
  type StoredSessionSplit,
  type StoredTab
} from '../../shared/sessions'
import { isValidSplitTreeShape, leavesInOrder } from '../../shared/splitLayout'
import { loadSnapshot, mutateSnapshot } from '../store'
import type { TabManager } from './manager'
import { isOpenableUrl } from './url'

/** 页面侧上报去抖（trailing）：导航与标题事件密集，写盘前先静默一段时间 */
const REPORT_DEBOUNCE_MS = 500
/** 落盘 URL 单条截断上限：合法 URL 可达数 KB，超长截断防写穿落盘（读取端白名单兜底） */
const LAST_URL_MAX = 2000

/** 会话的恢复集（落盘 tabs/activeTabIndex/split 的内存同构） */
export interface RestoreSet {
  tabs: StoredTab[]
  activeTabIndex: number
  /**
   * 落盘分栏（B9 分栏随恢复集落盘）：主窗作用域布局树 + 焦点窗格；null = 单窗格。
   * 与 tabs/activeTabIndex 同源同盘（flushReport 写侧 / preload 读侧 / sessions 克隆
   * 缓存三处同步），applyRestore 据此在主窗重建布局
   */
  split: StoredSessionSplit | null
}

export interface SessionPersistence {
  /**
   * 快照变化入口（ensureManager 的 onSnapshotChanged 接线转发，该会话任一作用域快照
   * 触发）：内部经 listSessionSnapshots 重算归并视图（主窗在先 + 独立窗创建序）作
   * 去抖判据并安排落盘。flushAll 封笔后 no-op
   */
  recordSnapshot(id: string): void
  /** 立即冲刷该会话待写的上报（closeSession 收尾活库用，关窗级联之前调用以捕获完整归并集） */
  flushNow(id: string): void
  /** 退出前冲刷全部待写的上报去抖并封笔（此后 recordSnapshot no-op；index.ts 的 before-quit 钩子）；返回全部在途写盘的汇合 promise——before-quit 优雅退出等它落定再放行（阶段 10 修复：撕出/导航后 500ms 内退出曾因异步写未落定即退进程而丢改动），无待写时立即 resolve */
  flushAll(): Promise<void>
  prepareUpdate(ids: string[]): Promise<void>
  resumeUpdate(ids: string[]): void
  /** 启动预读：读盘一次填充全部恢复集缓存（共享 in-flight promise，防重复读盘） */
  preload(): Promise<SessionsSnapshot | null>
  /** 把落盘快照中的恢复集并入缓存（补载径现读后调用） */
  ingest(snapshot: SessionsSnapshot): void
  /** 该会话的恢复集缓存（未命中返回 undefined） */
  getRestore(id: string): RestoreSet | undefined
  hasRestore(id: string): boolean
  /**
   * 按缓存的恢复集把 Tab 多开进 manager（主径与补载共用单一出口）：
   * - 恢复集缺失/空 → 建一个空白 Tab（hasLiveBlankTab 时复用既有空白 Tab，不再建）
   * - URL 逐条过 isOpenableUrl 白名单（落盘是跨信任边界输入），坏值跳过并如实告警；
   *   全坏回退空白 Tab 并告警（不伪造"已恢复"）
   * - 落盘 split 有效（B9）→ 先 restoreLayout 在主窗作用域重建布局，再逐条按落盘
   *   paneId 建标签（paneId 不在树中——独立窗标签等 → 追加到阅读序末叶；paneId 缺失
   *   → 落焦点窗格）；恢复前已存在的 Tab（补载径空白占位等）在恢复页建全后逐个关闭
   *   （落盘恢复集是权威，且占位窗格可能已随布局重建变为树外孤儿）。焦点窗格按落盘
   *   focusedPaneId 收口（钳制到树内，无效回退首叶）
   * - split 无效/缺失 → 走现状单窗格路径（零行为差异）
   * - hasLiveBlankTab（补载径，单窗格路径）：首个合法 URL 建立后删除空白占位，其余
   *   newTab（避免残留"新标签页 + 恢复页"双 Tab）；主径全部 newTab
   * - 激活位按跳过坏值后的有效长度钳制，末尾 switchTab 到位（分栏路径随后按落盘
   *   focusedPaneId 收口焦点）
   */
  applyRestore(manager: TabManager, id: string, hasLiveBlankTab: boolean): void
  /** destroySession：清全部条目（恢复集/上报判据/去抖定时器） */
  dropSession(id: string): void
  /** closeSession：冲刷待写（关窗级联之前——捕获完整归并集）+ 清上报判据/定时器；恢复集保留（落盘元数据仍存活）。返回写盘 promise——closeSession await 之，保证克隆读 restoreSets 缓存时写盘与缓存前移均已落定（审查 B：原 fire-and-forget 仅靠 kill 慢于写盘的时序事实） */
  settleSession(id: string): Promise<void>
}

export function createSessionPersistence(deps: {
  hasManager: (id: string) => boolean
  /**
   * 该会话全部作用域快照（registry 注入，主窗在先 + 独立窗登记表创建序）：归并视图的
   * 枚举 dep；manager 不存在返回 null——视图无从枚举，recordSnapshot/flushReport
   * 据此静默跳过（会话已销毁/关闭）
   */
  listSessionSnapshots: (id: string) => BrowserSnapshot[] | null
  /**
   * 落盘锚点推送回调（registry 透传 index.ts 注入，最终 send sessions:anchor-changed
   * 到主窗）：flushReport 写盘成功后以单会话锚点窄载荷触发，渲染层副标题据此即时
   * 刷新（issue 2026-12-10 会话行副标题页面标题不随导航刷新的修复）。可选——不注入
   * 即静默跳过（模块自身不含 IPC，推送出口由宿主装配）
   */
  onAnchorMutated?: (update: SessionAnchorUpdate) => void
}): SessionPersistence {
  /** 各会话恢复集缓存（preload/ingest 读盘填充 + 上报写盘时同步） */
  const restoreSets = new Map<string, RestoreSet>()
  /** 会话 → 最近一次写盘的 {url,title,tabsKey}，上报去抖的变化判据 */
  const reported = new Map<string, { url: string; title: string; tabsKey: string }>()
  const reportTimers = new Map<string, ReturnType<typeof setTimeout>>()
  /** 同 tick 合批去重集（recordSnapshot 热路径，见其注释） */
  const recordQueued = new Set<string>()
  /** 共享的读盘 promise（preload 复用同一 in-flight，防重复读盘） */
  let preloadPromise: Promise<SessionsSnapshot | null> | null = null
  /**
   * 封笔标志（阶段 10）：flushAll 冲刷全部待写后置位——退出链先冲刷（此刻独立窗全部
   * 存活，归并集完整）再关窗，关窗级联的收缩重算若再安排写盘会在去抖内抢写缩水列表；
   * 封笔后 recordSnapshot no-op。settleSession/dropSession 的显式生命周期路径不受影响
   */
  let sealed = false

  /**
   * 恢复集指纹（L6 定案 JSON 序列化）：列表内容 + 顺序 + 激活位 + 分栏布局任一变化
   * 即不同，无分隔符歧义。B9 起指纹随 paneId/split 变化（比例/布局/焦点窗格变化也
   * 触发落盘）
   */
  function tabsKeyOf(
    tabs: StoredTab[],
    activeTabIndex: number,
    split: StoredSessionSplit | null
  ): string {
    return JSON.stringify({ tabs, activeTabIndex, split })
  }

  /**
   * 主窗快照 → 落盘 split（B9）：空会话（sessionId null）或主窗布局形状非法
   *（零 Tab 空态的单空叶）或焦点窗格缺失 → null（单窗格）；有效则 cloneSplit 深拷贝
   *（cloneTree 剥叶上 activeTabId，落盘口径叶不带激活态）。主窗 = 归并视图首项
   *（composePersistView 已保证 layout/focusedPaneId 取自主窗作用域）
   */
  function splitOfSnapshot(snapshot: BrowserSnapshot): StoredSessionSplit | null {
    if (
      snapshot.sessionId === null ||
      !isValidSplitTreeShape(snapshot.layout) ||
      snapshot.focusedPaneId === null ||
      snapshot.focusedPaneId.length === 0
    ) {
      return null
    }
    return cloneSplit({ layout: snapshot.layout, focusedPaneId: snapshot.focusedPaneId })
  }

  /**
   * 从快照计算落盘恢复集（URL 逐条截断 + 窗格归属 + 激活位 + 分栏 + 指纹）：输入恒为
   * composePersistView 的归并合成视图（截断/指纹口径的单源，flushReport 写盘与
   * recordSnapshot 去抖判据两处共用）；激活位 findIndex -1 钳 0（归并视图空集的空态）
   */
  function restoreSetOf(snapshot: BrowserSnapshot): {
    tabs: StoredTab[]
    activeTabIndex: number
    split: StoredSessionSplit | null
    tabsKey: string
  } {
    const tabs = snapshot.tabs.map((item) => ({
      url: item.url.length > LAST_URL_MAX ? item.url.slice(0, LAST_URL_MAX) : item.url,
      paneId: item.paneId
    }))
    const activeTabIndex = Math.max(
      0,
      snapshot.tabs.findIndex((item) => item.id === snapshot.activeTabId)
    )
    const split = splitOfSnapshot(snapshot)
    return { tabs, activeTabIndex, split, tabsKey: tabsKeyOf(tabs, activeTabIndex, split) }
  }

  /**
   * 归并组合视图（阶段 10 落盘取值口径的单一出口）：tabs = 注入序拼接（registry 保证
   * 主窗在先、独立窗创建序在后）；激活位与 pageTitle/lastUrl 锚点取主窗（首项）作用域
   * 激活 Tab（与会话列表现势同源），主窗 0 Tab（Tab 全部拖出的合法态）回退归并首项
   * ——保住 lastUrl === tabs[activeTabIndex].url 不变式（L5）。返回合成快照复用
   * restoreSetOf 的 URL 截断与指纹口径；manager 不存在（会话已销毁/关闭）返回 null
   */
  function composePersistView(id: string): BrowserSnapshot | null {
    const snapshots = deps.listSessionSnapshots(id)
    if (!snapshots || snapshots.length === 0) return null
    const merged: BrowserTabState[] = []
    for (const snapshot of snapshots) merged.push(...snapshot.tabs)
    const main = snapshots[0]
    const anchor = main.tabs.find((tab) => tab.id === main.activeTabId) ?? merged[0] ?? null
    return {
      windowId: main.windowId,
      sessionId: main.sessionId,
      tabs: merged,
      activeTabId: anchor !== null ? anchor.id : null,
      devtoolsOpen: false,
      // 落盘视角不承载运行期全屏态（重启后无页面处于 HTML 全屏），恒 false
      htmlFullscreen: false,
      // 落盘视角承载主窗作用域布局（B9 真实落盘，替换 B2 的单空叶占位）：
      // layout/focusedPaneId 取归并视图首项（主窗）；独立窗布局不落盘，其标签恢复时
      // 按落盘 paneId 不在树中追加到阅读序末叶。主窗零 Tab 空态为单空叶（形状校验
      // 不过）→ splitOfSnapshot 置 null
      layout: main.layout,
      focusedPaneId: main.focusedPaneId
    }
  }

  /** 归并视图的 pageTitle/lastUrl 锚点（激活 Tab 的 url/title；空集返回空串）——判据与写盘同源取值 */
  function anchorOf(view: BrowserSnapshot): { url: string; title: string } {
    const tab = view.tabs.find((item) => item.id === view.activeTabId) ?? null
    return { url: tab?.url ?? '', title: tab ? tab.title : '' }
  }

  /** 落盘条目 → 缓存条目（cloneTabs/cloneSplit 新建对象，防缓存与落盘对象共享可变引用） */
  function toRestoreSet(item: StoredSession): RestoreSet {
    return {
      tabs: cloneTabs(item.tabs),
      activeTabIndex: item.activeTabIndex,
      split: item.split ? cloneSplit(item.split) : null
    }
  }

  /** 取 fire 时刻的最新归并视图写盘（去抖期内后续变化不必再各写一次）；返回写盘
   * promise（resolve 于磁盘落定或静默跳过）——before-quit 优雅退出须等它完成再放行 */
  function flushReport(id: string, strict = false): Promise<void> {
    const view = composePersistView(id)
    if (!view) return Promise.resolve() // 会话已销毁/关闭（manager 不在注册表），静默跳过
    const { url, title } = anchorOf(view)
    // 恢复集（URL 列表 + 窗格归属 + 激活位 + 分栏）随上报同盘——与 lastUrl 同源同截断
    //（restoreSetOf 单一出口），保证落盘后 lastUrl === tabs[activeTabIndex].url 恒成立
    const { tabs, activeTabIndex, split, tabsKey } = restoreSetOf(view)
    // 缓存的更新放在 mutateSnapshot resolve 之后——mutateSnapshot 是"先 fn 后 save"，
    // 缓存若在 fn 内前移，写盘失败（saveSnapshot reject）时判据已认为"已上报"而磁盘
    // 停留旧值（复审 F1）；后置到成功回调则失败路径不前移，下次快照仍判"有变化"会重试
    return mutateSnapshot((data) => {
      const target = data.sessions.find((item) => item.id === id)
      if (!target && strict) throw new Error(`更新前缺少会话 ${id}`)
      if (!target) return undefined // 会话已从落盘数据移除（删除竞态），静默跳过，缓存不前移
      target.pageTitle = title.length > PAGE_TITLE_MAX ? title.slice(0, PAGE_TITLE_MAX) : title
      target.lastUrl = url.length > LAST_URL_MAX ? url.slice(0, LAST_URL_MAX) : url
      target.tabs = tabs
      target.activeTabIndex = activeTabIndex
      // 分栏随恢复集落盘（B9）：主窗快照缺失或 sessionId null 已在 restoreSetOf 置 null
      target.split = split
      // 返回整条目标供成功回调组装锚点推送（undefined = 会话已移除的静默信号）
      return target
    }, strict)
      .then((saved: StoredSession | undefined) => {
        if (saved === undefined) return
        // L2 定案守卫：destroySession 已同步清缓存时不再回填（防死条目——id 含时间戳
        // 不复用，回填即永存）；closeSession 保留 restoreSets，经此分支拿到刚写盘的
        // 新值，下次激活恢复不回退
        if (!deps.hasManager(id) && !restoreSets.has(id)) return
        restoreSets.set(id, {
          tabs: cloneTabs(tabs),
          activeTabIndex,
          // cloneSplit 与落盘数据隔离（同 cloneTabs 的防共享可变引用口径）
          split: split !== null ? cloneSplit(split) : null
        })
        reported.set(id, { url, title, tabsKey })
        // 落盘成功即推锚点窄载荷（渲染层副标题即时刷新）；频率 = 实际变化频率
        //（recordSnapshot 判据把守，未变化不落盘不推送），收方零 resync
        deps.onAnchorMutated?.({ id, pageTitle: saved.pageTitle, lastUrl: saved.lastUrl })
      })
      .catch((error: unknown) => {
        if (strict) throw error
        console.warn(`[registry] 写会话 ${id} 的 pageTitle/lastUrl/tabs 失败:`, error)
      })
  }

  function scheduleReport(id: string): void {
    const pending = reportTimers.get(id)
    if (pending) clearTimeout(pending)
    reportTimers.set(
      id,
      setTimeout(() => {
        reportTimers.delete(id)
        flushReport(id)
      }, REPORT_DEBOUNCE_MS)
    )
  }

  function clearTimer(id: string): void {
    const pending = reportTimers.get(id)
    if (pending) {
      clearTimeout(pending)
      reportTimers.delete(id)
    }
  }

  return {
    recordSnapshot(id) {
      // 封笔后 no-op：flushAll 已冲刷全部待写，退出关窗级联的收缩重算不再安排任何写盘
      if (sealed) return
      // 同一事件循环 tick 内的多次快照事件合批为一次判据计算（热路径减负）：导航/
      // 加载事件常连发（状态+标题+favicon 同 tick 多次），每次全量重算归并视图
      // （逐窗 getSnapshot，含逐 Tab 同步 canGoBack/Forward）+ JSON 指纹代价高。
      // 合批后判据读到的是 flush 时点的最新状态（状态只增不回退，语义与逐事件
      // 计算等价——中间态本来就不安排写盘）
      if (recordQueued.has(id)) return
      recordQueued.add(id)
      queueMicrotask(() => {
        recordQueued.delete(id)
        if (sealed) return
        const view = composePersistView(id)
        if (!view) return
        const { url, title } = anchorOf(view)
        // 判据含恢复集指纹（restoreSetOf 同口径截断）：增删 Tab/调序/切激活位均触发落盘
        const { tabsKey } = restoreSetOf(view)
        const prev = reported.get(id)
        if (!prev || prev.url !== url || prev.title !== title || prev.tabsKey !== tabsKey) {
          scheduleReport(id)
        }
      })
    },

    flushNow(id) {
      clearTimer(id)
      void flushReport(id)
    },

    async flushAll() {
      const writes: Promise<void>[] = []
      for (const [id] of reportTimers) {
        clearTimer(id)
        writes.push(flushReport(id))
      }
      // 冲刷后封笔（语义见 sealed 声明处注释）：此后 recordSnapshot 不再安排任何写盘
      sealed = true
      await Promise.all(writes)
    },

    async prepareUpdate(ids) {
      // 先封笔以冻结归并口径；失败恢复时逐个重新上报最新视图，不丢准备期的变化。
      sealed = true
      for (const id of reportTimers.keys()) clearTimer(id)
      // mutateSnapshot 串行队列保证此前已触发的写入先落定，再写全部存活会话。
      const results = await Promise.allSettled(ids.map((id) => flushReport(id, true)))
      const failed = results.find((result) => result.status === 'rejected')
      if (failed?.status === 'rejected') throw failed.reason
    },

    resumeUpdate(ids) {
      sealed = false
      reported.clear()
      for (const id of ids) scheduleReport(id)
    },

    preload() {
      if (!preloadPromise) {
        preloadPromise = loadSnapshot()
          .then((snapshot) => {
            for (const item of snapshot.sessions) restoreSets.set(item.id, toRestoreSet(item))
            return snapshot
          })
          .catch((error: unknown) => {
            // loadSnapshot 坏数据自回退空快照、设计上不 reject；此处兜底 fs 层异常返回 null
            console.warn('[registry] 预读会话恢复集失败:', error)
            return null
          })
      }
      return preloadPromise
    },

    ingest(snapshot) {
      for (const item of snapshot.sessions) restoreSets.set(item.id, toRestoreSet(item))
    },

    getRestore(id) {
      return restoreSets.get(id)
    },

    hasRestore(id) {
      return restoreSets.has(id)
    },

    applyRestore(manager, id, hasLiveBlankTab) {
      completeUpdateRestore(() => {
        const restore = restoreSets.get(id)
        if (!restore || restore.tabs.length === 0) {
          // 空白兜底 = 用户语义起始页（PRD 3.8.2 修订）：新建/克隆会话首 Tab 与零恢复集
          // 会话的兜底 Tab 主页非空时加载主页、留空维持空白；恢复集非空的逐条恢复不经此口
          if (!hasLiveBlankTab) manager.newUserTab()
          return
        }
        const openable: StoredTab[] = []
        for (const tab of restore.tabs) {
          if (isOpenableUrl(tab.url)) openable.push(tab)
          else {
            console.warn(
              `[registry] 会话 ${id} 的恢复 URL "${tab.url.slice(0, 100)}" 未过白名单，已跳过`
            )
          }
        }
        if (openable.length === 0) {
          console.warn(`[registry] 会话 ${id} 的恢复集全部未过白名单，回退用户语义起始页`)
          if (!hasLiveBlankTab) manager.newUserTab()
          return
        }
        // 分栏恢复（B9）：落盘 split 有效**且布局重建成功**时走分栏路径（分栏审查
        // 低-9：消费 restoreLayout 返回值——拒绝时显式落入单窗格分支，不靠预检与
        // 内部钳制的巧合一致）
        const split = restore.split
        const splitUsable = split !== null && isValidSplitTreeShape(split.layout)
        const layoutRestored =
          splitUsable &&
          split !== null &&
          (manager.restoreLayout?.(WINDOW_ID_MAIN, split.layout, split.focusedPaneId) ?? false)
        if (layoutRestored && split !== null) {
          // 恢复前已存在的 Tab（补载径空白占位等）先登记：布局重建后其窗格可能已是
          // 树外孤儿（快照不再可见），按 id 关闭不受影响
          const preExistingIds = [...manager.getSnapshot(WINDOW_ID_MAIN).tabs.map((t) => t.id)]
          const leaves = leavesInOrder(manager.getSnapshot(WINDOW_ID_MAIN).layout)
          const paneIds = new Set(leaves.map((leaf) => leaf.paneId))
          const lastPaneId = leaves[leaves.length - 1]?.paneId
          for (const tab of openable) {
            if (tab.paneId !== undefined && paneIds.has(tab.paneId)) {
              // 落盘窗格归属有效：逐条落到原窗格末位
              manager.newTab(tab.url, WINDOW_ID_MAIN, tab.paneId)
            } else if (tab.paneId !== undefined && lastPaneId !== undefined) {
              // 落盘 paneId 不在树中（独立窗标签等）：追加到阅读序最后一个窗格
              manager.newTab(tab.url, WINDOW_ID_MAIN, lastPaneId)
            } else {
              // paneId 缺失（旧文件迁移）：落焦点窗格，与现状一致
              manager.newTab(tab.url, WINDOW_ID_MAIN)
            }
          }
          // 恢复页建全后逐个关闭占位（先建后删避开主窗"最后留一"规则）
          for (const tabId of preExistingIds) manager.closeTab(tabId, WINDOW_ID_MAIN)
          const targetIndex = Math.min(restore.activeTabIndex, openable.length - 1)
          // Tab id 由 manager 生成，按快照顺序取第 targetIndex 项再 switchTab（已激活时 no-op）；
          // 快照 tabs 平铺序 = 阅读序拼接，与落盘归并序（主窗阅读序在先）同构
          const snap = manager.getSnapshot(WINDOW_ID_MAIN)
          const target = snap.tabs[targetIndex]
          if (target && target.id !== snap.activeTabId) manager.switchTab(target.id)
          // 焦点窗格按落盘 focusedPaneId 收口（focusPane 对不在树中的窗格 no-op，
          // 无效回退首叶已由 restoreLayout 的钳制兜底）
          const focusTarget = leaves.some((leaf) => leaf.paneId === split.focusedPaneId)
            ? split.focusedPaneId
            : (leaves[0]?.paneId ?? null)
          if (focusTarget !== null) manager.focusPane(WINDOW_ID_MAIN, focusTarget)
          return
        }
        if (hasLiveBlankTab) {
          // newTab 同步把目标 URL 写入模型，不依赖真实导航完成才更新恢复集。
          // 先建恢复页再移除空白占位，避免“最后留一”规则阻止删除。
          const placeholder = manager.getSnapshot().activeTabId
          manager.newTab(openable[0].url)
          if (placeholder) manager.closeTab(placeholder)
          for (let i = 1; i < openable.length; i += 1) manager.newTab(openable[i].url)
        } else {
          for (const tab of openable) manager.newTab(tab.url)
        }
        const targetIndex = Math.min(restore.activeTabIndex, openable.length - 1)
        // Tab id 由 manager 生成，按快照顺序取第 targetIndex 项再 switchTab（已激活时 no-op）
        const snap = manager.getSnapshot()
        const target = snap.tabs[targetIndex]
        if (target && target.id !== snap.activeTabId) manager.switchTab(target.id)
      })
    },

    dropSession(id) {
      restoreSets.delete(id)
      reported.delete(id)
      clearTimer(id)
    },

    async settleSession(id): Promise<void> {
      // 与 destroySession 的分叉点：restoreSets 保留——该会话仍在落盘元数据里存活，
      // 下次激活须按恢复集重载（PRD 3.1.4 恢复语义）。closeSession（阶段 10）在关窗
      // 级联之前调用：此刻独立窗全部存活，flushReport 捕获完整归并集（克隆恢复集语义
      // = 关闭发起时刻的归并快照；随后的级联收缩因 manager 摘除而无法再写盘）
      reported.delete(id)
      clearTimer(id)
      await flushReport(id)
    }
  }
}
