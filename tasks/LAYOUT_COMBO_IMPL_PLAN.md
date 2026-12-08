# UI-LAYOUT-COMBO-01 實作計畫（2026-12-09）

狀態：**第一批已核准（D1～D5 依建議，使用者，2026-12-09）**；第二、三批另提計畫。依據 [版面組合提案](LAYOUT_COMBO_POC.md) §7（決定）、§10（第二輪 POC）、§10.7（追加決定）與 [BACKLOG](../BACKLOG.md) UI-LAYOUT-COMBO-01。基準 dev `5247468`（2.7.2）。

## 1. 分批

| 批 | 範圍 | 分類 | 版本 |
|---|---|---|---|
| 第一批（本計畫詳列） | 記分板頂部（Dela Gothic One／DotGothic16、降低展開高度）、捲動收合按鈕、填色分頁、深色主題 V1 分隔線、球場照片只留標題畫面 | R2（含新的捲動控制，不適用純表示例外） | MINOR（依合併順序，下一個為 2.8.0） |
| 第二批（另提計畫） | 便條紙事件卡與面板、年度標題、配點能力列、膠囊按鈕、金色事件 ★ 標籤（HTML 元素＋讀屏「重要イベント」） | R2 | MINOR |
| 第三批（另提計畫） | 共有画像改版（canvas） | R2（需重訂像素基準） | MINOR |

第二、三批的已知限制見 §7，開工前各自提出計畫。#172 四套配色在第一批合併後才接入（決定 6）。

## 2. 第一批：待決事項（附建議）

- **D1 記分板色帶的顏色 token**：POC 的色帶用固定色（`--band-bg`、`--band-text`、`--band-accent`，深色主題另有色帶底色），無法全部由現有 17 個基本色推導。
  - **建議 (a)**：每個主題區塊的基本色由 17 個增為 20 個（加 `--band-bg`、`--band-text`、`--band-accent`），`--band-dim`、`--band-rule` 以 `color-mix` 放在衍生色區。#172 新主題各自補這 3 色。
  - (b)：全部由現有基本色推導。深色主題的色帶會和頁面底色太接近（POC 量到 V3 只有 1.23／1.56:1），不建議。
- **D2 分隔線**：在 `base.css` `:root` 加非顏色 token `--board-separator-width:0px`，`night`、`scoreboard` 主題區塊覆寫為 `2px`（顏色用 `--band-accent`）。現行規則允許主題區塊覆寫 `base.css` 已有的非顏色 token。
- **D3 CSS 放置**：新增 `docs/styles/board-layout.css`，在 `index.html` 排在 `game-shell.css` 之後；不改 `base.css`、`ui-navigation.css`、`stadium-background.css` 的既有規則（`design-tokens-09-e2e` 凍結這三個檔案的部分規則字串與計算樣式）。先例：`stat-layout.css`、`career-review.css`。
- **D4 收合程式的接入點**：新模組 `docs/src/ui/board-collapse.js`，由 `navigation.js` 初始化（它已觀察 `#board` 高度）。不改 `main.js`，因為 `award-identity-policy.test` 只允許 `main.js` 的既定接線。
- **D5 收合的互動**（§3.3）：按鈕只在頁面已捲動時出現，切換展開／收合並以 `aria-expanded` 反映；無過渡動畫；焦點在記分板內時不自動收合。

## 3. 第一批：內容

### 3.1 字型與 token

- `index.html` 的 Google Fonts `<link>` 加入 `Dela+Gothic+One` 與 `DotGothic16`（同一個 URL，各只有 400）。
- `base.css` `:root` 加 `--font-display:'Dela Gothic One',var(--sans)` 與 `--font-board:'DotGothic16',var(--mono)`。字型載入失敗時退回現行字體（POC 已截圖確認，提案 §10.3）。
- 使用範圍（決定 2）：Dela Gothic One 用於 Logo、選手名；DotGothic16 用於記分板的年份、年齡、數值。引退標題屬第二批。
- `themes.css`：依 D1、D2 加色帶基本色與分隔線寬度。

### 3.2 記分板與分頁（`board-layout.css`）

- 移植 `tasks/layout-combo-poc/r2/combo-a.css` 的記分板、標題、分頁部分，去掉 `[data-layout="combo"]` 前綴與 `!important`，改用 `--fs-*`、`--space-*` token。
- **降低展開高度**：目標是 390×844 配點畫面展開時內容區 ≥54%。以 §10.4 的實測換算（底部固定 149px、分頁約 51px），記分板展開高度需 ≤約 188px（現行 189px，POC 223px）。手段：選手名字級、數值列行高、上下留白。320px 與大字級下文字不截斷。
- **分頁**：只改顏色、邊框與選取狀態的填色，不改高度、內距與按鈕尺寸（`ui-redesign-shell-e2e` 斷言分頁高 53px、按鈕 ≥44px、內距 `4px*--nav-scale`）。
- **球場照片**：遊戲內頁（記分板背景與內頁背景層）改用主題底色，只留標題畫面的照片。實作時先確認標題畫面實際用的是 `#start::before` 還是 `body::before`，只關掉遊戲內頁那一層。照片素材與 `CREDITS.md` 保留。

### 3.3 捲動收合（`board-collapse.js`）

- **適用條件**：只在手機版面（不符合 `(min-width:1100px) and (min-height:700px)` 時）作用；桌機殼層不收合。
- **狀態規則**（沿用 POC `collapse.js`，改成可單元測試的純函式）：捲過展開高度後收合；回到頂端（≤4px）時展開；收合中點按鈕後展開，之後再往下捲超過 24px 才重新收合。
- **按鈕**：`index.html` 的 `#bd-top` 內加 `<button id="board-collapse" type="button" aria-expanded="true" aria-controls="bd-grid" hidden>`。不用 `style=`（`design-tokens-06.test` 只允許 4 個 `display:none` 的 inline style）。收合時顯示「総合 N」等摘要。
- **焦點**：焦點在 `#board` 內時不自動收合；收合時若焦點會落在被隱藏的元素上，移到按鈕。
- **捲動位置**：收合改變記分板在文件流中的高度，畫面內容可能跳動。比較收合前後第一張可見卡片的位置，瀏覽器沒有自動補正（例如 iOS Safari 沒有 scroll anchoring）時以 `scrollBy` 補正，並避免補正觸發重複收合。需在實機確認。
- **高度同步**：`--board-height`、`--game-header-height` 沿用現行 `navigation.js` 的 ResizeObserver，不另寫。

### 3.4 規格與版本

- `CURRENT_SPEC.md`：
  - 2.0.0「ゲーム外枠・背景・ナビゲーション」：記分板樣式、捲動收合、分頁填色。
  - 1.14.1「球場写真」：照片只在標題畫面。
  - 8「表示設定」：字體 token（`--font-display`、`--font-board`）、Google Fonts 讀入清單、基本色 17→20、分隔線 token。
- 版本：MINOR，`config.js`、`CHANGELOG.md`、`RELEASE_NOTES.md`、`node scripts/update-release-notes.mjs`、`CURRENT_SPEC.md` 標題（依合併順序採番）。

## 4. 第一批：受影響的測試

| 測試 | 模式 | 原因 | 處理 |
|---|---|---|---|
| `design-tokens-06.test` | Quick | 新 CSS 檔的 `var(--fs-*)`、`var(--space-*)` 會改變全域計數（81、231） | 比照 `stat-layout.css`，把 `board-layout.css` 列入排除並逐條釘住 |
| `display-preferences.test` | Quick | 基本色 17→20、衍生色數 57、`unify-v4.json` 全等、對比度組數 37、字型讀入檢查 | 更新數量與豁免；新增色帶對比組（文字 4.5:1、分隔線對 `--bg` 3:1）；新字型 token 首字體須在讀入 URL |
| `tests/support/ui-shell-comparison.mjs`（`ui-redesign-shell-e2e` Quick、`game-view-dom-e2e` Full） | Quick／Full | 靜態 `#board` 標記比對凍結模板；新按鈕與收合狀態屬性會不同 | 投影時移除 `#board-collapse` 與收合 class／屬性，並以負向控制確認其他差異仍會失敗 |
| `tests/support/dom-snapshot.mjs`（`captureGameView`） | Full | 每步記錄 `#board` outerHTML | 同上投影 |
| `ui-redesign-shell-e2e` | Quick | 斷言分頁緊接在完整記分板下、`--board-height` 等於實測 | 不改；斷言發生在頂端（未收合），實測確認 |
| `ui-redesign-allocation-e2e`、`ui-redesign-decision-e2e`、`fa-market-presentation-e2e`、`season-summary-e2e`、`board-menu-stacking-e2e` | Quick | 捲動後依分頁下緣判斷位置；收合會改變分頁下緣 | 預期不改（它們即時量分頁位置）；若因 ResizeObserver 晚一幀而不穩，再以等待 2 個 rAF 處理並記錄 |
| `design-tokens-09-e2e` | Full | 凍結的 `ad8e77f` HTML 不載入新 CSS 檔 | 預期不受影響；單獨執行確認 |
| `scripts/test-stadium-background.mjs` | 未登錄 | 斷言 `body::before` 有球場照片 | 若照片改動使它失效，一併更新 |

新增測試（登錄到 `scripts/test-manifest.mjs`，Quick）：

- `tests/board-collapse.test.mjs`：狀態規則純函式（收合、回頂端展開、點擊後 24px 重新收合、桌機不作用、焦點在內不收合）。
- `tests/board-collapse-e2e.mjs`：390×844、375×667、320×568、大字級 × 4 主題。
  - 捲動後收合、`aria-expanded` 正確、Enter／Space 可切換。
  - `--board-height` 與實測一致。
  - 390×844 配點畫面展開時內容區 ≥54%。
  - 無橫向溢出、文字不截斷、桌機殼層不收合。
  - 字型讀入失敗時仍正常。
  - 負向控制：拿掉收合程式、或把高度改回 POC 值，測試應失敗。

## 5. 第一批：驗證

- 本機：上表相關單元與 E2E、新測試、Quick。Full 專用的 `game-view-dom-e2e`、`design-tokens-09-e2e`、`display-preferences-e2e` 個別執行（不跑 Full 一式）。
- **Full 實行が必要（GitHub 手動・未實行）**：Full 專用的 DOM 比對投影有變更，合併前請在 GitHub 手動執行 Full。
- 截圖：4 主題 × 390／375／320 × 一般／大字級、PC 1280×800；收合前後；字型讀入失敗。逐張檢視後附於 PR。
- Preview：iPhone Safari、Android Chrome 實機確認觸控收合、捲動位置不跳動；☰ 選單、表示設定、確認對話框在新記分板下正常（§10.7 第 4 點）。

## 6. 第一批不做

- 便條紙卡片、★ 標籤、能力列、膠囊按鈕、引退標題字體（第二批）。
- 共有画像（第三批）。
- #172 新配色、マジカル星形背景。
- 收合的過渡動畫（不加動畫，reduced motion 自然滿足）。

## 7. 第二、三批的已知限制（供各自計畫參考）

- **★ 標籤（第二批）**：
  - `h4` 內加元素會改變 `textContent`，以下比對須加投影：`game-view-dom-e2e:168`、`dom-snapshot.mjs:385-399`、`hof-first-ballot-e2e:41`、`stat-layout-retirement-e2e:74-75`、`decision-dom-comparison.mjs:42`。
  - `game-view.js` 的 `archiveTraitResults` 會重建 `h4`。
  - 年初存檔 v3 保存已完成年度的卡片；規格禁止把顯示值寫進存檔，★ 須在顯示時加上，舊存檔載入後也要有。
  - 目前金色卡片（特性解放、獎項等）不帶類別徽章，事件結果卡只會是 good／bad；與徽章並排的驗收需先確認是否有實際出現的路徑。
- **共有画像（第三批）**：
  - `CURRENT_SPEC.md` §16 規定文字、版面、920px 寬維持不變，需改規格。
  - `design-tokens-07.test` 釘住 `c.font` 的數量與字體只能來自 `--sans`／`--mono`；`readThemeFonts` 需擴充。
  - `design-tokens-03-e2e`（Quick）、`replay-share-theme-e2e`、`share-image-intl-e2e`（Full）以像素或座標比對舊基準，改版需重訂基準，須另行核准。
