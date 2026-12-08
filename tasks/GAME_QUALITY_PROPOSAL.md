# 遊戲手感與品質工程提案（2026-12-06）

**本文件只提出改善案，尚未修改程式；每項經 code owner 確認、登記 BACKLOG 後才另立計畫與實作（R0）。** 位置以 `dev` `8c20a63` 為準（附錄 A 的初版量測在 `059d78d` 進行，兩者的 `docs/` 內容相同；固定區域高度與 POC 截圖以 `8c20a63` 重測）。

本提案用遊戲業界的常用術語盤點本作：哪些已具備、哪些值得補。本作是回合制、文字為主、以 seed 決定結果的瀏覽器養成模擬，所以即時操作手感（coyote time 等）、3D 繪圖（GI、陰影、反射等）、即時連線（netcode）、GPU 效能等類別不適用，不列入。

## 1. 已具備（不另立項）

| 術語 | 本作現況 | 位置 |
|---|---|---|
| Determinism（決定論） | 生涯 RNG 狀態只存在 `S.rngState`；同 seed＋同選擇＝同生涯 | `engine/rng.js:3-7` |
| Golden／snapshot tests、Regression gates | 固定 seed 回歸、Quick／Full 分級閘門 | `tests/fixed-seed-regression.json`、`tests/fixed-seed-v160.test.mjs`、`AGENTS.md` R0～R3 |
| Bot playtesting（平衡分析） | 以正式引擎跑完整生涯，依策略組合分析引退與殿堂 | `tests/retirement-hof-pilot.mjs`（`--strategies`） |
| RNG instrumentation | 抽籤觀測點，驗證抽籤次數與順序不變 | `engine/rng.js` 的 `onDraw`、`tests/support/rng-instrument.mjs` |
| 二重操作防護（debounce 的等價物） | 選項以 generation／token／`view.accepted` 防止連點推進兩個事件 | `ui/choice-prompt.js`、`ui/choice-action.js` |
| Accessibility：motion comfort | 配點骰子動畫遵守 `prefers-reduced-motion` | `styles/allocation-presentation.css:38` |
| Juice（局部） | 骰子投入時的飛行動畫（300ms、ease-out） | `ui/allocation-presentation.js:80-81` |
| Diegetic UI（進行中） | 記分板／名鑑版面組合 POC | [LAYOUT_COMBO_POC](LAYOUT_COMBO_POC.md)（PR #175） |
| Save migration | 年初存檔版本與舊存檔移行 | `engine/browser-save-*.js` |

## 2. 提案一覽

| # | 暫定 ID | 名稱（術語） | 主要效益 | 預估分級 | 建議順序 |
|---|---|---|---|---|---|
| A | QA-REPLAY-01 | 錯誤自動擷取＋選擇序列重現（crash reporting／input replay） | 一份回報即可重現；可接 `git bisect run` | R3 | 1 |
| B | QA-FUZZ-01 | 隨機策略 fuzzing＋明示 invariants | 找出人工與固定策略走不到的路徑 | R2（測試基盤） | 2 |
| C | UX-TELEGRAPH-01 | 選項後果預告（telegraphing／risk vs reward） | 選擇變得有意義 | R2～R3 | 3 |
| D | META-DAILY-01 | 每日シード（replayability／social） | 重玩與分享，無需後端 | R2～R3 | 4 |
| E | FEEL-JUICE-01 | 關鍵瞬間的回饋分層（juice／feedback layering） | 成長與大事件的手感 | R2（純表示） | 5 |
| F | UX-PACING-01 | 首季邊玩邊教＋おまかせ配分（FTUE／pacing） | 降低入門門檻與後期疲勞 | R2／R3 | 6 |
| G | OPS-FLAG-01 | 功能旗標與緊急關閉（feature flags／kill switch） | 分階段上線、A/B 截圖 | R2 | 7 |
| H | OPS-TELEMETRY-01 | 匿名彙總統計（telemetry） | 以真實資料對照 bot 平衡 | 待決（隱私） | 8 |
| I | UX-MOBILE-01 | 手機適配與 app 遊戲習慣（accessibility／session resume） | 中斷續玩、返回手勢、縮放與字級 | I-1：R2；I-2：R3 | I-1 隨時；I-2 接在 A 之後 |

A、B 與 I-2 共用「選擇序列」格式，建議 A 先行。

**POC 截圖**：A、C、D、E、F、I-1、I-2 附有截圖（`tasks/game-quality-proposal/`）。做法同[版面組合 POC](LAYOUT_COMBO_POC.md)：dev `8c20a63`，本機 Playwright（Brave，Google Fonts 載入），seed `blitz-poc-01`、內野手、`standard` 主題、手機 390×844（2x；I-1 #4 另有 375×667），載入後注入 [`poc.css`](game-quality-proposal/poc.css) 與少量 DOM，程式未修改。截圖右上角的標記：

- 「現行」：現行畫面，加上量測框。
- 「POC」：注入 CSS 後的同一畫面，標示的數值為實測。
- 「示意」：為說明提案而加入的元素；文案與數值不是規格，正式採用時文案走 COPY 流程。

各次執行頁面錯誤 0；唯一的 Console error 是本機伺服器沒有 Worker 的 `/api/bug-reports/config`（404），與遊戲無關。截圖腳本只留在本機。

## 3. 各提案

### A. QA-REPLAY-01：錯誤自動擷取＋選擇序列重現

**現況**
- 不具合報告為玩家手動填寫；附帶的情境只有 `version` 與 `seed`（`ui/bug-report.js:8,30`，由 `main.js:11` 的 `game.bugReportContext` 提供）。
- 重播網址只帶 seed（`ui/seed-share.js:2-5`），同 seed 但不同選擇不會重現回報者的生涯。
- 未擷取 `window.onerror`／`unhandledrejection`（`engine/browser-save-*.js` 內的處理僅限存檔）。

**提案**
1. 記錄選擇序列：每個決策點記錄「決策種類＋選項索引」，配點記錄「骰子順序＋投入能力」。範圍可限定為「最近一次年初存檔以後」，以控制大小（現行存檔上限 2 MiB）。
2. 錯誤擷取：`window.onerror`、`unhandledrejection` 發生時，**不自動送出**，而是提示玩家開啟不具合報告，預先填入錯誤訊息（第一行）、`version`、`seed`、選擇序列。
3. 開發端重現：新增 `tests/support/replay.mjs`，輸入 seed＋選擇序列，以正式引擎無頭重播到錯誤點；可直接作為 `git bisect run` 的判定腳本。

**驗收（草案）**
- 任一固定 seed 生涯：記錄的序列重播後，最終狀態與原生涯逐欄一致（含 `rngState`）。
- 序列記錄不增加 RNG 抽籤（`rng-instrument` 比對抽籤次數與順序）。
- 舊存檔（無序列）可讀；序列缺漏時重現工具明確回報「無法重現」，不臆測。

**待決**：序列是否寫入存檔（R3：永続状態）或只存在記憶體；隱私說明文字（選擇序列不含個資，但含玩家輸入的選手名）。

**POC（示意）**

| 錯誤發生時的提示 | 預填好的不具合報告 |
|---|---|
| ![](game-quality-proposal/a-1-toast.jpg) | ![](game-quality-proposal/a-2-report.jpg) |

錯誤訊息與選擇記錄的件數為示意。報告畫面是現行的不具合報告對話框，只預填兩個欄位；本機沒有 Worker 時出現的「送信の準備ができませんでした」已隱藏。

### B. QA-FUZZ-01：隨機策略 fuzzing＋明示 invariants

**現況**：`retirement-hof-pilot.mjs` 以固定策略組合（`stay`／`overseas`／… × `balanced`／`primary`／…）跑完整生涯。

**提案**
- 新增隨機選擇策略。策略自己的亂數與遊戲 RNG 分離（以 fuzz seed 決定），不影響決定論。
- 明示 invariants，每步或每年檢查：
  - 頁面錯誤與 Console error 為 0。
  - 在步數上限內到達引退：無 deadlock（沒有可按的按鈕）與 livelock（重複同一畫面）。
  - 年齡每年＋1，年份單調遞增。
  - 能力值在 0～潛在上限之間，金額為有限數。
  - 年初存檔 encode → decode 後與原狀態一致（idempotency）。
- 失敗時輸出 seed＋fuzz seed＋選擇序列（沿用 A 的格式）。
- 執行位置：不進 Quick；Full 或手動 Audit 以少量案例執行，夜間或發版前以大量案例執行（由 code owner 決定）。

**待決**：案例數與執行時間上限；invariants 中「潛在上限」等規則以 `CURRENT_SPEC.md` 為準逐條確認。

### C. UX-TELEGRAPH-01：選項後果預告

**現況**：以 seed `blitz-poc-01` 的一個生涯（279 步）逐步檢查選項按鈕：

- 練習選項已預告成功率與成功／失敗的效果（例：「成功率 35%｜成功：育成点+3／失敗：能力-3」）。
- 部分事件選項附有結果說明（例：交際事件的「スタミナ上昇｜今季の故障率低下」）。
- 出路選擇（高校卒業時的「NPBドラフトへ／大学へ進学／社会人野球へ／独立リーグへ」、社会人・独立リーグの去留、ドラフト再挑戦）、指名後的入團／拒絕、背番号沒有任何預告。

本提案以出路選擇為主要對象。其他生涯路線（投手、NPB 以後）未逐一檢查。

**提案**
- 對影響故障リスク、TJ ゲージ、年俸、能力的選項，在按鈕下方以小字標示方向或數值（例：「故障リスク ↑」「年俸 +1,200万」）。確定的值顯示數值；含機率者只顯示方向或範圍。
- **預告不得抽籤**：只讀取既有計算的確定部分；以 `rng-instrument` 證明顯示預告前後的抽籤次數與順序相同。

**驗收（草案）**：預告值與實際結果一致（確定值），或實際結果落在預告範圍內（機率值）；抽籤不變。

**待決**：預告的範圍（哪些決策）；數值或只標方向；是否降低驚喜感（可用表示設定開關）。

**POC（示意）**：高校卒業的出路選擇。

![](game-quality-proposal/c-career-choice.jpg)

按鈕下方的「（例）故障リスク ↑」「（例）出場機会 ↑」只示範顯示位置與形式；各出路實際影響哪些值尚未盤點，標示內容不代表遊戲規則。

### D. META-DAILY-01：每日シード

**現況**：可輸入任意 seed、可分享重播網址；沒有每日共通 seed。

**提案**
- タイトル的「詳細設定」加「今日のシード」：seed 由日本時間日期產生（例：`daily-2026-12-06`），其餘流程不變。
- 分享文字附日期與 `VERSION`：不同版本的結果不可比較（固定 seed 回歸只保證同版本一致）。分享網址仍只帶 `?seed=`，不加日期或版本參數（`AGENTS.md` §3）。

**待決**：seed 字串格式；是否涉及 R3「seed」類（只產生字串、不改 RNG 演算法，預估 R2，由 code owner 判定）；是否限制當日只能用一個名字或位置。

**POC（示意）**：タイトル的「詳細設定」加上「今日のシード（12/6）」。

![](game-quality-proposal/d-daily-seed.jpg)

### E. FEEL-JUICE-01：關鍵瞬間的回饋分層

**現況**：骰子飛行動畫已有；能力值、進度條、年俸、得獎等瞬間以文字直接更新。

**提案**（純表示）
- 配點確定時，能力數字 count-up、進度條以 easing 延伸（≤300ms）。
- 選秀、得獎、重大故障、引退等大事件：短暫停頓後強調出現（anticipation → impact）。與 [UI 改版計畫](UI_REDESIGN_PLAN.md) 的 B2／B5 演出合併處理，不重複立項。
- 回饋分層：畫面與（日後的）音效、Android 的 `navigator.vibrate` 在同一時點觸發。震動預設關閉，在表示設定中開啟；iOS 不支援。
- 共通規則：動畫期間不阻擋輸入（點擊即跳到結束狀態）；`prefers-reduced-motion` 時全部改為即時顯示。

**待決**：與 UI 改版計畫階段 2／4 的歸屬；震動是否採用。

**POC（示意）**：配點確定後能力數字的 count-up（スタミナ 21 → 35；數值取自同一 seed 的實際配點預覽）。

| 確定後 0ms | 150ms | 300ms |
|---|---|---|
| ![](game-quality-proposal/e-countup-0.jpg) | ![](game-quality-proposal/e-countup-150.jpg) | ![](game-quality-proposal/e-countup-300.jpg) |

截圖取自確定前的配點列，能力數字與進度條以注入方式改寫。靜態截圖只能呈現三個時間點；easing、停頓與震動需以影片或實機確認。

### F. UX-PACING-01：首季邊玩邊教＋おまかせ配分

**現況**：遊び方為獨立頁面（`guide.html`）；一個生涯約 279 步（POC 的固定選擇規則）。

**提案**
- FTUE：第一個賽季在配點、第一次選項、第一次故障時，各顯示一次簡短提示（teach by doing），可關閉，之後不再出現。
- おまかせ配分：沿用 pilot 的開發策略（`balanced`、`primary`）作為配點的一鍵選項；玩家仍可在確定前修改。

**待決**：おまかせ配分屬能力成長，預估 R3；pilot 的策略目前只在 `tests/retirement-hof-pilot.mjs`，採用時需移入 `docs/src` 成為新的製品模組；提示文字走 COPY 流程。

**POC（示意）**：第一次配點時的提示與「おまかせ配分」按鈕。

![](game-quality-proposal/f-first-alloc.jpg)

提示文字只說明現行操作（逐個割り振り後按「確定」）。「おまかせ配分」為示意按鈕，沒有功能。

### G. OPS-FLAG-01：功能旗標與緊急關閉

**提案**：在前端集中管理旗標（例：`layout=combo`、新主題），由網址參數或 Worker 設定開關；發生問題時可在不回滾版本的情況下關閉。POC 使用的 `<html data-layout>` 可直接作為第一個旗標。

以網址參數開關時，分享網址仍只產生 `?seed=`，不帶旗標（`AGENTS.md` §3）。

**待決**：旗標來源（網址／localStorage／Worker）；旗標狀態是否寫入不具合報告（建議寫入）。

### H. OPS-TELEMETRY-01：匿名彙總統計（待決）

**提案**：只收集匿名彙總，例如各年度的離開比例、主要選項的選擇比例、生涯長度分布，用來對照 bot 平衡分析。可用 Cloudflare Web Analytics（僅頁面層級），或以既有 Worker＋D1（不具合報告已使用）收集事件。

**待決**：是否採用；隱私說明與同意方式；保存期限。未決前不實作。

### I. UX-MOBILE-01：手機適配與 app 遊戲習慣

以本機 Playwright（Chrome，手機模擬 390×844 與 375×667，2x，`is_mobile`／`has_touch`）量測標題、ホーム、配點、選單、選手頁。只是模擬，未做實機與讀屏軟體驗證。量測數據見附錄 A。

**已達標（不另立項）**
- 觸控目標：上述畫面中 44px 未滿者只有 3 處（見下）。
- 輸入框字級 16px（`#in-name`、`#seed-show`），iOS 聚焦時不會自動放大。
- 手機選單為底部彈出（`styles/game-shell.css:49`），單手可及；`#act` 的底部 padding 處理 safe area（`styles/base.css:88`）。
- 主要操作區不佔固定高度：`#act` 在所有寬度都是 `static`（`game-shell.css:28`），以浮動的「↓」（`#decision-jump`「現在の選択肢へ移動」）跳到選項；配點的底部操作區（`#al-btm`）只在畫面高 ≥700px 時 sticky（`allocation-presentation.css:18,25-26`）。
- 字級設定 small／medium／large（`styles/preferences.css:2-3`）、深色主題、`prefers-reduced-motion`。
- 各畫面無橫向溢出。

**I-1：低成本修正（R2，純表示或局部 UI）**

| # | 現況 | 提案 | 依據 |
|---|---|---|---|
| 1 | viewport 設 `maximum-scale=1.0`（`index.html:6`）。iOS 忽略此設定，Android Chrome 會禁止雙指縮放 | 移除 `maximum-scale` | WCAG 1.4.4 |
| 2 | 記分板標籤 10px（「総合」「故障リスク」等，`--fs-2xs`）、季節與存檔訊息 11px（存檔訊息為固定 `11px`，`browser-save.css:6`，不隨字級設定放大）；large（×1.15）時約 11.5px | 手機上最小 12px；字級設定加「特大」（例：×1.3） | 可讀性 |
| 3 | 44px 未滿：「タイトルへ」33px（Google Fonts 載入時 35px）、事件的「内容と結果」summary 27px、`#seed-show` 30px | 至少 44px（summary 可擴大點擊區，不改外觀） | WCAG 2.5.8 以上的建議值 |
| 4 | 記分板 189px（`styles/base.css:17`、`game-shell.css:4`）與其下的分頁 53px 都 sticky（`ui-navigation.css:1`），上方合計固定 242px；配點底部操作區 146px 在畫面高 ≥700px 時也固定。內容區：390×844 配點約 54%、375×667 配點約 64%、390×844 ホーム約 71%（附錄 A） | 捲動時收合為一行精簡版（選手名＋総合＋季節），回到頂部或點擊時展開 | app 常見慣例 |
| 5 | 返回手勢：遊戲內未處理 `popstate`。Android 返回鍵或 iOS 右滑會直接離開頁面 | 開啟對話框、切換分頁時 `history.pushState`；返回時先關閉對話框或回上一分頁，最後才離開。遊び方頁已有 `pushState`（`ui/guide-navigation.js:22`）可參考 | app 使用者預期 |
| 6 | `theme-color` 固定 `#fff8f8`（`index.html:7`），深色主題時狀態列仍為淡色 | 隨主題切換更新 | — |
| 7 | 無 manifest／service worker（已有 `apple-touch-icon`） | 加 Web App Manifest（`display: standalone`）；離線快取另議 | 加到主畫面後全螢幕開啟 |
| 8 | `#log`（`index.html:108`）無 `aria-live`；選擇後新增的事件結果可能不被讀出 | 先以 VoiceOver／TalkBack 實測，再決定 live region 或焦點移動的做法 | WCAG 4.1.3 |

**POC（I-1 #2～#4，實測）**

#2 最小 12px（記分板部分）：

| 現行 | POC |
|---|---|
| ![](game-quality-proposal/i1-2-before-board.jpg) | ![](game-quality-proposal/i1-2-after-board.jpg) |

把 `--fs-3xs`／`--fs-2xs`／`--fs-xs` 與存檔訊息改為 12px。記分板內最小字級 10px → 12px（字級 medium），記分板高度維持 189px。

#3 觸控目標 44px：

| 現行 | POC |
|---|---|
| ![](game-quality-proposal/i1-3-before-home.jpg) | ![](game-quality-proposal/i1-3-after-home.jpg) |

「タイトルへ」80×35 → 80×44；「内容と結果」332×27 → 332×44（以 padding 擴大點擊區、負 margin 抵銷部分位移，事件本文下移約 9px）。改後 ホーム可視範圍內 44px 未滿的元素為 0。

#4 捲動後收合為一行（選手名＋総合＋目前季節＋☰）：

| 畫面 | 現行 | POC |
|---|---|---|
| 390×844 配點 | ![](game-quality-proposal/i1-4-before-alloc-390.jpg) | ![](game-quality-proposal/i1-4-after-alloc-390.jpg) |
| 375×667 配點 | ![](game-quality-proposal/i1-4-before-alloc-375.jpg) | ![](game-quality-proposal/i1-4-after-alloc-375.jpg) |

上方固定 242px → 112px（記分板 189 → 59px）。內容區：390×844 為 456px（54%）→ 586px（69%）；375×667 為 425px（64%）→ 555px（83%）。展開的觸發方式（回到頂部或點擊）未在 POC 中實作。

**I-2：中斷續玩（R3，依賴 A）**

- 現況：`CURRENT_SPEC.md:93` 規定「保存タイミングは年初のままとする」。手機切換 app、來電、鎖屏後，iOS Safari 等常回收背景分頁，重開時回到年初，最多遺失一整個賽季的操作。
- 提案：在 `pagehide`／`visibilitychange`（hidden）時保存「年初存檔＋其後的選擇序列」（A 的格式）；重開時從年初狀態以正式引擎重播序列，回到中斷前的同一步。不新增年中狀態的存檔格式，但年初之後的選擇序列也被保存，等於改變保存時機：屬 R3（永続状態），需同時更新 `CURRENT_SPEC.md` 的保存規定。
- 驗收（草案）：任一步中斷後重開，畫面與狀態（含 `rngState`）與未中斷時一致；重播不增加抽籤；舊存檔照常從年初開始。
- 待決：序列寫入存檔的大小上限（現行 2 MiB）；重播時是否顯示過程（建議不顯示，直接到達）。

**POC（示意）**：重開時的續玩確認（中斷時點為示意）。

![](game-quality-proposal/i2-resume.jpg)

## 4. 不採用的術語（本作不適用）

Game feel 中的物理類（coyote time、jump buffering、air control 等）、Light／Shadows／Materials／Reflections／Sky／Nature、Performance 的 GPU 類，以及 netcode（client-side prediction、rollback 等）：本作沒有即時操作、3D 繪圖與即時連線。

## 5. 待 code owner 決定

1. 採用哪些項目，以及順序（建議 A → I-2 → B → C → D → E → F → G，H 另議；I-1 不依賴其他項目，可隨時進行）。
2. A 的選擇序列是否寫入存檔（R3）；I-2 依此決定。
3. B 的執行位置與案例數。
4. E 與 UI 改版計畫 B2／B5 的合併方式。
5. H 是否採用。
6. I-1 的第 4 項（header 收合）是否併入[版面組合 POC](LAYOUT_COMBO_POC.md) 的後續延伸。

## 附錄 A：手機量測（2026-12-06，`dev` `059d78d`）

方法：本機 `python3 -m http.server` 提供 `docs/`；Playwright＋Chrome，`is_mobile`、`has_touch`、2x；Google Fonts 被阻擋（字體以系統字代替，不影響尺寸量測的結論）；預設主題 `standard`、字級 medium。

**觸控目標（可見的 button／a[href]／input／summary，寬或高 < 44px）**

| 畫面 | 數量 | 元素 |
|---|---|---|
| タイトル（詳細設定展開） | 3 | `#seed-show` 120×30、「新しいシード」連結 72×17（行內）、作者連結 131×17（行內） |
| ホーム | 3 | 「タイトルへ」81×33、「内容と結果」332×27 ×2 |
| 配點／選單／選手 | 1 | 「タイトルへ」81×33 |

行內文字連結（「新しいシード」、作者連結）不在 WCAG 2.5.8 的要求範圍內。

**12px 未滿的文字（字級 medium）**

| 字級 | 例 |
|---|---|
| 10px | 総合、年俸対象外、故障リスク、TJゲージ |
| 10.9px | アマ、0.0 / 50 |
| 11px | シーズン前、2026年の開始時点をセーブしました、2026年・16歳・高校1年、配點列的 0/1 |
| 11.7px | 配點列的上限（/71 等） |

**固定區域高度（以 `8c20a63` 重測：Google Fonts 載入，捲動後量測實際為 sticky／fixed 的區域）**

| 畫面 | 記分板（sticky） | 分頁（sticky） | 底部固定 | 390×844 的內容區 | 375×667 的內容區 |
|---|---|---|---|---|---|
| ホーム | 189px | 53px | 0（`#act` 為 static） | 602px（71%） | 425px（64%） |
| 配點 | 189px | 53px | 146px（畫面高 ≥700px）／0（＜700px） | 456px（54%） | 425px（64%） |

內容區 = 畫面高 − 上方固定 − 底部固定。初版（`059d78d`，字體被阻擋）把 ホーム的 `#act`（72px）與 375×667 配點的底部操作區（146px）算成固定區域，內容區寫成 63%／53%／54%／42%；實際上 `#act` 在所有寬度都是 `static`（`game-shell.css:28`），配點底部操作區在畫面高 ＜700px 時改為 `static`（`allocation-presentation.css:25-26`）。手機寬度下 `#main-nav` 為 `position: sticky; top: var(--board-height)`（`styles/ui-navigation.css:1`；`game-shell.css:65` 的 `relative` 只用於 `min-width:1100px` 且 `min-height:700px` 的畫面）。
