# UI-LAYOUT-COMBO-01 第二批實作計畫（2026-12-11）

狀態：**已核准（D1～D7 依建議，使用者，2026-12-11），未實作**。依據 [版面組合提案](LAYOUT_COMBO_POC.md) §7（決定 1、7、8）、§10.2、§10.5、§10.6、§10.7 第 2 點，[第一批計畫](LAYOUT_COMBO_IMPL_PLAN.md) §1、§7，[BACKLOG](../BACKLOG.md) UI-LAYOUT-COMBO-01。基準 dev `5a86e27`（2.8.0，第一批 PR #177 合併後）。

## 1. 範圍與分類

| 項目 | 內容 | POC 來源（`tasks/layout-combo-poc/r2/combo-a.css`） |
|---|---|---|
| 便條紙事件卡 | `#log .card`：`--panel` 底、橫線、2.5px 外框、圓角 14px、膠帶、交錯傾斜；h4 菱形標記不顯示 | :109-122 |
| 便條紙面板 | `.ui-panel`（PC 左欄、選手／キャリア分頁）：同色外框，無膠帶、無傾斜 | :184-187 |
| 年度標題 | `#log .yr-head` 置中、字距 .2em、`--dim`，保留 ▸／▾ 開合 | :110-111 |
| 配點能力列 | `.abrow` 圓角框、膠囊能力條、膠囊「サイコロを投入」 | :124-129 |
| 膠囊主要按鈕 | `.btn.main` 圓角 999px、厚底陰影 | :131 |
| 金色事件 ★ 標籤 | HTML 元素，讀屏讀「重要イベント」，外框加粗 | :151-152（POC 為 `::before`，正式版改 DOM） |
| 引退標題字體 | 引退畫面 `h2` 用 `--font-display` | :97、:190 |

- 分類：**R2**。只改表示：DOM 只新增 ★ 元素，不改規則、RNG、`S`、存檔格式與存檔程式。★ 會改變金色卡 `h4` 的 DOM，所以不適用純表示例外；要做相關 E2E、Quick，Full 專用的 DOM 比對投影也要變更（§5）。
- 版本：MINOR（依合併順序，下一個為 2.9.0）。

## 2. 待決事項（附建議）

- **D1 CSS 放置**：
  - **建議**：新增 `docs/styles/note-layout.css`，在 `index.html` 排在 `board-layout.css` 之後，不改 `base.css`。理由有三：
    - `design-tokens-06.test` 逐條釘住 `base.css` 的規則；
    - `event-category-badge.test` 釘住 `.event-badge` 規則原文；
    - `design-tokens-09-e2e` 以凍結的 `ad8e77f` HTML 比對 `.card`／`.btn`／`.abrow` 計算樣式，新檔不會被它載入。
  - h4 菱形標記以較高特異性的選擇器隱藏，不用 `!important`。
- **D2 顏色**：
  - **建議 (a)**：不加基本色 token，直接用現有的 `--panel`、`--chalk`、`--dim`、`--primary`、`--panel2`、`--amber`、`--blue`。深色主題的差異（能力條填色改 `--amber`、外框用 `--chalk` 70% 混 `--panel`）寫在新檔的 `:root[data-theme="night"]`、`:root[data-theme="scoreboard"]` 規則；這是 `themes.css` 以外第一次出現主題選擇器。`display-preferences.test` 只新增對比組，基本色數與 `unify-v4.json` 不變。
  - (b)：比照第一批 D1，在 `themes.css` 加 token。會動到基本色／衍生色計數與 golden，變更面較大。
- **D3 傾斜與膠帶**：
  - **建議 (a)**：比照 POC r2，`#log` 事件卡交錯傾斜（-0.8°／+0.6°）並加膠帶，`.ui-panel` 兩者都不加。另外，含表格的卡（通算成績、キャリア年表、シーズン成績等 `:has(table)`）不傾斜，讓表格線保持水平。
  - (b)：只加膠帶、不傾斜。
  - (c)：兩者都不加。
  - 傾斜屬靜態樣式，不涉 reduced motion。要驗收 320px 時旋轉後的外接框不造成橫向捲動。
- **D4 ★ 標籤的 DOM**：
  - **建議**：在 h4 開頭加 `<span class="event-important"><span aria-hidden="true">★</span><span class="event-important-label">重要イベント</span></span>`。`-label` 只對讀屏可見（目前專案沒有 `sr-only` 類 class，在新檔定義），讀屏讀成「重要イベント 通算評価」。
  - 只加在帶 `h4` 的 `.card.gold` 上；引退共有卡 `career-retirement.js:286` 沒有 h4，不加。
  - 文案「重要イベント」為已核准用語（§10.7 第 2 點），不新增其他文案。
- **D5 ★ 的加入時點**：
  - **建議 (a)**：新增 UI 模組 `docs/src/ui/event-important.js`，提供可重複執行的 `markImportantCards(root)`（已有就略過）。在以下三處於顯示時呼叫：
    1. `GameView.card` 設定 `innerHTML` 之後（`game-view.js:36` 後）；
    2. `archiveTraitResults` 重建純文字 h4 之後（`game-view.js:25-32`），這裡會把 ★ 清掉，所以要重加；
    3. 年度歷史展開之後（`year-history.js` `expand`）。
  - 不改 `snapshot`／存檔程式：之後新存的年度 HTML 會含 ★ 元素（`year-history.js:11-12` 的白名單允許 `span`、`class`、`aria-*`）。2.8.0 以前的 v3 存檔沒有 ★，展開時補上。
  - 規格（年度保存的技術契約）已定 yearHistory 保存「結果カード」的 HTML，★ 不屬於表示設定，所以不違反「表示設定は保存しない」。
  - (b)：在 `snapshot` 中剝除 ★，讓存檔 HTML 與 2.8.0 一致。這會動到存檔路徑，可能升為 R3，不建議。
- **D6 ★ 與類別徽章並排**：讀碼結果是目前沒有實際路徑會出現並排：
  - `eventCategoryBadge` 只用在 `season-events.js:36`（選擇提示，不是 `.card`）和 `:50`（結果卡，只會是 `good`／`bad`）；
  - 事件流程中唯一的金色卡（`:57` 隱し特性解放）不帶徽章。
  - **建議**：以 E2E fixture 驗收並排（合成一張 h4 同時含 ★ 與 `.event-badge` 的金色卡，在 320px＋大字級檢查不重疊、不截字），並在規格註明「目前無實際路徑」。不為了驗收而替金色卡加徽章。
- **D7 膠囊主要按鈕的範圍**：
  - **建議**：全域 `.btn.main`，與 POC 相同，包含標題的開始按鈕、選擇、配點確定、FA 等。
  - 次要按鈕（元に戻す、すべてリセット等）不改。
  - 確認對話框內的主要按鈕一併套用，Preview 時補驗。

## 3. 內容

### 3.1 `note-layout.css`

- 移植 POC r2 對應區塊，去掉 `[data-layout="combo"]` 前綴、`--x-*` 中介變數與 `!important`。
- 間距與字級一律用 `--space-*`／`--fs-*`；px 只用於邊框寬度、圓角與陰影，以符合 `design-tokens-06` 的 `KEEP_PX`，圓角也不用 7／9／12px。
- 字體維持 `--sans`，不載入 Zen Maru Gothic（§10.2 第 7 點）。

### 3.2 事件卡與面板

- 便條紙樣式依 D3。
- 讀者模式的 h4 字級（`decision-presentation.css:17` `--fs-3xl`）維持現行，不採 POC 的 20px。這個 h4 是捲動定位與焦點的目標，字級不動。
- 期間 `p[data-reader-period]` 與 `details` 的行距比照 POC。實作時以 390px 截圖確認卡片高度增加的幅度，過大就把行距退回現行值並記錄。

### 3.3 年度標題

只改 `.yr-head` 的對齊、字距與色，不改 `textContent`、點擊開合、`::after` ▸／▾。`dom-snapshot.mjs:5-9` 與 `test-browser-save-routes.mjs` 比對的是文字，不受影響。

### 3.4 配點能力列

- `.abrow` 外框與圓角、能力條膠囊、`[data-allocation-action]` 膠囊外框。
- 保持 `ui-redesign-allocation-e2e` 的條件：投入標籤單行、字級與預覽相同、整列 ≥44px、無溢出、手機各列 x 對齊。

### 3.5 ★ 標籤（`event-important.js`）

- 依 D4、D5 實作。`.card.gold` 外框加粗至 3.5px；標籤 `--amber` 底、`--panel` 字。
- 實作前先 grep 確認沒有產品程式以 `h4.textContent` 讀金色卡標題。目前已知的只有測試，`careerReview.card` 用的是參數 `title`。

### 3.6 引退標題

`.career-review[data-career-review="retirement"] h2{font-family:var(--font-display)}`，字重 400（Dela Gothic One 只有 400）。季末總結的 h2 維持本文字體。共有画像屬第三批。

### 3.7 規格與版本

- `CURRENT_SPEC.md`：
  - 新增 2.9.0 節；
  - 「イベント・結果カード」：便條紙、★ 語意、讀屏用語、徽章並排現況；
  - 「配点画面」：能力列外觀；
  - 「季末まとめ・引退画面」：標題字體；
  - 「ゲーム外枠」：PC 左欄面板；
  - 「年度保存の技術契約」：★ 於顯示時補上，保存的 HTML 可能有也可能沒有。
- 版本檔：`config.js`、`CHANGELOG.md`、`RELEASE_NOTES.md`、`node scripts/update-release-notes.mjs`、`CURRENT_SPEC.md` 標題。

## 4. 受影響的測試

| 測試 | 模式 | 原因 | 處理 |
|---|---|---|---|
| `design-tokens-06.test` | Quick | 新 CSS 檔改變 `--fs-*`（81）、`--space-*` 全域計數 | 比照 `board-layout.css` 列入排除並逐條釘住（:47、:112 附近） |
| `display-preferences.test` | Quick | 新配色組合 | 新增 §10.5 的對比組（便條紙本文、期間、年度標題、外框／`--bg`、★、能力條、能力列按鈕字、深色混色外框），更新總數式（:86）；基本色數不變 |
| `tests/support/dom-snapshot.mjs` :386-400、各步 outerHTML | Full（經 `game-view-dom-e2e`、`display-preferences-e2e`）、Quick（經 `ui-redesign-review-e2e`、`ui-redesign-shell-e2e`） | 金色卡 h4 多出 ★ 元素 | 新增共用投影 `tests/support/event-important-projection.mjs`，比對前移除 `.event-important`；負向控制確認其他差異仍會失敗 |
| `tests/support/decision-dom-comparison.mjs` :42（`引退の日`） | 經多支 Quick／Full E2E | 同上 | 同上投影 |
| `hof-first-ballot-e2e` :41 | Full | 金色特性卡 h4 全文比對 | 同上投影 |
| `display-preferences-e2e` :224 | Full | 特性卡 h4 文字 | 同上投影 |
| `game-view-dom-e2e` :168-171 | Full | HOF 金色卡 `innerHTML` 全等 | 先確認 fixture 是否經過 `GameView.card`；經過的話加投影 |
| `trait-display-e2e`、`season-summary-e2e`、`fa-market-presentation-e2e`、`ui-redesign-decision-e2e`、`ui-redesign-allocation-e2e` | Quick／Full | 比對 `#log` DOM 時可能含金色卡 | 逐支單獨執行，FAIL 時套同一投影並記錄 |
| `ui-redesign-allocation-e2e` | Quick（代表組合）／Full（8 尺寸×4 主題×2 字級） | 能力列外框與膠囊 | 預期不改；本機以 Full 參數單獨執行 |
| `design-tokens-09-e2e` | Full | 凍結 HTML 比對 `.card`／`.btn`／`.abrow` 計算樣式 | 預期不受影響（不載入新檔）；單獨執行確認 |
| `event-category-badge.test`、`event-category-badge-e2e` | Quick | 徽章規則原文、h4 內徽章 | 預期不改；確認 ★ 與徽章的選擇器不衝突 |
| `scripts/test-browser-save-routes.mjs`、`test-browser-save-runtime.mjs` | 經 manifest | 還原後年度 HTML | 預期不改；單獨執行確認 |

新增測試（登錄到 `scripts/test-manifest.mjs`，Quick）：

- `tests/event-important.test.mjs`：
  - 只標記帶 h4 的 `.card.gold`；
  - 重複執行不重複加；
  - 特性卡重建後再標記；
  - 無 h4 的卡不加。
- `tests/note-layout-e2e.mjs`（390×844、375×667、320×568、大字級 × 4 主題，PC 1280×800）：
  - ★ 可見，h4 的無障礙名稱以「重要イベント」開頭，且不含「★」；
  - 以不含 ★ 的 yearHistory 記錄還原後展開，★ 出現；
  - 特性卡封存後 ★ 仍在；
  - ★＋徽章 fixture 在 320px／大字級下不重疊、不截字；
  - 傾斜卡在 320px 無橫向溢出；
  - `.btn.main` ≥44px；
  - 引退 h2 字體為 Dela Gothic One，字型讀取失敗時退回 `--sans`；
  - 負向控制：拿掉三個呼叫點中任一個，或把標籤改回 `::before`，測試應失敗。

## 5. 驗證

- 本機：上表相關單元與 E2E、新測試、Quick。Full 專用入口（`game-view-dom-e2e`、`display-preferences-e2e`、`design-tokens-09-e2e`、`hof-first-ballot-e2e`、`trait-display-e2e`）個別執行，不跑 Full 一式。
- **Full 實行が必要（GitHub 手動・未實行）**：Full 專用的 DOM 比對投影有變更，合併前請在 GitHub 手動執行 Full。
- 截圖：
  - 4 主題 × 390／375／320 × 一般／大字級，PC 1280×800；
  - 畫面：配點、事件卡（含金色與特性卡）、年度標題、引退；
  - 字型讀取失敗。
  - 逐張檢視後附於 PR（`.claude/reports/layout-combo-batch2/`，不 commit）。
- Preview：iPhone Safari／Android Chrome 確認傾斜卡的可讀性與捲動、確認對話框內的主要按鈕、讀屏朗讀 ★ 的實際結果（使用者回報）。

## 6. 第二批不做

- 共有画像（第三批）。
- #172 新配色、マジカル星形背景、Zen Maru Gothic。
- 替金色卡加類別徽章；「重要イベント」以外的新文案；台詞、季節圖示等ジャンル元素（決定 7）。
- 骰子樣式（維持現行圓角點數骰子，決定 1）。
- 存檔格式與 `snapshot` 程式（D5）。
