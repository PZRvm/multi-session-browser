# Awesome 系列开源清单收录 PR 准备模板

> 说明：仅生成可提交的 PR 文案与仓库清单，未经用户明确授权不会向任何第三方仓库发起 PR。提交前请务必先阅读目标仓库的 `CONTRIBUTING.md`（部分 Awesome 仓库要求 Star 数门槛或特定排序规则）。

## 1. `sindresorhus/awesome-electron`
- **仓库**：`https://github.com/sindresorhus/awesome-electron`
- **注意**：该仓库对项目成熟度、文档完善度有一定要求，建议官网上线且仓库获得更多社区 Star 后再提交。
- **建议条目（Apps -> Developer / Browsers）**：
  ```markdown
  - [Multi Session Browser](https://pzrvm.github.io/multi-session-browser/) - Multi-account desktop browser for QA testing with isolated Chromium partitions and session-bound F12 DevTools. ([Source](https://github.com/PZRvm/multi-session-browser))
  ```

## 2. `TheJambo/awesome-testing` / `atinfo/awesome-test-automation`
- **仓库**：`https://github.com/TheJambo/awesome-testing`
- **建议条目（Tools / Exploratory Testing）**：
  ```markdown
  - [Multi Session Browser](https://github.com/PZRvm/multi-session-browser) - Open-source desktop browser that isolates cookies, localStorage, and proxies per session with F12 session-bound DevTools for multi-role QA testing.
  ```

## 3. `steven2358/awesome-generative-ai` / `awesome-qa` / 中文开源精选清单（如 `WeNeedHome/SummaryOfLoan` 同类工具榜、`jaywcjlove/awesome-mac`）
- **`jaywcjlove/awesome-mac`（macOS 软件清单，支持中文用户）**：
  - 仓库：`https://github.com/jaywcjlove/awesome-mac`
  - 建议分类：`Browsers` 或 `Developer Tools`
  - 英文版条目：
    ```markdown
    * [Multi Session Browser](https://pzrvm.github.io/multi-session-browser/) - Open-source multi-account browser for QA testing with isolated cookies, proxies, and session-bound F12 DevTools. [![Open-Source Software](https://img.shields.io/badge/OSS-MIT-green.svg)](https://github.com/PZRvm/multi-session-browser)
    ```
  - 中文版 `README-zh.md` 条目：
    ```markdown
    * [多会话测试浏览器](https://pzrvm.github.io/multi-session-browser/zh-CN/) - 面向软件测试的多账号隔离浏览器，支持独立 Cookie/代理、1–4 窗格分栏与 F12 会话绑定 DevTools。 [![Open-Source Software](https://img.shields.io/badge/OSS-MIT-green.svg)](https://github.com/PZRvm/multi-session-browser)
    ```

## 4. `vinta/awesome-python` 不适用；可关注 `sorrycc/awesome-javascript` / Electron 工具合集 / `F-loat/awesome-devtools`
- PR 描述模板：
  ```markdown
  Add [Multi Session Browser](https://github.com/PZRvm/multi-session-browser) — an MIT-licensed desktop multi-session browser (Electron 45 + WebContentsView) built for QA engineers and web developers to test multiple accounts concurrently without cookie bleed.

  - Official Website: https://pzrvm.github.io/multi-session-browser/
  - License: MIT
  - Platforms: macOS (Apple Silicon / Intel) & Windows x64 (Linux from source)
  ```
