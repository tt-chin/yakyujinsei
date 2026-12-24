# UX-MOBILE-01 I-2 細部計畫：中斷續玩（2026-12-20，已核准）

## 1. 目的與範圍

手機切換 app、來電、鎖屏後，iOS Safari 等常回收背景分頁；重開時回到年初，最多遺失一整季的操作（[品質工程提案](GAME_QUALITY_PROPOSAL.md) §3 I-2）。

使用者決定（2026-12-19，BACKLOG UX-MOBILE-01）：撤銷 `CURRENT_SPEC.md`「ブラウザー保存の開発終了」中第三期「操作途中再開」的 CANCELLED。**只限**以「年初存檔＋年初之後的選擇序列，重開時以正式引擎重播」實現，**不保存年度中途的 `S`**。第二期 JSON export/import 與端末同期仍 CANCELLED。

本計畫定出寫入時機、保存位置、重開畫面、重播風險與失敗處理，以及與 2d 的關係。核准後另開分支實作。

## 2. 讀碼事實（基準 dev `c131de4`，2.17.1）

| # | 事實 | 位置 |
|---|---|---|
| F1 | 存檔是 IndexedDB `yakyujinsei-career` 的 `career` store 中 `autosave` 一筆 `{revision,save,seal}`。寫入時先讀舊列、比對 revision（CAS），再以 HMAC 封印；store 名稱固定，鍵可另加，不需升 DB 版本 | `engine/browser-save-store.js` |
| F2 | 寫入只在年初：`startReadyYear` 在 `stepQ` 設定後、`nextStep()` 前呼叫 `capture(S)`；還原中（`#restoring`）不寫 | `engine/year-flow.js` `startReadyYear`、`engine/browser-save-controller.js` `capture` |
| F3 | 2d（2.17.0）起，年初存檔為 envelope v4，`choiceSequence` 保存到該年初為止的完整序列；`resume({…,saved})` 接續同一份序列，不合時捨棄序列並從存檔年度開新序列 | `engine/choice-recorder.js`、`engine/browser-save-codec.js` |
| F4 | 記錄點：`c<index>`（`ui/choice-prompt.js:20`）、`r:`／`u`／`x`／`a`（`engine/player-ability.js`）、`j`／`n`（`engine/jersey-flow.js`）。記錄器純資料，不讀寫 `S`、不抽籤 | 同左 |
| F5 | 產品內沒有重播器。測試端的 `replay2`（`tests/support/replay.mjs`）以點擊實際按鈕重播，畫面未就緒時回傳 `waiting` 再試；2d 已實測「年度中途重新整理、從存檔繼續、從開局重播產品序列」後最終 `S`、`rngState` 一致 | `tests/support/replay.mjs`、`qa-replay-e2e` 第 4 案例 |
| F6 | `confirmAction` 只用在開新生涯、回標題、刪除存檔，不在生涯中的選擇裡 | `engine/game.js:345-373` |
| F7 | 還原流程：`controller.restore()` 鎖定操作 → `career-entry.resume` 重設 `careerSession`、`setState`、`restoreYearHistory`、`startYear()` → 解鎖並顯示「{year}年の最初から再開しました。」 | `browser-save-controller.js` `restore`、`engine/career-entry.js` |
| F8 | 引退後年初存檔照常保留，不保存引退結果（`CURRENT_SPEC.md`「年度開始のブラウザー保存」） | `CURRENT_SPEC.md:1094` 附近 |
| F9 | 與保存時機相關、須改的現行文案：回標題確認「未保存の操作は、もう一度プレイする必要があります」「このタブの未保存の操作を破棄して…」、首頁「年度開始時にセーブします。」；規格 `CURRENT_SPEC.md:201`「保存タイミングは年初のままとする」、`:477`、`:1106` | `engine/game.js:359,366`、`browser-save-controller.js:15` |

## 3. 設計

### 3-1. 保存位置與內容（Q1、Q3）

- 同一 DB、同一 `career` store 新增一筆 `progress`（不改 `autosave` 與 envelope v4，不升 DB 版本）。舊版程式只讀 `autosave`，會忽略它。
- 內容：`{format:'yakyujinsei-progress', schemaVersion:1, gameVersion, careerId, year, base, writer, steps}`。
  - `base`：寫入該年年初存檔時，記錄器已有的步數（v4 存檔的 `choiceSequence.steps` 長度；v2／v3 存檔或無序列時為 0）。
  - `steps`：年初之後的步驟，以空白分隔的單一字串（與 2d 相同）。上限 4,096 步；超過則該年停止寫入（重開時回到年初，與現行相同）。
  - `writer`：每次開始或再開時產生的分頁識別，用於多分頁衝突（3-5）。
- 不封印（建議，Q3）：序列只是「玩家照常能做的選擇」，重播時全部經正式引擎與畫面判定，竄改的步驟只會造成不一致而回到年初，不會產生正常遊玩達不到的狀態。綁定靠 `careerId`、`year`、`base`、`gameVersion`。

### 3-2. 寫入時機（Q2）

- 每次記錄器 `record()` 成功後排入寫入，同一個 task 內的多步合併為一次 `put`（建議）。另在 `visibilitychange`（hidden）與 `pagehide` 時把尚未寫入的部分送出。
- 只在可寫入的狀態（`controller.state.writable`）寫；未保存模式、還原中、衝突停止後都不寫。
- `progress` 的內容一律由「記錄器目前序列 − 年初時的步數」計算，不自行累加，避免與記錄器不一致。

### 3-3. 重開時的重播（Q4）

1. `controller.restore()` 照常讀 `autosave`，另讀 `progress`；只有在 `gameVersion` 等於目前 VERSION、`careerId`／`year` 與存檔一致、`base` 等於存檔序列長度、每個 token 符合 `CHOICE_STEP` 時才採用（Q8）。
2. 照現行流程還原到年初（`career-entry.resume` → `startYear()`）。
3. 新模組 `engine/choice-replay.js`（`ChoiceReplay`）依序套用步驟，**只做點擊**：`c<i>` 點目前選擇畫面（`choiceViews`，`rendered && !accepted`）的第 i 個按鈕；`r:`／`u`／`x`／`a` 點配點畫面的列或按鈕；`j`／`n` 操作背番号對話框。等待條件與測試端 `replay2` 相同：畫面未就緒時等下一個 animation frame 再試，單步上限 3 秒。
4. 重播期間維持 `#lock(true)`，`#save-live` 顯示「途中から再開しています…」；不逐步顯示。卡片照常加入 `#log`，完成後即呈現中斷前的畫面（含當年已出現的卡片），捲到最下方。
5. 重播產生的輸入照常經記錄器記錄。完成後確認記錄器的年初後步驟等於 `progress.steps`，再解鎖，顯示「{year}年の途中から再開しました。」，並以本分頁的 `writer` 重寫 `progress`（接手）。
6. RNG：重播走與玩家相同的點擊路徑，不另外抽籤；抽籤次數與 `rngState` 應與未中斷時相同（驗證見 §6）。
7. （2026-12-20 reviewer 指摘後追加，使用者核准）每步點擊後立即核對記錄器恰好多了該步；跨年那一步記錄後 `progress` 即換到新年度，故保存的步驟不含跨年步，重播中若到達年初即視為分岐：不寫年初存檔，重播失敗並回退（§3-4）。

### 3-4. 失敗與回退（Q5）

- 失敗條件：按鈕不存在或停用、單步逾時、例外、步驟用完後記錄器內容不一致。
- 處理（建議）：刪除 `progress`，以同一份 `autosave` 重新執行一次現行還原（從年初開始），顯示「途中から再開できなかったため、{year}年の最初から再開しました。」，並 `console.warn('MID_YEAR_RESUME_FAILED', reason)`。不自動開啟不具合報告。
- 二次還原沿用 `career-entry.resume`（會重設 `careerSession`、`S`、`#log`）；實作時確認重播中途開著的對話框（背番号）會先關閉。

### 3-5. 年度交界、引退、刪除、新生涯、多分頁

- **年度交界**：年初 `capture` 時，`base` 改為新的步數、`steps` 清空。若新年初的 `autosave` 寫入失敗或尚未完成就中斷，重開時 `progress.year` 與存檔年度不一致而捨棄，回到上一個年初（與現行相同）。
- **引退**（Q6）：`S.done` 成立時刪除 `progress`（建議），重開仍回到最後一個年初，維持「不保存引退結果」。
- **刪除存檔**：`remove` 一併刪除 `progress`。**開新生涯**：第一個年初 `capture` 成功前不寫 `progress`（`careerId` 不同，舊的 `progress` 會在重開時被捨棄），`capture` 時覆寫。
- **多分頁**：寫入時以 readwrite 交易讀取現有 `progress`；同一 `careerId`／`year`／`base` 但 `writer` 不同時，本分頁停止寫 `progress`，並顯示既有的衝突訊息。結果是「最後再開的分頁接手，較早的分頁停止」，與 `autosave` 的 `SAVE_CONFLICT` 處理方向一致。

### 3-6. 文案（Q7，依 AGENTS 第4章，核准前不實作）

| 位置 | 現行 | 建議 |
|---|---|---|
| 再開成功 | {year}年の最初から再開しました。 | {year}年の途中から再開しました。（無 `progress` 時維持現行） |
| 再開失敗回退 | （無） | 途中から再開できなかったため、{year}年の最初から再開しました。 |
| 重播中 | 再開しています… | 途中から再開しています… |
| 首頁狀態 | 年度開始時にセーブします。 | 選択するたびにセーブします。 |
| 回標題（`btn-restart`） | タイトルに戻りますか？セーブデータは残ります。未保存の操作は、もう一度プレイする必要があります。 | タイトルに戻りますか？セーブデータは残り、「続きから」で今の場面から再開できます。 |
| 回標題（☰／ホーム） | このタブの未保存の操作を破棄して、タイトルに戻りますか？セーブデータは残ります。 | タイトルに戻りますか？セーブデータは残り、「続きから」で今の場面から再開できます。 |

未保存模式（無法寫入）時，回標題的兩則維持現行文案。

## 4. 風險與實作前確認

1. **非同步等待**：配點結果畫面（`runWithResultView`）、背番号對話框的 `.then()`、卡片淡入等是否全部能以「等到按鈕可點」判定；有無依時間自動前進的步驟（讀碼未發現 engine 內的 `setTimeout`，`career-retirement.js:317` 屬引退後）。
2. **未記錄的輸入**：表示設定、FA 比較的並べ替え（`data-fa-sort`）、年俸明細、卡片展開等不記錄。須確認它們不改 `S`，且 `c<index>` 是選項的原始順序、不受並べ替え影響。
3. **固定測試的連帶**：`game.js` 的接線會觸發核准置換鏈與固定文字測試（`award-identity-policy.test`、`bug-report-wiring.test`、`verify-modularization` 等），實作 PR 中逐項列出並請使用者核准。
4. **返回手勢**（2.13.0）：重播中 `popstate` 不應關閉重播開啟的對話框；鎖定期間忽略。
5. **效能**：一年最多數百步（配點每點一步），重播在手機上的時間須實測（目標 1 秒內）。

## 5. 分類與版本

R3（永続状態更新、保存時機、重開流程），MINOR，版本依合併順序採番（目前 dev 2.17.1，PR #204 為 2.17.2，本項預估 2.18.0）。須 GitHub 手動 Full（使用者執行）、Preview，以及 iPhone Safari／Android Chrome 實機確認。

## 6. 驗證

- **單元**：`progress` 的驗證（每種綁定不符、token 不符、超過上限）；store 的讀寫刪與 `writer` 衝突；controller 在 `record` 後寫入、年初清空、`S.done` 刪除、`remove`／開新生涯；`ChoiceReplay` 各步驟種類、等待、逾時、不一致與記錄器核對（以假 DOM／注入）。
- **E2E（新增 `mid-year-resume-e2e`，Quick／Full）**：在以下時點重新整理並「続きから」，與未中斷的同一生涯比較 `S`（JSON）、`rngState`、`#log` 文字：當年第一個選擇後、配點途中（含 `u`／`x`）、背番号對話框取消與選號後、記分板改號後、跨年的最後一個選擇前後、FA 期間。1280／P、390／IF、320／P。其後繼續到引退，最終 `S` 與未中斷相同。另含：竄改 `progress`（回退訊息與年初狀態）、`gameVersion` 不同、多分頁、引退後重開回到年初、刪除存檔、開新生涯。
- **既有入口**：`qa-replay-e2e`（3 案例不重新整理時的步數、RNG 次數、`rngState`、最終 `S` digest 與 `c131de4` 相同；新增多次年中重新整理的案例）、`browser-save-runtime-e2e`、`browser-save-routes-e2e`、`home-year-history-e2e`、`dialog-back-e2e`、`bug-report-e2e`。
- **負向控制**：不寫 `progress`、不核對記錄器、重播多點一步、`base` 不檢查、`writer` 不檢查等，各自應 FAIL。
- 本機 Quick；Full 由使用者在 GitHub 手動執行；Preview 與實機（切換 app、鎖屏、分頁被回收後重開）。

## 7. 預估檔案

- 新增：`docs/src/engine/choice-replay.js`、`docs/src/engine/browser-save-progress.js`（`progress` 的驗證與編碼，純資料）、對應單元測試、`tests/mid-year-resume-e2e.mjs`。
- 修改：`browser-save-store.js`（`progress` 讀寫刪）、`browser-save-controller.js`（寫入、清空、還原後重播、回退、文案）、`career-entry.js`（還原後交給重播）、`game.js`（接線與回標題文案）、`scripts/test-manifest.mjs`。
- 文件：`CURRENT_SPEC.md`（`:201`、`:477`、「年度開始のブラウザー保存」、`:1106`、技術契約、2.13.1／2.17.0 節的相關句）、CHANGELOG、RELEASE_NOTES、`release-notes.js`（產生）、BACKLOG、本計畫實作記錄。

## 8. 決定（使用者，2026-12-20，Q1～Q9 皆採 (a)，Q7 採 §3-6 的建議文案）

- **Q1 保存位置**：(a) 同一 store 另一筆 `progress`，不改 envelope；(b) 每步重寫 `autosave`（envelope v5，每步重新封印整份存檔，上限 2 MiB）。
- **Q2 寫入時機**：(a) 每次記錄後寫（同一 task 合併），另在 hidden／`pagehide` 送出；(b) 只在 hidden／`pagehide` 寫（iOS 回收分頁時可能來不及）。
- **Q3 封印**：(a) 不封印，以 `careerId`／`year`／`base`／`gameVersion` 綁定，重播經正式引擎判定；(b) 沿用 HMAC 封印。
- **Q4 重播顯示**：(a) 鎖定操作、不逐步顯示，完成後直接呈現中斷前的畫面；(b) 顯示重播過程。
- **Q5 重播失敗**：(a) 刪除 `progress`，自動從年初重開並告知；(b) 停止並讓玩家選擇「年初から」或「タイトルへ」。
- **Q6 引退後**：(a) `S.done` 時刪除 `progress`，重開回到最後的年初（維持不保存引退結果）；(b) 保留，重開時重播到引退畫面。
- **Q7 文案**：§3-6 的建議文案是否採用。
- **Q8 版本不同**：(a) `gameVersion` 與目前版本不同時捨棄 `progress`，回到年初（與 2d Q5 相同）；(b) 嘗試重播，失敗再回退。
- **Q9 分支**：(a) 本計畫核准後從當時的 dev 開 `feat/ux-mobile-i2`；(b) 疊在其他未併入的分支上。

## 9. 與其他項目的關係

- **2d**：前提，已併入 dev（2.17.0）。本計畫不改 envelope v4；`base` 取自 v4 的 `choiceSequence`。
- **2c**（不具合報告附帶序列）：排在 I-2 之後（QA_REPLAY_PLAN §8-4）。I-2 完成後，年初存檔的序列加上 `progress` 即為到目前為止的完整序列，2c 可直接使用。

## 10. 實作紀錄（2026-12-20，分支 `feat/ux-mobile-i2`，基準 dev `c131de4`）

- **第一段**（commit `507674d`）：`browser-save-progress.js`（`progress` 記錄的建立與驗證，綁定 gameVersion／careerId／year／base，上限 4096 步）、store 的 `readProgress`／`writeProgress`（`writer` 衝突時 `PROGRESS_CONFLICT`）／`removeProgress`、controller 的寫入（同一 task 合併）、年初重設、還原後重播、回退、衝突停止、引退與刪除時刪除；recorder 的 `onRecord`。
- **第二段**：`choice-replay.js`（以實際控制項重播 `c`／`r:`／`u`／`x`／`a`／`j`／`n`，逐幀等待，逾時 3 秒，最後核對記錄器；失敗時關閉自己開的對話框）；`game.js` 接線（recorder → `recordProgress`、`endGame` → `endProgress`、`ChoiceReplay` 注入 controller、回標題確認文案依 `resumesMidYear()` 切換）；controller 的 `resumesMidYear()`；`guide.html` 依 §3-6；2.18.0（MINOR）。
- **與計畫不同之處**：
  - Q2 的 hidden／`pagehide` 補寫未實作：每次記錄在同一 task 的 microtask 內就送出 IndexedDB 寫入，頁面隱藏時記憶體中沒有待寫的步驟；已送出的 transaction 不會因 handler 而更可靠。
  - §7 預估要改 `career-entry.js`，實際不需要（重播經既有的 restore callback 與 controller）。
  - §6「在 `qa-replay-e2e` 新增多次年中重新整理的案例」改由新的 `mid-year-resume-e2e` 涵蓋；`qa-replay-e2e` 第 4 案例的重新整理現在會從年中續行，只放寬了等待訊息。
  - §4-4 返回手勢：重播期間 `ChoiceReplay` 在 document 上以 capture 攔下 `cancel`（`preventDefault` 與 `stopImmediatePropagation`；Escape 與 `dialog-history.js` 的返回手勢都經由它），並依複查 C 攔下 trusted 輸入與 `close`、必要時重新開啟，重播開的對話框只由重播回答；`dialog-history.js`、`jersey-dialog.js` 不變。單元測試驗證；實機時機難以在 E2E 命中。
- **固定文字測試**（使用者核准 2026-12-20）：`bug-report-wiring.test` 新增 `UX_MOBILE_I2` 置換鏈（8 項，每項恰好一次，先於 QA-REPLAY 鏈）；`verify-modularization` 的 `endGame` 宣告加上 `browserSave?.endProgress()`。負向控制：多一處未核准修改、核准文案被改，皆 FAIL。
- **既有 E2E 的調整**：`browser-save-runtime-e2e`（首步故障後的 retry 改為從年中續行，比較點一步後的完整 S／RNG 與序列）、`jersey-e2e`（J2② 改為年中改號由年中續行保留；J2① 不變；重新整理前等待 `progress` 寫入）、`player-random-name-e2e`、`qa-replay-e2e`（等待訊息接受「途中」）。
- **新 E2E `mid-year-resume-e2e`**：probe33-1／IF／390、probe33-3／P／1280、probe33-3／P／320＋背番号（Quick 只跑第一案）。每案先跑不中斷的對照，再在 reset、undo、當年第一個選擇、配點途中、一般選擇、年末最後一步、跨年後、FA 期間（P）、背番号取消／選號、記分板改號各重新整理並「続きから」；每次比較完整 S、`rngState`、記錄的步驟、當年卡片與 `#act`，最後整個生涯的 S／pre-endGame S／`rngState`／序列與對照相同。情境：竄改 → 回退、版本不同、兩個分頁、刪除、開新生涯、引退後回到年初。年中「回標題」確認文案。重播時間（本機 Brave，桌面 Chromium 參考值）：1～18 步 76～160 ms，手機實機未測。
- **reviewer（2026-12-20）指摘與修正**（使用者核准全部修正，含 6(b) 對 §3-3 的變更）：
  1. 重播中擋 `cancel` 只 `preventDefault()`，背番号對話框自己的 `cancel` 處理仍會作答並關閉 → 改為同時 `stopImmediatePropagation()`；單元測試的假 DOM 加入對話框自己的處理。
  2. 第一次（取得用）寫入因非衝突錯誤失敗後，下一次寫入不再取得，被誤判為別的分頁 → 失敗時恢復為未取得。
  3. 年初存檔失敗（envelope 被拒、quota 等）時 progress 已綁到新年度 → 失敗時停用該年度的 progress（`base=null`），重開回到最後成功的年初。
  4. progress 寫入失敗期間「回標題」仍顯示「今の場面から」→ `resumesMidYear()` 在最近一次寫入失敗時回傳 false。
  5. 逾時以牆鐘計算，頁面隱藏（無 frame）時間也計入 → 每幀最多計 100 ms。
  6. (a) 每步核對記錄（恰好多一筆且相同），(b) 重播中到達年初視為分岐、不存檔並回退（§3-3 第 7 點）。
- **reviewer 複查（2026-12-20）的殘留與修正**（使用者核准）：
  - A：取得用寫入失敗的結果回來前又走一步，第二次寫入已以「不取得」排定 → controller 端改為逐筆依序寫入，是否取得在實際寫入時判斷，成功後才算取得。
  - B：新年度年初存檔寫入中就走下一步，新年度的 progress 會先蓋掉舊年度的項目 → 年初存檔成功前，新年度的步驟只留在記憶體，成功後寫入、失敗則丟棄；期間 `resumesMidYear()` 為 false。
  - C：瀏覽器不讓頁面取消的關閉請求（Escape 的 close watcher 防濫用、Android 連續返回）→ 重播期間在 document capture 攔下 trusted 的 `click`／`keydown`（Escape 在 keydown 被阻止即不產生關閉請求，Brave 實測）與 `close`（對話框自己的 close 處理不作答），重播等待作答時把被關閉的背番号對話框以 `showModal()` 重新開啟；重播自己的作答造成的關閉不在此列；失敗時先移除監聽再關閉，讓對話框結清待答。Android 的不可取消關閉請求無法在本機重現，以單元測試（依 `jersey-dialog.js` 的事件處理建模）驗證，列入實機確認。
- **負向控制**：E2E 6 項（引退不刪、不重播、選錯選項、store 不檢查 writer、衝突後不停止、回標題文案未切換）、`choice-replay.test` 22 項、`browser-save-progress.test` 22 項（第一段 11 項、reviewer 修正 6 項、複查修正 5 項），皆 FAIL。
- **RNG 前後比較**：`qa-replay-e2e` 在 `c131de4` 與本分支（升版前，同為 2.17.1）各跑一次，三個不重新整理的案例步數、年數、RNG 次數、`rngState`、最終 S digest 全部相同。
- **PR 與 Full**：[PR #206](https://github.com/tt-chin/yakyujinsei/pull/206)（→ dev，附 390／320px 截圖留言）。合併 dev（`b9d8120`，2.17.2）後的 `1427fd2` 本機 Quick 152/152 PASS；GitHub 手動 Full（run 50625622291）186/187，唯一 FAIL 為 Full 專用的 `error-capture-e2e`：失敗選項的點擊原本就會被記錄（QA-REPLAY 用來重現失敗），現在每次記錄都寫入 `progress`，舊斷言「儲存完全不變」因此過時（核准規格的變更，不改產品）。`3f15fa5` 只改該測試：`progress` 的步驟須與記錄器一致（兩次失敗點擊 `c0 c0`），其他儲存（含年初存檔）不變；取消情境仍要求完全不變。負向控制 2 項（`progress` 多一步、失敗時寫 localStorage）皆 FAIL。`3f15fa5c472d2b0c1273a541449a12c89a4fa76f` 的 Full（run 50629226847）**PASS 187/187**。PR #206 已併入 dev（`da00da1`，2026-12-21），Preview 已部署 2.18.0。
- **未完成**：Preview 確認、iPhone Safari／Android Chrome 實機（切換 app、鎖屏、分頁被回收後重開、重播時間、WebKit 對 inert 子樹的程式點擊、Android 無法取消的關閉請求）。
