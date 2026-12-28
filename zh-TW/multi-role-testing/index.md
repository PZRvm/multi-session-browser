# 如何同時測試管理員、審核員與一般使用者等多角色權限？

> **Canonical URL**: https://pzrvm.github.io/multi-session-browser/zh-TW/multi-role-testing/
> **Project**: Multi Session Browser (`multi-session-browser` / `多会话浏览器`)
> **Repository**: https://github.com/PZRvm/multi-session-browser
> **Latest Release**: v1.3.11 (2026-12-28) — https://github.com/PZRvm/multi-session-browser/releases/latest

## Direct Answer

要同時測試管理員、審核員與一般使用者角色，只需在多會話測試瀏覽器中為每個角色建立獨立會話並維持登入態；如需同屏對照兩個不同帳號的介面變化，可把其中一個會話分頁拖出為獨立視窗並排檢視。

權限越權與狀態同步缺陷往往只發生在跨角色互動的幾秒鐘內。同時盯住兩端畫面，再也不用靠反覆登入猜測狀態。

## 跨角色審批流與越權撤銷測試

會話 1 登入一般使用者送出工單，會話 2 登入審核員立即看到待辦並核准，會話 3 登入超級管理員收回權限——隨後直接切回會話 1 驗證介面是否正確攔截越權操作。

## 會話內 1–4 窗格分欄與跨視窗合併

v1.2.0 起支援於單一會話內按左右、上下或四宮格分欄，最多同時檢視 4 個頁面（例如於管理員會話裡左欄看使用者清單、右欄看稽核日誌）。而當你需要兩個不同帳號並排顯示時，直接將另一個會話的分頁拖出成獨立視窗即可。

## Step-by-Step Workflow

1. 新建「Admin」「Reviewer」「User」三個會話並分別完成登入。
2. 將「Reviewer」的分頁拖出到螢幕右側形成獨立視窗（保留自身獨立 Cookie 分區）。
3. 在主視窗點擊「Admin」的分頁欄分欄按鈕，拆分出控制台與操作日誌雙窗格。
4. 一側送出變更，另一側即時觀察狀態更新與 F12 Network 介面回傳值。

## Real Capabilities Used

- 多角色會話秒級切換與狀態持久保留
- 分頁拖出形成獨立視窗、支援一鍵「合併回主窗」
- 會話內 1–4 窗格分欄與拖放四向落區拆分
- 每個窗格支援獨立的 Chrome 式浮動頁內尋找列

## Scope & Limitations

- 同一視窗內的分欄窗格屬於同一個目前選取會話（共用該帳號登入態）；若要同屏展示兩個不同帳號，請使用「拖出獨立視窗」功能。

## FAQ

### 拖出去的獨立視窗還能按 F12 除錯嗎？

可以。獨立視窗同樣支援 F12 開啟該會話專屬 DevTools，甚至也支援在獨立視窗內繼續使用分欄佈局。

### 退出軟體後分欄比例還會保存嗎？

會。分欄佈局樹與分界線比例（鉗制在 25%–75%）會隨會話資料一併落盤，下次啟動自動還原。

## Source References

- `src/main/browser/splitPicker.ts` — src/main/browser/splitPicker.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/splitPicker.ts)
- `src/main/browser/windows.ts` — src/main/browser/windows.ts (https://github.com/PZRvm/multi-session-browser/blob/main/src/main/browser/windows.ts)
- `book/changelogs/2026-12/zh-TW/release-notes-v1.3.1.md` — book/changelogs/2026-12/zh-TW/release-notes-v1.3.1.md (https://github.com/PZRvm/multi-session-browser/blob/main/book/changelogs/2026-12/zh-TW/release-notes-v1.3.1.md)
