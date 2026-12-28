export const GUIDES_ZH_CN = [
  {
    slug: 'multi-session-browser',
    title: '什么是多会话浏览器？原理、架构与测试价值解析',
    seoTitle: '什么是多会话浏览器？核心原理、应用场景与开源方案解析',
    metaDescription:
      '全面介绍多会话浏览器（Multi Session Browser / 多会话测试浏览器）的定义、基于 Electron 持久化分区的隔离原理，以及如何解决测试与开发中的多账号互踢痛点。',
    directAnswer:
      '多会话浏览器（Multi Session Browser）是一种在单个桌面应用内为每个会话分配独立 Cookie、localStorage、IndexedDB、缓存与网络代理的专用浏览器，使同一网站上的多个账号能够长期同时保持登录状态而不互相挤下线。',
    heroSummary:
      '相比频繁清空缓存、堆叠无痕窗口或安装多个浏览器，多会话测试浏览器通过 Electron 原生持久化分区（persist:sess-<id>）与 F12 会话绑定 DevTools，让多账号并行变得像切换列表行一样简单。',
    screenshot: {
      file: 'reviewer-session.zh-CN.webp',
      alt: '多会话测试浏览器在同一窗口中同时保留 Admin 与 Reviewer 两个隔离会话',
      caption: '左侧管理多账号会话，右侧同一测试站点下 Admin 与 Reviewer 同时在线互不干扰。'
    },
    sections: [
      {
        heading: '传统浏览器为什么无法胜任多账号并发？',
        paragraphs: [
          '普通浏览器的所有标签页共享同一套用户数据目录。只要你在新标签登录账号 B，服务端下发的 Set-Cookie 就会覆盖账号 A 的凭证，导致账号 A 立刻失效或数据串号。',
          '无痕模式关闭即清空，无法沉淀日常测试环境；Chrome 多 Profile 虽然隔离了环境，但每个账号都要占用一个完整的独立窗口，在 5–10 个角色之间切换极易迷失。'
        ]
      },
      {
        heading: '多会话测试浏览器的架构优势',
        paragraphs: [
          '本项目（PZRvm/multi-session-browser）基于 Electron 45 与 Chromium WebContentsView 构建。主进程在 registry.ts 中为每个会话强制分配 persist:sess-<id> 分区，在内核存储层实现物理级分离。',
          '配合工作区过滤、1–4 窗格会话内分栏、单会话 HTTP/SOCKS5 代理及 F12 专属 DevTools，测试与开发人员可在同一套桌面工作台中高效完成多账号验证。'
        ]
      }
    ],
    steps: [
      '下载并打开多会话测试浏览器（macOS 或 Windows）。',
      '在默认会话中打开测试站点并登录第一个账号（例如 Admin）。',
      '点击侧栏左下角「+ 新建会话」，双击重命名为 Reviewer。',
      '在新会话打开同一网址并登录第二个账号，点击侧栏即可无损切换两个已登录环境。',
      '随时按 F12 唤起当前激活会话的原生 DevTools 检查请求与存储。'
    ],
    capabilities: [
      '每会话独立 Chromium 持久化分区（persist:sess-<id>）',
      '支持工作区分组过滤、会话克隆与拖拽排序',
      '关闭重启后自动恢复工作区、会话、标签页与分栏布局',
      '纯本地持久化存储，MIT 开源免费，零账号绑定与遥测'
    ],
    limitations: [
      '非反检测指纹浏览器：不篡改 Canvas、WebGL、字体或硬件设备指纹。',
      '官方安装包目前提供 macOS（Apple Silicon / Intel）与 Windows x64；Linux 需通过源码构建。'
    ],
    sourceRefs: [
      { label: 'src/main/browser/registry.ts（会话分区分配单源）', path: 'src/main/browser/registry.ts' },
      { label: 'src/main/store.ts（sessions.json 原子持久化）', path: 'src/main/store.ts' },
      { label: 'PRODUCT.md（产品事实与核心边界）', path: 'PRODUCT.md' }
    ],
    faq: [
      {
        q: '多会话浏览器会为每个账号启动一套完整的浏览器安装包吗？',
        a: '不会。所有会话共享同一 Electron Chromium 运行时，仅在磁盘 Partitions/sess-<id> 目录下各自持有独立的存储分区，资源开销远低于多开独立浏览器。'
      },
      {
        q: '最适合哪些人使用？',
        a: '软件测试工程师（QA）、全栈与前端开发工程师，以及需要长期在同一网站管理多个不同角色账号的技术用户。'
      }
    ],
    relatedSlugs: ['session-isolation', 'multi-account-browser', 'qa-testing-browser']
  },
  {
    slug: 'multi-account-browser',
    title: '如何在一个浏览器中同时登录同一网站的多个账号？',
    seoTitle: '如何在一个浏览器同时登录多个账号？同一网站多开不互踢指南',
    metaDescription:
      '手把手教你如何在同一网站同时登录多个账号而不互踢、不串号。对比无痕窗口、多 Profile 与多会话测试浏览器的隔离效果与 Chrome 登录态导入方法。',
    directAnswer:
      '想在一个浏览器里同时登录同一网站的多个账号，必须让每个账号拥有独立的 Chromium 存储分区，而不是共用普通标签页。使用多会话测试浏览器，只需在左侧栏新建对应数量的会话即可同时保持多账号长期在线。',
    heroSummary:
      '无论是测试同一后台的不同租户、多角色审批流，还是管理多个业务测试号，每个会话都拥有互不干扰的登录凭证与状态恢复能力。',
    screenshot: {
      file: 'session-switching.zh-CN.webp',
      alt: '在多会话测试浏览器同一测试站点同时登录 Admin 与 Reviewer 并自由切换',
      caption: '真实录屏：同一测试站点下 Admin 与 Reviewer 并行在线、一键切换。'
    },
    sections: [
      {
        heading: '为什么开新标签页还是会把旧账号挤下线？',
        paragraphs: [
          '同一站点下的所有普通标签页共用一份 Cookie 罐、localStorage 与 IndexedDB。当你在第二个标签提交登录请求，后端返回的凭证会直接覆盖第一个标签的身份。',
          '通过将每个账号隔离在独立的 persist:sess-<id> 分区中，哪怕打开完全相同的 URL，两个会话在服务端看来也是两个完全无关的浏览器客户端。'
        ]
      },
      {
        heading: '快速迁移：直接导入本机 Chrome 已登录态',
        paragraphs: [
          '如果你已在 Chrome 中登录了某个常用测试账号，可利用内置「Chrome 数据导入」功能，先通过 dry-run 预览即将导入的站点数据，再按需将 Cookie、localStorage、历史记录或 IndexedDB 快照导入指定会话。'
        ]
      }
    ],
    steps: [
      '打开多会话测试浏览器，按账号数量新建对应会话（如「管理员」「审核员」「普通用户」）。',
      '如有现成 Chrome 登录环境，右键或经设置入口执行 Chrome 数据导入。',
      '在每个会话中访问同一目标网址并分别完成登录。',
      '需要同时对比两个账号画面时，可将其中一个标签拖出为独立窗口并排摆放。'
    ],
    capabilities: [
      '本地会话数量无限制，点击左侧栏瞬间无刷新切换',
      '支持会话克隆与独立 HTTP/SOCKS5 代理配置',
      'Chrome Profile 探测、dry-run 预览与四类型数据导入',
      '拖出独立窗口与 1–4 窗格分栏联动'
    ],
    limitations: [
      '若目标网站服务端针对同一账号 ID 强制单设备踢出，客户端隔离无法阻止服务端主动使旧 Token 失效；若网站按 IP 限流，可为会话配置独立代理。',
      '不提供浏览器指纹修改能力，不用于绕过风控或反爬虫检测。'
    ],
    sourceRefs: [
      { label: 'src/main/sessions.ts（会话创建、重命名与克隆）', path: 'src/main/sessions.ts' },
      { label: 'src/main/browser/chromeImport/（Chrome 登录态导入）', path: 'src/main/browser/chromeImport' }
    ],
    faq: [
      {
        q: '能把两个不同账号的页面左右并排放在屏幕上同时看吗？',
        a: '可以。将第二个会话的标签页拖出成为独立窗口，即可与主窗口并排放置；两个窗口各自保持原始会话分区绑定与完整隔离。'
      },
      {
        q: 'Chrome 数据导入遇到站点冲突怎么办？',
        a: '导入前会弹出原生冲突裁决提示，由你一次性选择「以 Chrome 为准」或「以当前会话为准」，绝不静默覆盖。'
      }
    ],
    relatedSlugs: ['cookie-isolation', 'multi-session-browser', 'sessionbox-alternative']
  },
  {
    slug: 'session-isolation',
    title: '浏览器会话隔离的工作原理：Electron 分区与视图模型',
    seoTitle: '浏览器会话隔离工作原理 — Electron Partition 与 WebContentsView 详解',
    metaDescription:
      '深入解析多会话测试浏览器如何通过 Electron session.fromPartition、WebContentsView、独立代理引擎与原子状态落盘实现 100% 物理会话隔离。',
    directAnswer:
      '浏览器会话隔离的底层关键在于由主进程为每个会话分配独立的 Electron 持久化分区（persist:sess-<id>），并由 WebContentsView 承载网页渲染，在 Chromium 存储与网络层实现原生隔离，而非脆弱的 JS 注入劫持。',
    heroSummary:
      '前端 Hook document.cookie 无法拦截 HttpOnly Cookie，也挡不住 IndexedDB 和 Service Worker 串号。原生分区隔离则从内核边界彻底切断交叉污染。',
    screenshot: {
      file: 'admin-session.zh-CN.webp',
      alt: 'Admin 会话运行在独立的 Chromium 持久化分区中',
      caption: '侧栏每条会话在主进程均对应独立 TabManager 与 WebContentsView 实例组。'
    },
    sections: [
      {
        heading: '为什么内核级分区远胜过扩展 JS 拦截？',
        paragraphs: [
          '仅靠网页脚本改写 document.cookie 的扩展很容易在 HttpOnly Cookie、SameSite 策略、BroadcastChannel 或 SharedWorker 面前失效，且存在竞争条件。',
          '多会话测试浏览器在 src/main/browser/registry.ts 中通过 session.fromPartition("persist:sess-" + id) 实例化独立 Session，让 Chromium 原生管理各自磁盘目录下的 Cookies、Cache 与站点存储。'
        ]
      },
      {
        heading: '三进程边界与销毁闭环',
        paragraphs: [
          '渲染层（React 19 + Ant Design 6 + Zustand 5）仅负责外壳界面，禁止访问 Node 或 Electron API；所有网页直接挂载在主进程管理的 WebContentsView 中。',
          '永久删除会话时，主进程会先封闭并排空对应的扩展 Session、释放注册表引用，再清理磁盘分区目录，防止惰性重建空目录导致数据残留。'
        ]
      }
    ],
    steps: [
      '主进程校验会话 ID 格式并派生合法分区字符串 persist:sess-<id>。',
      'TabManager 按需创建绑定该分区的 WebContentsView 页面与分栏窗格。',
      'SessionProxyEngine 独立设置该分区的代理规则，确保手动代理优先于扩展代理。',
      'store.mutateSnapshot 串行原子落盘 sessions.json，并在降级或异常时保护已有数据。'
    ],
    capabilities: [
      'HttpOnly Cookie、Cache、IndexedDB 与 Worker 的全量分区隔离',
      '主进程/Preload/Renderer 严格权限隔离',
      '会话删除时的扩展排空与磁盘分区清理机制',
      'v1 至 v6 数据结构兼容迁移与降级保护'
    ],
    limitations: [
      '隔离边界覆盖存储与代理配置，不包含操作系统硬件指纹与图形渲染特征伪装。',
      '扩展包安装为全局管理，运行时状态按会话分区隔离。'
    ],
    sourceRefs: [
      { label: 'src/main/browser/registry.ts', path: 'src/main/browser/registry.ts' },
      { label: 'src/main/browser/manager.ts', path: 'src/main/browser/manager.ts' },
      { label: 'book/guidelines/architecture.md', path: 'book/guidelines/architecture.md' }
    ],
    faq: [
      {
        q: '为什么不用 iframe 或已废弃的 BrowserView？',
        a: 'iframe 会被目标站点的 X-Frame-Options/CSP 拦截且共享会话存储；BrowserView 在新版 Electron 中已废弃。WebContentsView 是 Electron 45 官方现代视图原语。'
      },
      {
        q: '不同会话之间会共享 Service Worker 吗？',
        a: '不会。Service Worker 归属各自的 Electron Session 分区，会话 A 的后台脚本不会拦截会话 B 的网络请求。'
      }
    ],
    relatedSlugs: ['cookie-isolation', 'privacy-and-data-isolation', 'developer-testing']
  },
  {
    slug: 'cookie-isolation',
    title: '如何彻底隔离不同账号的 Cookie、localStorage 与 IndexedDB？',
    seoTitle: '隔离浏览器多账号 Cookie、localStorage 与 IndexedDB 实战',
    metaDescription:
      '解决 Web 应用鉴权 Token 串号难题：如何同时隔离 HttpOnly Cookie、localStorage JWT 与 IndexedDB 离线状态，并用 F12 独立核验。',
    directAnswer:
      '现代 Web 应用同时依赖 HttpOnly Cookie、localStorage 中的 Token 与 IndexedDB 本地缓存，单一清理或仅靠 JS 隔离必定漏网。最可靠的方法是在独立 Chromium 分区中运行每个账号，使三类存储从物理目录层面彻底隔离。',
    heroSummary:
      '很多人以为隔离了 Cookie 就万事大吉，结果切账号后页面依然显示旧用户名——因为 JWT 或用户配置存在 localStorage 或 IndexedDB 里。',
    screenshot: {
      file: 'signin-session.zh-CN.webp',
      alt: '第二个会话打开相同测试地址时呈现纯净未登录状态，无继承任何 Cookie 或存储',
      caption: '会话 2 打开相同测试网址时，Cookie、localStorage 与 IndexedDB 均为空白初始态。'
    },
    sections: [
      {
        heading: '现代前端鉴权状态都藏在哪里？',
        paragraphs: [
          '除传统服务端下发的 HttpOnly / Secure Cookie 外，React/Vue 单页应用普遍将访问令牌（Access Token）、租户 ID 与 UI 状态保存在 localStorage、sessionStorage 以及 IndexedDB 中。',
          '多会话测试浏览器把这些底层文件全部拆分进各自的 Partitions/sess-<id> 目录，确保账号之间没有任何可见交集。'
        ]
      },
      {
        heading: '用 F12 Application 面板实时对照不同账号存储',
        paragraphs: [
          '在会话 A 按 F12 打开 DevTools 的 Application 面板查看 Cookie 与 Local Storage，再切换到会话 B 按 F12，你会看到完全独立的键值对，修改其中一方不会影响另一方。'
        ]
      }
    ],
    steps: [
      '为每个测试身份创建独立会话。',
      '在会话 1 登录账号 A 后，按 F12 检查 Application → Cookies 与 Local Storage。',
      '切换至会话 2 打开同一页面，确认登录态干净且不携带任何会话 1 的键。',
      '如需复用本机 Chrome 登录状态，可使用 Chrome 导入功能按站点精确导入 Cookie 与 localStorage。'
    ],
    capabilities: [
      'HttpOnly Cookie、JS Cookie、localStorage、sessionStorage、IndexedDB 全面隔离',
      'F12 一键打开当前会话专属 Application 存储检视面板',
      '支持从本机 Chrome 导入 Cookie、localStorage 与 IndexedDB 站点快照',
      '删除会话时同步清理对应磁盘分区数据'
    ],
    limitations: [
      '从 Chrome 导入 IndexedDB 时会执行 schema 版本兼容门禁，版本过新时如实拒绝导入而不静默破坏数据；冲突裁决采用整份替换语义。',
      'Windows 平台 Chrome 启用 App-Bound Encryption 的部分 Cookie 记录暂不支持解密导入。'
    ],
    sourceRefs: [
      { label: 'src/main/browser/chromeImport/', path: 'src/main/browser/chromeImport' },
      { label: 'src/main/browser/devtools.ts', path: 'src/main/browser/devtools.ts' }
    ],
    faq: [
      {
        q: '在一个会话里清空站点缓存或退出登录，会影响其他会话吗？',
        a: '完全不会。清除存储、退出登录或 DevTools 修改仅作用于当前所在会话分区。'
      },
      {
        q: 'HttpOnly 与 SameSite=Lax/Strict 的 Cookie 也能正常隔离吗？',
        a: '可以，因为隔离发生在 Chromium 网络栈和底层存储引擎，所有标准 Cookie 属性行为与原版 Chrome 一致。'
      }
    ],
    relatedSlugs: ['session-isolation', 'multi-account-browser', 'developer-testing']
  },
  {
    slug: 'qa-testing-browser',
    title: '软件测试人员（QA）如何高效进行多账号并发测试？',
    seoTitle: '软件测试专用多账号浏览器 — QA 多角色并发与缺陷取证指南',
    metaDescription:
      '软件测试工程师如何利用多会话测试浏览器组织测试矩阵、配置单会话独立代理并借助内置截图编辑器与录屏高效提单。',
    directAnswer:
      '软件测试人员可以利用多会话测试浏览器将不同测试环境与账号按工作区分组，在一个窗口内并行挂起多个账号，借助单会话 HTTP/SOCKS5 代理验证地域或白名单规则，并用 F12 DevTools、截图编辑器与录屏快速沉淀缺陷证据。',
    heroSummary:
      '手工探索性测试与回归测试最怕“登出再登录”打断思路。让整个测试角色矩阵一直在线，把时间花在验证业务逻辑而不是清理浏览器缓存上。',
    screenshot: {
      file: 'reviewer-session.zh-CN.webp',
      alt: '多会话测试浏览器顶部工具栏提供快速截图、录屏与 F12 调试入口',
      caption: '工具栏内置截图编辑器、快速录屏与当前会话 DevTools 触发钮。'
    },
    sections: [
      {
        heading: '用工作区与会话备注管理复杂测试矩阵',
        paragraphs: [
          '通过左上角工作区下拉框按项目或迭代隔离视野（支持输入关键词实时过滤），会话行两行清晰展示「会话名称 + 账号备注/当前页面标题」，再多测试号也不会混淆。'
        ]
      },
      {
        heading: '独立代理、出口 IP 校验与即时缺陷留证',
        paragraphs: [
          '测试多地域灰度或 IP 访问控制时，可为单个会话设置带鉴权的 HTTP/SOCKS5 代理，并直接点击「检测出口 IP」确认该会话已通过代理出网。',
          '复现到问题后，直接点击工具栏相机按钮截图（自动复制 PNG 并可打开内置标注编辑器）或录屏保存本地，无缝贴入缺陷单。'
        ]
      }
    ],
    steps: [
      '新建当前迭代的工作区（如「v2.4 权限回归」）。',
      '批量创建对应角色会话并填写清晰账号备注，或直接克隆已有模板会话。',
      '按需为指定会话配置 HTTP/SOCKS5 代理并测试出口 IP。',
      '并行完成业务流测试，按 F12 截取接口响应，使用内置截图/录屏功能输出证据。'
    ],
    capabilities: [
      '工作区分组过滤、会话克隆、行内备注与拖拽排序',
      '内置快速截图（含编辑器）与快速录屏工具',
      '单会话 HTTP/SOCKS5 代理与出口 IP 一键探测',
      '支持 Chrome 扩展安装（含 SwitchyOmega 兼容与自研取证插件）'
    ],
    limitations: [
      '本工具聚焦人工探索性测试与并发调试，不包含自动录制回放脚本引擎（CI 自动化建议结合 Playwright）。',
      '仅直接发布 macOS 与 Windows 安装包，Linux 环境需自行源码构建。'
    ],
    sourceRefs: [
      { label: 'src/main/browser/capture.ts（截图与录屏）', path: 'src/main/browser/capture.ts' },
      { label: 'src/main/browser/proxy.ts（独立代理与出口 IP）', path: 'src/main/browser/proxy.ts' },
      { label: 'PRODUCT.md', path: 'PRODUCT.md' }
    ],
    faq: [
      {
        q: '能直接克隆配置好代理的会话吗？',
        a: '可以。克隆会话会同时继承并应用源会话的代理配置，方便快速复制出多组同链路测试环境。'
      },
      {
        q: '截图和录屏文件保存在哪里？',
        a: '截图默认复制到系统剪贴板并可经弹窗下载或进入编辑器标注；录屏直接保存为本地磁盘视频文件。'
      }
    ],
    relatedSlugs: ['multi-role-testing', 'developer-testing', 'browser-profile-management']
  },
  {
    slug: 'multi-role-testing',
    title: '如何同时测试管理员、审核员与普通用户等多角色权限？',
    seoTitle: '多角色并发测试实战 — 同时验证管理员、审核员与普通用户权限',
    metaDescription:
      '详细演示如何在同一台电脑上同时操作 Admin、Reviewer 与普通用户三个账号，利用独立窗口与 1–4 窗格分栏完成 RBAC 权限与审批流联调。',
    directAnswer:
      '要同时测试管理员、审核员与普通用户角色，只需在多会话测试浏览器中为每个角色建立独立会话并保持登录态；如需同屏对照两个不同账号的界面变化，可把其中一个会话标签拖出为独立窗口并排查看。',
    heroSummary:
      '权限越权与状态同步缺陷往往只发生在跨角色交互的几秒钟内。同时盯住两端画面，再也不用靠反复登录猜状态。',
    screenshot: {
      file: 'session-switching.zh-CN.webp',
      alt: 'Admin 与 Reviewer 在同一测试工作台各自保持登录并即时切换',
      caption: '在左侧栏一秒切换角色，或拖出独立窗口实现同屏并排联调。'
    },
    sections: [
      {
        heading: '跨角色审批流与越权撤销测试',
        paragraphs: [
          '会话 1 登录普通用户提交工单，会话 2 登录审核员立即看到待办并批准，会话 3 登录超级管理员收回权限——随后直接切回会话 1 验证接口是否正确拦截越权操作。'
        ]
      },
      {
        heading: '会话内 1–4 窗格分栏与跨窗口合并',
        paragraphs: [
          'v1.2.0 起支持在单个会话内按左右、上下或四宫格分栏，最多同时查看 4 个页面（例如在管理员会话里左栏看用户列表、右栏看审计日志）。而当你需要两个不同账号并排显示时，直接将另一个会话的标签拖出成独立窗口即可。'
        ]
      }
    ],
    steps: [
      '新建「Admin」「Reviewer」「User」三个会话并分别完成登录。',
      '将「Reviewer」的标签拖出到屏幕右侧形成独立窗口（保留自身独立 Cookie 分区）。',
      '在主窗口点击「Admin」的标签栏分栏按钮，拆分出控制台与操作日志双窗格。',
      '一侧提交变更，另一侧实时观察状态更新与 F12 Network 接口返回值。'
    ],
    capabilities: [
      '多角色会话秒级切换与状态持久保留',
      '标签页拖出形成独立窗口、支持一键「合并回主窗」',
      '会话内 1–4 窗格分栏与拖放四向落区拆分',
      '每个窗格支持独立的 Chrome 式悬浮页内查找条'
    ],
    limitations: [
      '同一窗口内的分栏窗格属于同一个当前选中会话（共享该账号登录态）；若要同屏展示两个不同账号，请使用「拖出独立窗口」功能。'
    ],
    sourceRefs: [
      { label: 'src/main/browser/splitPicker.ts', path: 'src/main/browser/splitPicker.ts' },
      { label: 'src/main/browser/windows.ts', path: 'src/main/browser/windows.ts' },
      { label: 'book/changelogs/2026-12/zh-CN/release-notes-v1.3.1.md', path: 'book/changelogs/2026-12/zh-CN/release-notes-v1.3.1.md' }
    ],
    faq: [
      {
        q: '拖出去的独立窗口还能按 F12 调试吗？',
        a: '可以。独立窗口同样支持 F12 打开该会话专属 DevTools，甚至也支持在独立窗口内继续使用分栏布局。'
      },
      {
        q: '退出软件后分栏比例还会保存吗？',
        a: '会。分栏布局树与分界线比例（钳制在 25%–75%）会随会话数据一并落盘，下次启动自动还原。'
      }
    ],
    relatedSlugs: ['qa-testing-browser', 'multi-account-browser', 'developer-testing']
  },
  {
    slug: 'sessionbox-alternative',
    title: 'SessionBox 免费开源替代方案——Multi Session Browser 全面对比',
    seoTitle: 'SessionBox 免费开源替代品推荐 — Multi Session Browser 对比评测',
    metaDescription:
      '寻找免费、无账号数量限制的 SessionBox 替代方案？客观对比 Multi Session Browser 与 SessionBox 在隔离原理、费用、DevTools 与隐私上的差异。',
    directAnswer:
      '如果你在寻找免费开源的 SessionBox 替代品，Multi Session Browser 提供了无会话数量限制的 Chromium 物理分区隔离、纯本地数据持久化、单会话代理、1–4 窗格分栏以及 F12 专属 DevTools——MIT 开源协议，无需任何订阅费用。',
    heroSummary:
      '许多测试和开发团队习惯 SessionBox 的多会话思路，但受限于免费额度、闭源隐私顾虑或订阅成本，正在转向可审计的开源桌面工具。',
    screenshot: {
      file: 'reviewer-session.zh-CN.webp',
      alt: '作为 SessionBox 免费开源替代品的 Multi Session Browser 主界面',
      caption: 'MIT 开源桌面端方案：不限制本地会话数，无需登录云端账号。'
    },
    sections: [
      {
        heading: '与 SessionBox (One) 的真实能力对比',
        paragraphs: [
          'SessionBox 提供扩展与商业桌面版本，免费层通常有并发或会话数量限制，专业与团队订阅约在 $12–$60+/月区间，且核心逻辑闭源。',
          'Multi Session Browser 完全基于 MIT 开源协议免费提供：所有会话与 Cookie 均保留在本机磁盘，不经过任何云端同步服务，同时面向软件测试深度强化了 F12 DevTools 绑定与分栏对比体验。'
        ]
      },
      {
        heading: '何时选本项目，何时选其他方案？',
        paragraphs: [
          '如果你需要稳定、可免费无限开测试账号、可抓包调试且希望代码完全开源透明的桌面工作台，Multi Session Browser 是理想选择。',
          '如果你追求的是广告账号防关联或硬件指纹伪装，应考虑 GoLogin / Multilogin 等商业指纹浏览器——本项目明确不做指纹伪装。'
        ]
      }
    ],
    steps: [
      '从 GitHub Releases 下载 Multi Session Browser 安装包，无需注册即可运行。',
      '通过 Chrome 数据导入把旧工作流中的 Cookie 与历史快速迁入独立会话。',
      '使用工作区管理测试分组，按需开启单会话 HTTP/SOCKS5 代理。',
      '享受无限制的多账号并行登录与原生 F12 调试。'
    ],
    capabilities: [
      '100% 免费开源（MIT），无会话数量或并发数上限',
      '基于 Chromium 分区的原生隔离，覆盖 HttpOnly Cookie 与 IndexedDB',
      '原生 F12 会话绑定 DevTools 与 1–4 窗格分栏',
      '零云端账号绑定，全部数据本地可控'
    ],
    limitations: [
      '独立桌面端应用形态，并非嵌入现有 Chrome 窗口的浏览器扩展。',
      '不提供多设备云端同步功能，也不提供反检测指纹伪装。'
    ],
    sourceRefs: [
      { label: 'LICENSE（MIT 开源许可）', path: 'LICENSE' },
      { label: 'src/main/browser/registry.ts', path: 'src/main/browser/registry.ts' },
      { label: 'PRODUCT.md', path: 'PRODUCT.md' }
    ],
    faq: [
      {
        q: '这个开源替代品以后会收费或限制免费会话数吗？',
        a: '仓库以 MIT 协议开源，全部本地隔离逻辑运行在你自己电脑上，无任何服务端校验或会话配额限制。'
      },
      {
        q: '需要自己编译源码才能用吗？',
        a: '不需要。GitHub Releases 直接提供 macOS（Apple Silicon / Intel）与 Windows x64 安装包；Linux 用户可按 README 步骤从源码一键打包。'
      }
    ],
    relatedSlugs: ['firefox-containers-alternative', 'multi-account-browser', 'privacy-and-data-isolation']
  },
  {
    slug: 'firefox-containers-alternative',
    title: 'Firefox Containers 替代方案：基于 Chromium 内核的多会话桌面工作台',
    seoTitle: 'Firefox Multi-Account Containers 的 Chromium 替代方案',
    metaDescription:
      '需要在 Chrome/Chromium 内核下获得 Firefox 多账号容器体验？了解 Multi Session Browser 如何提供工作区隔离、F12 调试与 Chrome 扩展兼容。',
    directAnswer:
      'Multi Session Browser 为习惯 Firefox Multi-Account Containers（多账号容器）的测试与开发人员提供了基于 Chromium（Electron 45）的独立桌面替代方案，补充了工作区分组、单会话代理、1–4 窗格分栏与 Chrome 登录态导入能力。',
    heroSummary:
      'Firefox 容器扩展很优秀，但在测试“必须用 Chromium 验证”的 Web 产品或需要分离多窗口与代理时，往往需要一款原生 Chromium 多会话桌面浏览器。',
    screenshot: {
      file: 'admin-session.zh-CN.webp',
      alt: '在 Chromium 内核下使用左侧会话侧栏隔离多个测试身份',
      caption: '基于 Chromium 内核与原生 Chrome 交互习惯的多会话工作台。'
    },
    sections: [
      {
        heading: '为什么团队需要 Chromium 生态的容器替代方案？',
        paragraphs: [
          '国内大量企业级后台、Electron 联调项目与前端组件库将 Chrome/Blink 作为首测基线。使用 Firefox 容器有时无法复现 Blink 特有的渲染、DevTools 性能分析或 Chrome 扩展行为。',
          '此外，Firefox 容器将不同身份的标签混排在同一个顶部标签栏，长周期测试容易点错容器；而多会话测试浏览器以「左侧会话为第一公民」，每个账号拥有完全独立的标签栏与状态。'
        ]
      },
      {
        heading: '开箱即用的 Chrome 生态衔接',
        paragraphs: [
          '不仅渲染引擎与 Chrome 一致，你还可以通过内置 Chrome 导入工具把日常 Chrome Profile 数据直接迁入对应会话，并安装 CRX 或 Chrome 商店扩展配合测试。'
        ]
      }
    ],
    steps: [
      '安装 Multi Session Browser 桌面端。',
      '将原本分散在 Firefox 各容器中的测试账号分别创建为独立会话。',
      '使用左上角工作区功能对不同项目或客户环境归类。',
      '直接在 Chromium 内核下按 F12 调试，享受一致的网页表现与开发者工具体验。'
    ],
    capabilities: [
      'Electron 45 / Chromium 内核，与 Chrome 网页表现和 DevTools 一致',
      '会话级标签隔离（不会在顶栏误混入其他账号标签）',
      '支持工作区过滤、独立代理、Chrome 扩展与 Chrome 数据导入',
      '同样坚持免费开源（MIT）与纯本地数据存储'
    ],
    limitations: [
      '与 Firefox Containers 一样，本项目不篡改设备指纹。',
      '作为独立桌面客户端运行，不作为 Chrome 扩展加载。'
    ],
    sourceRefs: [
      { label: 'package.json（Electron 45 架构）', path: 'package.json' },
      { label: 'src/main/extensions/（Chrome 扩展兼容层）', path: 'src/main/extensions' }
    ],
    faq: [
      {
        q: '支持安装原本在 Chrome 里用的开发扩展吗？',
        a: '支持。可通过本地 CRX 文件、Chrome 商店商品页或商店 ID 安装，并在不同会话间隔离运行。'
      },
      {
        q: '为什么 Chrome 官方没有提供完全一样的内置功能？',
        a: 'Chrome 多 Profile 需要每个身份开一个完整独立窗口，缺乏轻量的侧栏会话切换器与会话内分栏工作台体验。'
      }
    ],
    relatedSlugs: ['sessionbox-alternative', 'browser-profile-management', 'qa-testing-browser']
  },
  {
    slug: 'browser-profile-management',
    title: '浏览器配置文件（Profile）与独立会话、工作区管理对比',
    seoTitle: '浏览器配置文件管理 vs 独立会话与工作区 — 多账号组织实践',
    metaDescription:
      '对比 Chrome 多用户配置文件与 Multi Session Browser 会话/工作区模型，了解如何高效管理十几个隔离测试环境而不再被窗口淹没。',
    directAnswer:
      'Chrome 多用户配置文件会把每个账号拆成独立桌面窗口，在多角色测试时导致窗口泛滥与切换低效；而 Multi Session Browser 将每个物理隔离分区抽象为轻量会话，并支持按工作区分类过滤，同时具备单窗口集中管理与按需拖出独立窗口的灵活性。',
    heroSummary:
      '当你需要同时维护 10 个测试环境或客户账号时，桌面任务栏堆满 Chrome 窗口只会拖慢节奏。用工作区与会话把秩序收回来。',
    screenshot: {
      file: 'reviewer-session.zh-CN.webp',
      alt: '使用工作区与安静侧栏集中管理多个独立测试会话',
      caption: '工作区下拉支持输入过滤，侧栏双行展示会话名与备注。'
    },
    sections: [
      {
        heading: '传统多 Profile 模式的管理痛点',
        paragraphs: [
          '每个 Chrome Profile 都要重复占据完整系统窗口、独立书签与 Dock/任务栏图标；测试结束后删除临时 Profile 往往需要反复点开管理弹窗或手动清理磁盘目录。'
        ]
      },
      {
        heading: '工作区 + 会话两层模型的设计平衡',
        paragraphs: [
          '多会话测试浏览器以「工作区（Workspace）」作为组织视野，以「会话（Session）」作为隔离单元：同一个工作区内可以放多个互相隔离的账号，切换工作区自动更新左侧视野与激活焦点，未建工作区时界面保持零额外干扰。'
        ]
      }
    ],
    steps: [
      '点击侧栏工作区下拉框新建项目分组（如「电商后台」「支付联调」）。',
      '在当前工作区内按需新建、重命名、克隆或拖拽排序会话。',
      '通过会话行右侧菜单将已有会话移动到其他工作区，或从本机 Chrome Profile 直接导入历史数据。',
      '删除不再需要的测试工作区时，按原生弹窗选择「一并删除会话」或「移入未分组」。'
    ],
    capabilities: [
      '工作区过滤视野、关键词检索与键盘导航',
      '会话行双击重命名、备注编辑、克隆与拖拽排序',
      '全局外观（跟随系统 / 白天 / 黑夜）与三语（简中/繁中/英文）支持',
      '工作区、会话归属与上次选中焦点重启完整恢复'
    ],
    limitations: [
      '工作区仅承担组织归类职责，同一工作区下的不同会话依然保持 100% 存储与代理隔离。'
    ],
    sourceRefs: [
      { label: 'src/main/workspacePickerWindow.ts', path: 'src/main/workspacePickerWindow.ts' },
      { label: 'src/main/sessions.ts', path: 'src/main/sessions.ts' }
    ],
    faq: [
      {
        q: '把两个会话放进同一个工作区，它们会共享 Cookie 吗？',
        a: '绝对不会。工作区只用于侧栏筛选和项目分组，每个会话仍然各自对应独立的 persist:sess-<id> 存储分区。'
      },
      {
        q: '不创建工作区可以直接用吗？',
        a: '可以。未创建自定义工作区时界面默认展示全部会话，没有任何多余配置负担。'
      }
    ],
    relatedSlugs: ['multi-session-browser', 'qa-testing-browser', 'privacy-and-data-isolation']
  },
  {
    slug: 'developer-testing',
    title: '前端开发与多用户调试实践：F12 专属 DevTools 与分栏联调',
    seoTitle: '前端开发多用户调试指南 — 会话绑定 F12 DevTools 与分栏实战',
    metaDescription:
      '前端与全栈工程师如何在 localhost 与预发环境高效调试 OAuth、多租户、WebSocket 协同与角色鉴权？详解 F12 会话绑定 DevTools 与 1–4 窗格分栏。',
    directAnswer:
      '前端开发在联调多租户权限、OAuth 回跳、CSRF 校验或 WebSocket 双端推送时，可以利用多会话测试浏览器在同一工作台打开多个本地开发身份，通过 F12 一键唤起绑定当前会话的原生 DevTools 并自动记忆浮动窗几何状态。',
    heroSummary:
      '再也不用一边在普通 Chrome 调用户 A、一边去隐身窗口翻用户 B 的控制台。每个会话拥有自己的 Network、Console 与 Application 面板。',
    screenshot: {
      file: 'admin-session.zh-CN.webp',
      alt: '工具栏右侧提供快捷 DevTools 触发钮与快捷键 F12 绑定',
      caption: '按 F12 唤起当前会话页面的 Chromium DevTools，按 Esc 快速收起。'
    },
    sections: [
      {
        heading: '会跟随会话自动切换的 F12 原生 DevTools',
        paragraphs: [
          '在多会话测试浏览器中，DevTools 严格绑定到具体网页的 webContents，而非泛泛绑定整个窗口。v1.3.2 进一步完善了浮动 DevTools 的自动跟随机制：切走会话时浮动调试窗自动隐藏，切回原会话时原样恢复，彻底避免误看旧账号的 Network 面板。'
        ]
      },
      {
        heading: '地址栏多引擎搜索、悬浮查找与开发扩展',
        paragraphs: [
          '地址栏支持基于当前会话历史的行内自动补全与 Tab 切换 9 家搜索引擎；页内查找采用 Chrome 式右上角悬浮卡（v1.3.1 起不遮挡网页四周点击）；同时支持安装 React Developer Tools 等常见前端开发插件。'
        ]
      }
    ],
    steps: [
      '在会话 1 与会话 2 同时打开 http://localhost:5173（或本地开发端口）。',
      '分别以两个角色账号登录，验证不同 JWT / Cookie 下的前端路由守卫表现。',
      '在会话 1 按 F12 检查 Network 请求头与 WebSocket 帧，并支持切换设备模拟。',
      '使用 1–4 窗格分栏或拖出独立窗口，同步观察双端实时消息推送与状态更新。'
    ],
    capabilities: [
      'F12 唤起 / Esc 关闭的会话级原生 DevTools（含设备模拟与浮动位置记忆）',
      '切走会话自动隐藏 stale 浮动调试窗，切回自动恢复（v1.3.2）',
      '1–4 窗格分栏与 Chrome 式页内悬浮查找条',
      '支持加载 CRX / Chrome Web Store 开发者扩展'
    ],
    limitations: [
      '由于原版 Chromium DevTools 设备模拟已支持 User-Agent 与弱网模拟，本项目已主动裁撤独立的自定义 UA 与弱网模拟入口，避免功能冗余。'
    ],
    sourceRefs: [
      { label: 'src/main/browser/devtools.ts', path: 'src/main/browser/devtools.ts' },
      { label: 'src/main/browser/devtoolsWindowState.ts', path: 'src/main/browser/devtoolsWindowState.ts' },
      { label: 'src/main/browser/findBarWindow.ts', path: 'src/main/browser/findBarWindow.ts' }
    ],
    faq: [
      {
        q: '把标签拖出成独立窗口后，原来打开的 DevTools 会断开吗？',
        a: '不会。跨窗口转移保留原 webContents 实例与已绑定的 DevTools 实例，调试上下文无缝延续。'
      },
      {
        q: '为什么推荐用本工具而不是直接开多个无痕窗口做前端联调？',
        a: '多会话测试浏览器不仅支持持久化保存 localhost 测试态、按会话记录独立历史补全，还自带会话绑定 F12、单会话代理与分栏。'
      }
    ],
    relatedSlugs: ['session-isolation', 'multi-role-testing', 'cookie-isolation']
  },
  {
    slug: 'privacy-and-data-isolation',
    title: '多会话浏览器的数据存储位置、隐私保护与安全边界说明',
    seoTitle: '多会话测试浏览器隐私与本地数据存储说明 — 透明安全边界',
    metaDescription:
      '详尽说明多会话测试浏览器的本地磁盘存储路径、原子写入与降级保护、无遥测声明，以及代理凭据存储和平台签名等透明安全边界。',
    directAnswer:
      '多会话测试浏览器坚持 100% 本地优先架构：所有会话 Cookie、缓存、历史记录与配置文件都只存储在你电脑本地的 Electron userData 目录中，无注册账号、无云同步、无埋点遥测；删除会话会彻底清除对应分区目录。',
    heroSummary:
      '面向测试与开发团队，内部系统的测试凭证比普通网页更敏感。用真实的目录结构、代码机制和客观风险提示代替空洞的隐私口号。',
    screenshot: {
      file: 'signin-session.zh-CN.webp',
      alt: '零账号绑定与零云同步的纯本地隔离会话界面',
      caption: '无需登录任何云端账号，全部数据驻留于用户本地目录。'
    },
    sections: [
      {
        heading: '本地文件结构与原子持久化',
        paragraphs: [
          '主进程通过 src/main/store.ts 将工作区、会话元数据、标签列表与分栏结构以原子写方式保存至 <userData>/sessions.json，并提供 schema 升级迁移与降级损坏保护。',
          '每个会话的浏览器底层数据位于 <userData>/Partitions/sess-<id>，会话历史独立保存在 <userData>/history/。'
        ]
      },
      {
        heading: '透明边界声明（请团队评估时留意）',
        paragraphs: [
          '1) 单会话配置的 HTTP/SOCKS5 代理用户名与密码目前在本地以明文 JSON 保存在 sessions.json 中（已在 PRODUCT.md 如实声明），建议配合操作系统磁盘加密（如 macOS 文件保险箱 / Windows BitLocker）使用。',
          '2) 扩展 preload 由主进程独占受限注册（ADR-006），IPC 通信校验 sender 身份；macOS 安装包使用 ad-hoc 签名，应用内更新使用 Sparkle EdDSA 验签。'
        ]
      }
    ],
    steps: [
      '在设置窗 → 关于页可直接查看并打开本机数据目录位置。',
      '删除任意测试会话后，主进程会自动排空并清理对应 Partitions/sess-<id> 目录。',
      '需要完整清零重置时，点击设置侧栏左下角「恢复出厂设置…」按原生确认框一键清空所有数据。'
    ],
    capabilities: [
      '零账号体系、零云同步、零使用统计遥测',
      'sessions.json 原子写与数据降级保护',
      '删除会话物理清理分区；支持一键恢复出厂设置',
      '主进程受限扩展 preload 注册与 EdDSA 更新签名校验'
    ],
    limitations: [
      '本地代理凭据以明文落盘在 sessions.json 中，高敏感凭据请留意本机访问权限控制。',
      '本产品不提供浏览器指纹混淆或反检测匿名化能力。'
    ],
    sourceRefs: [
      { label: 'src/main/factoryReset.ts（恢复出厂与数据清理）', path: 'src/main/factoryReset.ts' },
      { label: 'book/docs/decisions/ADR-006-host-owned-extension-preloads.md', path: 'book/docs/decisions/ADR-006-host-owned-extension-preloads.md' },
      { label: 'PRODUCT.md', path: 'PRODUCT.md' }
    ],
    faq: [
      {
        q: '使用过程中软件会向第三方服务器上传 Cookie 或访问历史吗？',
        a: '绝对不会。软件除向 GitHub Releases 检查更新（可在构建期关闭）以及用户主动在测试会话中访问的目标网站外，没有任何数据上报行为。'
      },
      {
        q: '为什么删除会话与卸载插件弹窗勾选「下次不再提示」后在设置里找不到开关？',
        a: '按 v1.3.2 极简设置设计，恢复这些确认提示统一收口在「恢复出厂设置」操作中，减少多余配置行。'
      }
    ],
    relatedSlugs: ['session-isolation', 'cookie-isolation', 'browser-profile-management']
  },
  {
    slug: 'ecommerce-multi-account-browser',
    title: '电商多账号浏览器：店铺与卖家运营工作流',
    seoTitle: '电商多账号浏览器 — 会话隔离，不做指纹伪装',
    metaDescription:
      '多个店铺/市场账号并排常驻登录：每账号独立 Cookie、独立代理，一窗管理。诚实边界：只做会话隔离，不做 Canvas/WebGL 指纹伪装。',
    directAnswer:
      '可以——Multi Session Browser 适合电商多账号场景：每个店铺账号登录都在独立的 Cookie/storage 分区里，支持每账号独立 HTTP/SOCKS5 代理，全部会话在同一窗口并排常驻。诚实的边界是：它只做会话隔离，不伪装 Canvas、WebGL、字体或硬件指纹；适合你自己掌握的店铺运营、订单核对、客服登录，不是规避平台风控的反检测工具。',
    heroSummary:
      '运营多个店铺或市场账号的卖家、代理运营团队，可以把全部账号同时保持登录——每个账号一个独立 Chromium 分区，需要时绑定各自的出口 IP。',
    screenshot: {
      file: 'reviewer-session.zh-CN.webp',
      alt: '多个隔离的店铺账号会话在 Multi Session Browser 中并排运行',
      caption: '每个市场账号住在自己的分区里，登录互不覆盖。'
    },
    sections: [
      {
        heading: '电商多账号运营真正需要什么',
        paragraphs: [
          '在多个市场开店（或运营品牌店与区域店）意味着持续的上下文切换：店铺后台、卖家中心、广告控制台、客服收件箱，各有各的登录。普通标签页互相覆盖 Cookie，账号整天互相踢下线。',
          '会话隔离解决的是真实的运营痛点：每个账号永久保持登录，1–4 分屏同时盯仪表盘和订单队列，每个会话可绑定独立代理，让每家店走对网络出口。'
        ]
      },
      {
        heading: '诚实的边界：会话隔离不等于反检测',
        paragraphs: [
          'Multi Session Browser 运行标准 Chromium，从不修改指纹。只靠 Cookie 识别设备的平台会看到干净、独立的登录；使用激进 Canvas/WebGL/设备评分的平台，仍会看到所有账号背后是同一台主机。',
          '如果你的工作流必须指纹伪装，那是另一个品类（反检测浏览器）——Multi Session Browser 刻意不做，也不该用它来规避平台风控。请用于你有权操作的正规运营场景。'
        ]
      }
    ],
    steps: [
      '每个店铺账号建一个会话，双击侧栏条目按店铺或区域命名。',
      '账号需要独立网络身份时，为该会话绑定 HTTP/SOCKS5 代理并运行内置出口 IP 检查。',
      '在各会话内登录对应店铺账号；重启后登录状态保留。',
      '用分屏或拖出独立窗口，同时盯仪表盘、订单与客服收件箱。',
      '卖家账号已在桌面 Chrome 里登录过的，可先用内置 Chrome 导入流程迁进会话。'
    ],
    capabilities: [
      '店铺后台、卖家中心、广告控制台登录：不限数量的隔离会话',
      '每会话独立 HTTP/SOCKS5 代理（带认证）与一键出口 IP 验证',
      '1–4 分屏与独立窗口，多店并行监控',
      '登录、标签与布局重启后还原；100% 本地，零遥测'
    ],
    limitations: [
      '不是反检测浏览器：不伪装 Canvas、WebGL、字体或硬件指纹，激进设备评分的平台会看到所有账号共用同一硬件。',
      '平台按 IP 识别设备时请按会话绑定代理；Cookie 隔离本身不能改变出口 IP。',
      '只用于你有权操作的账号；会话隔离面向正规运营，不是规避平台反滥用系统的工具。'
    ],
    sourceRefs: [
      { label: 'src/main/browser/proxy.ts（每会话代理）', path: 'src/main/browser/proxy.ts' },
      { label: 'src/main/browser/registry.ts（分区分配）', path: 'src/main/browser/registry.ts' },
      { label: 'PRODUCT.md', path: 'PRODUCT.md' }
    ],
    faq: [
      {
        q: '同一市场能否安全地运营多个卖家账号？',
        a: '技术上可以——每个账号有完全独立的 Cookie 罐和可选的专属代理。但一个市场是否允许同一主体多账号，由平台自身政策决定；Multi Session Browser 不协助规避这些政策。'
      },
      {
        q: '平台会发现我的账号共用一台电脑吗？',
        a: '如果平台做浏览器指纹评分，会发现——所有会话运行在同一硬件上的同一套 Chromium。Multi Session Browser 不是反检测浏览器，也刻意不隐藏这一点。'
      }
    ],
    relatedSlugs: ['multi-account-browser', 'sessionbox-alternative', 'privacy-and-data-isolation']
  },
  {
    slug: 'switch-accounts-without-logging-out',
    title: '多角色权限测试不登出切账号的方案对比',
    seoTitle: '多角色权限测试不登出切账号的方案对比 — 四类路线优劣与选型',
    metaDescription:
      '在同一网站同时测试管理员、审核员与普通用户而不互相登出：对比浏览器多配置/容器、会话切换类扩展、独立多会话浏览器与自动化/后端模拟四类路线的隔离深度、持久化、DevTools 与成本，并给出选型建议。',
    directAnswer:
      '在同一网站上测试多个角色而不互相登出，可选方案归为四类路：浏览器原生多配置/容器（Chrome Profile、Firefox 容器）、会话切换类浏览器扩展、独立多会话浏览器、自动化与后端模拟。前三类都能让多账号同时在线：浏览器多配置免费但每个账号一个独立窗口、角色一多窗口管理混乱，Firefox 容器绑死 Firefox 内核，会话扩展大多只替换 Cookie、对存放在 localStorage/IndexedDB 的登录态经常失效；独立多会话浏览器（如开源免费的 Multi Session Browser）为每个会话分配 Chromium 持久化分区，磁盘级隔离并以 F12 提供会话绑定 DevTools；自动化与后端模拟适合回归与长流程验证，但分别依赖脚本能力与开发排期配合。',
    heroSummary:
      '四种路线各有边界：免费的未必顺手（窗口乱、内核绑定），顺手的未必隔离得深（扩展只换 Cookie）。一张对比表讲清同时在线、隔离层级、持久化、DevTools 与成本，再分别说清什么时候该选哪一个。',
    screenshot: {
      file: 'session-switching.zh-CN.webp',
      alt: '同一测试站点下管理员与审核员两个隔离会话并排保持登录',
      caption: '多个角色会话长期在线，切换只点一下侧栏，无需登出再登录。'
    },
    sections: [
      {
        heading: '四类路线对比总表',
        paragraphs: [
          '按「同时在线、隔离层级、持久化、DevTools、成本」五个维度对齐如下，其中独立多会话浏览器一栏以本项目的实际能力为准（MIT 开源，免费）。'
        ],
        table: {
          headers: ['路线', '同时在线', '隔离层级', '持久化', 'DevTools', '成本'],
          rows: [
            [
              '浏览器原生：Chrome/Edge 多 Profile、Firefox 容器、无痕窗口',
              'Profile 间可并存；无痕窗口为临时会话',
              'Profile 或容器级隔离 Cookie（Firefox 容器绑死 Firefox 内核）',
              'Profile 持久保留；无痕窗口关闭即清空',
              '每个窗口手动打开，无会话绑定',
              '免费（系统内置）'
            ],
            [
              '会话切换类扩展：SessionBox、Multisession、Cookie 快照类',
              '部分同窗并存，部分为「替换当前标签」',
              '扩展 JS 层为主，常覆盖不到 localStorage/IndexedDB',
              '依扩展实现，部分依赖云端同步',
              '沿用宿主浏览器，无法按账号对照',
              '免费额度 + 订阅（SessionBox One 约 $12–60+/月）'
            ],
            [
              '独立多会话浏览器：Multi Session Browser',
              '会话数量不限，侧栏点击即切',
              'Chromium persist:sess-<id> 分区：Cookie/localStorage/sessionStorage/IndexedDB/缓存磁盘级分离',
              '重启后登录态与布局完整保留',
              'F12 与当前会话 1:1 绑定',
              '免费 · MIT 开源'
            ],
            [
              '自动化与后端模拟：Playwright/Cypress 多 context、后端 Impersonate',
              '脚本可并发多 context',
              '浏览器 context 级或服务端会话级',
              '默认内存态，落盘需额外配置',
              '无常规 F12，改用 Playwright Inspector/trace',
              '免费开源；后端方案需开发排期'
            ]
          ]
        }
      },
      {
        heading: '路线一：浏览器原生多配置与容器，能做到与做不到',
        paragraphs: [
          '能做到：Chrome/Edge 多 Profile 给每个角色一套独立用户数据目录，Cookie 与 localStorage 天然分开、登录态持久保留，完全免费；Firefox Multi-Account Containers 用彩色标签容器在同一窗口隔离多组 Cookie，并排对照体验不错。',
          '做不到：每个 Chrome Profile 都是一个完整的独立系统窗口，角色一多任务栏就堆满窗口、切换全靠系统级窗口切换；Firefox 容器绑死 Firefox 内核，当产品必须以 Chromium/Chrome 行为为准时帮不上忙；无痕窗口只适合临时角色，关闭即清空。'
        ]
      },
      {
        heading: '路线二：会话切换类扩展，能做到与做不到',
        paragraphs: [
          '能做到：SessionBox、Multisession、Account Switcher 等扩展在同一个窗口保存多组会话并一键切换，CookieVault 等快照类工具可保存/恢复 Cookie，上手最快、不必离开常用浏览器。',
          '做不到：多数扩展工作在 JS 层、主要替换 Cookie，而现代单页应用普遍把访问令牌存在 localStorage、sessionStorage 或 IndexedDB，只换 Cookie 切换后页面仍会显示旧身份或数据串号；Manifest V3 的限制也让老扩展能力下降。商业扩展（如 SessionBox One）免费层有限制并按月订阅；DevTools 仍是宿主浏览器的那一个，无法按账号分别查看存储与网络。'
        ]
      },
      {
        heading: '路线三：独立多会话浏览器，能做到与做不到',
        paragraphs: [
          '能做到：Ghost Browser、uTools 影子浏览器、Multi Session Browser 等独立客户端把「多会话」做成产品本体。其中开源的 Multi Session Browser（MIT、免费、纯本地）面向软件测试场景：每个会话一个 Chromium 持久化分区（persist:sess-<id>），Cookie、localStorage、sessionStorage、IndexedDB 与缓存在磁盘上物理分离、重启保留；F12 打开的 DevTools 与当前会话 1:1 绑定；支持 1–4 窗格分栏、会话克隆、工作区分组、按会话 HTTP/SOCKS5 代理（代理账密以明文 JSON 存本地）、Chrome 数据导入与按会话隔离的扩展。',
          '做不到与定位差异：指纹类商业浏览器（AdsPower、Multilogin）隔离强且可配代理，但按反检测定位收费订阅，普通权限测试用不上指纹伪装、成本偏重——本项目同样明确不做指纹伪装。Multi Session Browser 自身的边界也要讲清：macOS 安装包 ad-hoc 签名未公证、Windows 安装包未签名、暂无 Linux 官方包（需源码构建）；无自动化 API，不能录制回放脚本。'
        ]
      },
      {
        heading: '路线四：自动化与后端模拟，能做到与做不到',
        paragraphs: [
          '能做到：Playwright/Cypress 为每个角色建一个独立 context（浏览器级隔离），是自动化回归的标准做法；后端提供「模拟为某用户」（Impersonate）能力则是企业内部最高效的路线，测试直接以目标角色身份操作系统，不依赖浏览器环境隔离。',
          '做不到：Playwright 是自动化框架，不是日常手工浏览工具，没有常规 F12，也不适合手工探索性测试；后端 Impersonate 需要开发排期配合，测试第三方网站或外包验收时根本无从使用。'
        ]
      },
      {
        heading: '什么时候选 Multi Session Browser',
        paragraphs: [
          '你要做的是人工多角色并发测试或前端联调：角色矩阵要长期在线、需要按会话分别抓包与查看存储、需要并排对照不同角色的界面、希望工具免费开源且全程本地可审计。它不替代自动化框架，而是把手工测试里「登出再登录」的时间省下来。'
        ],
        links: [
          { label: '多角色并排测试实战（分栏与独立窗口）', slug: 'multi-role-testing' },
          { label: '会话隔离原理：persist:sess-<id> 分区', slug: 'session-isolation' },
          { label: '隔离 Cookie、localStorage 与 IndexedDB', slug: 'cookie-isolation' },
          { label: '同一网站多账号同时登录', slug: 'multi-account-browser' }
        ]
      },
      {
        heading: '什么时候选别的方案',
        paragraphs: [
          '自动化回归优先 → Playwright 多 context；后端代码可改 → 推动开发做 Impersonate，一劳永逸；只在 Firefox 内核验证 → Multi-Account Containers；临时看一眼另一个角色 → 无痕窗口足够；需要伪装浏览器指纹规避平台风控 → 那是反检测浏览器的品类，本项目明确不做，也请遵守目标平台的规则。'
        ]
      }
    ],
    steps: [
      '按角色数量新建会话，双击侧栏条目命名为管理员、审核员、普通用户等。',
      '在每个会话中打开同一测试网址，分别完成登录；如已有现成 Chrome 登录态，可先执行 Chrome 数据导入。',
      '需要并排对照时，用 1–4 窗格分栏观察同一账号的多个页面，或把其他会话的标签拖出为独立窗口。',
      '按 F12 唤起当前会话的 DevTools，在 Network 与 Application 面板核对接口权限与存储隔离。',
      '收工直接关闭：重启后各角色登录态、标签与分栏布局自动恢复，无需重新登录。'
    ],
    capabilities: [
      '每角色一个独立会话：Chromium persist:sess-<id> 分区在磁盘级隔离 Cookie、localStorage、sessionStorage、IndexedDB 与缓存',
      'F12 DevTools 与当前会话 1:1 绑定，按账号分别查看 Network 与 Application 存储',
      '1–4 窗格分栏与拖出独立窗口，同屏并排对照不同角色界面',
      '工作区分组、会话克隆、按会话 HTTP/SOCKS5 代理（账密明文 JSON 存本地）与 Chrome 数据导入'
    ],
    limitations: [
      '定位手工探索性测试与前端联调：无自动化 API 与脚本回放，CI 自动化回归请配合 Playwright 等框架。',
      '不做指纹伪装/反检测；macOS 安装包 ad-hoc 签名未公证、Windows 安装包未签名，暂无 Linux 官方包（需源码构建）。'
    ],
    sourceRefs: [
      { label: 'src/main/browser/registry.ts（会话分区分配单源）', path: 'src/main/browser/registry.ts' },
      { label: 'src/main/browser/devtools.ts（会话绑定 DevTools）', path: 'src/main/browser/devtools.ts' },
      { label: 'PRODUCT.md（产品事实与边界声明）', path: 'PRODUCT.md' }
    ],
    faq: [
      {
        q: '只换 Cookie 的扩展切完账号，页面为什么还显示旧身份？',
        a: '单页应用普遍把访问令牌保存在 localStorage、sessionStorage 或 IndexedDB 里。扩展若只替换 Cookie，这些键值仍是旧账号的，前端初始化时依旧按旧身份渲染。要彻底切换，需要让整类存储一起隔离——独立分区或多 context 方案才能做到。'
      },
      {
        q: '已经在用 Playwright 多 context，还需要多会话浏览器吗？',
        a: '两者定位互补。Playwright 多 context 适合可脚本化的回归测试；手工探索性测试、跨角色交互联调与按会话抓包取证用桌面多会话浏览器更直接，二者可以并存使用。'
      }
    ],
    relatedSlugs: ['multi-role-testing', 'multi-account-browser', 'sessionbox-alternative']
  }
]
