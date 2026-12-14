// 拖拽跟随虚影窗（阶段 9 修订追加）：指针自绘手势期间，用一个透明置顶小窗渲染
// 被拖 Tab 的卡片虚影（Chrome 同款手感——HTML5 拖放被替换后系统拖影不复存在，
// 虚影由应用自绘）。跟随由拖拽控制器的 16ms 光标轮询驱动（moveTo 与悬停高亮
// 同源，本模块零定时器）；窗口不接鼠标事件（不挡命中与手势）、不抢焦点
//（showInactive + focusable: false）、不进任务栏；生命周期严格限于拖拽窗口期
//（dragStart 建、dragEnd/过期/接管即销毁，见 dragging.ts endSession 收口）。
// 内容为 data URL 内联自包含样式（不依赖 renderer 包与 app.css），配色与投影直接取
// THEME_TOKENS（--sheet 面、--label 墨、--pop-shadow 浮层投影的亮暗两态单源，DESIGN
// 「拖拽虚影」条目），半径 10、旋转 2°。
//
// 窗口留白（2026-12-14 破版修复）：卡片旋转后外接框比卡片自身高（宽 196 的标签转
// 2° 多出约 7px），窗口若恰好等于卡片尺寸，旋转角会被窗口边界切平，页面还会溢出
// 冒出滚动条——横向滑块压在卡片底部、竖向滑块把卡片挤窄一列，露出后方的标签卡片，
// 整个虚影像叠了两层破框。所以窗口 = 卡片 + 四周 PREVIEW_PADDING，卡片在窗内用
// 显式尺寸居中摆放，根元素锁 overflow:hidden；投影由 CSS --pop-shadow 独立承担
//（原生窗影关掉：留白窗的原生影会框住整块透明留白，且与 CSS 影叠成双影）。

import { BrowserWindow } from 'electron'
import type { TabDragPreviewPayload } from '../../shared/browser'
import { THEME_TOKENS } from '../../shared/themeSystems'
import { escapeHtml } from './html'
import { preserveWindowTransparency } from '../appearance'

/**
 * 虚影窗四周留白：须容纳旋转外扩（宽 480 的上限标签转 2° 时四角外扩约 8px）与
 * --pop-shadow 的模糊尾巴（纵偏移 10 + 模糊 30，36px 处残差不足 1% alpha，肉眼
 * 不可辨）——留白不足会重新出现切角或可见的截断边
 */
const PREVIEW_PADDING = 36

export interface DragPreview {
  /** 建窗渲染虚影并定位到抓取点锚定位置（重复调用先销毁旧窗） */
  show(payload: TabDragPreviewPayload, at: { x: number; y: number }): void
  /** 光标轮询驱动跟随（未显示时 no-op）；bounds 宽高 = 限幅后的卡片尺寸 + 四周留白，
   *  保持建窗时的值 */
  moveTo(at: { x: number; y: number }): void
  /** 销毁虚影窗（拖拽收口/无虚影拖拽时 no-op） */
  hide(): void
}

/** 虚影标题截断：页面标题理论无长度上限，超长标题经 encodeURIComponent 拼进
 *  data URL 会拖慢/阻塞建窗加载——卡片本身单行省略显示，截 200 字符足够 */
const PREVIEW_TITLE_MAX = 200
function truncateTitle(text: string): string {
  return text.length > PREVIEW_TITLE_MAX ? text.slice(0, PREVIEW_TITLE_MAX) + '…' : text
}

/** favicon 只接受 http(s) 绝对地址（页面可控输入，防 javascript:/data: 注入） */
function safeFavicon(url: string | null): string | null {
  return url && /^https:\/\//.test(url) ? url : null
}

export function createDragPreview(): DragPreview {
  let win: BrowserWindow | null = null
  // 建窗时限幅后的度量（moveTo 复用，避免每帧重算）
  let metrics: { width: number; height: number; grabX: number; grabY: number } | null = null
  const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi)

  function destroy(): void {
    if (win && !win.isDestroyed()) win.destroy()
    win = null
    metrics = null
  }

  /** 卡片显式尺寸由调用方限幅取整后传入（整数，直接拼进样式无注入面） */
  function renderHtml(payload: TabDragPreviewPayload, width: number, height: number): string {
    const tokens = THEME_TOKENS[payload.theme]
    // favicon 缺省不再画占位点（2026-11-20 用户裁决：标签条同款移除），虚影图标区留空
    const favicon = safeFavicon(payload.faviconUrl)
    const icon = favicon
      ? `<img src="${escapeHtml(favicon)}" alt="" style="width:16px;height:16px;flex:none" draggable="false">`
      : ''
    // 根元素 overflow:hidden：留白已容纳旋转与投影，此处是兜底——任何溢出都不得
    // 冒出滚动条（滚动条滑块曾直接压在虚影卡片上）
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:100%;height:100%;background:transparent;overflow:hidden}</style></head><body>
<div style="position:absolute;left:${PREVIEW_PADDING}px;top:${PREVIEW_PADDING}px;width:${width}px;height:${height}px;box-sizing:border-box;display:flex;align-items:center;gap:8px;padding:0 14px;background:${tokens.sheet};border-radius:10px;transform:rotate(2deg);box-shadow:${tokens.popShadow};font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Segoe UI Variable Text','Microsoft YaHei UI','Microsoft YaHei','Segoe UI',sans-serif;font-size:12px;color:${tokens.label};white-space:nowrap;overflow:hidden">${icon}<span style="overflow:hidden;text-overflow:ellipsis;flex:1">${escapeHtml(truncateTitle(payload.title))}</span></div>
</body></html>`
  }

  return {
    show(payload, at) {
      destroy()
      const width = Math.round(clamp(payload.width, 40, 480))
      const height = Math.round(clamp(payload.height, 24, 40))
      metrics = {
        width,
        height,
        grabX: clamp(payload.grabX, 0, width),
        grabY: clamp(payload.grabY, 0, height)
      }
      // 窗口原点 = 抓取点锚定的卡片左上角再外扩留白；moveTo 复用同一换算
      const originX = Math.round(at.x - metrics.grabX) - PREVIEW_PADDING
      const originY = Math.round(at.y - metrics.grabY) - PREVIEW_PADDING
      win = new BrowserWindow({
        x: originX,
        y: originY,
        width: width + PREVIEW_PADDING * 2,
        height: height + PREVIEW_PADDING * 2,
        frame: false,
        transparent: true,
        backgroundColor: '#00000000',
        resizable: false,
        movable: false,
        minimizable: false,
        maximizable: false,
        fullscreenable: false,
        focusable: false,
        skipTaskbar: true,
        // 原生窗影关闭：卡片浮起感由页面内 --pop-shadow 承担（留白窗的原生影会
        // 框住整块透明留白，且与 CSS 影叠成双影）
        hasShadow: false,
        show: false
      })
      // floating 层：浮于普通窗口之上（含本应用各窗），表达「随光标的浮起卡片」
      win.setAlwaysOnTop(true, 'floating')
      // 虚影不接鼠标：不挡拖拽命中测试、不吞光标事件
      win.setIgnoreMouseEvents(true)
      // 透明窗防护（审查 20261030162931 低-5 收敛）：拖拽窗口期恰逢主题/亮暗切换时
      // 全窗 setBackgroundColor 循环会给透明窗设不透明板面底（虚影圆角外露底色块）
      // ——跳过循环（toolbarTooltip/建议面板同款先例）
      preserveWindowTransparency(win)
      win.loadURL(
        'data:text/html;charset=utf-8,' + encodeURIComponent(renderHtml(payload, width, height))
      )
      // 首帧就绪再显（showInactive 不抢焦点），建窗期的缺位对 16ms 轮询跟随无感
      win.once('ready-to-show', () => {
        if (win && !win.isDestroyed()) win.showInactive()
      })
    },
    moveTo(at) {
      if (!win || win.isDestroyed() || !metrics) return
      win.setBounds({
        x: Math.round(at.x - metrics.grabX) - PREVIEW_PADDING,
        y: Math.round(at.y - metrics.grabY) - PREVIEW_PADDING,
        width: metrics.width + PREVIEW_PADDING * 2,
        height: metrics.height + PREVIEW_PADDING * 2
      })
    },
    hide() {
      destroy()
    }
  }
}
