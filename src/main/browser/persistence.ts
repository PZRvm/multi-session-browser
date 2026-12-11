import { completeUpdateRestore } from '../updatePreparation'
// 会话持久化上报与恢复集（阶段 6 自 registry 抽出，复审 L7 定案）：写侧（快照 →
// 去抖落盘 pageTitle/lastUrl/tabs/activeTabIndex）与读侧（落盘恢复集 → manager 多开
// Tab）的唯一事实源，registry 只做生命周期编排。本模块不含 IPC；落盘读写一律经
// store.ts 的 loadSnapshot / mutateSnapshot，不自行组合。
// 阶段 10 起落盘为归并口径：恢复集 = 该会话全部作用域的归并视图（主窗 Tab 在先 +
// 独立窗按创建序并入，composePersistView 单一出口——recordSnapshot 去抖判据与
// flushReport 写盘同口径）；退出链先冲刷后封笔（sealed），关窗级联的收缩重算不再
// 抢写（时序语义见 registry.closeSession 与 index.ts 的 before-quit）。

import type { BrowserSnapshot, BrowserTabState } from '../../shared/browser'
import {
  PAGE_TITLE_MAX,
  cloneTabs,
  type SessionAnchorUpdate,
  type SessionsSnapshot,
  type StoredSession,
  type StoredTab
} from '../../shared/sessions'
import { loadSnapshot, mutateSnapshot } from '../store'
import type { TabManager } from './manager'
import { isOpenableUrl } from './url'

/** 页面侧上报去抖（trailing）：导航与标题事件密集，写盘前先静默一段时间 */
const REPORT_DEBOUNCE_MS = 500
/** 落盘 URL 单条截断上限：合法 URL 可达数 KB，超长截断防写穿落盘（读取端白名单兜底） */
const LAST_URL_MAX = 2000

/** 会话的恢复集（落盘 tabs/activeTabIndex 的内存同构） */
export interface RestoreSet {
  tabs: StoredTab[]
  activeTabIndex: number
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
   * - hasLiveBlankTab（补载径）：首个合法 URL 建立后删除空白占位，其余 newTab（避免残留
   *   "新标签页 + 恢复页"双 Tab）；主径全部 newTab
   * - 激活位按跳过坏值后的有效长度钳制，末尾 switchTab 到位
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

  /** 恢复集指纹（L6 定案 JSON 序列化）：列表内容 + 顺序 + 激活位任一变化即不同，无分隔符歧义 */
  function tabsKeyOf(tabs: StoredTab[], activeTabIndex: number): string {
    return JSON.stringify({ tabs, activeTabIndex })
  }

  /**
   * 从快照计算落盘恢复集（URL 逐条截断 + 激活位 + 指纹）：输入恒为 composePersistView
   * 的归并合成视图（截断/指纹口径的单源，flushReport 写盘与 recordSnapshot 去抖判据
   * 两处共用）；激活位 findIndex -1 钳 0（归并视图空集的空态）
   */
  function restoreSetOf(snapshot: BrowserSnapshot): {
    tabs: StoredTab[]
    activeTabIndex: number
    tabsKey: string
  } {
    const tabs = snapshot.tabs.map((item) => ({
      url: item.url.length > LAST_URL_MAX ? item.url.slice(0, LAST_URL_MAX) : item.url
    }))
    const activeTabIndex = Math.max(
      0,
      snapshot.tabs.findIndex((item) => item.id === snapshot.activeTabId)
    )
    return { tabs, activeTabIndex, tabsKey: tabsKeyOf(tabs, activeTabIndex) }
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
      // 合成快照不承载布局（分栏 2026-12-11）：单空叶占位，持久化只消费 tabs/锚点
      layout: { type: 'pane', paneId: '' },
      focusedPaneId: null
    }
  }

  /** 归并视图的 pageTitle/lastUrl 锚点（激活 Tab 的 url/title；空集返回空串）——判据与写盘同源取值 */
  function anchorOf(view: BrowserSnapshot): { url: string; title: string } {
    const tab = view.tabs.find((item) => item.id === view.activeTabId) ?? null
    return { url: tab?.url ?? '', title: tab ? tab.title : '' }
  }

  /** 落盘条目 → 缓存条目（cloneTabs 新建元素，防缓存与落盘对象共享可变引用） */
  function toRestoreSet(item: StoredSession): RestoreSet {
    return { tabs: cloneTabs(item.tabs), activeTabIndex: item.activeTabIndex }
  }

  /** 取 fire 时刻的最新归并视图写盘（去抖期内后续变化不必再各写一次）；返回写盘
   * promise（resolve 于磁盘落定或静默跳过）——before-quit 优雅退出须等它完成再放行 */
  function flushReport(id: string, strict = false): Promise<void> {
    const view = composePersistView(id)
    if (!view) return Promise.resolve() // 会话已销毁/关闭（manager 不在注册表），静默跳过
    const { url, title } = anchorOf(view)
    // 恢复集（URL 列表 + 激活位）随上报同盘——与 lastUrl 同源同截断（restoreSetOf
    // 单一出口），保证落盘后 lastUrl === tabs[activeTabIndex].url 恒成立
    const { tabs, activeTabIndex, tabsKey } = restoreSetOf(view)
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
      // 返回整条目标供成功回调组装锚点推送（undefined = 会话已移除的静默信号）
      return target
    }, strict)
      .then((saved: StoredSession | undefined) => {
        if (saved === undefined) return
        // L2 定案守卫：destroySession 已同步清缓存时不再回填（防死条目——id 含时间戳
        // 不复用，回填即永存）；closeSession 保留 restoreSets，经此分支拿到刚写盘的
        // 新值，下次激活恢复不回退
        if (!deps.hasManager(id) && !restoreSets.has(id)) return
        restoreSets.set(id, { tabs: cloneTabs(tabs), activeTabIndex })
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
        const valid: string[] = []
        for (const tab of restore.tabs) {
          if (isOpenableUrl(tab.url)) valid.push(tab.url)
          else {
            console.warn(
              `[registry] 会话 ${id} 的恢复 URL "${tab.url.slice(0, 100)}" 未过白名单，已跳过`
            )
          }
        }
        if (valid.length === 0) {
          console.warn(`[registry] 会话 ${id} 的恢复集全部未过白名单，回退用户语义起始页`)
          if (!hasLiveBlankTab) manager.newUserTab()
          return
        }
        if (hasLiveBlankTab) {
          // newTab 同步把目标 URL 写入模型，不依赖真实导航完成才更新恢复集。
          // 先建恢复页再移除空白占位，避免“最后留一”规则阻止删除。
          const placeholder = manager.getSnapshot().activeTabId
          manager.newTab(valid[0])
          if (placeholder) manager.closeTab(placeholder)
          for (let i = 1; i < valid.length; i += 1) manager.newTab(valid[i])
        } else {
          for (const url of valid) manager.newTab(url)
        }
        const targetIndex = Math.min(restore.activeTabIndex, valid.length - 1)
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
