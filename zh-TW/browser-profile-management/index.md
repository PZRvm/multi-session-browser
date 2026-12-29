# 瀏覽器設定檔（Profile）與獨立會話、工作區管理對比

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-TW/browser-profile-management/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.12 (2026-12-29) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

Chrome 多使用者設定檔會把每個帳號拆成獨立桌面視窗，於多角色測試時導致視窗氾濫與切換低效；而 Multi Session Browser 將每個實體隔離分區抽象為輕量會話，並支援依工作區分類過濾，同時具備單視窗集中管理與按需拖出獨立視窗的靈活性。

當你需要同時維護 10 個測試環境或客戶帳號時，桌面工作列堆滿 Chrome 視窗只會拖慢節奏。用工作區與會話把秩序收回來。

## 傳統多 Profile 模式的管理痛點

每個 Chrome Profile 都要重複佔據完整系統視窗、獨立書籤與 Dock/工作列圖示；測試結束後刪除臨時 Profile 往往需要反覆點開管理彈窗或手動清理磁碟目錄。

## 工作區 + 會話兩層模型的設計平衡

多會話測試瀏覽器以「工作區（Workspace）」作為組織視野，以「會話（Session）」作為隔離單元：同一個工作區內可以放多個互相隔離的帳號，切換工作區自動更新左側視野與啟用焦點，未建工作區時介面保持零額外干擾。

## Step-by-Step Workflow

1. 點擊側欄工作區下拉框新建專案分組（如「電商後台」「支付串接」）。
2. 於目前工作區內依需求新建、重新命名、克隆或拖曳排序會話。
3. 透過會話行右側選單將既有會話移動到其他工作區，或從本機 Chrome Profile 直接匯入歷史資料。
4. 刪除不再需要的測試工作區時，依原生彈窗選擇「一併刪除會話」或「移入未分組」。

## Real Capabilities Used

- 工作區過濾視野、關鍵字檢索與鍵盤導覽
- 會話行雙擊重新命名、備註編輯、克隆與拖曳排序
- 全域外觀（跟隨系統 / 白天 / 黑夜）與三語（簡中/繁中/英文）支援
- 工作區、會話歸屬與上次選取焦點重啟完整恢復

## Scope & Limitations

- 工作區僅承擔組織歸類職責，同一工作區下的不同會話依然保持 100% 儲存與代理隔離。

## FAQ

### 把兩個會話放進同一個工作區，它們會共用 Cookie 嗎？

絕對不會。工作區只用於側欄篩選與專案分組，每個會話仍然各自對應獨立的 persist:sess-<id> 儲存分區。

### 不建立工作區可以直接用嗎？

可以。未建立自訂工作區時介面預設展示全部會話，沒有任何多餘設定負擔。

## Source References

- `src/main/workspacePickerWindow.ts` — src/main/workspacePickerWindow.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/workspacePickerWindow.ts)
- `src/main/sessions.ts` — src/main/sessions.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/sessions.ts)
