# UI-LAYOUT-COMBO-01 實作計畫（2026-12-09）

狀態：**第一批已核准（D1～D5 依建議，使用者，2026-12-09），實作中（進度見 §5.1）**；第二、三批另提計畫。依據 [版面組合提案](LAYOUT_COMBO_POC.md) §7（決定）、§10（第二輪 POC）、§10.7（追加決定）與 [BACKLOG](../BACKLOG.md) UI-LAYOUT-COMBO-01。基準 dev `5247468`（2.7.2）。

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

## 5.1 第一批實作進度（2026-12-09～10）

分支 `feat/layout-combo-batch1`：實作 commit `069be6b`，PR #177（目標 dev）。合併 dev 的 commit 為 `c930f69`（2.8.0 日期改為 12-10）與 `8ca1786`（帶入 dev 的 `6aef9b6`）。本節記錄對話中的追加決定與待辦，供下一個對話接手。

**實作中追加的決定（使用者核准，2026-12-09 對話）**

- **對齊事件（方案 A）**：遊戲把新內容對齊到分頁下緣的兩處捲動（`decision-presentation.js` 的 `reveal()`，以及選擇後的 `scrollIntoView`）會送出 `yakyujinsei:content-aligned` 事件（`detail.node`）。這次捲動如果造成收合，`board-collapse.js` 會讓該內容和縮小後的分頁下緣保持原本的間距；一般捲動仍維持「本文不跳動」（§3.3）。
  - 原因：只保持本文不動時，季末まとめ的標題會落在分頁下方約 150px，破壞既有的對齊（`season-summary-e2e` FAIL）。
  - 不採用的方案：B（收合時一律讓本文跟著上移）違反「不跳動」；C（以標題位置推測）可能誤判。
- **測試前置條件**：手機收合時，記分板內的控制項（年俸格 `#salary-detail-trigger`、含 ★ 的位置列）會隱藏，真實使用者也要先展開。
  - 新增 `tests/support/board-collapse.mjs` 的 `expandBoard(page)`：先等 3 個 rAF，讓遊戲已排定的捲動和它造成的收合先完成；收合時按 `#board-collapse` 展開並等 2 個 rAF；已展開或舊版頁面則不做任何事。
  - 先等 3 個 rAF 的原因（12-10 查診確認）：`payAndCheck` 後畫面在頁首重繪，下一個 frame 遊戲才捲到底、再下一個 frame 才收合；立刻判斷會誤認為「已展開」，`contract-salary-e2e` 的 `ui-paid-320/390` 6 個情境因此點擊 timeout。
  - 10 支測試在使用這些控制項之前先呼叫它（斷言不改）：contract-salary、design-tokens-09、display-preferences、draft-income、event-system、global-contract-market、income-display、npb-return、salary-detail-posting-fee、npb-fa-registration。
- **design-tokens-02 期待值**：記分板上沒有徽章的球隊名，期待色由 `--amber` 改為 `--band-accent`（標準主題的 amber 在 `--band-bg` 上約 1.5:1）。徽章不變。

**實作中修正的問題**

- 數字格不設固定字級，沿用 `game-shell.css` 依寬度縮放的字級，只換字型；否則 320px 時年俸 123,456,789 會溢出（`injury-risk-e2e`）。
- 深色主題的 2px 分隔線從記分板下內距扣除，四個主題的記分板高度相同（390×844 本文佔比約 54.3%）。
- reviewer 指出的三點：
  - 鎖背景的對話框（`lockBackground` 把 body 設為 fixed）期間不判斷收合。
  - 收合按鈕在頂端以 `visibility:hidden` 保留欄寬，避免長名字在 320px 換行造成高度跳動。
  - 桌機「不收合」的 E2E 原本會空轉通過，已改成真的捲動視窗後再檢查。
- 收合列的名字縮小一級（`--fs-2xl`）並允許換行，不截字。
- **選擇後標題對齊（12-10，使用者核准修正）**：`--game-header-height`（= `html` 的 `scroll-padding-top`）原本只由 ResizeObserver 更新，而 ResizeObserver 在該 frame 的 rAF 之後才回報。先手動展開記分板、再選會重繪的選項（「NPBドラフトへ」「社会人野球へ」）時，收合和選擇後的 `scrollIntoView` 落在同一個 frame，標題停在展開時的高度（137～160px，正常為 −7px）。
  - 修正：`initBoardCollapse` 新增 `onHeightChange`，切換收合 class 後立即呼叫；`navigation.js` 傳入 `syncBoardHeight`。
  - 一般選擇原本就對齊正確（實測與 dev 同為 −7／−8px）；reviewer 推測的「一般選擇也會錯位」不成立。
  - `board-collapse-e2e` 新增「選擇後對齊」情境（320×568 大字級、固定 seed）：
    - 先在已收合時做一次選擇，取得基準距離；之後每次選擇前展開記分板。收合狀態以點擊當下的 capture listener 記錄。
    - 選擇造成收合時：頁面仍可捲動，標題距離要等於基準 ±2px；已在頁尾則不可高於基準。
    - 必須在可捲動狀態檢查到「NPBドラフトへ」，因為頁尾的判斷看不出這個錯誤；內容變動使它移到頁尾時，測試會 FAIL，需改用其他會重繪的選擇。修正後「社会人野球」的選擇都落在頁尾，所以不用它們把關。
  - `board-collapse.test` 加上 `onHeightChange:syncBoardHeight` 的原始碼檢查。

**Full #1 失敗與修正（12-10，run 48348998723，`c930f69`，172 項中 169 PASS）**

- `information-dialog-e2e`（本 PR 造成，測試問題）：390×240 時，在 y=33、記分板已收合的狀態下，用 `locator.click()` 點 ☰。Playwright 會先把 sticky 的 ☰ 捲進畫面，頁面因此跳到 0，對話框記住並還原的也是 0。
  - 遊戲在這段期間沒有任何捲動，追蹤所有捲動呼叫確認。
  - 改成用座標點擊（同 `board-collapse-e2e` 的 `tap()`），斷言不變；HEAD 和 dev 都 PASS。
- `ui-redesign-allocation-e2e`（本 PR 造成，遊戲問題，只在 CI 出現）：首頁 y=261、記分板已收合 → 切到「選手」 → 回首頁，結果停在 132。
  - 原因：「選手」頁在頂端時記分板會展開。回首頁時在展開狀態下還原位置，接著記分板收合，scroll anchoring 把頁面推回一個高度差。`returnToDecision` 也用展開時的標頭判斷可見範圍，因此再捲動一次。
  - 本機 Brave 跑原測試會 PASS。在「選手」頁捲回頂端再回首頁即可重現（377→243）。
  - 修正：
    - `scrollState()` 記錄記分板是否收合（`board`）。
    - 回首頁還原位置後，送出 `yakyujinsei:scroll-restored`（`detail.page`、`detail.collapsed`）。
    - `board-collapse.js` 收到後同步切回當時的狀態，再 `scrollTo` 回還原的位置，不做 anchoring 補正。
  - reviewer 指出兩點，已修正：
    - 展開狀態只有在展開時的記分板高度以下才算「手動展開」（`pinnedOpen`）；否則一般展開的記分板回來後，捲 24px 就會收合。
    - 已在首頁時再按「ホーム」，原本會跳回上次離開時存的位置（既有問題）。改成只在 `previous!=='home'` 時還原（使用者選 (a)）。
  - `board-collapse-e2e` 新增「回首頁」情境 ×2（有／無 scroll anchoring），涵蓋一般展開、收合、在首頁再按ホーム、手動展開；`board-collapse.test` 加上原始碼檢查。
- `share-image-intl-e2e`（既有問題，從 2.7.1 起）：共有画像印出的版本號和固定基準 `5c5f281` 的 2.7.0 不同。已由 dev 的 `6aef9b6` 修正（頁尾版本分開驗證），合併後 PASS。本分支自己的修法已放棄。
- 同時期 dev Full（run 48349597771，`6aef9b6`）的 `kbo-renewal-e2e` 在 180 秒時被強制結束，沒有斷言訊息。同一支在 #1 的 Full 中 94.66 秒 PASS，判斷和本 PR 無關。

**收合規則補充（已寫入 CURRENT_SPEC 2.8.0 節）**

- 會讓記分板保持展開或不判斷收合的情況：
  - 頂端 4px 以內。
  - 焦點在記分板內（按鈕以外）。
  - 對話框鎖背景期間。
  - 切換後 2 個 rAF 內（不把錨定造成的捲動當成使用者捲動）。
- 用按鈕展開後，往下捲超過 24px 會再收合。
- 收合後如果會落在頂端，就停在 5px，以免立刻又展開。
- 有焦點的按鈕在頂端也不隱藏。
- 從其他分頁回首頁時，記分板回到離開時的狀態，還原的位置不動；在首頁再按ホーム不還原位置（12-10）。

**驗證狀態（本機）**

- Quick（12-10，對齊修正後）：138 PASS、0 FAIL（以 `summary.json` 確認）。
- Full #1 修正後（12-10，合併 `6aef9b6` 後）：Quick 138 PASS、0 FAIL；`board-collapse-e2e` 32 個情境 PASS；`ui-redesign-allocation-e2e`、`ui-redesign-decision-e2e`、`information-dialog-e2e`、`share-image-intl-e2e` 個別 PASS。
  - 追加負向控制 6 個，都在預期的斷言 FAIL：拿掉還原監聽、拿掉送出事件、改用捲動規則判斷狀態（以上 3 個在 Full 修正的第一輪）；`pinnedOpen` 不看高度、拿掉 `previous!=='home'`、只在有 anchoring 時 `scrollTo`（以上 3 個在 reviewer 修正後）。
- `board-collapse-e2e`（對齊修正時）：30 個情境 PASS（含選擇後對齊）。
- 負向控制：先前 16 個全部如預期失敗。12-10 追加 4 個，也都如預期 FAIL：
  - 拿掉 `onHeightChange()` 呼叫：在「NPBドラフトへ」失敗，137px 對 −7px。
  - 拿掉呼叫，且只檢查換季選擇：在「社会人野球へ」失敗，160px 對 −7px。
  - 取得基準後一律視為頁尾：在「NPBドラフトへ 可捲動」的把關條件失敗。
  - 一律視為頁尾（含基準）：取不到基準而失敗。
- 受影響的個別入口：season-summary、design-tokens-02、npb-fa-registration、injury-risk、ui-redesign-decision 個別 PASS；draft-income 已併入上述 Quick。
- 9 支 Full 專用入口個別執行，全部 exit 0（12-10，`expandBoard` 修正後，以 Brave 執行）：contract-salary（381/0）、design-tokens-09、display-preferences、event-system、global-contract-market `--quick`、income-display、npb-return、salary-detail-posting-fee、game-view-dom（對齊修正後再跑一次 PASS）。
  - `display-preferences-e2e` 的參數是 `--only-seed=yakyo-test-001,jp3-infielder-01 --baseline=<origin/main SHA>`。測試內建的預設 baseline `8dd244b` 缺少 `docs/src/engine/ability-evaluation-policy.js`，不加 `--baseline` 直接執行會在 git show 當掉；runner 會傳 `origin/main`，Quick／Full 不受影響。

**待辦**

1. ~~重跑 9 支 Full 專用入口~~：完成（見上）。
2. ~~reviewer 再審~~：完成。對齊事件、`expandBoard`、標題對齊修正與新測試都已審查並處理。未處理的 nit 記錄於下方已知事項。
3. ~~截圖並逐張檢視~~：完成（12-10）。共 54 張（48 + PC 4 + 字型讀取失敗 2），存於 `.claude/reports/layout-combo-batch1/`（不 commit），沒有發現這次造成的問題，console 錯誤 0。
   - 名字在 1 倍像素密度下看起來糊，3 倍密度下清楚。
   - ↓ 跳轉按鈕蓋住「確定」、PC 標頭的校名排在中間：dev 也一樣，屬既有行為。
4. ~~更新 BACKLOG UI-LAYOUT-COMBO-01 的狀態~~：完成（12-10，`IMPLEMENTING`）。
5. ~~commit、push、PR~~：完成（`069be6b`，PR #177）；截圖以 PR 留言附件上傳。
6. ~~Full~~：Full #1 FAIL（見上）。修正 commit `d5a5fae` 後，Full #2（run 48361446793，使用者指定由代理觸發）PASS：aggregate `{"status":"PASS","expected":172,"acceptedPass":172,"issues":[]}`。結果已留言到 PR #177。
7. Preview（合併 dev 後）：☰ 選單、表示設定、確認對話框、iPhone Safari／Android Chrome 的觸控收合與捲動位置。

**向使用者說明的已知事項**

- 既有問題：Chromium 中鍵盤焦點落在 sticky 標頭控制項時會捲回頁首，dev 的 ☰ 也一樣。
- 320px 投手在點按展開後，記分板約 205px。
- 收合時隱藏日常存檔通知（「セーブせずに続ける」仍顯示）；寬度小於 360px 時隱藏段階燈。
- reviewer 的 nit，未處理：
  - 對齊事件在沒有實際捲動時也會送出，留下約 33ms 的窗口；此時使用者捲動造成收合，本文會移動。
  - 收合後 2 個 frame 內如果又有遊戲捲動，間距修正會拉回第一個目標的位置。
  - FA 市場（`fa-market-presentation.js:48`）和引退畫面（`career-retirement.js:320`）也會對齊到標頭下緣，但不送出對齊事件。這超出方案 A 的範圍。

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
