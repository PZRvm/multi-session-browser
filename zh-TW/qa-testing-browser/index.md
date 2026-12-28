# 軟體測試人員（QA）如何高效進行多帳號併發測試？

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-TW/qa-testing-browser/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.11 (2026-12-28) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

軟體測試人員可利用多會話測試瀏覽器將不同測試環境與帳號依工作區分組，在單一視窗內平行掛起多個帳號，藉助單會話 HTTP/SOCKS5 代理驗證地域或白名單規則，並用 F12 DevTools、截圖編輯器與錄屏快速沉澱缺陷證據。

手工探索性測試與回歸測試最怕「登出再登入」打斷思路。讓整個測試角色矩陣一直在線，把時間花在驗證業務邏輯而不是清理瀏覽器快取上。

## 用工作區與會話備註管理複雜測試矩陣

透過左上角工作區下拉框依專案或迭代隔離視野（支援輸入關鍵字即時過濾），會話行兩行清晰展示「會話名稱 + 帳號備註/目前頁面標題」，再多測試號也不會混淆。

## 獨立代理、出口 IP 校驗與即時缺陷留證

測試多地域灰度或 IP 存取控制時，可為單一會話設定帶驗證的 HTTP/SOCKS5 代理，並直接點擊「偵測出口 IP」確認該會話已透過代理出網。

重現問題後，直接點擊工具列相機按鈕截圖（自動複製 PNG 並可開啟內建標註編輯器）或錄屏保存本機，無縫貼入缺陷單。

## Step-by-Step Workflow

1. 新建目前迭代的工作區（如「v2.4 權限回歸」）。
2. 批次建立對應角色會話並填寫清晰帳號備註，或直接克隆既有範本會話。
3. 依需求為指定會話設定 HTTP/SOCKS5 代理並測試出口 IP。
4. 平行完成業務流測試，按 F12 擷取介面回應，使用內建截圖/錄屏功能輸出證據。

## Real Capabilities Used

- 工作區分組過濾、會話克隆、行內備註與拖曳排序
- 內建快速截圖（含編輯器）與快速錄屏工具
- 單會話 HTTP/SOCKS5 代理與出口 IP 一鍵探測
- 支援 Chrome 擴充功能安裝（含 SwitchyOmega 相容與自研取證外掛）

## Scope & Limitations

- 本工具聚焦人工探索性測試與併發除錯，不包含自動錄製回放腳本引擎（CI 自動化建議結合 Playwright）。
- 僅直接發布 macOS 與 Windows 安裝檔，Linux 環境需自行從原始碼建置。

## FAQ

### 能直接克隆設定好代理的會話嗎？

可以。克隆會話會同時繼承並套用來源會話的代理設定，方便快速複製出多組同鏈路測試環境。

### 截圖與錄屏檔案儲存在哪裡？

截圖預設複製到系統剪貼簿並可經彈窗下載或進入編輯器標註；錄屏直接儲存為本機磁碟影片檔案。

## Source References

- `src/main/browser/capture.ts` — src/main/browser/capture.ts（截圖與錄屏） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/capture.ts)
- `src/main/browser/proxy.ts` — src/main/browser/proxy.ts（獨立代理與出口 IP） (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/proxy.ts)
- `PRODUCT.md` — PRODUCT.md (https://github.com/PZRvm/multi-session-browser/blob/main/PRODUCT.md)
