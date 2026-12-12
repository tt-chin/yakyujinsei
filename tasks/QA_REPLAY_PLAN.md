# QA-REPLAY-01 第一階段計畫：選擇序列重播驗證（2026-12-12，已核准）

**使用者已核准本計畫與 §6 的 Q1～Q3（2026-12-12，對話中，皆採建議）。** 依據：[品質工程提案](GAME_QUALITY_PROPOSAL.md) §3 A、PR #176 code owner 留言（2026-12-08）、BACKLOG §2.7。位置以 `feat/layout-combo-batch3`（2.10.0，dev 加上 PR #179／#180）讀碼為準；與 `dev` `5a86e27` 未逐檔比對。

## 1. 目的與範圍

- 目的：確認「seed＋起始輸入＋選擇序列」能以正式引擎重播出同一生涯：最終 `S` 逐欄一致（含 `rngState`），抽籤次數與順序不變。這是 I-2（中斷續玩）與序列寫入存檔（R3）的前提。
- 本階段**只改測試端**：不改 `docs/`、不改存檔格式、不加錯誤擷取、不改不具合報告。產品行為與 RNG 不變，不升版本。
- 不在本階段：序列寫入存檔、`window.onerror` 擷取、報告附帶序列（這三項依本階段結果另案決定）。

## 2. 讀碼事實（計畫的前提）

| # | 事實 | 位置 |
|---|---|---|
| F1 | 年度與選單的選擇都經 `choose(title,opts)` → `ChoicePrompt.choose`，按鈕依索引 `i` 綁定 `o.f`；沒有對外公開的單一 API | `engine/game.js:183`、`ui/choice-prompt.js:25-33` |
| F2 | 不經 `choose` 的輸入：配點 `allocUI`（以能力鍵 `dataset.abilityKey` 識別，骰子依序套用）、背番号對話框 `chooseJerseyNumber`、確認對話框 `confirmAction`、開局的守位／姓名／seed | `engine/player-ability.js:17,37,41`、`ui/jersey-dialog.js:7`、`ui/confirmation-dialog.js:6`、`career-entry.js:14` |
| F3 | `S` 為 `game.js` 模組私有；測試以伺服器在 `game.js` 後附加 hook 讀取。`careerRng.onDraw` 只收到抽籤值 | `engine/game.js:124,256-258`、`engine/rng.js`、`tests/support/rng-instrument.mjs:3` |
| F4 | `retirement-hof-pilot.mjs` 已記錄所走的選擇（`{year,level,choice: abilityKey\|\|innerText}`）並比較 `finalStateDigest`，但重播是「同程式＋同策略再跑一次」，不是依序列重播 | `tests/retirement-hof-pilot.mjs` |
| F5 | 年初存檔保存完整 `S`（含 `name`、`seed`、`rngState`），不含選擇記錄；上限 2 MiB | `engine/browser-save-codec.js:8-10` |
| F6 | 空白姓名時 `generatePlayerName()` 使用另一個亂數來源，不經 `careerRng` | `engine/game.js:248`、`data/player-names.js:12` |

## 3. 設計

**3-1. 序列格式（`tests/support/replay.mjs`）**

```json
{"format":"yakyujinsei-choice-sequence","schemaVersion":1,"gameVersion":"2.10.0",
 "start":{"seed":"…","pos":"P","name":"…"},
 "steps":[{"n":0,"year":2030,"kind":"CHOICE","index":1,"label":"…"},
          {"n":1,"year":2030,"kind":"ALLOC","abilityKey":"pow"},
          {"n":2,"year":2030,"kind":"ALLOC_CONFIRM"},
          {"n":3,"year":2031,"kind":"JERSEY","value":"18"},
          {"n":4,"year":2031,"kind":"CONFIRM","value":true}],
 "checkpoints":[{"year":2030,"rngState":123,"draws":456}]}
```

- 姓名一律明示輸入固定測試名（F6 的另一個亂數來源不參與）。
- `label` 只用於偵測分歧，重播以 `index`／`abilityKey`／`value` 執行。
- `checkpoints` 於每年開始時記錄，讓分歧定位到年份。

**3-2. 記錄**：沿用 pilot 的作法（Playwright＋本機伺服器＋`instrumentRng`＋附加 hook）。驅動程式本身就知道自己按了什麼，所以在驅動端記錄，不在產品程式加 hook：`#act` 選項按鈕的索引與文字、配點列的能力鍵、確定鍵、背番号對話框與確認對話框的值。策略沿用 pilot 的 `balanced-stay`。

**3-3. 重播**：新開頁面，同 seed／守位／姓名開局，依序執行每一步，不使用策略。每步前確認畫面種類與 `label` 一致；不一致或序列用盡但生涯未結束時，以 `REPLAY_DIVERGED`（附步數、年份、預期與實際）或 `REPLAY_SEQUENCE_EXHAUSTED` 失敗，不臆測。

**3-4. 比對**：生涯結束（`endGame` 前快照，同 pilot）時比對：`S` 的正規化 JSON 完全一致、`rngState` 一致、`__rngCalls` 一致、每年 checkpoint 一致。另比對記錄端與重播端的抽籤值序列（`onDraw` 收到的值）逐一相同。

**3-5. 案例**：投手、野手各 1 條完整生涯（建議 `probe33-1`（野手，已知會到 PRO）與 pilot 的投手 seed；實際 seed 在實作時確認會走到 NPB 一軍並引退）。

**3-6. 負向控制（本機，不 commit）**：(1) 改序列中一步的 `index` → `REPLAY_DIVERGED`；(2) 刪掉最後幾步 → `REPLAY_SEQUENCE_EXHAUSTED`；(3) 重播端多抽一次亂數（附加 hook 呼叫 `R()`）→ checkpoint／`rngState` 比對 FAIL；(4) 記錄端漏記配點確定 → FAIL。

## 4. 檔案與分類

- 新增：`tests/support/replay.mjs`（格式、驗證、記錄／重播的頁面輔助）、`tests/qa-replay-e2e.mjs`（入口）。
- 修改：`scripts/test-manifest.mjs`（登記入口）。不改 `docs/`、workflow。
- 分類：R2（測試基盤，新增入口）；產品程式不變，不升版本。

## 5. 驗證

- 本機：新入口在 Brave 執行 PASS；§3-6 負向控制 4 項皆 FAIL；`scripts/test.mjs list` 顯示新入口；Quick（manifest 變更影響 `ci-full-batches.test` 等）。
- 依 Q1 只放 `audit`，Full 的批次不變，不需 GitHub 手動 Full。

## 6. 決定（使用者，2026-12-12，皆採建議）

- **Q1 執行模式**：採 (a)。(a) 只放 `audit`（與 QA-FUZZ-01 一致，不增加 Full 時間，不需 Full）；(b) `full`＋`audit`。
- **Q2 年初存檔＋當年序列**：採 (a)。code owner 提到「只保留當年序列需搭配年初存檔」。(a) 第一階段只驗從開局重播，年初存檔版在 I-2 設計時再驗（建議）；(b) 第一階段一併驗證：從某年的年初存檔讀檔後，以當年序列重播到年末，`S` 與完整重播一致。
- **Q3 案例數**：投手、野手各 1 條。

## 7. 實作記錄與計畫差異（2026-12-12，分支 `test/qa-replay-phase1`，基準 dev `5a86e27`）

- **步驟格式改為兩種**：`ROW`（配點列，`key`＝能力鍵）與 `BUTTON`（`#act` 內所有按鈕依 DOM 順序的 `index`＋`label`）。§3-1 的 `CHOICE`／`ALLOC`／`ALLOC_CONFIRM` 都屬於這兩種（配點確定鍵為 `BUTTON`「確定 ▸」），拆開沒有額外資訊。`validateSequence` 另檢查 `gameVersion` 為非空字串。
- **對話框不記錄**：§3-2 的背番号對話框與確認對話框值未實作。記錄策略（同 pilot 的 `balanced-stay`）不會選到開啟對話框的選項；若對話框開啟，記錄與重播都以 `REPLAY_UNSUPPORTED_DIALOG` 明確失敗，不臆測。日後需要時另案加入。
- **案例**：`probe33-3`／投手（NPB1 211 場後轉 CPBL1）與 `probe33-1`／野手（NPB1 1,424 場），balanced-stay 下皆完整引退；以 `probe33-1`～`-6` 投手、`-1`～`-2` 野手掃描選出。
- **交叉確認**：`hof111-pilot-01`／`-04` 以本入口記錄的最終 `S` 摘要，與 `retirement-hof-pilot.mjs` 同條件的 `finalStateDigest` 相同。
- **負向控制（本機，暫存副本，未 commit）**：5 項皆 FAIL。(1) 第21步 `index`+1 → `REPLAY_DIVERGED`；(2) 刪最後5步 → `REPLAY_SEQUENCE_EXHAUSTED`；(3) 刪一個配點確定 → `REPLAY_DIVERGED`；(4) 重播第30步前多抽一次亂數 → 之後的選項改變，`REPLAY_DIVERGED`；(5) 最後一步後多抽一次亂數 → `final state differs at $.rngState`。
- **執行時間**：本機（Brave）4 段合計約 16 秒；manifest `seconds:60`（runner 逾時 240 秒），每段上限 50 秒。
- reviewer 指摘（皆低）已處理：結束畫面的非同步錯誤檢查、分歧訊息補年份、`gameVersion` 驗證、逾時設定；計畫差異即本節。
