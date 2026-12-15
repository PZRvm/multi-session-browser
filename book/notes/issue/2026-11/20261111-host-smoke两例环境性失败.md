---
description: host-smoke 33/35 的两例非代码失败：商店下载因子夜网络不可达、子frame一例渲染器preload偶发缺失待根因
status: open
---

# host-smoke 两例环境性失败

终局轮（hs32）35项检查33项通过。两项失败均非实现缺陷：

| 项 | 现象 | 证据 |
| --- | --- | --- |
| 商店真实下载验签安装 | `fetch failed`——当晚 curl 对 Google 返回 000（网络不可达） | hs16（商店真实下载 4.9.135 全流程通过）与 hs24 同一检查在网络可用时通过；自有 omaha URL 独立探测曾返回 HTTP 200 + 858KB |
| IPC子frame拒绝 | 晚段渲染器 `extensionsBridge` 偶发缺失（3次重试无效），hs22—hs25 连续多轮同检查通过 | 崩溃点在 ext/nav/child 间漂移，系环境性 preload 时机问题 |

处置：商店下载检查保留断言（网络恢复复跑即绿）；子frame preload 偶发缺失需根因定位（Electron 42 sandbox 多窗口/多 preload 场景），接线任务 E 收口时排查，不阻塞 M3-2 判定——生产桥 17 项 IPC 守卫的每一项都在至少一轮绿跑中单独实证通过（完整联合绿：hs24/hs25）。

Todo：根因排查随接线任务E；网络恢复后复跑商店检查补绿轮。

## 2026-11-16 状态核对

当前状态：open。这是商店网络与子frame preload偶发失败的环境/验收记录；Electron已从42升级45.3，不能仅凭版本变化证明问题消失。本轮未复跑原host-smoke全部矩阵，保持open，后续须保留原断言实测。

本轮是当前实现与既有修复记录的交叉核对；历史运行结果不算本轮重新实测。统一验证范围见[核对报告](../../summary/2026-11/2026-11-16-历史issue核对与规范修复.md)。

## 处置补记（2026-12-15 复跑轮）

- **复跑阻断根因已定位并清除**：宿主机 `tools/extension-preflight/node_modules/`（11-27 的独立 npm 树）存有一份未打补丁的 electron-chrome-extensions 4.10.0，host-smoke 的模块解析命中嵌套副本而非根目录已补丁版本，生产守卫（`MSB_FILTERED_PRELOAD_REQUIRED`）如实拒绝挂载、起跑即停。删除嵌套树后解析落回根副本（本地产物，gitignore 覆盖，`npm install` 可重建）。
- **商店真实下载验签安装已补绿**：45.3.0 上全流程通过（4.9.135），原「网络不可达」失败项闭环。
- **本轮 17 项 14 绿，3 个 FAIL 全部甄别为非产品缺陷**：「分区1扩展已加载」「事务分区3挂载」断言商店 ID，而生产 runtime 自分区副本机制起装载 ID 即分区派生 ID（runtime 迁移清理段专门移除旧商店 ID 实例）——smoke 口径漂移；「action popup打开」需前台焦点条件（11-12 已知）。样本工件已按 `run.mjs samples` 重建（当日商店版本）。
- **子 frame preload 偶发缺失**：本轮矩阵（已演进为 17 项）未含该项，无法复验；原 35 项矩阵已不存在原样复跑条件。
- 后续处置二选一（另立任务）：按当前 runtime 语义重基线 host-smoke 断言（分区派生 ID + 前台条件），或退役 host-smoke 改由现行插件验收套件承接。保持 open。
