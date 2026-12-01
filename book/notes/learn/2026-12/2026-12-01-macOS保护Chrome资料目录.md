---
description: macOS 27.2.1 从 LaunchServices 启动时会拒绝应用直接枚举 Chrome 资料目录，终端启动可能掩盖问题
tags: [macos, chrome-import, eperm, permissions]
---

# macOS 导入权限要从 LaunchServices 启动验证

同一个 1.1.12 安装包从终端启动时可以枚举 Chrome 用户资料目录。经 LaunchServices 启动的隔离实例读取同一目录时报 `EPERM`。应用在建立选择窗口前吞掉这个错误，右键命令因此没有反馈。用临时应用会话和系统启动入口可以复现，验收只需确认资料列表出现，实际数据导入另用夹具验证。

系统目录选择器可以让用户明确授权 Chrome 默认目录。读取权限落在系统，导入过程继续使用主进程确定的原始路径。遇到拒绝访问要反馈，路径缺失则显示未检测到 Chrome。[Mozilla 实装记录](https://bugzilla.mozilla.org/show_bug.cgi?id=2078922)
