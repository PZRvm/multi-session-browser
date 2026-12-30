# 电商多账号浏览器：店铺与卖家运营工作流

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-CN/ecommerce-multi-account-browser/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.13 (2026-12-30) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

可以——Multi Session Browser 适合电商多账号场景：每个店铺账号登录都在独立的 Cookie/storage 分区里，支持每账号独立 HTTP/SOCKS5 代理，全部会话在同一窗口并排常驻。诚实的边界是：它只做会话隔离，不伪装 Canvas、WebGL、字体或硬件指纹；适合你自己掌握的店铺运营、订单核对、客服登录，不是规避平台风控的反检测工具。

运营多个店铺或市场账号的卖家、代理运营团队，可以把全部账号同时保持登录——每个账号一个独立 Chromium 分区，需要时绑定各自的出口 IP。

## 电商多账号运营真正需要什么

在多个市场开店（或运营品牌店与区域店）意味着持续的上下文切换：店铺后台、卖家中心、广告控制台、客服收件箱，各有各的登录。普通标签页互相覆盖 Cookie，账号整天互相踢下线。

会话隔离解决的是真实的运营痛点：每个账号永久保持登录，1–4 分屏同时盯仪表盘和订单队列，每个会话可绑定独立代理，让每家店走对网络出口。

## 诚实的边界：会话隔离不等于反检测

Multi Session Browser 运行标准 Chromium，从不修改指纹。只靠 Cookie 识别设备的平台会看到干净、独立的登录；使用激进 Canvas/WebGL/设备评分的平台，仍会看到所有账号背后是同一台主机。

如果你的工作流必须指纹伪装，那是另一个品类（反检测浏览器）——Multi Session Browser 刻意不做，也不该用它来规避平台风控。请用于你有权操作的正规运营场景。

## Step-by-Step Workflow

1. 每个店铺账号建一个会话，双击侧栏条目按店铺或区域命名。
2. 账号需要独立网络身份时，为该会话绑定 HTTP/SOCKS5 代理并运行内置出口 IP 检查。
3. 在各会话内登录对应店铺账号；重启后登录状态保留。
4. 用分屏或拖出独立窗口，同时盯仪表盘、订单与客服收件箱。
5. 卖家账号已在桌面 Chrome 里登录过的，可先用内置 Chrome 导入流程迁进会话。

## Real Capabilities Used

- 店铺后台、卖家中心、广告控制台登录：不限数量的隔离会话
- 每会话独立 HTTP/SOCKS5 代理（带认证）与一键出口 IP 验证
- 1–4 分屏与独立窗口，多店并行监控
- 登录、标签与布局重启后还原；100% 本地，零遥测

## Scope & Limitations

- 不是反检测浏览器：不伪装 Canvas、WebGL、字体或硬件指纹，激进设备评分的平台会看到所有账号共用同一硬件。
- 平台按 IP 识别设备时请按会话绑定代理；Cookie 隔离本身不能改变出口 IP。
- 只用于你有权操作的账号；会话隔离面向正规运营，不是规避平台反滥用系统的工具。

## FAQ

### 同一市场能否安全地运营多个卖家账号？

技术上可以——每个账号有完全独立的 Cookie 罐和可选的专属代理。但一个市场是否允许同一主体多账号，由平台自身政策决定；Multi Session Browser 不协助规避这些政策。

### 平台会发现我的账号共用一台电脑吗？

如果平台做浏览器指纹评分，会发现——所有会话运行在同一硬件上的同一套 Chromium。Multi Session Browser 不是反检测浏览器，也刻意不隐藏这一点。

## Source References

- `src/main/browser/proxy.ts` — src/main/browser/proxy.ts（每会话代理） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/proxy.ts)
- `src/main/browser/registry.ts` — src/main/browser/registry.ts（分区分配） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/registry.ts)
- `PRODUCT.md` — PRODUCT.md (https://github.com/PZRvm/multi-session-browser/blob/main/PRODUCT.md)
