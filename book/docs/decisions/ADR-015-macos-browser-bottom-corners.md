---
description: macOS 网页双底角改在窗口合成层裁切，保持顶部直角，不修改网页和子视图归属
---

# ADR-015：macOS 网页双底角裁切

## Status

Accepted。适配当前 Electron 45.3.0；升级 Electron 必须重验原生合成层与像素。

## Context

用户要求网页打开时仍保留浏览区左下角、右下角弧度，既有设计要求顶部直角。两层 View 的圆角不裁切 macOS 原生网页；WebContentsView.setBorderRadius 只能四角同圆。Cocoa 网页视图自身的图层属性也不能裁到真实像素。

## Decision

使用只在主进程加载的 Node-API 8 窄桥，对当前窗口的 ViewsCompositorSuperview 合成图层添加双底角镂空蒙版。蒙版保留整窗其余像素，仅扣除浏览区两个 12px 底角圆弧外的区域；不改网页 DOM、viewport、partition、Tab 与 webContents 所有权。

蒙版也会裁掉壳层半透明底色和 CSS 阴影，因此必须在合成视图下恢复左右两个 r×r 壳层原图。图像取自窗口自己的 renderer，不含网页子视图，仅存内存。用不响应 hitTest 的 NSView 承载，保持在材质层与合成视图之间；裸 CALayer 的顺序会被 AppKit 布局重排。该补齐来自用户反馈的[底角色差修复](../../plans/2026-12-11-底角色差修复.md)。

桥在 macOS 的 electron-vite 配置加载时编译为 universal arm64/x86_64 模块，沿现有 resources/** 和 asarUnpack 规则打包；不绑定 Sparkle，不新增 npm 依赖。资源仅生成不入库。

## Consequences

主窗、独立窗、DevTools 停靠共用现有矩形和半径；同一轮布局合并到下一次主事件循环刷新，摘离取消待更新并清理本桥蒙版。半径 0 清除裁切，拒绝覆盖其他模块已有的蒙版。找不到已验证的合成层时告警并保留窗口内容，不错误裁切其他图层。

底图异步按窗口合并，版本号拒绝过期结果；resize 先复用缓存再采样，亮暗变化主动重抓。隐藏/最小化不主动抓图或唤醒，显示后补抓；半径 0 同时移除原生底图，销毁后不写回。

开发构建增加 Xcode Command Line Tools 与完整 Node 发行包 include/node 头文件要求。合成视图类名是 Chromium 实现细节，不是 Electron 稳定 API。Windows/Linux 保留原路径，不能据本机 Mac 截图宣称通过；平台证据见[计划](../../plans/2026-12-11-网页底角原生裁切.md)。
