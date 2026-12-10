---
name: 多会话测试浏览器
description: macOS 通透空间感设计系统——整窗毛玻璃 + 悬浮面板 + 安静侧栏，token 单源 themeSystems.ts 亮暗两态（2026-12-10 定稿，主题色三选退役）
---

# 设计系统（2026-12-10 macOS 通透空间感重构定稿）

设计基准 = 主窗口单页稿（book/docs/prototypes/macos-native-main-window.html 第八轮定稿）
与全覆盖 demo（book/docs/prototypes/macos-spatial-ui-demo.html，含全部界面 × 亮暗 ×
macOS/Windows 112 次加载验证）。模态 sheet 形态基准 =
macos-native-sheets.html（用户裁决：不加动画）。

## 世界的三条主轴

1. **整窗一块毛玻璃**：macOS 主窗/独立窗/设置窗/截图编辑器开 `vibrancy:
   under-window`（visualEffectState active，失焦材质不变），窗底色 = --win 半透明
   材质染色；Windows/Linux 实色外壳（--win 的 RGB）。只有「工具栏 + 网页」是四周
   8px 的悬浮圆角面板；侧栏是安静列表。
2. **顶栏融壳**：标签条占壳层 40px 顶栏带（透明底落材质），红绿灯 {x:14,y:14}
   （设置窗/编辑器 {x:13,y:14}）、侧栏顶行功能键与标签同水平中轴；激活标签 = 工具
   栏同一实色 --bar，两侧 10px 内凹裙边汇入面板。首标签与面板左缘齐平时，选中后
   左边直接接上面板。原生网页视图的上圆角衔接工具栏底色。
3. **安静侧栏**：顶行右端 = 功能键（后退/前进/扩展），下一行工作区选择器（--ctrl 安静
   行），会话行两行网格 = 17px 身份色字块 + 名称 + 备注/页面标题兜底；底行「⊕ 新建
   会话」居左、外观与设置图标钮居右。无计数、无状态字、无占位文字、无行线。

## Token 单源

`src/shared/themeSystems.ts` 单系亮暗两态，运行期由 theme.ts 注入为 CSS 变量；
app.css :root/暗色块是缺省值对账基准（改一处必改另一处）。主进程窗口底色经
themeWindowMaterial（macOS）/themeSolidShell（Windows/Linux）派生。扩展面板消费的
--chrome-surface/ink/ink-dim/line/tab-active/hover-veil 六变量原样保留、取值冻结
（2026-12-10 用户裁决「与现状完全一致」）。

关键 token（亮/暗）：

| 组 | Token |
|---|---|
| 窗体/面板 | --win rgba(228,231,237,.76)/rgba(36,36,40,.76)；--bar #F5F5F7/#36363A；--content #FFFFFF/#1E1E1E；--sheet #F1F1F3/#2B2B2D |
| sheet 族 | --sheet-material rgba(228,228,230,.93)/rgba(40,40,42,.94)；--sheet-field/--sheet-pill/--sheet-ctl/--sheet-on/--sheet-pop |
| 墨族 | --label .85/.86、--label-2 .5/.55、--label-3 .26/.26、--label-4 .14/.14 |
| 行填充 | --sel .08/.10（选中，无描边）；--row-hover .045/.055；--hover .055/.07；--pressed .1/.12 |
| 控件 | --field .05/.08；--field-hover .08/.12；--ctrl .052·暗黑.20；--ctrl-hover；--ctrl-active |
| 标签族 | --tab-hover/--tab-text/--tab-x/--tab-x-on/--tab-sep |
| 信号 | --accent #007AFF/#0A84FF（系统蓝）；--danger #D70015/#FF6961；--rec #FF3B30/#FF453A |
| 身份色 | --id-0…7（#3478F6 #30B0A6 #4DAF55 #E5A023 #E8604C #D9598E #8E63D6 #5590BE；暗态各自提亮） |
| 面板/浮层 | --panel-edge/--panel-inner/--panel-shadow（纵偏移 ≥ 模糊，不上顶边）/--panel-shadow-float/--pop-shadow/--win-edge/--win-inner |

圆角：窗 10（Windows 8）、面板 12、标签上两角 10、浮层 10、行/地址栏 8、选择器/
设置分类行 7、图标钮 6、sheet 提示式约 24/表单式 14。度量：顶栏带 40、工具栏 44、
地址栏 30、标签默认宽 240（最小 96）/ 高 34 / 顶距 6 / 间隙 6、图标钮 30×28（小 26×24）、
面板四周 8、侧栏内缩 10。

## 逐界面要点（建成后事实）

- **主窗**：安静侧栏 + 融壳标签条 + 悬浮面板（细节见「世界的三条主轴」）；DevTools
  = `</>` 图标钮 + 悬停气泡；地址栏 --field 内嵌框，建议面板融合态照 2026-10-28
  规则（面 = --content、圆角 8、无描边无接缝）。
- **会话行**：身份色字块（sessionIdentity.ts 按 id 哈希映射 --id-0…7，不落盘）；
  第二行备注 → 页面标题兜底；悬停 ⋮；加载/克隆行尾 13px 步进转轮（steps(12)）。
- **工作区下拉**：与选择框同宽，间距 4px。--sheet 面 + --pop-shadow，过滤行下缘
  发丝线，当前项对勾 = 强调色。
- **扩展面板**：侧栏与工具栏的拼图按钮共用原生面板，由点击的按钮定位。
- **设置窗**：168px 分类栏直接落材质（分类行 28px 选中 --sel）。详情面板上、右、下
  各留 8px，标题距面板顶部 12px。危险区 danger 沉底。
- **模态 sheet（六种）**：提示式（移动到工作区/重命名/导入两 kind/冲突裁决）宽 260
  圆角约 24 --sheet-material 材质：应用图标 64 + 标题 13/700 + 说明 13/400 次级色 +
  居中胶囊按钮 110×24；表单式（代理 400、软件更新 480）圆角 14、标签右对齐、按钮右
  下；控件统一 24 高、聚焦 3px 强调色环；「移动到工作区」目标 = 弹出式按钮（当前归
  属置灰标「当前所在」、末项移出未分组）。无动画：直接出现和消失，父窗口不变暗。
  Windows/Linux 保持系统标题栏对话框（方角实色）。高度公式 dialog.ts 与 CSS 同源
  配对（提示式固定段 178，改一处必改另一处）。
- **截图反馈条**：画布顶部居中悬浮胶囊（高 32、圆角 16、距顶 10；视图 bounds =
  胶囊 + 12px 阴影环带，宿主 shell 按内容估宽下发）；三态与 6s 自动隐藏不变。
- **截图编辑器**：窗体材质 40px 顶栏带（工具条）+ 画布收进四周 8px 悬浮面板。
- **拖拽虚影**：--sheet 面、圆角 10、旋转 2°、--pop-shadow。**提示气泡**：--sheet
  底 --label 字、圆角 6、随亮暗。
- **图标**：线性集 icons.tsx（24 栅格、1.75 默认描边、圆头，路径 = 定稿稿 G 集），
  壳层与面板 antd 字体图标已替换；截图编辑器工具图标与外观三态图标仍为 antd（后续
  换线性集，见 issue）。

## 焦点与平台

- 无焦点三态（窗口失焦/侧栏焦点/网页焦点外观不变，2026-12-10 裁决）；键盘
  `:focus-visible` 外框保留。文本框聚焦底色加深一档。鼠标停在按钮上是箭头，
  `cursor: pointer` 不出现。
- Windows：WCO 高 40、底色 = 实色外壳；`body[data-winc='wco']` 字距归零、右上角
  132px 避让；Linux 保持系统框。
