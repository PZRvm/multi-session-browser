# 如何同时测试管理员、审核员与普通用户等多角色权限？

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-CN/multi-role-testing/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.12 (2026-12-29) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

要同时测试管理员、审核员与普通用户角色，只需在多会话测试浏览器中为每个角色建立独立会话并保持登录态；如需同屏对照两个不同账号的界面变化，可把其中一个会话标签拖出为独立窗口并排查看。

权限越权与状态同步缺陷往往只发生在跨角色交互的几秒钟内。同时盯住两端画面，再也不用靠反复登录猜状态。

## 跨角色审批流与越权撤销测试

会话 1 登录普通用户提交工单，会话 2 登录审核员立即看到待办并批准，会话 3 登录超级管理员收回权限——随后直接切回会话 1 验证接口是否正确拦截越权操作。

## 会话内 1–4 窗格分栏与跨窗口合并

v1.2.0 起支持在单个会话内按左右、上下或四宫格分栏，最多同时查看 4 个页面（例如在管理员会话里左栏看用户列表、右栏看审计日志）。而当你需要两个不同账号并排显示时，直接将另一个会话的标签拖出成独立窗口即可。

## Step-by-Step Workflow

1. 新建「Admin」「Reviewer」「User」三个会话并分别完成登录。
2. 将「Reviewer」的标签拖出到屏幕右侧形成独立窗口（保留自身独立 Cookie 分区）。
3. 在主窗口点击「Admin」的标签栏分栏按钮，拆分出控制台与操作日志双窗格。
4. 一侧提交变更，另一侧实时观察状态更新与 F12 Network 接口返回值。

## Real Capabilities Used

- 多角色会话秒级切换与状态持久保留
- 标签页拖出形成独立窗口、支持一键「合并回主窗」
- 会话内 1–4 窗格分栏与拖放四向落区拆分
- 每个窗格支持独立的 Chrome 式悬浮页内查找条

## Scope & Limitations

- 同一窗口内的分栏窗格属于同一个当前选中会话（共享该账号登录态）；若要同屏展示两个不同账号，请使用「拖出独立窗口」功能。

## FAQ

### 拖出去的独立窗口还能按 F12 调试吗？

可以。独立窗口同样支持 F12 打开该会话专属 DevTools，甚至也支持在独立窗口内继续使用分栏布局。

### 退出软件后分栏比例还会保存吗？

会。分栏布局树与分界线比例（钳制在 25%–75%）会随会话数据一并落盘，下次启动自动还原。

## Source References

- `src/main/browser/splitPicker.ts` — src/main/browser/splitPicker.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/splitPicker.ts)
- `src/main/browser/windows.ts` — src/main/browser/windows.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/windows.ts)
- `book/changelogs/2026-12/zh-CN/release-notes-v1.3.1.md` — book/changelogs/2026-12/zh-CN/release-notes-v1.3.1.md (https://github.com/PZRvm/multi-session-browser/blob/main/book/changelogs/2026-12/zh-CN/release-notes-v1.3.1.md)
