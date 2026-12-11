// 拖拽落点高亮覆盖层（分栏 B8）：每宿主窗至多一个透明 WebContentsView（data: URL
// 页面）盖在全部页面视图之上——B0 定案「网页盖网页」（纯 View 在含网页视图的窗口里
// 恒被合成在网页之下，addChildView 先后无关，实证见 learn 2026-12-11-
// WebContentsView合成层级与原生层验收），addChildView 挂到 contentView 末位即顶层。
// 覆盖层会吃鼠标事件（窗口内透明 WebContentsView 无 ignoreMouseEvents 等价物）：
// 只在悬停命中窗格网页区期间挂载（dragging.ts 光标轮询驱动挂/摘与重定位），离开/
// 收尾即 removeChildView，拖拽窗口期外不存在任何挂载实例。
// 条目按 windowId 池化复用：摘除只脱离视图不销毁页面——一次拖拽内反复进出同一窗格
// 零重建开销；宿主窗引用按 show 时点记录（macOS 主窗关窗重建后 show 以新窗口引用
// 重挂，旧窗口的挂载随其 contentView 回收）；窗口销毁级联 disposeWindow（index.ts
// 的 closed 钩子，建议子窗池同款接线）关页面并清条目。
// 样式为固定常量：中性强调蓝 rgba(0,122,255,…)（亮暗主题同色——10% 底与 45% 虚线
// 在亮暗两态下均可辨，亮暗微调留待设计定夺，契约口径见分栏计划「渲染层」节），
// 背景 10% + 内缩 6px 的 2px dashed 45% 边框。内容为主进程自造 data URL 固定串、
// 无插值，无注入面（escapeHtml 不适用）。

import { WebContentsView } from 'electron'
import type { BrowserWindow } from 'electron'
import type { SetBoundsPayload } from '../../shared/browser'

/** 高亮层页面（固定内容）：10% 强调蓝底 + 内缩 6px 的 2px 虚线边框，无任何插值 */
const HIGHLIGHT_HTML =
  '<!DOCTYPE html><html><head><meta charset="utf-8"></head>' +
  '<body style="margin:0;background:rgba(0,122,255,0.10);overflow:hidden">' +
  '<div style="position:fixed;inset:6px;box-sizing:border-box;' +
  'border:2px dashed rgba(0,122,255,0.45);pointer-events:none"></div>' +
  '</body></html>'

export interface DropHighlight {
  /**
   * 在宿主窗挂载（或重定位）高亮层到窗格内容矩形（窗口内容坐标系 DIP）：已挂本窗
   * 则仅 setBounds；条目复用不重建页面。宿主窗已销毁或视图创建失败静默降级为无高亮
   * （纯视觉增强，不阻断拖拽）
   */
  show(windowId: string, win: BrowserWindow, rect: SetBoundsPayload): void
  /** 摘除该窗高亮层（脱离 contentView，页面保活待复用；无条目 no-op） */
  hide(windowId: string): void
  /** 窗口销毁级联清理：摘除并关闭页面、清条目（closed 钩子调用） */
  disposeWindow(windowId: string): void
}

export function createDropHighlight(): DropHighlight {
  interface Entry {
    view: WebContentsView
    /** 当前挂入的宿主窗引用（show 时点记录；null = 未挂载）——macOS 主窗重建后凭
     * 引用同一性判断是否需要重挂，防「旧窗已回收仍记挂载态」的显影缺失 */
    hostWin: BrowserWindow | null
  }
  const entries = new Map<string, Entry>()

  /** 脱离宿主窗（hostWin 已销毁时不可触碰 contentView，仅清引用） */
  function detach(entry: Entry): void {
    if (entry.hostWin && !entry.hostWin.isDestroyed()) {
      try {
        entry.hostWin.contentView.removeChildView(entry.view)
      } catch (error) {
        console.warn('[drop-highlight] 高亮层摘除失败（极端窗口态）:', error)
      }
    }
    entry.hostWin = null
  }

  function ensureEntry(windowId: string): Entry {
    const existing = entries.get(windowId)
    if (existing && !existing.view.webContents.isDestroyed()) return existing
    if (existing) detach(existing)
    const view = new WebContentsView({ webPreferences: {} })
    try {
      // 透明底（B0 实证：页面 alpha 真实混色到下层网页视图，需视图底色透明配合）
      view.setBackgroundColor('#00000000')
    } catch {
      // 极端版本差：缺省底色最多遮一帧，不阻断
    }
    void view.webContents
      .loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(HIGHLIGHT_HTML))
      .catch(() => {})
    const entry: Entry = { view, hostWin: null }
    entries.set(windowId, entry)
    return entry
  }

  return {
    show(windowId, win, rect) {
      if (win.isDestroyed()) return
      let entry: Entry
      try {
        entry = ensureEntry(windowId)
      } catch (error) {
        console.warn('[drop-highlight] 高亮层建视图失败，本次悬停无高亮:', error)
        return
      }
      if (entry.hostWin !== win) {
        detach(entry)
        try {
          // 末位挂入 = 盖住全部页面视图（B0 实证的「网页盖网页」顺序语义）
          win.contentView.addChildView(entry.view)
        } catch (error) {
          console.warn('[drop-highlight] 高亮层挂载失败，本次悬停无高亮:', error)
          entry.hostWin = null
          return
        }
        entry.hostWin = win
      }
      try {
        entry.view.setBounds({
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          width: Math.round(rect.width),
          height: Math.round(rect.height)
        })
      } catch (error) {
        console.warn('[drop-highlight] 高亮层定位失败:', error)
      }
    },
    hide(windowId) {
      const entry = entries.get(windowId)
      if (entry) detach(entry)
    },
    disposeWindow(windowId) {
      const entry = entries.get(windowId)
      if (!entry) return
      detach(entry)
      try {
        if (!entry.view.webContents.isDestroyed()) entry.view.webContents.close()
      } catch (error) {
        console.warn('[drop-highlight] 高亮层页面关闭失败:', error)
      }
      entries.delete(windowId)
    }
  }
}
