# 浏览器配置文件（Profile）与独立会话、工作区管理对比

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-CN/browser-profile-management/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.12 (2026-12-29) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

Chrome 多用户配置文件会把每个账号拆成独立桌面窗口，在多角色测试时导致窗口泛滥与切换低效；而 Multi Session Browser 将每个物理隔离分区抽象为轻量会话，并支持按工作区分类过滤，同时具备单窗口集中管理与按需拖出独立窗口的灵活性。

当你需要同时维护 10 个测试环境或客户账号时，桌面任务栏堆满 Chrome 窗口只会拖慢节奏。用工作区与会话把秩序收回来。

## 传统多 Profile 模式的管理痛点

每个 Chrome Profile 都要重复占据完整系统窗口、独立书签与 Dock/任务栏图标；测试结束后删除临时 Profile 往往需要反复点开管理弹窗或手动清理磁盘目录。

## 工作区 + 会话两层模型的设计平衡

多会话测试浏览器以「工作区（Workspace）」作为组织视野，以「会话（Session）」作为隔离单元：同一个工作区内可以放多个互相隔离的账号，切换工作区自动更新左侧视野与激活焦点，未建工作区时界面保持零额外干扰。

## Step-by-Step Workflow

1. 点击侧栏工作区下拉框新建项目分组（如「电商后台」「支付联调」）。
2. 在当前工作区内按需新建、重命名、克隆或拖拽排序会话。
3. 通过会话行右侧菜单将已有会话移动到其他工作区，或从本机 Chrome Profile 直接导入历史数据。
4. 删除不再需要的测试工作区时，按原生弹窗选择「一并删除会话」或「移入未分组」。

## Real Capabilities Used

- 工作区过滤视野、关键词检索与键盘导航
- 会话行双击重命名、备注编辑、克隆与拖拽排序
- 全局外观（跟随系统 / 白天 / 黑夜）与三语（简中/繁中/英文）支持
- 工作区、会话归属与上次选中焦点重启完整恢复

## Scope & Limitations

- 工作区仅承担组织归类职责，同一工作区下的不同会话依然保持 100% 存储与代理隔离。

## FAQ

### 把两个会话放进同一个工作区，它们会共享 Cookie 吗？

绝对不会。工作区只用于侧栏筛选和项目分组，每个会话仍然各自对应独立的 persist:sess-<id> 存储分区。

### 不创建工作区可以直接用吗？

可以。未创建自定义工作区时界面默认展示全部会话，没有任何多余配置负担。

## Source References

- `src/main/workspacePickerWindow.ts` — src/main/workspacePickerWindow.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/workspacePickerWindow.ts)
- `src/main/sessions.ts` — src/main/sessions.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/sessions.ts)
