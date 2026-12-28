export const GUIDES_ZH_TW = [
  {
    slug: 'multi-session-browser',
    title: '什麼是多會話瀏覽器？原理、架構與測試價值解析',
    seoTitle: '什麼是多會話瀏覽器？核心原理、應用場景與開源方案解析',
    metaDescription:
      '全面介紹多會話瀏覽器（Multi Session Browser / 多會話測試瀏覽器）的定義、基於 Electron 持久化分區的隔離原理，以及如何解決測試與開發中的多帳號互踢痛點。',
    directAnswer:
      '多會話瀏覽器（Multi Session Browser）是一種在單一桌面應用程式內為每個會話配置獨立 Cookie、localStorage、IndexedDB、快取與網路代理的專用瀏覽器，讓同一網站上的多個帳號能夠長期同時保持登入狀態而不互相擠下線。',
    heroSummary:
      '相較於頻繁清除快取、堆疊無痕視窗或安裝多套瀏覽器，多會話測試瀏覽器透過 Electron 原生持久化分區（persist:sess-<id>）與 F12 會話綁定 DevTools，讓多帳號平行操作像切換清單項目般簡單。',
    screenshot: {
      file: 'reviewer-session.zh-TW.webp',
      alt: '多會話測試瀏覽器在同一視窗中同時保留 Admin 與 Reviewer 兩個隔離會話',
      caption: '左側管理多帳號會話，右側同一測試網站下 Admin 與 Reviewer 同時在線互不干擾。'
    },
    sections: [
      {
        heading: '傳統瀏覽器為什麼無法勝任多帳號併發？',
        paragraphs: [
          '普通瀏覽器的所有分頁共用同一份使用者資料目錄。只要你在新分頁登入帳號 B，伺服器下發的 Set-Cookie 就會覆蓋帳號 A 的憑證，導致帳號 A 立即失效或資料串號。',
          '無痕模式關閉即清除，無法沉澱日常測試環境；Chrome 多設定檔雖然隔離了環境，但每個帳號都要佔用一個完整的獨立視窗，在 5–10 個角色之間切換極易迷失。'
        ]
      },
      {
        heading: '多會話測試瀏覽器的架構優勢',
        paragraphs: [
          '本專案（PZRvm/multi-session-browser）基於 Electron 45 與 Chromium WebContentsView 建置。主處理程序於 registry.ts 中為每個會話強制分配 persist:sess-<id> 分區，在核心儲存層達成實體級分離。',
          '搭配工作區過濾、1–4 窗格會話內分欄、單會話 HTTP/SOCKS5 代理及 F12 專屬 DevTools，測試與開發人員可在同一套桌面工作台中高效完成多帳號驗證。'
        ]
      }
    ],
    steps: [
      '下載並開啟多會話測試瀏覽器（macOS 或 Windows）。',
      '在預設會話中開啟測試網站並登入第一個帳號（例如 Admin）。',
      '點擊側欄左下角「+ 新增會話」，雙擊重新命名為 Reviewer。',
      '於新會話開啟同一網址並登入第二個帳號，點擊側欄即可無損切換兩個已登入環境。',
      '隨時按 F12 喚起目前啟用會話的原生 DevTools 檢查請求與儲存空間。'
    ],
    capabilities: [
      '每會話獨立 Chromium 持久化分區（persist:sess-<id>）',
      '支援工作區分組過濾、會話克隆與拖曳排序',
      '關閉重新啟動後自動恢復工作區、會話、分頁與分欄佈局',
      '純本機持久化儲存，MIT 開源免費，零帳號綁定與遙測'
    ],
    limitations: [
      '非反偵測指紋瀏覽器：不竄改 Canvas、WebGL、字型或硬體裝置指紋。',
      '官方安裝檔目前提供 macOS（Apple Silicon / Intel）與 Windows x64；Linux 需從原始碼建置。'
    ],
    sourceRefs: [
      { label: 'src/main/browser/registry.ts（會話分區分配單源）', path: 'src/main/browser/registry.ts' },
      { label: 'src/main/store.ts（sessions.json 原子持久化）', path: 'src/main/store.ts' },
      { label: 'PRODUCT.md（產品事實與核心邊界）', path: 'PRODUCT.md' }
    ],
    faq: [
      {
        q: '多會話瀏覽器會為每個帳號啟動一套完整的瀏覽器安裝包嗎？',
        a: '不會。所有會話共用同一 Electron Chromium 執行環境，僅於磁碟 Partitions/sess-<id> 目錄下各自持有獨立的儲存分區，資源開銷遠低於多開獨立瀏覽器。'
      },
      {
        q: '最適合哪些人使用？',
        a: '軟體測試工程師（QA）、全端與前端開發工程師，以及需要長期在同一網站管理多個不同角色帳號的技術使用者。'
      }
    ],
    relatedSlugs: ['session-isolation', 'multi-account-browser', 'qa-testing-browser']
  },
  {
    slug: 'multi-account-browser',
    title: '如何在一個瀏覽器中同時登入同一網站的多個帳號？',
    seoTitle: '如何在一個瀏覽器同時登入多個帳號？同一網站多開不互踢指南',
    metaDescription:
      '手把手教你如何在同一網站同時登入多個帳號而不互踢、不串號。對比無痕視窗、多 Profile 與多會話測試瀏覽器的隔離效果與 Chrome 登入態匯入方法。',
    directAnswer:
      '想在一個瀏覽器裡同時登入同一網站的多個帳號，必須讓每個帳號擁有獨立的 Chromium 儲存分區，而不是共用普通分頁。使用多會話測試瀏覽器，只需在左側欄新建對應數量的會話即可同時保持多帳號長期在線。',
    heroSummary:
      '無論是測試同一後台的不同租戶、多角色審批流，還是管理多個業務測試號，每個會話都擁有互不干擾的登入憑證與狀態恢復能力。',
    screenshot: {
      file: 'session-switching.zh-TW.webp',
      alt: '在多會話測試瀏覽器同一測試網站同時登入 Admin 與 Reviewer 並自由切換',
      caption: '真實錄影：同一測試網站下 Admin 與 Reviewer 平行在線、一鍵切換。'
    },
    sections: [
      {
        heading: '為什麼開新分頁還是會把舊帳號擠下線？',
        paragraphs: [
          '同一網站下的所有普通分頁共用一份 Cookie 罐、localStorage 與 IndexedDB。當你在第二個分頁送出登入請求，後端傳回的憑證會直接覆蓋第一個分頁的身份。',
          '透過將每個帳號隔離在獨立的 persist:sess-<id> 分區中，即使開啟完全相同的網址，兩個會話在伺服器看來也是兩個完全無關的瀏覽器用戶端。'
        ]
      },
      {
        heading: '快速遷移：直接匯入本機 Chrome 已登入狀態',
        paragraphs: [
          '若你已在 Chrome 中登入了某個常用測試帳號，可利用內建「Chrome 資料匯入」功能，先透過 dry-run 預覽即將匯入的站點資料，再依需求將 Cookie、localStorage、歷史記錄或 IndexedDB 快照匯入指定會話。'
        ]
      }
    ],
    steps: [
      '開啟多會話測試瀏覽器，依帳號數量新建對應會話（如「管理員」「審核員」「一般使用者」）。',
      '若有現成 Chrome 登入環境，右鍵或經設定入口執行 Chrome 資料匯入。',
      '於每個會話中造訪同一目標網址並分別完成登入。',
      '需要同時對比兩個帳號畫面時，可將其中一個分頁拖出為獨立視窗並排擺放。'
    ],
    capabilities: [
      '本機會話數量無限制，點擊左側欄瞬間無重新整理切換',
      '支援會話克隆與獨立 HTTP/SOCKS5 代理設定',
      'Chrome Profile 探測、dry-run 預覽與四類型資料匯入',
      '拖出獨立視窗與 1–4 窗格分欄聯動'
    ],
    limitations: [
      '若目標網站伺服器端針對同一帳號 ID 強制單裝置踢出，用戶端隔離無法阻止伺服器主動使舊 Token 失效；若網站依 IP 限流，可為會話設定獨立代理。',
      '不提供瀏覽器指紋修改能力，不用於繞過風控或反爬蟲偵測。'
    ],
    sourceRefs: [
      { label: 'src/main/sessions.ts（會話建立、重新命名與克隆）', path: 'src/main/sessions.ts' },
      { label: 'src/main/browser/chromeImport/（Chrome 登入態匯入）', path: 'src/main/browser/chromeImport' }
    ],
    faq: [
      {
        q: '能把兩個不同帳號的頁面左右並排放在螢幕上同時看嗎？',
        a: '可以。將第二個會話的分頁拖出成為獨立視窗，即可與主視窗並排放置；兩個視窗各自保持原始會話分區綁定與完整隔離。'
      },
      {
        q: 'Chrome 資料匯入遇到站點衝突怎麼辦？',
        a: '匯入前會彈出原生衝突裁決提示，由你一次性選擇「以 Chrome 為準」或「以目前會話為準」，絕不靜默覆蓋。'
      }
    ],
    relatedSlugs: ['cookie-isolation', 'multi-session-browser', 'sessionbox-alternative']
  },
  {
    slug: 'session-isolation',
    title: '瀏覽器會話隔離的工作原理：Electron 分區與視圖模型',
    seoTitle: '瀏覽器會話隔離工作原理 — Electron Partition 與 WebContentsView 詳解',
    metaDescription:
      '深入解析多會話測試瀏覽器如何透過 Electron session.fromPartition、WebContentsView、獨立代理引擎與原子狀態落盤達成 100% 實體會話隔離。',
    directAnswer:
      '瀏覽器會話隔離的底層關鍵在於由主處理程序為每個會話分配獨立的 Electron 持久化分區（persist:sess-<id>），並由 WebContentsView 承載網頁渲染，在 Chromium 儲存與網路層實現原生隔離，而非脆弱的 JS 注入劫持。',
    heroSummary:
      '前端 Hook document.cookie 無法攔截 HttpOnly Cookie，也擋不住 IndexedDB 與 Service Worker 串號。原生分區隔離則從核心邊界徹底切斷交叉污染。',
    screenshot: {
      file: 'admin-session.zh-TW.webp',
      alt: 'Admin 會話執行於獨立的 Chromium 持久化分區中',
      caption: '側欄每條會話於主處理程序均對應獨立 TabManager 與 WebContentsView 實例群組。'
    },
    sections: [
      {
        heading: '為什麼核心級分區遠勝過擴充功能 JS 攔截？',
        paragraphs: [
          '僅靠網頁腳本改寫 document.cookie 的擴充功能很容易在 HttpOnly Cookie、SameSite 策略、BroadcastChannel 或 SharedWorker 面前失效，且存在競爭條件。',
          '多會話測試瀏覽器在 src/main/browser/registry.ts 中透過 session.fromPartition("persist:sess-" + id) 實例化獨立 Session，讓 Chromium 原生管理各自磁碟目錄下的 Cookies、Cache 與站點儲存。'
        ]
      },
      {
        heading: '三處理程序邊界與銷毀閉環',
        paragraphs: [
          '渲染層（React 19 + Ant Design 6 + Zustand 5）僅負責外殼介面，禁止存取 Node 或 Electron API；所有網頁直接掛載於主處理程序管理的 WebContentsView 中。',
          '永久刪除會話時，主處理程序會先封閉並排空對應的擴充功能 Session、釋放註冊表參考，再清理磁碟分區目錄，防止惰性重建空目錄導致資料殘留。'
        ]
      }
    ],
    steps: [
      '主處理程序校驗會話 ID 格式並派生合法分區字串 persist:sess-<id>。',
      'TabManager 按需建立綁定該分區的 WebContentsView 頁面與分欄窗格。',
      'SessionProxyEngine 獨立設定該分區的代理規則，確保手動代理優先於擴充功能代理。',
      'store.mutateSnapshot 序列原子落盤 sessions.json，並於降級或異常時保護既有資料。'
    ],
    capabilities: [
      'HttpOnly Cookie、Cache、IndexedDB 與 Worker 的全量分區隔離',
      '主處理程序/Preload/Renderer 嚴格權限隔離',
      '會話刪除時的擴充排空與磁碟分區清理機制',
      'v1 至 v6 資料結構相容遷移與降級保護'
    ],
    limitations: [
      '隔離邊界涵蓋儲存與代理設定，不包含作業系統硬體指紋與圖形渲染特徵偽裝。',
      '擴充功能套件安裝為全域管理，執行期狀態依會話分區隔離。'
    ],
    sourceRefs: [
      { label: 'src/main/browser/registry.ts', path: 'src/main/browser/registry.ts' },
      { label: 'src/main/browser/manager.ts', path: 'src/main/browser/manager.ts' },
      { label: 'book/guidelines/architecture.md', path: 'book/guidelines/architecture.md' }
    ],
    faq: [
      {
        q: '為什麼不用 iframe 或已廢棄的 BrowserView？',
        a: 'iframe 會被目標站點的 X-Frame-Options/CSP 攔截且共用會話儲存；BrowserView 於新版 Electron 中已廢棄。WebContentsView 是 Electron 45 官方現代視圖原語。'
      },
      {
        q: '不同會話之間會共用 Service Worker 嗎？',
        a: '不會。Service Worker 歸屬各自的 Electron Session 分區，會話 A 的背景腳本不會攔截會話 B 的網路請求。'
      }
    ],
    relatedSlugs: ['cookie-isolation', 'privacy-and-data-isolation', 'developer-testing']
  },
  {
    slug: 'cookie-isolation',
    title: '如何徹底隔離不同帳號的 Cookie、localStorage 與 IndexedDB？',
    seoTitle: '隔離瀏覽器多帳號 Cookie、localStorage 與 IndexedDB 實戰',
    metaDescription:
      '解決 Web 應用驗證 Token 串號難題：如何同時隔離 HttpOnly Cookie、localStorage JWT 與 IndexedDB 離線狀態，並用 F12 獨立核驗。',
    directAnswer:
      '現代 Web 應用同時依賴 HttpOnly Cookie、localStorage 中的 Token 與 IndexedDB 本機快取，單一清理或僅靠 JS 隔離必定漏網。最可靠的方法是在獨立 Chromium 分區中執行每個帳號，使三類儲存從實體目錄層面徹底隔離。',
    heroSummary:
      '許多人以為隔離了 Cookie 就萬事大吉，結果切換帳號後頁面依然顯示舊使用者名稱——因為 JWT 或使用者設定存在 localStorage 或 IndexedDB 裡。',
    screenshot: {
      file: 'signin-session.zh-TW.webp',
      alt: '第二個會話開啟相同測試網址時呈現純淨未登入狀態，無繼承任何 Cookie 或儲存',
      caption: '會話 2 開啟相同測試網址時，Cookie、localStorage 與 IndexedDB 皆為空白初始態。'
    },
    sections: [
      {
        heading: '現代前端驗證狀態都藏在哪裡？',
        paragraphs: [
          '除傳統伺服器端下發的 HttpOnly / Secure Cookie 外，React/Vue 單頁應用普遍將存取權杖（Access Token）、租戶 ID 與 UI 狀態保存於 localStorage、sessionStorage 以及 IndexedDB 中。',
          '多會話測試瀏覽器把這些底層檔案全部拆分進各自的 Partitions/sess-<id> 目錄，確保帳號之間沒有任何可見交集。'
        ]
      },
      {
        heading: '用 F12 Application 面板即時對照不同帳號儲存',
        paragraphs: [
          '在會話 A 按 F12 開啟 DevTools 的 Application 面板查看 Cookie 與 Local Storage，再切換至會話 B 按 F12，你會看到完全獨立的鍵值對，修改其中一方不會影響另一方。'
        ]
      }
    ],
    steps: [
      '為每個測試身份建立獨立會話。',
      '於會話 1 登入帳號 A 後，按 F12 檢查 Application → Cookies 與 Local Storage。',
      '切換至會話 2 開啟同一頁面，確認登入態乾淨且不攜帶任何會話 1 的鍵。',
      '若需複用本機 Chrome 登入狀態，可使用 Chrome 匯入功能依站點精確匯入 Cookie 與 localStorage。'
    ],
    capabilities: [
      'HttpOnly Cookie、JS Cookie、localStorage、sessionStorage、IndexedDB 全面隔離',
      'F12 一鍵開啟目前會話專屬 Application 儲存檢視面板',
      '支援從本機 Chrome 匯入 Cookie、localStorage 與 IndexedDB 站點快照',
      '刪除會話時同步清理對應磁碟分區資料'
    ],
    limitations: [
      '從 Chrome 匯入 IndexedDB 時會執行 schema 版本相容門禁，版本過新時如實拒絕匯入而不靜默破壞資料；衝突裁決採用整份替換語義。',
      'Windows 平台 Chrome 啟用 App-Bound Encryption 的部分 Cookie 記錄暫不支援解密匯入。'
    ],
    sourceRefs: [
      { label: 'src/main/browser/chromeImport/', path: 'src/main/browser/chromeImport' },
      { label: 'src/main/browser/devtools.ts', path: 'src/main/browser/devtools.ts' }
    ],
    faq: [
      {
        q: '在一個會話裡清空站點快取或登出，會影響其他會話嗎？',
        a: '完全不會。清除儲存、登出或 DevTools 修改僅作用於目前所在會話分區。'
      },
      {
        q: 'HttpOnly 與 SameSite=Lax/Strict 的 Cookie 也能正常隔離嗎？',
        a: '可以，因為隔離發生於 Chromium 網路堆疊與底層儲存引擎，所有標準 Cookie 屬性行為與原版 Chrome 一致。'
      }
    ],
    relatedSlugs: ['session-isolation', 'multi-account-browser', 'developer-testing']
  },
  {
    slug: 'qa-testing-browser',
    title: '軟體測試人員（QA）如何高效進行多帳號併發測試？',
    seoTitle: '軟體測試專用多帳號瀏覽器 — QA 多角色併發與缺陷取證指南',
    metaDescription:
      '軟體測試工程師如何利用多會話測試瀏覽器組織測試矩陣、設定單會話獨立代理並藉助內建截圖編輯器與錄屏高效提單。',
    directAnswer:
      '軟體測試人員可利用多會話測試瀏覽器將不同測試環境與帳號依工作區分組，在單一視窗內平行掛起多個帳號，藉助單會話 HTTP/SOCKS5 代理驗證地域或白名單規則，並用 F12 DevTools、截圖編輯器與錄屏快速沉澱缺陷證據。',
    heroSummary:
      '手工探索性測試與回歸測試最怕「登出再登入」打斷思路。讓整個測試角色矩陣一直在線，把時間花在驗證業務邏輯而不是清理瀏覽器快取上。',
    screenshot: {
      file: 'reviewer-session.zh-TW.webp',
      alt: '多會話測試瀏覽器頂部工具列提供快速截圖、錄屏與 F12 除錯入口',
      caption: '工具列內建截圖編輯器、快速錄屏與目前會話 DevTools 觸發鈕。'
    },
    sections: [
      {
        heading: '用工作區與會話備註管理複雜測試矩陣',
        paragraphs: [
          '透過左上角工作區下拉框依專案或迭代隔離視野（支援輸入關鍵字即時過濾），會話行兩行清晰展示「會話名稱 + 帳號備註/目前頁面標題」，再多測試號也不會混淆。'
        ]
      },
      {
        heading: '獨立代理、出口 IP 校驗與即時缺陷留證',
        paragraphs: [
          '測試多地域灰度或 IP 存取控制時，可為單一會話設定帶驗證的 HTTP/SOCKS5 代理，並直接點擊「偵測出口 IP」確認該會話已透過代理出網。',
          '重現問題後，直接點擊工具列相機按鈕截圖（自動複製 PNG 並可開啟內建標註編輯器）或錄屏保存本機，無縫貼入缺陷單。'
        ]
      }
    ],
    steps: [
      '新建目前迭代的工作區（如「v2.4 權限回歸」）。',
      '批次建立對應角色會話並填寫清晰帳號備註，或直接克隆既有範本會話。',
      '依需求為指定會話設定 HTTP/SOCKS5 代理並測試出口 IP。',
      '平行完成業務流測試，按 F12 擷取介面回應，使用內建截圖/錄屏功能輸出證據。'
    ],
    capabilities: [
      '工作區分組過濾、會話克隆、行內備註與拖曳排序',
      '內建快速截圖（含編輯器）與快速錄屏工具',
      '單會話 HTTP/SOCKS5 代理與出口 IP 一鍵探測',
      '支援 Chrome 擴充功能安裝（含 SwitchyOmega 相容與自研取證外掛）'
    ],
    limitations: [
      '本工具聚焦人工探索性測試與併發除錯，不包含自動錄製回放腳本引擎（CI 自動化建議結合 Playwright）。',
      '僅直接發布 macOS 與 Windows 安裝檔，Linux 環境需自行從原始碼建置。'
    ],
    sourceRefs: [
      { label: 'src/main/browser/capture.ts（截圖與錄屏）', path: 'src/main/browser/capture.ts' },
      { label: 'src/main/browser/proxy.ts（獨立代理與出口 IP）', path: 'src/main/browser/proxy.ts' },
      { label: 'PRODUCT.md', path: 'PRODUCT.md' }
    ],
    faq: [
      {
        q: '能直接克隆設定好代理的會話嗎？',
        a: '可以。克隆會話會同時繼承並套用來源會話的代理設定，方便快速複製出多組同鏈路測試環境。'
      },
      {
        q: '截圖與錄屏檔案儲存在哪裡？',
        a: '截圖預設複製到系統剪貼簿並可經彈窗下載或進入編輯器標註；錄屏直接儲存為本機磁碟影片檔案。'
      }
    ],
    relatedSlugs: ['multi-role-testing', 'developer-testing', 'browser-profile-management']
  },
  {
    slug: 'multi-role-testing',
    title: '如何同時測試管理員、審核員與一般使用者等多角色權限？',
    seoTitle: '多角色併發測試實戰 — 同時驗證管理員、審核員與一般使用者權限',
    metaDescription:
      '詳細示範如何在同一台電腦上同時操作 Admin、Reviewer 與一般使用者三個帳號，利用獨立視窗與 1–4 窗格分欄完成 RBAC 權限與審批流串接。',
    directAnswer:
      '要同時測試管理員、審核員與一般使用者角色，只需在多會話測試瀏覽器中為每個角色建立獨立會話並維持登入態；如需同屏對照兩個不同帳號的介面變化，可把其中一個會話分頁拖出為獨立視窗並排檢視。',
    heroSummary:
      '權限越權與狀態同步缺陷往往只發生在跨角色互動的幾秒鐘內。同時盯住兩端畫面，再也不用靠反覆登入猜測狀態。',
    screenshot: {
      file: 'session-switching.zh-TW.webp',
      alt: 'Admin 與 Reviewer 在同一測試工作台各自保持登入並即時切換',
      caption: '在左側欄一秒切換角色，或拖出獨立視窗達成同屏並排除錯。'
    },
    sections: [
      {
        heading: '跨角色審批流與越權撤銷測試',
        paragraphs: [
          '會話 1 登入一般使用者送出工單，會話 2 登入審核員立即看到待辦並核准，會話 3 登入超級管理員收回權限——隨後直接切回會話 1 驗證介面是否正確攔截越權操作。'
        ]
      },
      {
        heading: '會話內 1–4 窗格分欄與跨視窗合併',
        paragraphs: [
          'v1.2.0 起支援於單一會話內按左右、上下或四宮格分欄，最多同時檢視 4 個頁面（例如於管理員會話裡左欄看使用者清單、右欄看稽核日誌）。而當你需要兩個不同帳號並排顯示時，直接將另一個會話的分頁拖出成獨立視窗即可。'
        ]
      }
    ],
    steps: [
      '新建「Admin」「Reviewer」「User」三個會話並分別完成登入。',
      '將「Reviewer」的分頁拖出到螢幕右側形成獨立視窗（保留自身獨立 Cookie 分區）。',
      '在主視窗點擊「Admin」的分頁欄分欄按鈕，拆分出控制台與操作日誌雙窗格。',
      '一側送出變更，另一側即時觀察狀態更新與 F12 Network 介面回傳值。'
    ],
    capabilities: [
      '多角色會話秒級切換與狀態持久保留',
      '分頁拖出形成獨立視窗、支援一鍵「合併回主窗」',
      '會話內 1–4 窗格分欄與拖放四向落區拆分',
      '每個窗格支援獨立的 Chrome 式浮動頁內尋找列'
    ],
    limitations: [
      '同一視窗內的分欄窗格屬於同一個目前選取會話（共用該帳號登入態）；若要同屏展示兩個不同帳號，請使用「拖出獨立視窗」功能。'
    ],
    sourceRefs: [
      { label: 'src/main/browser/splitPicker.ts', path: 'src/main/browser/splitPicker.ts' },
      { label: 'src/main/browser/windows.ts', path: 'src/main/browser/windows.ts' },
      { label: 'book/changelogs/2026-12/zh-TW/release-notes-v1.3.1.md', path: 'book/changelogs/2026-12/zh-TW/release-notes-v1.3.1.md' }
    ],
    faq: [
      {
        q: '拖出去的獨立視窗還能按 F12 除錯嗎？',
        a: '可以。獨立視窗同樣支援 F12 開啟該會話專屬 DevTools，甚至也支援在獨立視窗內繼續使用分欄佈局。'
      },
      {
        q: '退出軟體後分欄比例還會保存嗎？',
        a: '會。分欄佈局樹與分界線比例（鉗制在 25%–75%）會隨會話資料一併落盤，下次啟動自動還原。'
      }
    ],
    relatedSlugs: ['qa-testing-browser', 'multi-account-browser', 'developer-testing']
  },
  {
    slug: 'sessionbox-alternative',
    title: 'SessionBox 免費開源替代方案——Multi Session Browser 全面對比',
    seoTitle: 'SessionBox 免費開源替代品推薦 — Multi Session Browser 對比評測',
    metaDescription:
      '尋找免費、無帳號數量限制的 SessionBox 替代方案？客觀對比 Multi Session Browser 與 SessionBox 在隔離原理、費用、DevTools 與隱私上的差異。',
    directAnswer:
      '如果你在尋找免費開源的 SessionBox 替代品，Multi Session Browser 提供了無會話數量限制的 Chromium 實體分區隔離、純本機資料持久化、單會話代理、1–4 窗格分欄以及 F12 專屬 DevTools——MIT 開源授權，無需任何訂閱費用。',
    heroSummary:
      '許多測試與開發團隊習慣 SessionBox 的多會話思路，但受限於免費額度、閉源隱私顧慮或訂閱成本，正轉向可稽核的開源桌面工具。',
    screenshot: {
      file: 'reviewer-session.zh-TW.webp',
      alt: '作為 SessionBox 免費開源替代品的 Multi Session Browser 主介面',
      caption: 'MIT 開源桌面端方案：不限制本機會話數，無需登入雲端帳號。'
    },
    sections: [
      {
        heading: '與 SessionBox (One) 的真實能力對比',
        paragraphs: [
          'SessionBox 提供擴充功能與商業桌面版本，免費層通常有併發或會話數量限制，專業與團隊訂閱約在 $12–$60+/月區間，且核心邏輯閉源。',
          'Multi Session Browser 完全基於 MIT 開源授權免費提供：所有會話與 Cookie 均保留於本機磁碟，不經過任何雲端同步服務，同時面向軟體測試深度強化了 F12 DevTools 綁定與分欄對比體驗。'
        ]
      },
      {
        heading: '何時選本專案，何時選其他方案？',
        paragraphs: [
          '如果你需要穩定、可免費無限開測試帳號、可擷取封包除錯且希望程式碼完全開源透明的桌面工作台，Multi Session Browser 是理想選擇。',
          '如果你追求的是廣告帳號防關聯或硬體指紋偽裝，應考慮 GoLogin / Multilogin 等商業指紋瀏覽器——本專案明確不做指紋偽裝。'
        ]
      }
    ],
    steps: [
      '從 GitHub Releases 下載 Multi Session Browser 安裝檔，無需註冊即可執行。',
      '透過 Chrome 資料匯入把舊工作流中的 Cookie 與歷史快速遷入獨立會話。',
      '使用工作區管理測試分組，依需求開啟單會話 HTTP/SOCKS5 代理。',
      '享受無限制的多帳號平行登入與原生 F12 除錯。'
    ],
    capabilities: [
      '100% 免費開源（MIT），無會話數量或併發數上限',
      '基於 Chromium 分區的原生隔離，涵蓋 HttpOnly Cookie 與 IndexedDB',
      '原生 F12 會話綁定 DevTools 與 1–4 窗格分欄',
      '零雲端帳號綁定，全部資料本機可控'
    ],
    limitations: [
      '獨立桌面端應用形態，並非嵌入既有 Chrome 視窗的瀏覽器擴充功能。',
      '不提供多裝置雲端同步功能，也不提供反偵測指紋偽裝。'
    ],
    sourceRefs: [
      { label: 'LICENSE（MIT 開源授權）', path: 'LICENSE' },
      { label: 'src/main/browser/registry.ts', path: 'src/main/browser/registry.ts' },
      { label: 'PRODUCT.md', path: 'PRODUCT.md' }
    ],
    faq: [
      {
        q: '這個開源替代品以後會收費或限制免費會話數嗎？',
        a: '倉庫以 MIT 條款開源，全部本機隔離邏輯執行於你自己的電腦，無任何伺服器端校驗或會話配額限制。'
      },
      {
        q: '需要自己編譯原始碼才能用嗎？',
        a: '不需要。GitHub Releases 直接提供 macOS（Apple Silicon / Intel）與 Windows x64 安裝檔；Linux 使用者可依 README 步驟從原始碼建置打包。'
      }
    ],
    relatedSlugs: ['firefox-containers-alternative', 'multi-account-browser', 'privacy-and-data-isolation']
  },
  {
    slug: 'firefox-containers-alternative',
    title: 'Firefox Containers 替代方案：基於 Chromium 核心的多會話桌面工作台',
    seoTitle: 'Firefox 多帳號容器（Multi-Account Containers）的 Chromium 替代方案',
    metaDescription:
      '需要在 Chrome/Chromium 核心下獲得 Firefox 多帳號容器體驗？了解 Multi Session Browser 如何提供工作區隔離、F12 除錯與 Chrome 擴充功能相容。',
    directAnswer:
      'Multi Session Browser 為習慣 Firefox Multi-Account Containers（多帳號容器）的測試與開發人員提供了基於 Chromium（Electron 45）的獨立桌面替代方案，補充了工作區分組、單會話代理、1–4 窗格分欄與 Chrome 登入態匯入能力。',
    heroSummary:
      'Firefox 容器擴充功能很優秀，但在測試「必須用 Chromium 驗證」的 Web 產品或需要分離多視窗與代理時，往往需要一款原生 Chromium 多會話桌面瀏覽器。',
    screenshot: {
      file: 'admin-session.zh-TW.webp',
      alt: '在 Chromium 核心下使用左側會話側欄隔離多個測試身份',
      caption: '基於 Chromium 核心與原生 Chrome 互動習慣的多會話工作台。'
    },
    sections: [
      {
        heading: '為什麼團隊需要 Chromium 生態的容器替代方案？',
        paragraphs: [
          '大量企業級後台、Electron 串接專案與前端元件庫將 Chrome/Blink 作為首測基線。使用 Firefox 容器有時無法重現 Blink 特有的渲染、DevTools 效能分析或 Chrome 擴充功能行為。',
          '此外，Firefox 容器將不同身份的分頁混排在同一個頂部分頁列，長週期測試容易點錯容器；而多會話測試瀏覽器以「左側會話為第一公民」，每個帳號擁有完全獨立的分頁列與狀態。'
        ]
      },
      {
        heading: '開箱即用的 Chrome 生態銜接',
        paragraphs: [
          '不僅渲染引擎與 Chrome 一致，你還可以透過內建 Chrome 匯入工具把日常 Chrome Profile 資料直接遷入對應會話，並安裝 CRX 或 Chrome 商店擴充功能配合測試。'
        ]
      }
    ],
    steps: [
      '安裝 Multi Session Browser 桌面端。',
      '將原本分散在 Firefox 各容器中的測試帳號分別建立為獨立會話。',
      '使用左上角工作區功能對不同專案或客戶環境歸類。',
      '直接在 Chromium 核心下按 F12 除錯，享受一致的網頁表現與開發者工具體驗。'
    ],
    capabilities: [
      'Electron 45 / Chromium 核心，與 Chrome 網頁表現和 DevTools 一致',
      '會話級分頁隔離（不會於頂欄誤混入其他帳號分頁）',
      '支援工作區過濾、獨立代理、Chrome 擴充功能與 Chrome 資料匯入',
      '同樣堅持免費開源（MIT）與純本機資料儲存'
    ],
    limitations: [
      '與 Firefox Containers 一樣，本專案不竄改裝置指紋。',
      '作為獨立桌面用戶端執行，不作為 Chrome 擴充功能載入。'
    ],
    sourceRefs: [
      { label: 'package.json（Electron 45 架構）', path: 'package.json' },
      { label: 'src/main/extensions/（Chrome 擴充功能相容層）', path: 'src/main/extensions' }
    ],
    faq: [
      {
        q: '支援安裝原本在 Chrome 裡用的開發擴充功能嗎？',
        a: '支援。可透過本機 CRX 檔案、Chrome 商店商品頁或商店 ID 安裝，並於不同會話間隔離執行。'
      },
      {
        q: '為什麼 Chrome 官方沒有提供完全一樣的內建功能？',
        a: 'Chrome 多 Profile 需要每個身份開一個完整獨立視窗，缺乏輕量的側欄會話切換器與會話內分欄工作台體驗。'
      }
    ],
    relatedSlugs: ['sessionbox-alternative', 'browser-profile-management', 'qa-testing-browser']
  },
  {
    slug: 'browser-profile-management',
    title: '瀏覽器設定檔（Profile）與獨立會話、工作區管理對比',
    seoTitle: '瀏覽器設定檔管理 vs 獨立會話與工作區 — 多帳號組織實踐',
    metaDescription:
      '對比 Chrome 多使用者設定檔與 Multi Session Browser 會話/工作區模型，了解如何高效管理十幾個隔離測試環境而不再被視窗淹沒。',
    directAnswer:
      'Chrome 多使用者設定檔會把每個帳號拆成獨立桌面視窗，於多角色測試時導致視窗氾濫與切換低效；而 Multi Session Browser 將每個實體隔離分區抽象為輕量會話，並支援依工作區分類過濾，同時具備單視窗集中管理與按需拖出獨立視窗的靈活性。',
    heroSummary:
      '當你需要同時維護 10 個測試環境或客戶帳號時，桌面工作列堆滿 Chrome 視窗只會拖慢節奏。用工作區與會話把秩序收回來。',
    screenshot: {
      file: 'reviewer-session.zh-TW.webp',
      alt: '使用工作區與安靜側欄集中管理多個獨立測試會話',
      caption: '工作區下拉支援輸入過濾，側欄雙行展示會話名與備註。'
    },
    sections: [
      {
        heading: '傳統多 Profile 模式的管理痛點',
        paragraphs: [
          '每個 Chrome Profile 都要重複佔據完整系統視窗、獨立書籤與 Dock/工作列圖示；測試結束後刪除臨時 Profile 往往需要反覆點開管理彈窗或手動清理磁碟目錄。'
        ]
      },
      {
        heading: '工作區 + 會話兩層模型的設計平衡',
        paragraphs: [
          '多會話測試瀏覽器以「工作區（Workspace）」作為組織視野，以「會話（Session）」作為隔離單元：同一個工作區內可以放多個互相隔離的帳號，切換工作區自動更新左側視野與啟用焦點，未建工作區時介面保持零額外干擾。'
        ]
      }
    ],
    steps: [
      '點擊側欄工作區下拉框新建專案分組（如「電商後台」「支付串接」）。',
      '於目前工作區內依需求新建、重新命名、克隆或拖曳排序會話。',
      '透過會話行右側選單將既有會話移動到其他工作區，或從本機 Chrome Profile 直接匯入歷史資料。',
      '刪除不再需要的測試工作區時，依原生彈窗選擇「一併刪除會話」或「移入未分組」。'
    ],
    capabilities: [
      '工作區過濾視野、關鍵字檢索與鍵盤導覽',
      '會話行雙擊重新命名、備註編輯、克隆與拖曳排序',
      '全域外觀（跟隨系統 / 白天 / 黑夜）與三語（簡中/繁中/英文）支援',
      '工作區、會話歸屬與上次選取焦點重啟完整恢復'
    ],
    limitations: [
      '工作區僅承擔組織歸類職責，同一工作區下的不同會話依然保持 100% 儲存與代理隔離。'
    ],
    sourceRefs: [
      { label: 'src/main/workspacePickerWindow.ts', path: 'src/main/workspacePickerWindow.ts' },
      { label: 'src/main/sessions.ts', path: 'src/main/sessions.ts' }
    ],
    faq: [
      {
        q: '把兩個會話放進同一個工作區，它們會共用 Cookie 嗎？',
        a: '絕對不會。工作區只用於側欄篩選與專案分組，每個會話仍然各自對應獨立的 persist:sess-<id> 儲存分區。'
      },
      {
        q: '不建立工作區可以直接用嗎？',
        a: '可以。未建立自訂工作區時介面預設展示全部會話，沒有任何多餘設定負擔。'
      }
    ],
    relatedSlugs: ['multi-session-browser', 'qa-testing-browser', 'privacy-and-data-isolation']
  },
  {
    slug: 'developer-testing',
    title: '前端開發與多使用者除錯實踐：F12 專屬 DevTools 與分欄串接',
    seoTitle: '前端開發多使用者除錯指南 — 會話綁定 F12 DevTools 與分欄實戰',
    metaDescription:
      '前端與全端工程師如何在 localhost 與預發環境高效除錯 OAuth、多租戶、WebSocket 協同與角色驗證？詳解 F12 會話綁定 DevTools 與 1–4 窗格分欄。',
    directAnswer:
      '前端開發於串接多租戶權限、OAuth 回跳、CSRF 校驗或 WebSocket 雙端推播時，可利用多會話測試瀏覽器在同一工作台開啟多個本機開發身份，透過 F12 一鍵喚起綁定目前會話的原生 DevTools 並自動記憶浮動視窗幾何狀態。',
    heroSummary:
      '再也不用一邊於普通 Chrome 調使用者 A、一邊去無痕視窗翻使用者 B 的主控台。每個會話擁有自己的 Network、Console 與 Application 面板。',
    screenshot: {
      file: 'admin-session.zh-TW.webp',
      alt: '工具列右側提供快捷 DevTools 觸發鈕與快捷鍵 F12 綁定',
      caption: '按 F12 喚起目前會話頁面的 Chromium DevTools，按 Esc 快速收起。'
    },
    sections: [
      {
        heading: '會跟隨會話自動切換的 F12 原生 DevTools',
        paragraphs: [
          '在多會話測試瀏覽器中，DevTools 嚴格綁定到具體網頁的 webContents，而非泛泛綁定整個視窗。v1.3.2 進一步完善了浮動 DevTools 的自動跟隨機制：切走會話時浮動除錯視窗自動隱藏，切回原會話時原樣恢復，徹底避免誤看舊帳號的 Network 面板。'
        ]
      },
      {
        heading: '網址列多引擎搜尋、浮動尋找與開發擴充功能',
        paragraphs: [
          '網址列支援基於目前會話歷史的行內自動補全與 Tab 切換 9 家搜尋引擎；頁內尋找採用 Chrome 式右上角浮動卡（v1.3.1 起不遮擋網頁四周點擊）；同時支援安裝 React Developer Tools 等常見前端開發外掛。'
        ]
      }
    ],
    steps: [
      '於會話 1 與會話 2 同時開啟 http://localhost:5173（或本機開發連接埠）。',
      '分別以兩個角色帳號登入，驗證不同 JWT / Cookie 下的前端路由守衛表現。',
      '於會話 1 按 F12 檢查 Network 請求標頭與 WebSocket 訊框，並支援切換裝置模擬。',
      '使用 1–4 窗格分欄或拖出獨立視窗，同步觀察雙端即時訊息推播與狀態更新。'
    ],
    capabilities: [
      'F12 喚起 / Esc 關閉的會話級原生 DevTools（含裝置模擬與浮動位置記憶）',
      '切走會話自動隱藏 stale 浮動除錯視窗，切回自動恢復（v1.3.2）',
      '1–4 窗格分欄與 Chrome 式頁內浮動尋找列',
      '支援載入 CRX / Chrome Web Store 開發者擴充功能'
    ],
    limitations: [
      '由於原版 Chromium DevTools 裝置模擬已支援 User-Agent 與弱網模擬，本專案已主動裁撤獨立的自訂 UA 與弱網模擬入口，避免功能冗餘。'
    ],
    sourceRefs: [
      { label: 'src/main/browser/devtools.ts', path: 'src/main/browser/devtools.ts' },
      { label: 'src/main/browser/devtoolsWindowState.ts', path: 'src/main/browser/devtoolsWindowState.ts' },
      { label: 'src/main/browser/findBarWindow.ts', path: 'src/main/browser/findBarWindow.ts' }
    ],
    faq: [
      {
        q: '把分頁拖出成獨立視窗後，原來開啟的 DevTools 會斷開嗎？',
        a: '不會。跨視窗轉移保留原 webContents 實例與已綁定的 DevTools 實例，除錯上下文無縫延續。'
      },
      {
        q: '為什麼推薦用本工具而不是直接開多個無痕視窗做前端串接？',
        a: '多會話測試瀏覽器不僅支援持久化保存 localhost 測試態、依會話記錄獨立歷史補全，還內建會話綁定 F12、單會話代理與分欄。'
      }
    ],
    relatedSlugs: ['session-isolation', 'multi-role-testing', 'cookie-isolation']
  },
  {
    slug: 'privacy-and-data-isolation',
    title: '多會話瀏覽器的資料儲存位置、隱私保護與安全邊界說明',
    seoTitle: '多會話測試瀏覽器隱私與本機資料儲存說明 — 透明安全邊界',
    metaDescription:
      '詳盡說明多會話測試瀏覽器的本機磁碟儲存路徑、原子寫入與降級保護、無遙測聲明，以及代理憑證儲存與平台簽章等透明安全邊界。',
    directAnswer:
      '多會話測試瀏覽器堅持 100% 本機優先架構：所有會話 Cookie、快取、歷史記錄與設定檔都只儲存在你電腦本機的 Electron userData 目錄中，無註冊帳號、無雲端同步、無埋點遙測；刪除會話會徹底清除對應分區目錄。',
    heroSummary:
      '面向測試與開發團隊，內部系統的測試憑證比普通網頁更敏感。用真實的目錄結構、程式碼機制與客觀風險提示代替空洞的隱私口號。',
    screenshot: {
      file: 'signin-session.zh-TW.webp',
      alt: '零帳號綁定與零雲端同步的純本機隔離會話介面',
      caption: '無需登入任何雲端帳號，全部資料駐留於使用者本機目錄。'
    },
    sections: [
      {
        heading: '本機檔案結構與原子持久化',
        paragraphs: [
          '主處理程序透過 src/main/store.ts 將工作區、會話中繼資料、分頁清單與分欄結構以原子寫方式保存至 <userData>/sessions.json，並提供 schema 升級遷移與降級損毀保護。',
          '每個會話的瀏覽器底層資料位於 <userData>/Partitions/sess-<id>，會話歷史獨立保存於 <userData>/history/。'
        ]
      },
      {
        heading: '透明邊界聲明（請團隊評估時留意）',
        paragraphs: [
          '1) 單會話設定的 HTTP/SOCKS5 代理使用者名稱與密碼目前於本機以明文 JSON 保存在 sessions.json 中（已於 PRODUCT.md 如實聲明），建議搭配作業系統磁碟加密（如 macOS 檔案保險箱 / Windows BitLocker）使用。',
          '2) 擴充功能 preload 由主處理程序獨佔受限註冊（ADR-006），IPC 通訊校驗 sender 身份；macOS 安裝檔使用 ad-hoc 簽章，應用程式內更新使用 Sparkle EdDSA 驗簽。'
        ]
      }
    ],
    steps: [
      '於設定視窗 → 關於頁可直接檢視並開啟本機資料目錄位置。',
      '刪除任意測試會話後，主處理程序會自動排空並清理對應 Partitions/sess-<id> 目錄。',
      '需要完整清零重置時，點擊設定側欄左下角「恢復出廠設定…」依原生確認框一鍵清空所有資料。'
    ],
    capabilities: [
      '零帳號體系、零雲端同步、零使用統計遙測',
      'sessions.json 原子寫與資料降級保護',
      '刪除會話實體清理分區；支援一鍵恢復出廠設定',
      '主處理程序受限擴充功能 preload 註冊與 EdDSA 更新簽章校驗'
    ],
    limitations: [
      '本機代理憑證以明文落盤於 sessions.json 中，高敏感憑證請留意本機存取權限控制。',
      '本產品不提供瀏覽器指紋混淆或反偵測匿名化能力。'
    ],
    sourceRefs: [
      { label: 'src/main/factoryReset.ts（恢復出廠與資料清理）', path: 'src/main/factoryReset.ts' },
      { label: 'book/docs/decisions/ADR-006-host-owned-extension-preloads.md', path: 'book/docs/decisions/ADR-006-host-owned-extension-preloads.md' },
      { label: 'PRODUCT.md', path: 'PRODUCT.md' }
    ],
    faq: [
      {
        q: '使用過程中軟體會向第三方伺服器上傳 Cookie 或造訪歷史嗎？',
        a: '絕對不會。軟體除向 GitHub Releases 檢查更新（可於建置期關閉）以及使用者主動在測試會話中造訪的目標網站外，沒有任何資料上報行為。'
      },
      {
        q: '為什麼刪除會話與解除安裝外掛彈窗勾選「下次不再提示」後於設定裡找不到開關？',
        a: '依 v1.3.2 極簡設定設計，恢復這些確認提示統一收口於「恢復出廠設定」操作中，減少多餘設定行。'
      }
    ],
    relatedSlugs: ['session-isolation', 'cookie-isolation', 'browser-profile-management']
  },
  {
    slug: 'ecommerce-multi-account-browser',
    title: '電商多帳號瀏覽器：店鋪與賣家運營工作流',
    seoTitle: '電商多帳號瀏覽器 — 會話隔離，不做指紋偽裝',
    metaDescription:
      '多個店鋪/市場帳號並排常駐登入：每帳號獨立 Cookie、獨立代理，一窗管理。誠實邊界：只做會話隔離，不做 Canvas/WebGL 指紋偽裝。',
    directAnswer:
      '可以——Multi Session Browser 適合電商多帳號場景：每個店鋪帳號登入都在獨立的 Cookie/storage 分區裡，支持每帳號獨立 HTTP/SOCKS5 代理，全部會話在同一視窗並排常駐。誠實的邊界是：它只做會話隔離，不偽裝 Canvas、WebGL、字體或硬體指紋；適合你自己掌握的店鋪運營、訂單核對、客服登入，不是規避平台風控的反檢測工具。',
    heroSummary:
      '運營多個店鋪或市場帳號的賣家、代理運營團隊，可以把全部帳號同時保持登入——每個帳號一個獨立 Chromium 分區，需要時綁定各自的出口 IP。',
    screenshot: {
      file: 'reviewer-session.zh-CN.webp',
      alt: '多個隔離的店鋪帳號會話在 Multi Session Browser 中並排運行',
      caption: '每個市場帳號住在自己的分區裡，登入互不覆蓋。'
    },
    sections: [
      {
        heading: '電商多帳號運營真正需要什麼',
        paragraphs: [
          '在多個市場開店（或運營品牌店與區域店）意味著持續的上下文切換：店鋪後台、賣家中心、廣告控制台、客服收件箱，各有各的登入。普通標籤頁互相覆蓋 Cookie，帳號整天互相踢下線。',
          '會話隔離解決的是真實的運營痛點：每個帳號永久保持登入，1–4 分屏同時盯儀表盤和訂單隊列，每個會話可綁定獨立代理，讓每家店走對網絡出口。'
        ]
      },
      {
        heading: '誠實的邊界：會話隔離不等於反檢測',
        paragraphs: [
          'Multi Session Browser 運行標準 Chromium，從不修改指紋。只靠 Cookie 識別設備的平台會看到乾淨、獨立的登入；使用激進 Canvas/WebGL/設備評分的平台，仍會看到所有帳號背後是同一臺主機。',
          '如果你的工作流必須指紋偽裝，那是另一個品類（反檢測瀏覽器）——Multi Session Browser 刻意不做，也不該用它來規避平台風控。請用於你有權操作的正規運營場景。'
        ]
      }
    ],
    steps: [
      '每個店鋪帳號建一個會話，雙擊側欄條目按店鋪或區域命名。',
      '帳號需要獨立網絡身份時，為該會話綁定 HTTP/SOCKS5 代理並運行內置出口 IP 檢查。',
      '在各會話內登入對應店鋪帳號；重啟後登入狀態保留。',
      '用分屏或拖出獨立視窗，同時盯儀表盤、訂單與客服收件箱。',
      '賣家帳號已在桌面 Chrome 裡登入過的，可先用內置 Chrome 導入流程遷進會話。'
    ],
    capabilities: [
      '店鋪後台、賣家中心、廣告控制台登入：不限數量的隔離會話',
      '每會話獨立 HTTP/SOCKS5 代理（帶認證）與一鍵出口 IP 驗證',
      '1–4 分屏與獨立視窗，多店並行監控',
      '登入、標籤與佈局重啟後還原；100% 本地，零遙測'
    ],
    limitations: [
      '不是反檢測瀏覽器：不偽裝 Canvas、WebGL、字體或硬體指紋，激進設備評分的平台會看到所有帳號共用同一硬體。',
      '平台按 IP 識別設備時請按會話綁定代理；Cookie 隔離本身不能改變出口 IP。',
      '只用於你有權操作的帳號；會話隔離面向正規運營，不是規避平台反濫用系統的工具。'
    ],
    sourceRefs: [
      { label: 'src/main/browser/proxy.ts（每會話代理）', path: 'src/main/browser/proxy.ts' },
      { label: 'src/main/browser/registry.ts（分區分配）', path: 'src/main/browser/registry.ts' },
      { label: 'PRODUCT.md', path: 'PRODUCT.md' }
    ],
    faq: [
      {
        q: '同一市場能否安全地運營多個賣家帳號？',
        a: '技術上可以——每個帳號有完全獨立的 Cookie 罐和可選的專屬代理。但一個市場是否允許同一主體多帳號，由平台自身政策決定；Multi Session Browser 不協助規避這些政策。'
      },
      {
        q: '平台會發現我的帳號共用一臺電腦嗎？',
        a: '如果平台做瀏覽器指紋評分，會發現——所有會話運行在同一硬體上的同一套 Chromium。Multi Session Browser 不是反檢測瀏覽器，也刻意不隱藏這一點。'
      }
    ],
    relatedSlugs: ['multi-account-browser', 'sessionbox-alternative', 'privacy-and-data-isolation']
  },
  {
    slug: 'switch-accounts-without-logging-out',
    title: '多角色權限測試不登出切帳號的方案比較',
    seoTitle: '多角色權限測試不登出切帳號的方案比較 — 四類路線優劣與選型',
    metaDescription:
      '在同一網站同時測試管理員、審核員與普通用戶而不互相登出：比較瀏覽器多設定檔/容器、會話切換類擴充功能、獨立多會話瀏覽器與自動化/後端模擬四類路線的隔離深度、持久化、DevTools 與成本，並給出選型建議。',
    directAnswer:
      '要在同一網站上測試多個角色而不互相登出，可選方案歸為四類路：瀏覽器原生多設定檔/容器（Chrome Profile、Firefox 容器）、會話切換類擴充功能、獨立多會話瀏覽器、自動化與後端模擬。前三類都能讓多帳號同時在線：瀏覽器多設定檔免費但每個帳號一個獨立視窗、角色一多視窗管理混亂，Firefox 容器綁死 Firefox 核心，會話擴充功能大多只替換 Cookie、對存放在 localStorage/IndexedDB 的登入狀態經常失效；獨立多會話瀏覽器（如開源免費的 Multi Session Browser）為每個會話分配 Chromium 持久化分區，磁碟級隔離並以 F12 提供會話綁定 DevTools；自動化與後端模擬適合回歸與長流程驗證，但分別依賴腳本能力與開發排期配合。',
    heroSummary:
      '四種路線各有邊界：免費的未必順手（視窗亂、核心綁定），順手的未必隔離得深（擴充功能只換 Cookie）。一張比較表講清同時在線、隔離層級、持久化、DevTools 與成本，再分別說清什麼時候該選哪一個。',
    screenshot: {
      file: 'session-switching.zh-TW.webp',
      alt: '同一測試網站下管理員與審核員兩個隔離會話並排保持登入',
      caption: '多個角色會話長期在線，切換只點一下側欄，無需登出再登入。'
    },
    sections: [
      {
        heading: '四類路線比較總表',
        paragraphs: [
          '按「同時在線、隔離層級、持久化、DevTools、成本」五個維度對齊如下，其中獨立多會話瀏覽器一欄以本專案的實際能力為準（MIT 開源，免費）。'
        ],
        table: {
          headers: ['路線', '同時在線', '隔離層級', '持久化', 'DevTools', '成本'],
          rows: [
            [
              '瀏覽器原生：Chrome/Edge 多 Profile、Firefox 容器、無痕視窗',
              'Profile 間可並存；無痕視窗為臨時會話',
              'Profile 或容器級隔離 Cookie（Firefox 容器綁死 Firefox 核心）',
              'Profile 持久保留；無痕視窗關閉即清空',
              '每個視窗手動開啟，無會話綁定',
              '免費（系統內建）'
            ],
            [
              '會話切換類擴充功能：SessionBox、Multisession、Cookie 快照類',
              '部分同窗並存，部分為「替換目前分頁」',
              '擴充功能 JS 層為主，常覆蓋不到 localStorage/IndexedDB',
              '依擴充功能實現，部分依賴雲端同步',
              '沿用宿主瀏覽器，無法按帳號對照',
              '免費額度 + 訂閱（SessionBox One 約 $12–60+/月）'
            ],
            [
              '獨立多會話瀏覽器：Multi Session Browser',
              '會話數量不限，側欄點擊即切',
              'Chromium persist:sess-<id> 分區：Cookie/localStorage/sessionStorage/IndexedDB/快取磁碟級分離',
              '重新啟動後登入狀態與佈局完整保留',
              'F12 與目前會話 1:1 綁定',
              '免費 · MIT 開源'
            ],
            [
              '自動化與後端模擬：Playwright/Cypress 多 context、後端 Impersonate',
              '腳本可併發多 context',
              '瀏覽器 context 級或伺服器端會話級',
              '預設記憶體狀態，落盤需額外設定',
              '無常規 F12，改用 Playwright Inspector/trace',
              '免費開源；後端方案需開發排期'
            ]
          ]
        }
      },
      {
        heading: '路線一：瀏覽器原生多設定檔與容器，能做到與做不到',
        paragraphs: [
          '能做到：Chrome/Edge 多 Profile 給每個角色一套獨立使用者資料目錄，Cookie 與 localStorage 天然分開、登入狀態持久保留，完全免費；Firefox Multi-Account Containers 用彩色標籤容器在同一視窗隔離多組 Cookie，並排對照體驗不錯。',
          '做不到：每個 Chrome Profile 都是一個完整的獨立系統視窗，角色一多工作列就堆滿視窗、切換全靠系統級視窗切換；Firefox 容器綁死 Firefox 核心，當產品必須以 Chromium/Chrome 行為為準時幫不上忙；無痕視窗只適合臨時角色，關閉即清空。'
        ]
      },
      {
        heading: '路線二：會話切換類擴充功能，能做到與做不到',
        paragraphs: [
          '能做到：SessionBox、Multisession、Account Switcher 等擴充功能在同一個視窗保存多組會話並一鍵切換，CookieVault 等快照類工具可保存/恢復 Cookie，上手最快、不必離開常用瀏覽器。',
          '做不到：多數擴充功能工作在 JS 層、主要替換 Cookie，而現代單頁應用普遍把存取權杖存在 localStorage、sessionStorage 或 IndexedDB，只換 Cookie 切換後頁面仍會顯示舊身份或資料串號；Manifest V3 的限制也讓舊擴充功能能力下降。商業擴充功能（如 SessionBox One）免費層有限制並按月訂閱；DevTools 仍是宿主瀏覽器的那一個，無法按帳號分別檢視儲存與網路。'
        ]
      },
      {
        heading: '路線三：獨立多會話瀏覽器，能做到與做不到',
        paragraphs: [
          '能做到：Ghost Browser、uTools 影子瀏覽器、Multi Session Browser 等獨立客戶端把「多會話」做成產品本體。其中開源的 Multi Session Browser（MIT、免費、純本地）面向軟體測試場景：每個會話一個 Chromium 持久化分區（persist:sess-<id>），Cookie、localStorage、sessionStorage、IndexedDB 與快取在磁碟上實體分離、重啟保留；F12 開啟的 DevTools 與目前會話 1:1 綁定；支援 1–4 窗格分欄、會話克隆、工作區分組、按會話 HTTP/SOCKS5 代理（代理帳密以明文 JSON 存本地）、Chrome 資料匯入與按會話隔離的擴充功能。',
          '做不到與定位差異：指紋類商業瀏覽器（AdsPower、Multilogin）隔離強且可配代理，但按反檢測定位收費訂閱，普通權限測試用不上指紋偽裝、成本偏重——本專案同樣明確不做指紋偽裝。Multi Session Browser 自身的邊界也要講清：macOS 安裝套件 ad-hoc 簽名未公證、Windows 安裝套件未簽名、暫無 Linux 官方套件（需源碼建置）；無自動化 API，不能錄製回放腳本。'
        ]
      },
      {
        heading: '路線四：自動化與後端模擬，能做到與做不到',
        paragraphs: [
          '能做到：Playwright/Cypress 為每個角色建一個獨立 context（瀏覽器級隔離），是自動化回歸的標準做法；後端提供「模擬為某用戶」（Impersonate）能力則是企業內部最高效的路線，測試直接以目標角色身份操作系統，不依賴瀏覽器環境隔離。',
          '做不到：Playwright 是自動化框架，不是日常手工瀏覽工具，沒有常規 F12，也不適合手工探索性測試；後端 Impersonate 需要開發排期配合，測試第三方網站或外包驗收時根本無從使用。'
        ]
      },
      {
        heading: '什麼時候選 Multi Session Browser',
        paragraphs: [
          '你要做的是人工多角色併發測試或前端聯調：角色矩陣要長期在線、需要按會話分別抓包與檢視儲存、需要並排對照不同角色的介面、希望工具免費開源且全程本地可審計。它不替代自動化框架，而是把手工測試裡「登出再登入」的時間省下來。'
        ],
        links: [
          { label: '多角色並排測試實戰（分欄與獨立視窗）', slug: 'multi-role-testing' },
          { label: '會話隔離原理：persist:sess-<id> 分區', slug: 'session-isolation' },
          { label: '隔離 Cookie、localStorage 與 IndexedDB', slug: 'cookie-isolation' },
          { label: '同一網站多帳號同時登入', slug: 'multi-account-browser' }
        ]
      },
      {
        heading: '什麼時候選別的方案',
        paragraphs: [
          '自動化回歸優先 → Playwright 多 context；後端程式碼可改 → 推動開發做 Impersonate，一勞永逸；只在 Firefox 核心驗證 → Multi-Account Containers；臨時看一眼另一個角色 → 無痕視窗足夠；需要偽裝瀏覽器指紋規避平台風控 → 那是反檢測瀏覽器的品類，本專案明確不做，也請遵守目標平台的規則。'
        ]
      }
    ],
    steps: [
      '按角色數量新建會話，雙擊側欄條目命名為管理員、審核員、普通用戶等。',
      '在每個會話中開啟同一測試網址，分別完成登入；如已有現成 Chrome 登入狀態，可先執行 Chrome 資料匯入。',
      '需要並排對照時，用 1–4 窗格分欄觀察同一帳號的多個頁面，或把其他會話的分頁拖出為獨立視窗。',
      '按 F12 喚起目前會話的 DevTools，在 Network 與 Application 面板核對介面權限與儲存隔離。',
      '收工直接關閉：重啟後各角色登入狀態、分頁與分欄佈局自動恢復，無需重新登入。'
    ],
    capabilities: [
      '每角色一個獨立會話：Chromium persist:sess-<id> 分區在磁碟級隔離 Cookie、localStorage、sessionStorage、IndexedDB 與快取',
      'F12 DevTools 與目前會話 1:1 綁定，按帳號分別檢視 Network 與 Application 儲存',
      '1–4 窗格分欄與拖出獨立視窗，同螢幕並排對照不同角色介面',
      '工作區分組、會話克隆、按會話 HTTP/SOCKS5 代理（帳密明文 JSON 存本地）與 Chrome 資料匯入'
    ],
    limitations: [
      '定位手工探索性測試與前端聯調：無自動化 API 與腳本回放，CI 自動化回歸請配合 Playwright 等框架。',
      '不做指紋偽裝/反檢測；macOS 安裝套件 ad-hoc 簽名未公證、Windows 安裝套件未簽名，暫無 Linux 官方套件（需源碼建置）。'
    ],
    sourceRefs: [
      { label: 'src/main/browser/registry.ts（會話分區分配單源）', path: 'src/main/browser/registry.ts' },
      { label: 'src/main/browser/devtools.ts（會話綁定 DevTools）', path: 'src/main/browser/devtools.ts' },
      { label: 'PRODUCT.md（產品事實與邊界聲明）', path: 'PRODUCT.md' }
    ],
    faq: [
      {
        q: '只換 Cookie 的擴充功能切完帳號，頁面為什麼還顯示舊身份？',
        a: '單頁應用普遍把存取權杖保存在 localStorage、sessionStorage 或 IndexedDB 裡。擴充功能若只替換 Cookie，這些鍵值仍是舊帳號的，前端初始化時依舊按舊身份渲染。要徹底切換，需要讓整類儲存一起隔離——獨立分區或多 context 方案才能做到。'
      },
      {
        q: '已經在用 Playwright 多 context，還需要多會話瀏覽器嗎？',
        a: '兩者定位互補。Playwright 多 context 適合可腳本化的回歸測試；手工探索性測試、跨角色互動聯調與按會話抓包取證用桌面多會話瀏覽器更直接，二者可以並存使用。'
      }
    ],
    relatedSlugs: ['multi-role-testing', 'multi-account-browser', 'sessionbox-alternative']
  }
]
