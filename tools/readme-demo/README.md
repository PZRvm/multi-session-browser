# README 操作演示录制

三份 README 里的会话切换演示 GIF 由这里录制。`record.mjs` 在隔离数据目录里启动应用，用 CDP 驱动界面走完「新建并重命名会话 → 打开同一网址 → 登录第二个账号 → 来回切换会话」，逐帧抓取真实窗口，再合成指针组装成 GIF。

在仓库根执行（需要 Python 3 与 Pillow）：

    node tools/readme-demo/record.mjs

默认录简体中文、繁体中文、英文三遍，写到 `.github/assets/`。窗口会置前约一分半钟，期间不要操作这台电脑。脚本不移动系统指针，画面里的指针是合成的。

- 录制逻辑与 2026-12-01 的首版一致：白天外观、macOS 原生红绿灯、每个镜头的时长，见[README 操作演示的录制逻辑](../../book/notes/learn/2026-12/2026-12-10-README操作演示的录制逻辑.md)。
- `record.mjs` 驱动界面并录制；`capture.py` 是常驻的窗口抓取助手，直接调用 CoreGraphics；`assemble.py` 合成指针、组装 GIF 并核对；`demo-site.mjs` 是本地演示站（127.0.0.1:18087，虚构发布审批工具「Wren」，与官网首页窗口里的演示站点同一设计——从 `site/public/vendor/wren.*` 读取样式与三语文案渲染，两个虚拟账号，登录态写在会话分区自己的 Cookie 里）；`cursor.png` 是系统箭头指针的 1x 位图；`avatars/` 是演示站头像照片（与官网 vendor 的 avatars 同源的一份拷贝）。
- 每帧抓下来当场核对：关闭钮点亮（窗口是活动窗口），带网页的停顿帧网页区是演示站页面底色（登录后的审批台是白底，登录页是浅灰画布）。不通过就中止并保留帧目录。
- 排查用：`--dry-run` 只走流程，不抓帧、不置前；`--frames <目录>` 保留原始帧；`--attach <CDP 端口>` 附着已启动的实例，这时会话默认名的序号不会重置。
- 只在 1x 显示器上验证过，窗口所在屏幕的缩放不是 1x 时直接退出。界面或演示流程改动后重录一遍，并逐帧核对停顿帧。
- 录完后可用 `export-shots.py <帧目录> <官网assets目录> <README assets目录>` 从保留的帧里导出官网静态截图：按帧标签挑出 admin-session / signin-session / reviewer-session / hero-preview 四张（RGBA PNG），转 webp，并把 README 的三语 GIF 同步成官网的 session-switching.*（gif + webp）。改演示站或界面后重录时，静态截图应一并重导，保证官网配图与 GIF 出自同一套画面。
