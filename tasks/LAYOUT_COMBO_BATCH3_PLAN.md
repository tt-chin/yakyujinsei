# UI-LAYOUT-COMBO-01 第三批實作計畫：共有画像改版（canvas）

狀態：已核准（D1～D7 依建議，使用者，2026-12-11），未實作。
基準：第二批分支 `feat/layout-combo-batch2`（`64f1a02`，2.9.0，PR #179 待併 dev）。第三批疊在其上開分支 `feat/layout-combo-batch3`；PR #179 併入後改以 dev 為基準。
依據：[第一批實作計畫](LAYOUT_COMBO_IMPL_PLAN.md) §1（第三批＝共有画像改版）、§204-207（風險）；[POC](LAYOUT_COMBO_POC.md) :326 與 [`r2/share-mock.html`](layout-combo-poc/r2/share-mock.html)（示意）；BACKLOG 完成條件「共有画像改canvas繪製並在繪製前確保字型已載入」。

## 1. 範圍

`docs/src/ui/share-image.js` 的 canvas 繪製依示意改版：

| 項目 | 現行 | 改版 |
|---|---|---|
| 頂部 | 淺底；kicker 13px、選手名 `bold 36px sans`（`--amber`）、副標 15px | 深色帶（`--band-bg`）；kicker `--band-dim`；選手名 Dela Gothic One（`--font-display`）、`--band-text`；副標的年份與年齡用 DotGothic16（`--font-board`）、`--band-accent` |
| 特性標籤 | 淺底上的標籤（`SHARE_TAG_TOKENS`） | 帶內標籤，框線 `--band-rule`；負面、已移除的區別保留 |
| 通算評価 | 每行 `'★ '+t` 文字 | ★ 改為膠囊（`--amber` 底、`--bg` 字），文字照舊 |
| 區塊分隔 `hr()` | 1px `--share-edge` | 3px 雙線（`--chalk`） |
| 收入數值 | `bold 16px sans` | 數值用 DotGothic16；標籤照舊 |
| 外框 | 3px `--share-edge` | 不變（不採示意的 4px） |

不變：920px 邏輯寬、2 倍輸出、所有文字與數值內容與順序、表格（`drawStatTable`、アマ年表）的字體與 1px 縮字（最小 9px）、檔名、`toDataURL`、分享／下載按鈕與長押し文案、seed／VERSION 頁尾、`readThemeColors` 的 token 與錯誤處理、狀態與 RNG。

- 分類：**R2**（只改繪製；不動 `S`、存檔、RNG、事件順序）。
- 版本：MINOR，依合併順序為 2.10.0。

## 2. 決定（已核准）

- **D1 數值格不做**：示意的 6 格（年數・試合・打率・本塁打・打点・OPS）是新內容，且只有野手版，本批不實作。日後要做另開項目，先定投手指標。
- **D2 字體**：`readThemeFonts`（:70-78）加讀 `--font-display`、`--font-board`，缺值同樣 throw。兩 token 的定義含 `var(--sans)`／`var(--mono)` 備援，字型逾時或離線時以本文字體繪製。既有兩段式繪製（:120-127）會自動收集新字體進 `waitForShareFonts`（3 秒、逾時後不再等、後發者勝），不另寫等待。
- **D3 配色**：沿用第一批的 `--band-bg`／`--band-text`／`--band-accent` 與 `:root` 的 `--band-dim`／`--band-rule`（themes.css :9、:18、:26、:34、:39），不新增 token。帶內文字對 `--band-bg` 的對比度加入主題模型檢查（4 主題，本文 4.5:1、框線 3:1）。
- **D4 高度**：高度估算（:217-229）只改頂部常數與每段分隔的增量，其餘公式不變；頂部以下內容整體往下移固定量。
- **D5 基準測試改比繪製指令**：頂部變高後整張圖位移，像素比對失效。`design-tokens-03-e2e`（Quick）、`replay-share-theme-e2e`、`share-image-intl-e2e`（Full）改為（或追加）記錄新舊兩版的 `fillText`（文字、字體 token、x、y）：
  - 頂部以外：文字序列與 x 相同，y 只差一個固定位移（每段分隔的增量累計後仍為固定對應，實作時以區段計算）。
  - 頂部、分隔線、★ 膠囊、收入數值字體列為明確核准的差異（清單寫在測試內）。
  - 配色以 token 讀值檢查。既有的比較基準 commit 保留；不重新產生 PNG 基準。
- **D6 原始碼文字釘選**：`design-tokens-07.test` 的 `c.font` 數量、字級清單與「字體只來自 token」規則更新為新值（新增 `--font-display`、`--font-board` 兩個 token）。`verify-modularization` 釘住的 `fillText(VERSION,W-PAD,H-40)`、`SHARE_COLOR_TOKENS` 不改。
- **D7 驗證**：見 §4。

## 3. 影響與注意

- 規格：`CURRENT_SPEC.md` §16 :861（「版面・文字・座標は不変」）、:862（字體只用 `--sans`／`--mono`）、:865（座標／寸法維持）、:775、:317 需改寫為 2.10.0 的規定；新增 2.10.0 段落。
- `design-tokens-07-e2e`（字型擋住／拒絕／卡住／空樣式）：斷言 `fillText` 字體只屬 `--sans`／`--mono`，需加入新 token 的字族。
- `share-theme.js` 的 `shareTagPalette` 只在淺底使用；帶內標籤改色後，`award-identity-policy.test` 釘住的 share-theme.js 不改（帶內配色寫在 share-image.js）。
- 夜間、記分板主題的底色本身是深色，帶與底色的分界需實際輸出確認；不足時以 `--band-rule` 1px 下緣區隔（不新增 token）。
- `docs/src` 凍結類斷言（`ui-redesign-review-e2e` 等）若涵蓋 share-image.js，修改前先確認。

## 4. 驗證

- 單元：`design-tokens-07.test`、對比度（主題模型）、`replay-share-theme.test`、`share-first-team-milestone.test`、`retirement-stats-view.test`、`verify-modularization`。
- E2E：`design-tokens-03-e2e`、`design-tokens-07-e2e`、`replay-share-theme-e2e`、`share-image-intl-e2e` 個別執行；Quick 一次。不在本機跑 Full。
- 負向控制：把一個區塊的文字或 x 改掉、把 y 位移改成非固定、移除新字體 token 讀取，比對測試應 FAIL。
- 實際輸出：4 主題 × 投手／野手各一張分享圖（含字型載入失敗一張），逐張檢視後附在 PR。
- Full：GitHub 手動（使用者執行）。

## 5. 不做

- 數值格（D1）。
- 改變分享圖的內容、檔名、尺寸、輸出倍率或分享流程。
- 畫面上的 UI（第一、二批已完成）。
