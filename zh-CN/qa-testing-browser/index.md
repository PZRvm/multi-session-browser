# 软件测试人员（QA）如何高效进行多账号并发测试？

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-CN/qa-testing-browser/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.11 (2026-12-28) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

软件测试人员可以利用多会话测试浏览器将不同测试环境与账号按工作区分组，在一个窗口内并行挂起多个账号，借助单会话 HTTP/SOCKS5 代理验证地域或白名单规则，并用 F12 DevTools、截图编辑器与录屏快速沉淀缺陷证据。

手工探索性测试与回归测试最怕“登出再登录”打断思路。让整个测试角色矩阵一直在线，把时间花在验证业务逻辑而不是清理浏览器缓存上。

## 用工作区与会话备注管理复杂测试矩阵

通过左上角工作区下拉框按项目或迭代隔离视野（支持输入关键词实时过滤），会话行两行清晰展示「会话名称 + 账号备注/当前页面标题」，再多测试号也不会混淆。

## 独立代理、出口 IP 校验与即时缺陷留证

测试多地域灰度或 IP 访问控制时，可为单个会话设置带鉴权的 HTTP/SOCKS5 代理，并直接点击「检测出口 IP」确认该会话已通过代理出网。

复现到问题后，直接点击工具栏相机按钮截图（自动复制 PNG 并可打开内置标注编辑器）或录屏保存本地，无缝贴入缺陷单。

## Step-by-Step Workflow

1. 新建当前迭代的工作区（如「v2.4 权限回归」）。
2. 批量创建对应角色会话并填写清晰账号备注，或直接克隆已有模板会话。
3. 按需为指定会话配置 HTTP/SOCKS5 代理并测试出口 IP。
4. 并行完成业务流测试，按 F12 截取接口响应，使用内置截图/录屏功能输出证据。

## Real Capabilities Used

- 工作区分组过滤、会话克隆、行内备注与拖拽排序
- 内置快速截图（含编辑器）与快速录屏工具
- 单会话 HTTP/SOCKS5 代理与出口 IP 一键探测
- 支持 Chrome 扩展安装（含 SwitchyOmega 兼容与自研取证插件）

## Scope & Limitations

- 本工具聚焦人工探索性测试与并发调试，不包含自动录制回放脚本引擎（CI 自动化建议结合 Playwright）。
- 仅直接发布 macOS 与 Windows 安装包，Linux 环境需自行源码构建。

## FAQ

### 能直接克隆配置好代理的会话吗？

可以。克隆会话会同时继承并应用源会话的代理配置，方便快速复制出多组同链路测试环境。

### 截图和录屏文件保存在哪里？

截图默认复制到系统剪贴板并可经弹窗下载或进入编辑器标注；录屏直接保存为本地磁盘视频文件。

## Source References

- `src/main/browser/capture.ts` — src/main/browser/capture.ts（截图与录屏） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/capture.ts)
- `src/main/browser/proxy.ts` — src/main/browser/proxy.ts（独立代理与出口 IP） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/proxy.ts)
- `PRODUCT.md` — PRODUCT.md (https://github.com/PZRvm/multi-session-browser/blob/main/PRODUCT.md)
