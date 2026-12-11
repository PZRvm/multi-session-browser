---
description: 含网页视图的窗口里纯 View 永远被合成在网页之下——原生覆盖层要用网页盖网页，截屏验收须同管线对照
tags: [electron, WebContentsView, View, 层级, 合成, screencapture, 覆盖层, 落点高亮]
---

# 纯 View 盖不住网页：原生覆盖层要用「网页盖网页」

## 场景

需要在网页视图（WebContentsView）上方叠加视觉层——分栏拖拽的落点高亮、选区遮罩等。直觉做法是 `new View()` + `setBackgroundColor` 加在 contentView 末尾，实测在 Electron 45.3.0 macOS 上完全画不出来。

## 结论（2026-12-11 探针实证，tools/split-view/probe.mjs + probe2.mjs）

1. **纯 View 永远被合成在 WebContentsView 之下**，与 addChildView 先后无关：网页先加、纯 View 后加，纯 View 仍不可见；移走全部网页后纯 View 才出现。纯 View 之间的叠放是正常顺序语义（后加在上）。
2. **「网页盖网页」可行**：`WebContentsView.setBackgroundColor('#00000000')` + 页面 `background: rgba(...)` 的透明 WebContentsView，后加即盖住，页面 alpha 真实混色到下层视图（白底和红底上的混色都被像素级证实）。
3. 透明子窗（frameless transparent BrowserWindow + parent）是备选路线：天然 `setIgnoreMouseEvents(true)` 点击穿透，代价是 parent/定位/生命周期管理。窗口内覆盖层首选网页盖网页。
4. **覆盖层会吃鼠标事件**：窗口内透明 WebContentsView 没有 ignoreMouseEvents 等价物，做拖拽高亮时要设计成「只在悬停期间挂载、离开即摘」或处理输入屏蔽。

## 截屏验收的两个坑

1. **色彩配置偏移**：`screencapture` 带显示色彩配置，暗通道被抬升（理论混色 G 12 / B 26，实测 37 / 48；纯红对照也不是 255,0,0）。**期望值必须用同管线对照值推导，不能用裸理论值**——按理论值分类会把「已盖住」误判成「未盖住」。
2. **与合成器帧竞态**：截屏偶尔拍到灰色过渡帧。解法是「连续两帧像素一致才采信」。
3. 像素比较用「双方排序 RGB + 容差」：截屏字节序随平台（BGRA/RGBA），只排序像素不排序期望值是潜伏 bug（期望色非升序时错位比较）。

## 怎么用

- 网页上方的覆盖层一律用透明 WebContentsView（CSS 画样式、setBounds 跟随），不用纯 View、不退到整页收起（overlayDepth 白屏教训见 [渲染弹层路线选型](../2026-11/20261111-渲染弹层压不过原生层的路线选型.md)）。
- 原生层验收照 [原生网页视图圆角与原生层验收通道](2026-12-09-原生网页视图圆角与原生层验收通道.md) 的系统截屏通道，期望值用同管线对照推导，两帧一致才采信。
