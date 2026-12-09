# Tests #347 Full 失敗修正計畫（NPB登録初期化與歷史比對）

狀態：已核准（2026-11-30，A2、驗證後投影、2.3.6）。實作偏離：§3.2 改為沿用既有 `projectVerifiedNpbRegistration`（`cf59a9c`，較嚴格，另驗 `faElig`），未新建 helper；另補 2.3.5 業餘注記投影與 hof-retirement 的 old mode 路由。未解決：`contractStage` 分岔，見 PR。基準 `origin/dev` `6fcf4ea0a7d108b3953cdb049e91f9ae63b4ff48`（VERSION 2.3.5）。

## 1. 失敗實況（已確認）

[Tests #347](https://github.com/tt-chin/yakyujinsei/actions/runs/46407834795)（workflow_dispatch／full，`6fcf4ea`）：aggregate `{"status":"FAIL_OR_INCOMPLETE","expected":158,"acceptedPass":143}`，batch 3 以外均失敗。下表錯誤取自 job log 與 batch artifact（batch-1／2／5／7）；batch-4 artifact 未下載，`full-power-pitching-e2e` 為同族推定。

| # | 入口 | batch | 第一差異（actual → expected） | 類別 |
|---|---|---|---|---|
| 1 | browser-save-routes-e2e | 1 | live vs reload jp3-infielder-01/2036 `$.state.npbRegistration`：reload 有、live 無 | 2 產品 |
| 2 | home-year-history-e2e | 8 | live vs reload q77bi1jx/2033 同上 | 2 產品 |
| 3 | game-view-dom-e2e | 8 | yakyo-test-001/P/1280 step 0 `$.dom.board`（頁首型態文字） | 3 期待值 |
| 4 | trait-display-e2e | 1 | IF exact full career `$.actions.65.after` 雜湊 | 1 |
| 5 | international-personal-stats-e2e | 2 | `$.actions.76/79/89.afterState.npbRegistration` missing/extra | 1 |
| 6 | full-power-pitching-e2e | 4 | （未取得，推定同 #7／#8） | 1 |
| 7 | full-power-pitching-yakyo-test-001-e2e | 5 | `$.steps.76.afterState.npbRegistration` | 1 |
| 8 | full-power-pitching-jp3-pitcher-02-e2e | 7 | `$.steps.79.afterState.npbRegistration` | 1 |
| 9 | hof-first-ballot-e2e | 5 | `$.snap.state.npbRegistration` | 1 |
| 10 | jersey-e2e | 5 | rng-identity probe33-1 `$.npbRegistration` | 1 |
| 11 | ui-redesign-review-e2e | 5 | natural P step 72：current 多出 `npbRegistration`（lifetimeDays 0, lastAccruedYear 2029） | 1 |
| 12 | contract-salary-e2e | 6 | career-P step 70／career-IF step 137 的第一差異不是「NPB1季末選單」 | 1 |
| 13 | display-preferences-e2e | 6 | `$.70.state.npbRegistration` | 1 |
| 14 | draft-income-e2e | 6 | `$.70.h.state.npbRegistration` | 1 |
| 15 | hof-retirement-policy-e2e | 7 | natural post-retirement `$.state.npbRegistration.lastAccruedYear`：2029 → null（新舊模組混用） | 1 |

## 2. 原因

- 類別2（讀碼確認）：`browser-save-runtime.js:11` 讀檔一律 `reconcileNpbRegistration`，NPB 所屬即建立物件；正常遊戲只在 `migrateSalaryV130State`（季末 `career-movement.js:242`、契約 `career-contract.js:131`／`:177`）建立。剛入 NPB 的年初存檔，live 無、reload 有。`hydrateSavedState` 的註解「No initialization」亦被違反。
- 類別1：2.3.4（`8b36fd5`）新增 `npbRegistration`，2.3.4 以前的歷史基準沒有此欄位；#15 另有舊 `game.js`＋新模組混用。
- 類別3：2.3.4 已核准「ヘッダーでは発展途上型だけを省略」，DOM 基準未投影。

## 3. 修正方案

### 3.1 產品（類別2，採A：讀檔不初始化）

`hydrateSavedState` 只在「舊版存檔遷移」時呼叫 `reconcileNpbRegistration`：

- **A2（建議）**：`state.npbRegistration` 不存在且 `envelope.gameVersion` < 2.3.4（此欄位首次出現的版本）時才 reconcile；其餘情況不建立、不改計數器。依據為存檔版本這一事實，不依賴狀態推測。
- A1（替代）：欄位不存在且 `faUsed===true` 時才 reconcile。較簡單，但要以「2.3.4+ 正常遊戲中 `faUsed===true` 必有欄位」為前提，需另證。

不建立時，`npbFaStatus`／`npbFaTitle` 仍以 `npbRegistration(state)` 從計數器推導，值與之後季末／契約 reconcile 建立的相同（兩者之間計數器不變）。此點以固定 seed 實測證明，不只靠讀碼。

規格：`CURRENT_SPEC.md:8`「NPB所属またはFA行使履歴があるときに初期化し」補上時點：「季末・契約処理で初期化し、読込時は2.3.4より前のセーブの移行だけを行う」。

### 3.2 測試（類別1：允許差異需證明）

新增 `tests/support/npb-registration-comparison.mjs`（先例：`copy-02-comparison.mjs`）：比較對象的基準側沒有 `npbRegistration`、current 側有時——

1. 以 current 的 `npbRegistration(基準state副本)` 推導，`assert.deepStrictEqual` 等於 current 的物件；
2. `serviceTime.NPB`、`npbRosterDays`、`npbFaSeasons`、`faElig` 兩側相等；
3. 通過後才從 current 副本移除該欄位，再交給原本的嚴格比較／雜湊。

基準側已有欄位（新基準）時不投影。逐入口接上（#4～#14 在雜湊／first-difference 之前；#12 在「第一差異必須是NPB1季末選單」判定之前）。#15 先查 old mode 的模組路由（依既往做法改為也路由到基準），不以投影掩蓋。

不刪欄位、不重建基準、不放寬其他欄位。若推導值不相等（例如 `lastAccruedYear` 與 `serviceTimeAccruedYear` 不一致、FA 行使案例），停下回報。投影後若出現後續差異（第一差異會遮蔽後面的差異；2.3.4 FA 資格規則、2.3.5 業餘注記），逐一追溯到 CHANGELOG 已核准的變更再個別允許，否則回報。

### 3.3 測試（類別3）

`game-view-dom-e2e`：只對頁首型態文字的「発展途上型」省略做投影，其餘 DOM 維持嚴格。

### 3.4 單元測試

`scripts/test-browser-save-codec.mjs`：

- 既有舊存檔遷移案例明示 `gameVersion:'2.3.3'`（A2 時必要）；
- 新增：2.3.5 存檔、NPB 所屬、無欄位 → 讀檔後仍無欄位、計數器與 `rngState` 不變、`npbFaStatus` 與推導相同；有欄位 → 不變；
- 負向控制：還原 3.1 → 新案例與 #1／#2 FAIL（`ERR_ASSERTION`）；投影 helper 的 1、2 項各做一個突變，確認 FAIL。

## 4. 分類與版本

- R3（存檔讀取／永久狀態遷移）。RNG 不變，以 #1／#2 的 live vs reload 嚴格比對加上固定 seed S／RNG 前後比對證明。
- PATCH 2.3.6：`config.js`、`CHANGELOG.md`、`RELEASE_NOTES.md`＋`node scripts/update-release-notes.mjs`、`CURRENT_SPEC.md` 標頭與第8行。文案草案（待核准）：
  - CHANGELOG：「セーブから再開したとき、NPB登録記録を通常プレイより早く作成しないよう修正。2.3.4より前のセーブの移行は従来どおり。」
  - RELEASE_NOTES：「セーブから再開した場合も、NPB登録記録が通常プレイと同じ時点で始まるよう修正しました。」

## 5. 執行步驟

1. 從 `origin/dev` 開 `fix/npb-registration-load-init`（`--no-track`）。
2. 3.1 產品修正＋3.4 單元測試與負向控制。
3. 3.3，再依 3.2 逐入口接 helper，並逐一在本機單獨執行。
4. 版本與文件。
5. 本機：相關單元、15 入口逐一單獨執行（macOS＋Brave）、Quick。不在本機跑 Full。
6. reviewer（diff）→ commit／push 分支 → 開 PR 到 dev。
7. **Full 實行が必要（GitHub手動・未実行）**：由使用者在最終 SHA 執行，回報前不宣稱 Full PASS。BACKLOG 記錄結果。

## 6. 待核准

1. 3.1 採 A2 或 A1。
2. 3.2 的「推導相等＋計數器相等後才移除」作為類別1的允許差異。
3. 版本 2.3.6 與 §4 文案。
