# UX-MOBILE-01 I-1 實作計畫（2026-12-12，已核准）

**使用者已核准本計畫與 §4 的 Q1～Q4（2026-12-12，對話中，皆採建議）。** 範圍：[品質工程提案](GAME_QUALITY_PROPOSAL.md) §3 I 的 I-1 #1～#3、#5～#8（使用者，2026-12-12：全部納入）。#4 頂部收合已由 UI-LAYOUT-COMBO-01 第一批實作（2.8.0）。讀碼以 `feat/layout-combo-batch3`（2.10.0，含尚未併入 dev 的 PR #179／#180）為準，因為本計畫在 #179／#180 併入之後才開工。

## 1. 現況（讀碼，2026-12-12）

| # | 項目 | 現況 | 位置 |
|---|---|---|---|
| 1 | 縮放限制 | viewport 含 `maximum-scale=1.0`；遊び方頁沒有 | `docs/index.html:6`、`docs/guide.html:5` |
| 2 | 最小字級 | token `--fs-3xs` 8px、`--fs-2xs` 10px、`--fs-xs` 11px（皆 ×`--font-scale`）；存檔訊息固定 `11px`；字級設定只有 small 0.90／medium 1／large 1.15 | `docs/styles/base.css:7`、`browser-save.css:6`、`preferences.css:1-3`、`ui/preferences.js:4,44` |
| 3 | 44px 未滿 | 「タイトルへ」`#save-return-title`（`min-height:32px`）；事件卡「内容と結果」`<summary>`（無 min-height）；`#seed-show`（無高度設定） | `ui/browser-save-ui.js:12`、`browser-save.css:6`；`ui/decision-presentation.js:241`、`decision-presentation.css:18`；`index.html:60-61`、`base.css:177`、`stadium-background.css:22` |
| 5 | 返回手勢 | 遊戲內沒有 `popstate`；`pushState` 只在遊び方頁。對話框皆為原生 `<dialog>`（☰選單、表示設定、seed共有、確認、背番号、不具合報告、資訊）。分頁切換不經 history | `ui/guide-navigation.js:22`；`ui/board-menu.js:7-14`、`ui/preferences.js:39,61,79` 等；`ui/navigation.js:16-35` |
| 6 | `theme-color` | 固定 `#fff8f8`，沒有程式更新；主題以 `root.dataset.theme` 切換（`preferences.js:29`），切換後發出 `yakyujinsei:displaychange` | `index.html:7`、`ui/preferences.js:29,56-57`、`themes.css` |
| 7 | manifest | 沒有 manifest／service worker。圖示只有 `assets/baseball-icon.png`（1254×1254，約 1.19 MB），用於 icon 與 apple-touch-icon | `index.html:16-17` |
| 8 | `#log` 讀屏 | `<main id="log">` 無 aria 屬性；事件卡由 `GameView.card` 附加。其他畫面已有 `role=status`／`aria-live` | `index.html:110`、`ui/game-view.js:34-37` |

受影響的測試（讀碼）：`design-tokens-06.test`（固定13個 `--fs-*` 值、`--font-scale` 使用處）、`display-preferences.test`／`display-preferences-e2e`（列舉 small／medium／large）、`career-entry.test`／`verify-modularization`（`replaceState` 順序與次數）、DOM 快照類（`dom-snapshot.mjs`、`game-view-dom-e2e`：卡片 markup 與內嵌 `11px`）。

## 2. 分批

每批一支 PR，屬 R2。版本依合併順序採番（新設定或新功能為 MINOR，只修顯示為 PATCH）。各批驗收：PC 1280／320／375／390px × 一般／大字級 × 4 主題、相關單元與 E2E、Quick、Preview 與實機確認。

**第1批：頁首與安裝（#1、#6、#7）**：只動 head 與主題切換，不碰版面。
- #1：移除 `maximum-scale=1.0`。
- #6：主題切換時把 `theme-color` 改成該主題的 `--bg` 計算值（讀 computed style，日後新增主題不必再改）。遊び方頁比照。
- #7：新增 `manifest.webmanifest`（`display: standalone`、`start_url: ./`、主題色、圖示）。圖示以 macOS 內建 `sips` 由現有 PNG 縮出 192／512px 並 commit（不加依賴）。不加 service worker。

**第2批：可讀性與觸控（#2、#3）**：
- #2：手機寬度下最小 12px：把 `--fs-3xs`／`--fs-2xs`／`--fs-xs` 在 Q1 決定的範圍內提高到 12px，存檔訊息改用 token。字級設定加「特大」（Q2）。
- #3：三處補到 44px：「タイトルへ」`min-height`；`<summary>` 以 padding 擴大點擊區、負 margin 抵銷位移（POC 做法）；`#seed-show` `min-height`。
- 風險：320px＋特大時記分板收合列、分頁、能力列與年度表的截字與換行。`design-tokens-06` 等固定值測試需改期待值（屬承認的規格變更）。

**第3批：返回手勢（#5）**：
- 開啟對話框時 `pushState`，`popstate` 時關閉最上層對話框；以其他方式關閉時把多出的 history 項目退回，避免殘留。範圍依 Q3。
- 不改 `?seed=` 的 `replaceState` 行為與順序（`career-entry.test` 已鎖定）。
- 驗收：Android Chrome 返回鍵、iOS 右滑；連續開關、對話框中再開對話框、Escape 關閉後的 history 長度。

**第4批：讀屏（#8）**：
- 先實測再決定。使用者以 iPhone VoiceOver 與 Android TalkBack 走一年（選擇 → 事件結果），記錄新事件卡是否被讀出、讀出順序與是否過量。
- 依實測在 `#log` 加 `aria-live="polite"`，或在選擇後把焦點移到新卡片標題。以實測結果另行核准做法後實作。

## 3. 不在範圍

- service worker／離線快取（提案另議）。
- 其他畫面的字級全面調整（只處理 12px 未滿者）。
- 與 UI-THEME-STYLE-01（四套新主題）的整合：#6 以讀取 `--bg` 的方式實作，新主題加入時自動適用。

## 4. 決定（使用者，2026-12-12，皆採建議）

- **Q1 #2 的範圍**：採 (a)。(a) 只在手機寬度（≤1099px，沿用現有 1100px 分界）把三個小字 token 提高到 12px，桌機版面不變（建議）；(b) 全寬度提高。
- **Q2 特大字級**：採 (a)。(a) 新增「特大」×1.3（建議，同提案）；(b) 不新增，只提高最小字級。
- **Q3 #5 的範圍**：採 (a)。(a) 只有對話框（建議，影響面小）；(b) 對話框＋分頁切換（返回回到上一分頁）。
- **Q4 順序**：採第1→2→3→4 批；第4批的實測可在任何時候先做。

## 5. 第2批細部（使用者核准，2026-12-12）

分支 `feat/ux-mobile-i1-batch2`，疊在第1批上並加入 stack #181。R2／MINOR（版號依合併順序，第1批先合併時為 2.12.0）。

**決定（皆採建議）**：
- 手機範圍沿用版面分界 `(max-width:1099px),(max-height:699px)`（不只看寬度，矮的筆電視窗也視為手機版面）。
- 手機範圍內各字級（含「小さめ」）都守 12px 下限。實作：`:root` 加 `--font-min:0px`、手機 media 設 12px，13 個 `--fs-*` 全部改為 `max(var(--font-min),calc(Npx * var(--font-scale,1)))`（桌機計算值不變）。「小さめ」只縮小原本較大的字。
- 疊在第1批上（兩批都改 `preferences.css`／`preferences.js`）。

**#2**：`base.css` 加手機 media query 覆寫上述 4 個 token；`browser-save.css` 的 `#save-live` 固定 `11px` 改用 `var(--fs-xs)`；`preferences.css` 加 `[data-font-size="xlarge"]{--font-scale:1.3}`，`preferences.js` 允許值與標籤加 `xlarge`／「特大」（遊び方頁共用設定）。以 `em` 指定者依瀏覽器實測：`.menu-external`（`.85em`）加下限；`.event-important`（`.6em`）的★是圖示（文字為讀屏專用），排除（使用者決定）。實測另見的未滿 12px：無自身字級的 `<small>`（手機 media 內加下限）。

**#3**：`#save-live button`（「タイトルへ」）`min-height` 32→44px；事件卡 `<summary>` 以 padding 擴大、負 margin 抵銷；`#seed-show` `min-height:44px`。390px 實測另見的未滿 44px 經使用者決定一併處理：選擇型決定按鈕（`min-content`→44px）、`#seed-re`、`.home-credit a`、共有對話框的輸入欄。summary 的負 margin 讓下方本文蓋住下緣，加 `position:relative`。這些規則不限手機，PC 也會變高。320px＋特大的年度別列 ▸ 換行一併修正（`.ui-yearly-who` 的 flex-basis）。

**Quick 後的決定（使用者，2026-12-12）**：投手 4 欄記分板的年俸／TJ 維持 `clamp(10px,2.8vw,…)`（極端值在 320px 放不下 12px），列為例外；`board-collapse-e2e` 的展開內容佔比門檻 54%→53%；12px 下限保證範圍為 320px 以上。

**驗證**：`design-tokens-06`、`display-preferences.test`／`-e2e` 期待值依承認的規格變更更新；新增 E2E（標準主題在 320／390px 各驗 4 種字級，另在 320px／「小さめ」驗 4 種主題；依上述例外檢查可見文字的計算字級 ≥12px、指定操作區高度 ≥44px；1280px 桌機原有字級設定的 token 計算值不變，新增「特大」為標準的 ×1.3）；截圖確認 320px＋特大的記分板、分頁、能力列、年度表。本機相關測試＋Quick；Full 依 merge gate（GitHub 手動）。
