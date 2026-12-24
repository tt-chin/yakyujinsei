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

## 8. 第二階段選項（2026-12-13，R1～R3 已決定）

第一階段已併入 dev（PR #184），2.13.0 本機重跑 PASS（BACKLOG）。第二階段原列三項：序列寫入存檔（R3）、錯誤擷取、不具合報告附帶序列。位置以 dev `a7a7bc8`（2.13.0）讀碼為準。

**8-1. 讀碼事實**

| # | 事實 | 位置 |
|---|---|---|
| G1 | 不具合報告只附 `{version, seed}`，開啟時取得；沒有預填欄位的 API | `ui/bug-report.js:7-28`、`engine/game.js:360`、`main.js:14` |
| G2 | Worker 只接受 `description, reproduction, email, version, seed, website, challenge` 7 個欄位，其他欄位與檔案拒絕；本文／重現步驟各 4,000 字，請求上限 64 KiB；D1 只有對應欄位 | `docs/_worker.js:3,48-54,63-65`、`ops/bug-reports/001-init.sql` |
| G3 | 規格：報告「画面名・URL・存檔を自動取得せず」、表單只在同一分頁的記憶體，不寫入存檔 | `CURRENT_SPEC.md:94-100` |
| G4 | 沒有 `window.onerror`／`unhandledrejection` 處理；沒有共用的錯誤提示元件（有 `confirmAction`、`#save-live`） | `docs/src` 全域搜尋；`ui/confirmation-dialog.js` |
| G5 | 年初存檔保存完整 `S`（含 `name`），只在 `YEAR_START_READY` 寫入；規格明示不提供「任意の操作途中再開」 | `engine/game.js:312`、`browser-save-codec.js:109-115`、`CURRENT_SPEC.md:423,1053-1063` |
| G6 | 第一階段的序列格式只在測試端；產品內的輸入點為 `ChoicePrompt.choose`（索引）、`allocUI`（能力鍵）、背番号與確認對話框（格式未支援） | 本文件 F1、F2、§7 |
| G7 | 序列規模：balanced-stay 約 17 步／年、整個生涯 444～528 步。含 `label` 的 JSON 估計數十 KB；只存種類＋索引／能力鍵的精簡編碼估計 2～3 KB（未實測） | §7、BACKLOG 重跑結果 |

**8-2. 結構上的限制（決定前需要知道）**

- 開發端要重現回報者的生涯，需要「從開局的完整序列」，或「年初存檔＋當年序列」。報告依 G3 不附存檔，所以只能用前者。
- 只存在記憶體的序列在重新整理後會消失；從年初存檔繼續的生涯只有當年序列，報告無法重現。要讓整個生涯的序列跨重新整理保留，就必須寫入存檔（R3），這也正是 I-2 需要的。
- 產品內記錄必須涵蓋對話框步驟，否則序列不完整；格式需升到 schemaVersion 2。
- 附帶序列需要改 Worker 與 D1（新欄位或放進 `reproduction` 的精簡編碼），屬伺服器變更，部署需使用者操作；並改寫 CURRENT_SPEC 2.4.0 節。
- 未確認：玩家姓名是否影響 `careerRng` 以外的結果（計畫 F6 只確認空白姓名的亂數來源）。不附姓名重播時 `S` 是否除 `name` 外一致，需實測。

**8-3. 拆分選項**

| 階段 | 內容 | 分類 | 價值 |
|---|---|---|---|
| 2a | 產品內記錄序列（記憶體）＋格式 v2（對話框步驟）；測試端以產品記錄的序列重播一致 | R2（狀態／RNG 前後比較）；若記錄點牽動進行確定則改 R3 | 2b、2c、I-2 的共同前提；本身不改玩家可見行為 |
| 2b | 錯誤擷取：`onerror`／`unhandledrejection` 時提示開啟不具合報告，預填錯誤第一行（不自動送出） | R2，PATCH 或 MINOR | 不需序列也有價值 |
| 2c | 報告附帶序列：送出前顯示將附上的資料並讓玩家勾選，預設不附姓名；Worker／D1 加欄位 | R2＋伺服器，MINOR | 依 8-2，未寫入存檔時只有「這次從開局玩起」的生涯可附完整序列 |
| 2d | 序列寫入存檔（envelope v4、舊存檔相容、2 MiB 內） | R3，MINOR | 2c 跨重新整理有效；I-2 的前提 |

**8-4. 決定（使用者，2026-12-13，皆採各項第一個建議）**：順序 2a → 2b → 2d＋I-2 → 2c；精簡編碼；2b 以 `confirmAction` 提示。各階段仍需各自的細部計畫經核准後實作。

- **R1 範圍與順序**：(a) 2a → 2b → 2d＋I-2 → 2c（建議：先做不改玩家行為的記錄基礎；錯誤擷取獨立有價值；報告附帶在序列能跨重新整理保留後再做，避免只對部分生涯有效）；(b) 2a → 2b → 2c → 2d（先讓報告可用，接受重新整理後無法附帶的限制）；(c) 只做 2b，其餘延後。
- **R2 編碼**：(a) 產品內與報告使用精簡編碼（種類＋索引／能力鍵／值，不含 `label`），測試端可轉回第一階段格式（建議，報告與存檔都小）；(b) 沿用含 `label` 的 JSON。
- **R3 2b 的提示方式**：(a) 用既有的 `confirmAction` 詢問「不具合を報告しますか」，確認後開啟預填的報告（建議，沿用已驗收的對話框）；(b) 新增非模態提示。文案依 AGENTS 第4章另行提出。

## 9. 第二階段 2a 細部計畫：產品內記錄選擇序列（2026-12-13，已核准）

**使用者已核准本節與 9-4 的 Q1～Q6（2026-12-13，對話中，皆採建議）。** 範圍依 §8-4：產品在記憶體中記錄每一個會改變生涯狀態的玩家輸入，格式 v2（含對話框步驟、精簡編碼）；**不改存檔、不改玩家可見的行為、不增加抽籤**。2b（錯誤擷取）、2d（寫入存檔）、2c（報告附帶）各自另提計畫。位置以 dev `c33e4b7`（2.13.0）讀碼為準。

**9-1. 讀碼事實（輸入點盤點）**

| # | 輸入 | 經過的位置 | 改變 `S`／抽籤 |
|---|---|---|---|
| H1 | 一般選項（`choose(title,opts)`，按鈕依索引綁 `o.f`） | `engine/game.js:183` → `ui/choice-prompt.js:25-31` 的 onclick → `#invokeAnnualChoice`（:17-22，通過 generation／accepted／rendered 檢查後才執行 `f`）。FA 市場只重新排版同一組按鈕 | 是／依選項 |
| H2 | 配點：列（`dataset.abilityKey`，點擊或 Enter／Space）、「元に戻す」、「すべてリセット」、確定 | `engine/player-ability.js:41-42,49,51,55`（`allocUI`，不經 `choose`） | 是；列／Undo／重設不抽籤，確定後 `allocDone` 抽籤 |
| H3 | 背番号（入團時的「背番号を選ぶ」） | `engine/jersey-flow.js:16-22`：對話框回傳號碼字串或 `null`；選好後以 `accept:true` 重新 `choose` 並程式觸發 `first.click()` | 是（`jerseyHistory`）／否 |
| H4 | 背番号（記分板的號碼按鈕，生涯中任何時候） | `game.js:356` → `jersey-flow.js:24-26`（`openChange`） | 是（只追加 `jerseyHistory`）／否 |
| H5 | 開局：seed（NFKC、24 字元）、守位、姓名（NFKC、10 字元；空白時用另一個亂數來源產生） | `engine/career-entry.js:14`、`game.js:243-249` | 是／姓名不經 `careerRng` |
| H6 | 從年初存檔繼續 | `career-entry.js:15`（`resume` 重建 `careerSession`，再 `startYear()`） | 序列無法接續開局 |

不改變 `S` 的輸入不記錄：確認對話框（5 處都在標題／新開／刪除／重新開始流程，`game.js:343,349,357,364,371`）、☰選單、表示設定、分頁、`decision-jump`、共有、返回手勢。姓名只用於顯示與引退文字的 `{n}` 置換（`career-retirement.js:167`），不影響分歧與抽籤。

**9-2. 設計**

- **新模組 `docs/src/engine/choice-recorder.js`**：純資料，不碰 DOM、不抽籤、不讀寫 `S`。`start({seed,pos,name})`、`resume({year})`、`record(token)`、`snapshot()`（回傳複本）。由 `game.js` 建立一個實例並注入需要記錄的模組。
- **精簡編碼（§8-4 R2）**：每步一個字串：`c<index>`（一般選項）、`r:<abilityKey>`（配點列）、`u`（元に戻す）、`x`（すべてリセット）、`a`（確定）、`j<號碼>`／`j-`（入團背番号對話框的結果／取消）、`n<號碼>`（記分板改號）。容器：`{format:'yakyujinsei-choice-sequence',schemaVersion:2,gameVersion,start:{seed,pos,name},from:{kind:'START'}|{kind:'SAVE',year},steps:[…]}`。
- **記錄點**：H1 在 `#invokeAnnualChoice` 通過檢查、執行 `f` 之前記錄（被忽略的重複點擊或過期點擊不記錄）；H2 在 `allocate`、Undo、重設、確定各自通過 `live` 等檢查後記錄；H3 在對話框結果回來時記錄 `j…`，其後 `accept:true` 的程式點擊不另記（Q4）；H4 只在號碼實際變更時記錄；H5 在 `startNew` 決定 seed、守位、姓名後記錄；H6 `resume` 時以 `from:{kind:'SAVE',year}` 重新開始一份序列。
- **測試端轉換**：`tests/support/replay.mjs` 新增 v2 的驗證與重播（含對話框：`j` 時在背番号對話框選該號碼或取消，`n` 時開啟記分板號碼對話框選號）；v1 保持不變。

**9-3. 驗證**

- 狀態與 RNG 不變：`qa-replay-e2e` 的 `finalStateDigest`／`rngState`／抽籤次數與今天 2.13.0 的值相同（投手 `418ffac3…`、野手 `1c8c9489…`）；Quick 的固定 seed 回歸全部 PASS；記錄前後每年的抽籤次數相同。
- 產品序列可重播：`qa-replay-e2e` 改為重播**產品記錄的**序列（v2）並要求最終 `S` 逐欄一致；新增含背番号對話框與記分板改號的案例；`qa-fuzz-e2e` 取消「背番号を選ぶ」的排除，每條案例重播產品序列一致。
- 單元測試：`choice-recorder` 的格式與複本（Q6）。
- 負向控制：拿掉任一記錄點（H1～H5 各一）時重播以 `REPLAY_DIVERGED` 失敗；記錄器多抽一次時抽籤比較失敗。
- 連帶影響（讀碼，預先列出）：`ability-allocation.test`（`allocUI` 原文）、`ui-redesign-review-e2e`（`player-ability.js` 凍結，需追加核准的置換鏈）、`award-identity-policy.test`（`game.js` 允許清單）、`choice-prompt.test`／`choice-action.test`、`jersey-flow.test`（呼叫順序 `['choose','click','next']`）、`career-entry.test`。Full 專用的固定 seed 比較，依 memory 的做法在 push 前逐支單獨執行。

**9-4. 決定（使用者，2026-12-13，皆採各項第一個建議）**：R2＋狀態／RNG 前後比較；PATCH 2.13.1；配點在 `player-ability.js` 四個動作記錄；入團背番号只記 `j<號碼>`；從存檔繼續時開新序列；記錄器單元測試放 Quick，生涯重播沿用 audit 入口。

- **Q1 分級**：(a) R2，附狀態／RNG 前後比較（建議；記錄器不改變任何結果，比較可以證明）；(b) R3（觸及多個中核模組的選擇流程）。
- **Q2 版本**：(a) PATCH（2.13.1；配信的 JS 有變更，CHANGELOG 記為內部變更，RELEASE_NOTES 不寫玩家向內容）（建議）；(b) 依 AGENTS 9.3 視為行為不變、不升版本。
- **Q3 配點的記錄方式**：(a) 在 `player-ability.js` 的四個動作各記一步（建議；忠實、可重播 Undo／重設；需在凍結測試追加核准的置換鏈）；(b) 在 `#act` 以事件委派從外部記錄，不改凍結檔（可能記到被產品忽略的點擊，重播較脆弱）。
- **Q4 入團背番号**：(a) 記一步 `j<號碼>`，其後的程式點擊不記（建議；重播端選號後產品會自己前進）；(b) 對話框與程式點擊各記一步，重播端略過程式點擊。
- **Q5 從存檔繼續**：(a) 開新的一份序列，標示 `from:{kind:'SAVE',year}`（建議；2a 只在記憶體，2d 再把序列存進存檔）；(b) 從存檔繼續時不記錄。
- **Q6 測試位置**：(a) 記錄器的單元測試放 Quick，產品序列的重播 E2E 沿用 `qa-replay-e2e`／`qa-fuzz-e2e`（audit）（建議；產品變更有 Quick 守住格式，生涯重播仍在 audit）；(b) 新增一支 Quick 的短生涯重播 E2E。

**9-5. 實作記錄與計畫差異（2026-12-13，分支 `feat/qa-replay-2a`，基準 dev `c33e4b7`＋計畫 commit `73e373d`）**

- **實作**：新增 `engine/choice-recorder.js`（`start`／`resume`／`record`／`quiet`／`snapshot`，匯出 `CHOICE_STEP`、`CHOICE_SEQUENCE_FORMAT`、`CHOICE_SEQUENCE_SCHEMA=2`）。`game.js` 建立一個實例，以 `recordInput`／`quietInput`／`startRecording`／`resumeRecording` 注入 `ChoicePrompt`、`PlayerAbility`、`JerseyFlow`、`CareerEntry`；各模組的參數預設為 no-op。記錄點依 9-2，全部在既有的防護檢查之後。2.13.1（PATCH）：`config.js`、CHANGELOG、CURRENT_SPEC（標頭＋2.13.1 節）、RELEASE_NOTES、`release-notes.js`（產生）。
- **與計畫的差異**：
  - 記錄器多了 `quiet(action)`（Q4：入團背番号的程式點擊在其中執行，不記錄）與 `invalid` 旗標（不正的步驟不拋例外，整份序列標為不可用）。`resume` 收 `{seed,pos,name,year}`。
  - RELEASE_NOTES 追加一行（「不具合の原因を調べやすくするための内部の準備…」）：`release-notes.test` 要求目前版本排在第一筆，Q2 的「不寫玩家向內容」無法完全做到。
  - **`qa-fuzz-e2e` 的擴充延後**：`fuzz.mjs` 只在 PR #193 的分支上。改為在 `qa-replay-e2e` 加一條固定的背番号案例（使用者，2026-12-13）：`probe33-1`／野手，入團時「背番号を選ぶ」→ 取消 → 再選另一號碼，之後一年從記分板改號。fuzz 的擴充待 #193 合併後另開 PR。
  - 測試端：記錄時加入 Undo／重設的探測（同一配點畫面「行 → 重設 → 行 → Undo」；先 Undo 再重設時，重設會蓋掉 Undo，漏記 `u` 也重播一致）；`BUTTON` 步驟另存產品畫面的選項索引 `option`，交叉比對要求 `c<option>`（FA 比較畫面的 `#act` 索引與選項索引不同）；背番号案例用 `JERSEY`／`BOARD` 步驟，只以 v2 重播。
  - 連帶修改的測試（9-3 未全部列出）：`career-entry.test`、`verify-modularization`、`ui-foundation.test`、`bug-act-01-02-e2e`（錨點）、`ui-redesign-review-e2e`／`ui-redesign-allocation-e2e`（核准的置換，連同防護檢查前後文一起比對）、`bug-report-wiring.test`（`game.js` 的 6 處接線，使用者 2026-12-13 核准）。`award-identity-policy.test`、`ability-allocation.test`、`choice-action.test` 不需修改。
- **驗證（本機 macOS＋Brave，非 CI）**：
  - 狀態與 RNG：`qa-replay-e2e` 投手 532 步／32 年／RNG 1,061 次／`rngState` 61785071、野手 448 步／26 年／684 次／1017652988，與 2.13.0 相同（步數多 4 是 Undo／重設探測）。最終 `S` digest 因 `S` 內的版本欄位改變；把 `VERSION` 暫時改回 2.13.0 重跑，兩條都與 2.13.0 基準完全相同（`418ffac3…`、`1c8c9489…`）。
  - 產品序列：三條案例的產品 v2 序列都重播一致；與測試端步驟逐步一一對應（含選項索引）。背番号案例 452 步，記到 `j-`、`j0`、`n00`。
  - 行為測試（Quick）：`choice-prompt.test`（過期按鈕、選後再點、舊世代、`NEXT_YEAR_AMBIGUOUS` 都不記）、`jersey-flow.test`（狀態失效不記 `j`／`n`、自動點擊在 `quiet` 內、取消記 `j-`、取消或同號不記 `n`）、`ui-redesign-allocation-e2e`（記錄順序 `r u r x (r)* a`；確定後點過期的行與按鈕不記也不改狀態）、`choice-recorder.test`。
  - 負向控制，皆 FAIL：刪 H1～H5 各記錄點、記錄自動點擊、記錄器多抽一次 `R()`（10 項；拿掉交叉比對後 H1～H4 由重播本身攔下）；把 `c`／`r`／`u`／`x`／`a`／`j`／`n` 的記錄移到防護檢查前、拿掉 `quietInput`（8 項；配點的 4 項在拿掉凍結斷言後由行為檢查單獨攔下）；把 `c` 移到 `NEXT_YEAR_AMBIGUOUS` 之前。
  - Quick：145 PASS／0 FAIL（之後只追加 `NEXT_YEAR_AMBIGUOUS` 一個情境，該測試單獨 PASS）。
  - Full 專用項目（只挑相關的 8 項直接執行，不是 Full）：`browser-save-routes`、`jersey`、`player-random-name`、`smallschool-c`、`trait-display`、`game-view-dom`（8 careers vs `4f39a73`）、`full-power-pitching --part=fixtures`、`display-preferences`（`--baseline=dfbf829`）皆 PASS。
  - 另外發現（與本次無關）：`bug-act-01-02-e2e` 不加 `--quick-representative` 直接執行時，Brave 上以頁面導航中斷 FAIL，乾淨的 origin/dev 也相同；CI 未確認。
- **reviewer**：中 2、低 2。F1 凍結清單改為連同防護檢查前後文比對，並加行為檢查；F2 補上被忽略點擊的 Quick 情境；F3 交叉比對改用選項索引；F4（`quiet` 名稱）依使用者決定保留。複查追加的低級缺口（`NEXT_YEAR_AMBIGUOUS`）已補。
- **未完成**：Full 需由使用者在 GitHub 手動執行（未執行）；`qa-fuzz-e2e` 的擴充待 PR #193。

## 10. 第二階段 2b 細部計畫：錯誤擷取（2026-12-13，已核准）

**使用者已核准本節、10-3 的文案與 10-6 的 Q1～Q6（2026-12-13，對話中，皆採建議）。**

範圍依 §8-4：頁面上發生未處理的錯誤（`error`／`unhandledrejection`）時，用既有的 `confirmAction` 詢問玩家是否開啟不具合報告。玩家同意後才開啟報告，並把錯誤的第一行預先填入；**不自動送出**。不附選擇序列（那是 2c）。不改存檔、狀態和 RNG。位置以 `feat/qa-replay-2a` `d4f21b7`（2.13.1）讀碼為準。

**10-1. 讀碼事實**

| # | 事實 | 位置 |
|---|---|---|
| E1 | 沒有任何全域錯誤處理（`window.onerror`、`addEventListener('error')`、`unhandledrejection` 皆無）。 | `docs/src`、`docs/index.html` 全域搜尋 |
| E2 | 不具合報告只匯出 `initializeBugReportDialog({getContext,fetcher})`，回傳 `{dialog}`。沒有開啟或預填的 API，只能點選單的 `#board-bug-report` 開啟。只要已有任何 `dialog[open]`，點擊就被忽略。欄位：本文 `#bug-report-description`（必填，4,000 字）、重現步驟（4,000 字）、Email。關閉後欄位內容保留；送出完成或結果不明時欄位鎖定。 | `ui/bug-report.js:7-48` |
| E3 | `confirmAction({title,message,confirmLabel,cancelLabel})` 回傳 `Promise<boolean>`。已有其他確認在等待、或有任何 `dialog[open]` 時，直接回傳 `false`，不顯示對話框。開啟時焦點在「キャンセル」。 | `ui/confirmation-dialog.js:7,40,44` |
| E4 | 選擇處理的錯誤：`runChoiceAction` 先用 `reportError` 顯示錯誤卡「処理中にエラーが発生しました…もう一度選択せず、この画面をスクリーンショットして報告してください。」，然後重新丟出錯誤。所以按鈕的 onclick 會成為未處理錯誤，觸發 window 的 `error` 事件。 | `ui/choice-action.js:44-56`、`ui/choice-prompt.js:32`、CURRENT_SPEC「使用者決定A」 |
| E5 | `main.js` 依序執行 `await import(game.js)` → `initializeBrowserSave()` → 各對話框初始化。模組載入或初始化失敗時，報告對話框還不存在。頁面上只有一支同源的 module script，Google Fonts 是 CSS link，沒有跨來源腳本（不會出現 "Script error."）。 | `main.js:10-14`、`index.html:20-21,143` |
| E6 | 規格 2.4.0：自動附加 VERSION 和 `S.seed`，「画面名・URL・存檔を自動取得せず」；表單只存在同一分頁的記憶體。Worker 只接受 7 個欄位，本文最多 4,000 字。 | `CURRENT_SPEC.md:99-104`、`_worker.js:49-52` |
| E7 | 原文凍結：`award-identity-policy.test` 以核准的置換鏈比對 `main.js` 全文；`bug-report-wiring.test` 要求 `main.js` 含 `initializeBugReportDialog({getContext:game.bugReportContext})`，且 `bug-report.js` 不得含 `location.`、`localStorage` 等。`bug-report.js` 本身不在凍結清單（實作時再確認）。 | 各測試檔 |
| E8 | 會故意引發錯誤、並經過選擇處理重新丟出的 E2E 有 4 支，都只在 Full／audit：`stage6-state-transaction-e2e`、`stage7-safety-e2e`、`stage10-risk-e2e`、`ui-redesign-decision-e2e`（`support/decision-dom-comparison` 只投影錯誤卡，不引發錯誤）。盤點結果見 10-7。 | grep＋scout |

**10-2. 設計**

- **新模組 `docs/src/ui/error-capture.js`**：`installErrorCapture({target=window,confirm=confirmAction,openReport,schedule=fn=>setTimeout(fn,0)})`。
  - 在 `target` 上監聽 `error` 和 `unhandledrejection`。不呼叫 `preventDefault`，Console 照常輸出。
  - 從事件取出錯誤的第一行（見 Q3），延後一個 task 再提示，讓錯誤卡先畫出來（E4）。
  - 提示條件（Q2）：每次載入頁面只提示一次。已有任何 `dialog[open]`、或確認對話框回傳「未顯示」時，不算已提示，下一次錯誤再試。處理過程本身出錯時只寫 `console.error('ERROR_CAPTURE_FAILED',…)`，並防止重入，避免無限迴圈。
  - 玩家按 OK 才呼叫 `openReport({description})`；取消就結束。
- **`bug-report.js`**：`initializeBugReportDialog` 的回傳值增加 `open({description}={})`，開啟流程與點選單相同（snapshot、背景鎖定、`showModal`、焦點、challenge）。只有在本文欄是空的、而且不在送出中、已完成或結果不明的狀態時才預填；已經寫好的內容不會被覆蓋。關閉後焦點依 board-menu 的既有處理回到選單按鈕（E2：從錯誤開啟時也一樣，實作時確認不會造成焦點錯誤）。
- **`main.js`**：`const bugReport=initializeBugReportDialog({getContext:game.bugReportContext});`，接著 `installErrorCapture({openReport:bugReport?.open});`。`bug-report-wiring.test` 的正規表達式仍然符合；`award-identity-policy.test` 要追加一組核准的置換。
- **不涵蓋**：模組載入或初始化失敗（E5，報告對話框還不存在），以及標題畫面在初始化完成前的錯誤。這些留在 CURRENT_SPEC 註明。
- **版本**：玩家會看到新的提示 → MINOR 2.14.0（Q5）。CHANGELOG、RELEASE_NOTES（＋產生 `release-notes.js`）、CURRENT_SPEC 2.4.0 節追加一段。
- **分類**：R2（共用 UI，不碰狀態和 RNG）。驗證：關聯單元測試＋E2E＋Quick；最終 SHA 依合併條件跑 Full（GitHub 手動）。

**10-3. 文案（AGENTS 第4章，使用者 2026-12-13 核准）**

| 位置 | 文案 |
|---|---|
| 確認標題 | 不具合報告 |
| 確認訊息 | エラーが発生しました。不具合報告を開きますか？エラーの内容は本文に入力されます。送信前に確認・編集できます。 |
| OK／取消 | 報告を開く／キャンセル（沿用預設） |
| 預填（本文） | `エラー：<第一行>`＋空一行，讓玩家接著寫 |

**10-4. 測試**

- 新增 `tests/error-capture.test.mjs`（Quick，假的 EventTarget、confirm 與 openReport）：
  - `error` 與 `unhandledrejection`（Error 物件、字串、`undefined`）都會提示，第一行取得正確。
  - OK → 用預填值開啟；取消 → 不開啟。
  - 同一次載入只提示一次；有 `dialog[open]` 或確認未顯示時不算已提示。
  - URL 處理與長度上限（Q3）；處理本身出錯時不重入。
- `bug-report-e2e`（Full／audit）追加：用 `open({description})` 預填；已有內容時不覆蓋；送出完成後不覆蓋；預填的本文能正常送出。
- 新增 `tests/error-capture-e2e.mjs`（Q4），在真的頁面上：
  - 遊戲中丟出錯誤 → 確認對話框顯示 → OK → 報告開啟，本文已預填。
  - 取消路徑。
  - 選擇處理錯誤（E4）時錯誤卡和提示的順序。
  - PC 與 390px 兩種寬度。
  - `S`、RNG 和存檔都不變；Console 除了故意的錯誤之外沒有其他錯誤。
- 修改既有測試：`award-identity-policy.test`（`main.js` 的核准置換），以及 E8 盤點出會受影響的 E2E（錯誤之後先關掉確認對話框，或確認它們的流程不受影響）。
- 負向控制（本機暫存副本，不 commit）：
  - 拿掉監聽 → E2E FAIL。
  - 拿掉「只提示一次」 → 單元測試 FAIL。
  - 不經確認直接開啟報告 → FAIL。
  - 預填覆蓋已有內容 → FAIL。
  - 不處理 URL → FAIL。
  - 延後提示改為同步 → 錯誤卡順序的 E2E FAIL。

**10-5. 順序**：PR #194 合併後，從 dev 開 `feat/qa-replay-2b`（2b 會改 CHANGELOG、CURRENT_SPEC、版本，現在開會與 #194 衝突）。**變更（使用者，2026-12-13）**：不等 #194，改從 `feat/qa-replay-2a` `fbd8b2b` 開 `feat/qa-replay-2b` 疊在 2a 上實作；PR base 暫指 `feat/qa-replay-2a`，#194 併 dev 後改指 dev（squash 合併時需 rebase，屆時確認）。

**10-6. 決定（使用者，2026-12-13，皆採各項第一個建議）**：Q1 (a) 選擇處理錯誤也提示；Q2 (a) 每次載入頁面一次；Q3 (a) 第一行、網址只留檔名、最多 300 字、不附 stack；Q4 (a) 新 E2E 放 Full／audit；Q5 (a) MINOR 2.14.0；Q6 (a) 預填本文。

- **Q1 選擇處理錯誤（E4）也要提示嗎**：(a) 要，錯誤卡已經叫玩家報告，提示可以直接開啟預填的報告（建議）；(b) 不要，以 WeakSet 標記已由錯誤卡處理的錯誤並略過。
- **Q2 提示次數**：(a) 每次載入頁面一次（建議，避免錯誤連發時一直跳對話框）；(b) 每種錯誤第一行各一次；(c) 每次都提示。
- **Q3 預填內容**：(a) `<錯誤名稱>: <訊息>` 的第一行，網址改為只留檔名（例如 `game.js:123`），最多 300 字，不附 stack（建議，符合規格「URL を自動取得せず」）；(b) 第一行原文照填；(c) 第一行加上 stack 的前 3 行（網址同樣改為檔名）。
- **Q4 新 E2E 的執行模式**：(a) 放 Full／audit，與 `bug-report-e2e` 一致，Quick 交給單元測試（建議）；(b) 也放進 Quick。
- **Q5 版本**：(a) MINOR 2.14.0（建議，新增玩家看得到的提示）；(b) PATCH 2.13.2。
- **Q6 預填欄位**：(a) 本文（建議，本文是必填，錯誤本身就是「發生了什麼」）；(b) 重現步驟欄。

**10-7. E8 盤點結果（2026-12-13，只讀，scout；未執行測試）**

- **會走到「選擇處理錯誤 → onclick 重新丟出」的未處理錯誤**：共 4 支測試，全部只在 Full／audit 執行，Quick 不受影響。
  1. `stage6-state-transaction-e2e`（`sign-fault-atomicity`、`sign-post-payment-fault`）：用 `offer('validation'|'post-payment')` 讓 `STAGE6_FAULT_INJECTION` 在選擇處理中丟出。等錯誤卡出現後，把預期的錯誤從 `h.errors` 移除，接著再點 `#act button` 兩次（重試、前進）。
  2. `stage7-safety-e2e`（`sign-validation-before-commit`、`signed-retry-next-year-payment`）：同上的注入與流程。`corp-*` 三項是在 `evaluate` 內捕捉，不是未處理錯誤。
  3. `stage10-risk-e2e`（`C-<寬度>-<故障點>`、`G-repeat-render-<寬度>`）：`S10_FAULT_*` 注入後點擊，再點一次重試。錯誤以 `S10_FAULT_` 過濾。按鈕是否經過 ChoicePrompt 尚未追到（可能性高）。
  4. `ui-redesign-decision-e2e`：`__decisionProbe.error()` 的選項丟出 `PHASE3_UI_TEST`。之後斷言錯誤卡文字、**錯誤卡的 h4 取得焦點**、`S`／RNG 不變、按鈕數為 1。
- **風險（推論，未執行）**：
  - 1～3 在錯誤之後繼續點擊；確認對話框以模態開啟時，背景變成 inert，點擊會逾時。
  - 4 的焦點斷言：錯誤卡的焦點由 `decision-presentation.js:239-241` 在兩個 animation frame 後設定，有 `dialog[open]` 時跳過。`setTimeout(0)` 通常早於 rAF，所以提示會先開，錯誤卡就拿不到焦點。
- **不是未處理錯誤（產品自行捕捉，或只在 `evaluate` 內丟出）**：
  - `dialog-back-e2e`（IndexedDB `SecurityError`，產品開「セーブせずに始める」確認）
  - `scripts/test-browser-save-runtime`（`INJECTED_DELETE`）
  - `display-preferences-e2e`（`localStorage`）
  - `event-fix-e2e`、`replay-share-theme-e2e`（剪貼簿）
  - `bug-report-e2e`（伺服器端故障、`route.abort`）
  - `bug-act-01-02-e2e` 等只在 `evaluate` 內丟出的斷言
  - 沒有任何測試使用 `unhandledrejection`。
- **全域斷言**：約 40 支 E2E 斷言 page error／console error 為 0，但都不故意引發錯誤，不會出現提示。沒有共用的「不得有 `dialog[open]`」斷言。
- **據此調整 10-2 的設計（屬於已核准「延後提示讓錯誤卡先畫出來」的細節，實作時確認）**：
  - 提示延後到兩個 animation frame 之後（加一個 task），讓錯誤卡先取得焦點。
  - `confirmAction` 會記住當時的焦點元素，取消後焦點回到錯誤卡的 h4，符合 CURRENT_SPEC「エラー時は診断見出し」。
  - E2E 1～4 在錯誤卡出現後，先等待並斷言確認對話框出現，按「キャンセル」關閉，再照原流程繼續；4 另斷言關閉後焦點回到錯誤卡 h4。
  - 這 4 支在實作後都要單獨直接執行（Full 專用，本機直接執行，不是 Full）。

**10-8. 實作記錄與計畫差異（2026-12-13，分支 `feat/qa-replay-2b`，疊在 `feat/qa-replay-2a` `fbd8b2b` 上；2.14.0）**

- **實作**：
  - 新增 `docs/src/ui/error-capture.js`：`errorFirstLine(value)`（第一行、網址只留最後的路徑段＋`:行:列`、最多 300 字）與 `installErrorCapture({target,confirm,openReport,dialogOpen,schedule})`。
  - `bug-report.js`：選單的點擊處理改為共用的 `open({description})`，回傳 `{dialog,open}`；只在本文為空且不在送出中／已完成／結果不明時預填。
  - `main.js`：`const bugReport=initializeBugReportDialog(...)`，最後 `installErrorCapture({openReport:bugReport?.open})`。
  - 版本 2.14.0，CHANGELOG、RELEASE_NOTES（＋`release-notes.js`）、CURRENT_SPEC 新增「2.14.0」一節並在 2.4.0 節加一行指向它。
- **與計畫的差異**：
  - 順序：不等 #194，疊在 2a 上先行實作（使用者，10-5 已註記）。第 3 步（`main.js` 接線）提前到第 2 步的 E2E 之前，因為 `open()` 只能經頁面內的錯誤提示觸發。
  - `installErrorCapture` 多一個可注入的 `dialogOpen`：`confirmAction` 在「取消」與「未顯示」都回傳 `false`，所以在提示前先檢查 `dialog[open]`，才能做到「有對話框時不算已提示」。
  - 預設排程為兩個 animation frame＋一個 task（10-7 的調整）。
  - 10-7 與 Q4 的前提有誤：`ui-redesign-decision-e2e` 與 `bug-report-e2e` 都有 `quick:[]`，實際在 Quick。`error-capture-e2e` 依 Q4 的字面放 Full／audit（使用者確認）。
  - 連帶修改的測試：`award-identity-policy.test`（`main.js` 核准置換 2 組）、`bug-report-e2e`（3 個案例；前後清空 `bug_report_limits`，避免多送的 2 份用掉後面無 seed 案例的每 IP 上限）、`tests/support/stage6-browser.mjs` 新增 `dismissErrorPrompt`（每頁第一次錯誤斷言提示出現並取消，之後斷言不再出現），用於 stage6／stage7／stage10；`ui-redesign-decision-e2e` 等提示並取消後，斷言焦點回到錯誤卡 h4。
- **驗證（本機 macOS＋Brave，非 CI）**：
  - `error-capture.test`（Quick）：PASS。負向控制 9 項皆 FAIL：拿掉「只提示一次」、跳過確認、拿掉 dialog 檢查、拿掉網址縮短、少一個 frame、選擇器改錯、加 `preventDefault`、catch 不重設 `busy`、不過濾空路徑段。
  - `bug-report-e2e`：107 斷言 PASS。負向控制 4 項皆 FAIL：一律覆蓋、不預填、已送出時仍覆蓋（由「本文非空」的規則擋下，見下）、從錯誤開啟時焦點交給別的元素。
  - `error-capture-e2e`（Full／audit）：39 斷言 PASS（1280／390，選擇錯誤與 unhandled rejection，`S`／RNG 次數／瀏覽器儲存不變，報告端點零請求）。負向控制 4 項皆 FAIL：拿掉監聽、不經確認直接開啟、只延後一個 task（順序斷言）、送出報告（零請求斷言）。
  - Full 專用的 4 支（直接執行，不是 Full）：`stage6-state-transaction-e2e`、`stage7-safety-e2e`、`stage10-risk-e2e`、`ui-redesign-decision-e2e` 皆 PASS，0 FAIL／BLOCKED。
  - Quick：146 PASS／0 FAIL／0 BLOCKED（manifest 的 quick 項目 146）。`release-notes.test`、`verify-modularization`、`check-syntax`、`test.mjs list`、`test-runner.test`、`ci-full-batches.test` PASS。
  - 狀態與 RNG：產品只新增 UI；`S`、RNG、存檔不變由 `error-capture-e2e` 與 `bug-report-e2e` 的前後比較確認，未做生涯比較（R2）。
- **reviewer**：
  - 第 1 步：低 5（網址以 `/` 結尾整段消失、預設排程／選擇器未測、`preventDefault` 未測、catch 路徑未測），皆已修正並加負向控制。
  - 第 2、3 步：無 bug；低 2（從錯誤開啟後的焦點未測 → 已補；「已送出不覆蓋」與「本文非空」為同一道防線 → 改寫說明，不改程式）。
  - 第 4 步：無 bug；低 2（預期錯誤的收集排在關提示之後 → 移到前面；「沒有送出」的斷言無法失敗 → 改為計算報告請求數）。
- **合併 dev 與改指 base（2026-12-13）**：PR #194 以 merge commit 併入 dev（`4e8eadb`），不需 rebase；PR #197 base 改為 dev，並合併 dev（`6039e74`，之後 #195 併入再合併一次 `38b8ec0`，BACKLOG 衝突手動解決）。
- **Full #419（`6039e74`，[run 49110089496](https://github.com/tt-chin/yakyujinsei/actions/runs/49110089496)）：FAIL**。8 批中只有 batch 5 的 `player-random-name-e2e` FAIL（`'野村克也' !== '落合博満'`：標題畫面「名前をランダムに生成」按鈕上 Enter 生效後，Space 未觸發 click），其餘 7 批與 batch 5 其他 23 項 PASS。原因未定：
  - 本機（macOS＋Brave）反覆單獨執行：dev（`5f2a97c`）0／104 FAIL；2b 2／55 FAIL（同一斷言）。Fisher p≈0.12，不能斷定由 2b 造成；最近 9 個 FAIL 的 Full batch 中此測試不曾 FAIL。
  - 失敗當下無 window `error`、無開啟中的 `<dialog>`（加探針的重現中確認），所以不是錯誤提示搶走焦點。2b 對 dev 的產品差異（error-capture 監聽、bug-report `open()`、版本）不涉及標題畫面的鍵盤處理。未為通過而改動斷言。
  - 再次 FAIL 時：在 CI 上記錄按鈕的 keydown／keyup／click 與焦點，再調查。
- **調查中發現並修正的缺陷**：Chromium 的 `ResizeObserver loop completed with undelivered notifications.` 以沒有 error 物件的 window `error` 事件通知，2b 因此誤顯示「不具合報告」提示（本機瀏覽器實測；dev 不顯示；Playwright `pageerror` 抓不到，既有測試未發現）。修正：`error` 事件沒有 error 物件且訊息以 `ResizeObserver loop` 開頭時忽略，不算用掉一次提示；`CURRENT_SPEC` 2.14.0 節補一句。單元 5 情境、`error-capture-e2e` 於頁面實際產生 ResizeObserver loop（43 斷言 PASS）；負向控制 3 項（移除過濾、放寬為所有無 error 物件、拿掉 error 物件條件）皆在預期斷言 FAIL；`bug-report-e2e`、`ui-redesign-decision-e2e`、stage6／stage7 PASS；Quick 146 PASS／0 FAIL；reviewer 無發現。
- **Full #421（`9e91919`，[run 49119021638](https://github.com/tt-chin/yakyujinsei/actions/runs/49119021638)，使用者指示由開發端觸發）：PASS**，`{"status":"PASS","expected":181,"acceptedPass":181}`；batch 5 的 `player-random-name-e2e` PASS。#419 的 FAIL 原因仍未定，記錄保留；再次 FAIL 時依上述方式調查。其後只追加本記錄與 BACKLOG（文件），不影響 Full 受測內容，未重跑。
- **Preview 確認**：2a、2b 的 dev Preview 已確認（使用者回報，2026-12-19），已隨 PR #199 上線。

## 11. 第二階段 2d 細部計畫：選擇序列寫入年初存檔（2026-12-19，已核准）

**使用者已核准本節與 11-5 的 Q1～Q5（2026-12-19，對話中，皆採建議；Q4 其後改為 (b)）。** 範圍依 §8-4 的 2d：年初存檔時一併保存到該年初為止的完整選擇序列，從存檔繼續時接續同一份序列。I-2（年中寫入、重開時重播）另提計畫。位置以 `feat/ux-telegraph-01` `df9d464`（2.16.0）讀碼為準。

**11-1. 讀碼事實**

- 存檔：IndexedDB `yakyujinsei-career`／`career` store 的 `autosave` 一格，`{revision,save,seal}`（HMAC）；新存檔為 envelope v3（`year-start-v3-history-auth`），v2 仍可讀，沒有 v4（`engine/browser-save-codec.js:9-10,57-59,109-112`、`browser-save-store.js`、`browser-save-auth.js`）。
- 上限 `SAVE_LIMITS`：2 MiB、深度 32、單一陣列 1024、節點 131072；超過時拒絕並保留舊存檔（`browser-save-codec.js:8`、`browser-save-controller.js` `capture`）。
- 寫入只在 `startReadyYear` 的 `capture(S)`（`engine/year-flow.js:58-66`）：在 `stepQ` 設定後、`nextStep()` 前同步建 envelope，此時記錄器的步驟正好停在年初。`game.js:314` 接線。
- 記錄器 `engine/choice-recorder.js`：`resume()` 一律開新的空序列（`from:{kind:'SAVE',year}`）；產品內沒有讀 `snapshot()` 的地方。`career-entry.js:15` 的 `resume` 呼叫 `resumeRecording({seed,pos,name,year})`。
- 規格：`CURRENT_SPEC.md:48`（「2.13.1 選択の記録」節）寫「セーブデータからの再開時は再開年度から新しい記録を始める」「記録はメモリだけに保持し、年度セーブ…には含めない」，2d 改這兩句（不具合報告、共有 URL 仍不附）。`CURRENT_SPEC.md:1094-1096`（「ブラウザー保存の開発終了」）的「第三期の操作途中再開はCANCELLED」屬 I-2，需使用者明示撤銷，本階段不改。
- 規模：生涯 448～532 步（§9-5 實測），精簡字串約 2～3 KB；配點列每點一步，連續 Undo／重設時陣列形式可能超過 1024。

**11-2. 設計**

- envelope v4（`compatibilityId` `year-start-v4-choices-auth`）：v3 欄位加 `choiceSequence`，值為 `{format,schemaVersion:2,gameVersion,start,from,steps,invalid?}` 或 `null`；`steps` 存成以空白分隔的單一字串。
- `createSaveEnvelope` 一律寫 v4；v2／v3 照常讀，序列視為 `null`（從年初開新序列，與現行相同）。
- 驗證：format／schema、每個 token 符合 `CHOICE_STEP`、`start.seed`／`pos`／`name` 與 `state` 一致；不一致時依 Q3 處理。
- 記錄器新增 `restore(sequence)`：保留原 `from`／`start`，其後的步驟接續；`career-entry.resume` 傳入 `choiceSequence`。
- `controller.capture(state, readYearHistory, readChoices)` 在建 envelope 時同步取 `snapshot()`。
- 舊版程式讀到 v4 為 `SAVE_INCOMPATIBLE`（既有訊息、資料保留）；正式站只往前升版，列為已知限制。

**11-3. 分類與版本**：R3（永続状態、存檔格式），MINOR 2.17.0。

**11-4. 驗證**

- 單元：codec 的 v4 接受與拒絕（每種竄改各一）、v2／v3 仍可讀、序列超大時以 `SAVE_SIZE` 拒絕；controller 取 snapshot 的時機；`choice-recorder.test` 的 `restore`。
- E2E：`browser-save-runtime-e2e` 補「玩 N 年後重新整理再繼續，序列仍為 `from:START` 且步數連續」；`qa-replay-e2e` 補「中途重新整理過的生涯，從開局重播產品序列後最終 `S` 一致」。
- 狀態／RNG 前後比較：`qa-replay-e2e` 3 案例的 rngCalls／rngState 一致；S digest 以 VERSION 暫時改回 2.16.0 比較。
- 連帶修改（先列，實作時確認）：`browser-save-codec`、`browser-save-controller`、`browser-save-routes-e2e`（寫死 v2／v3，Full）、`home-year-history-e2e`（Full）、`choice-recorder.test`、`career-entry.test`。push 前逐支單獨執行相關 Full 專用入口；Quick 本機；Full 由使用者在 GitHub 手動執行。
- 文件：CURRENT_SPEC（`:48` 兩句、「年度保存の技術契約」`:1103` 改為 v4）、CHANGELOG、RELEASE_NOTES、本計畫實作記錄、BACKLOG。

**11-5. 決定（使用者，2026-12-19，皆採建議）**

- Q1 範圍：(a) 2d 只做年初存檔，I-2 另提計畫；(b) 2d 與 I-2 同一個 PR。
- Q2 `steps` 編碼：(a) 以空白分隔的單一字串，避開陣列 1024 上限；(b) 陣列（超過 1024 時存檔失敗）。
- Q3 序列驗證失敗：(a) 只丟掉序列、照常讀存檔並 `console.warn`；(b) 整份存檔以 `SAVE_SEQUENCE` 拒絕。
- Q4 分支：(a) 等 PR #200 併入 dev 後從 dev 開分支；(b) 疊在 `feat/ux-telegraph-01` 上。**變更（使用者，2026-12-19）**：改採 (b)，從 `df9d464` 開 `feat/qa-replay-2d`；PR base 暫指 `feat/ux-telegraph-01`，#200 併 dev 後改指 dev。
- Q5 跨版本：(a) 只記開局的 `gameVersion`，重播限同版本，列為已知限制；(b) 每次存檔追加版本切換點。

**11-6. 實作記錄與計畫差異（2026-12-19，分支 `feat/qa-replay-2d`，疊在 `feat/ux-telegraph-01` `df9d464` 上；2.17.0）**

- **實作**：`browser-save-codec.js` 新增 v4（`year-start-v4-choices-auth`），`createSaveEnvelope` 收到 `choiceSequence` 時寫 v4，並以 `encodeChoiceSequence` 把 steps 合成以空白分隔的字串；v4 必須有 `choiceSequence` 欄（值為序列或 `null`），v2／v3 帶此欄則 `SAVE_INCOMPATIBLE`。`choice-recorder.js` 新增 `encodeChoiceSequence`／`decodeChoiceSequence`（純資料，不 import），`resume({…,saved})` 先 decode，可用則接續（保留 start／from／gameVersion），否則從存檔年度開新序列並 `console.warn('CHOICE_SEQUENCE_DROPPED',reason)`。`browser-save-controller.js` 的 `capture(state,readYearHistory,readChoiceSequence)` 在建 envelope 時同步讀取；`career-entry.js` 的 `resume(candidate,records,choiceSequence)` 經既有的 `resumeRecording({…,saved})` 傳入；`game.js` 2 行（`startYear` 傳 `()=>choiceRecorder.snapshot()`、restore callback 傳 `envelope.choiceSequence??null`）。2.17.0（MINOR）：`config.js`、CHANGELOG、CURRENT_SPEC（標頭、2.17.0 節、`:48`、年度履歴 `:191`、技術契約「形式と容量」）、RELEASE_NOTES、`release-notes.js`（產生）。
- **與計畫的差異**：
  - Q3 的「丟掉序列」改在使用時（`decodeChoiceSequence`）判斷，不在 codec 驗證時改寫：store 以驗證後的 envelope 核對 HMAC 封印（`browser-save-store.js:23`），驗證時改成 `null` 會讓整份存檔 `SAVE_AUTH_FAILED`。codec 只要求欄位存在。
  - 「一律寫 v4」改為「收到 `choiceSequence` 時寫 v4」，與既有 v2／v3 的寫法一致；產品的 controller 一律傳 reader，所以產品只寫 v4。
  - 原列的記錄器 `restore(sequence)` 不新增，由 `resume({…,saved})` 涵蓋。
  - 連帶修改的測試另有 `verify-modularization`（`game.js` 2 行的固定文字）與 `bug-report-wiring.test`（`game.js` 固定基準的核准置換鏈，新增 `QA_REPLAY_2D` 2 組）；`career-entry.test` 的置換鏈追加 2 組。`browser-save-routes-e2e` 本身不需修改，`home-year-history-e2e`（`--year-history`）的 v3 斷言改為 v4，並確認 v2 續玩後的序列為 `from:{kind:'SAVE',year}`。
- **驗證（本機 macOS＋Brave 159，非 CI）**：
  - 單元：codec v4（超過陣列上限 1024 的步數存為一個字串、必要欄位、v2／v3 帶欄拒絕、`SAVE_SIZE`、內容不被改寫、序列不影響還原後的狀態）；recorder 的 encode／decode／resume（21 種丟棄原因、接續、複本、警告）；controller 在 capture 當下同步讀取；career-entry 在年度開始前把序列交給記錄器。`tests/*.test.mjs` 113 支 PASS。
  - E2E：`browser-save-runtime-e2e` 在 1280／P、320／IF、390／P 確認 2027 年初存檔為 v4 且序列等於當下 snapshot（`from:START`）、重新整理繼續後接續同一份序列、下一個輸入接在後面、首步故障後重試仍為存檔那份。`qa-replay-e2e` 新增第 4 案例：`probe33-1`／IF 在第三次年初存檔後的年度中途重新整理並從存檔繼續，最終產品序列 `from:START`（452 步），從開局重播後最終 S、退休前 S、`rngState` 一致；最終 S 與 `rngState` 也和未中斷的同一生涯相同。測試端修正一次競爭（批次可能跨年、下一年存檔非同步寫入，改從「…年の最初から再開しました」讀實際年度），其後連續 3 次 PASS（含一次跨年到 2029）。
  - 狀態／RNG 前後比較（VERSION 仍為 2.16.0 時，與 `db8e116`）：`qa-replay-e2e` 3 案例的步數（532／448／452）、RNG 呼叫數（1,061／684／684）、`rngState`、最終 S digest 全部一致。
  - Quick（2.16.0 時）149 PASS／0 FAIL；Full 專用入口個別執行 PASS：`home-year-history-e2e`、`browser-save-routes-e2e`、`event-fix-e2e`、`player-random-name-e2e`、`jersey-e2e`、`trait-display-e2e`；audit `qa-fuzz-e2e`（8 條）PASS。
  - 負向控制皆 FAIL：codec／recorder 12 項（11 項 `ERR_ASSERTION`；steps 存成陣列時由 `SAVE_ARRAY_SIZE` 擋下）、接線 8 項（含 `game.js` 未核准修改）、E2E 4 項（含 year-history 期待 v99 的正向控制；記錄器忽略存檔序列時 reload 案例為 `REPLAY_SEQUENCE_INVALID {"reason":"from"}`）。
- **升版後（2.17.0）**：Quick 149 PASS／0 FAIL／0 SKIP／0 BLOCKED（本機）。reviewer：無 critical／high／medium；low 3 項中，controller 註解（只有年度履歴 reader 時為 v3、都沒有時為 v2）與 CHANGELOG 第一點（再開的生涯只保存再開年度以後的記錄）已修正，`from.year` 未檢查生涯開始年度的下限不修改（只有封印過的存檔能帶入，產品不會寫出）。實作 commit `32c00b0`。
- **PR 與 Full**：分支已 push，[PR #201](https://github.com/tt-chin/yakyujinsei/pull/201)（draft，base 為 `feat/ux-telegraph-01`，使用者已加入 stack #202）。Full [#434](https://github.com/tt-chin/yakyujinsei/actions/runs/50474038719)（`086b5a5`，使用者指示由開發端觸發）：**PASS**，`{"status":"PASS","expected":184,"acceptedPass":184,"issues":[]}`。其後只追加本記錄（文件，不影響測試），未重跑 Full。
- **併入 dev（2026-12-19，code owner）**：PR #200（`209ddd0`）後 #201（`e9fa039`）。#200 併入時 GitHub stack 自動把 #201 的 base 改為 dev 並 rebase（commit SHA 改變），併入後的 dev 內容與最後 push 的 `1f78c87` 一致；Full #434 的 `086b5a5` 與它只差文件。
- **未完成**：dev Preview 確認；I-2 另提計畫（範圍已決定，見 BACKLOG UX-MOBILE-01）。

## 12. 第二階段 2c 細部計畫：不具合報告附帶選擇序列（2026-12-23，已核准）

**使用者已核准本節、12-2 的日文文案與 12-7 的 Q1～Q7（2026-12-23，對話中，皆採建議）；已實作，見 12-8。** 範圍依 §8-4 的 2c：玩家在不具合報告表單勾選後，把從開局到目前的選擇序列一併送出，讓開發端能重播。不改存檔、狀態、RNG 與遊戲規則。位置以 dev `da00da1b6f3bd75f5a3a60614e9193ba2f406101`（2.18.0）讀碼為準。

**12-1. 讀碼事實**

- 前端 `ui/bug-report.js`：開啟表單時以 `getContext()` 取得 `{version,seed}` 並固定（`snapshot()`）；送出中、已送出、結果不明時不重取。去重簽章為 `[本文,重現步驟,Email,context]`。頁尾固定顯示「ゲームのバージョンとシードは、報告に自動で添付されます。」
- 接線：`main.js:17` 傳入 `game.bugReportContext`；`engine/game.js:365` 只回傳版本與 seed。`bug-report-wiring.test` 固定這個函式的全文，也固定 `main.js` 的接線與 `game.js` 的核准置換鏈。
- Worker `docs/_worker.js`：欄位白名單 7 個，其他欄位一律拒絕；請求上限 64 KiB；`payloadHash` 的第 6 個元素固定為 `[]`；`reserve()` 以明列欄位的 `INSERT` 寫入。檔頭規定不 import 遊戲模組。
- D1：`ops/bug-reports/001-init.sql` 以 `CREATE TABLE IF NOT EXISTS` 建表，已建好的資料庫重跑也不會增加欄位。
- 記錄器 `engine/choice-recorder.js`：`snapshot()` 含 `start.name`；`from` 為 `START`（從開局）或 `SAVE`（從某年存檔起）；`invalid` 表示不可用；`gameVersion` 是開始記錄時的版本。一般選項在執行前記錄（§9 H1），所以選擇處理中發生的錯誤，序列已包含該步。
- 規模：生涯 448～532 步，估計 2～3 KB（§11-1）。實際位元組數於實作時量測。
- 現行規格須改寫：`CURRENT_SPEC.md:31`、`:74`（「不具合報告・共有URLには含めない」）、「2.4.0 ゲーム内不具合報告」節（自動附帶的內容）。

**12-2. 設計**

- **可附帶的條件**：有進行中或已引退的生涯、`from.kind==='START'`、沒有 `invalid`、至少 1 步、編碼後 16 KiB 以下。
- **編碼**：`choice-recorder.js` 新增純函式 `reportChoiceSequence(snapshot)`，回傳 `{text,steps}` 或 `{reason}`。`text` 是 JSON：`{format,schemaVersion,gameVersion,start:{seed,pos},from:{kind:'START'},steps:'c0 r:pow a …'}`。逐欄建立新物件，不從 snapshot 刪欄位，因此姓名不會因日後新增欄位而外洩。
- **接線**：`bugReportContext()` 多回傳 `choices`（上述結果；沒有生涯時為 `null`）。與版本、seed 同時固定。
- **畫面**（Email 欄之後）：
  - 核取方塊「操作記録を添付する（任意）」，預設不勾選。
  - 說明「このキャリアで選んだ内容の記録です。不具合の再現に使います。選手名は含まれません。」
  - 折疊區「送信する記録を確認（N手）」，內容就是實際送出的 `text`，唯讀。
  - 不能附帶時不顯示核取方塊，只顯示原因：
    - `SAVE`：「途中からの記録しかないため、操作記録は添付できません。」
    - `invalid`：「操作記録に不備があるため、添付できません。」
    - 超過上限：「操作記録が長すぎるため、添付できません。」
  - 沒有生涯或 0 步時整區不顯示。
  - 「新しい報告を書く」與重新開啟時依新的 context 更新；新報告、附帶文字變更或從錯誤提示（2b）開啟可編輯表單時，取消勾選並收合確認區。同一內容的可編輯草稿由選單重開時可保留勾選；送出中／已送出／結果不明時仍凍結原內容。
- **送出**：勾選時才加入表單欄位 `choices`；去重簽章也加入該值。送出中與結果不明時，核取方塊與其他欄位一起鎖定。
- **Worker 驗證**：白名單加 `choices`（可省略）。長度 16 KiB 以下、可解析為 JSON、鍵完全一致（含 `start.name` 就拒絕）、`from.kind` 為 `START`、`start.seed` 等於表單的 `seed`、版本格式、每一步符合步驟規則。通過後重新組成固定鍵序的字串再保存。步驟規則在 Worker 內重寫一份，以單元測試確認與 `CHOICE_STEP` 相同。
- **去重**：`payloadHash` 第 6 個元素沒有附帶時仍為 `[]`，有附帶時為 `[choices]`；沒有附帶的報告雜湊值與現行相同。
- **保存與通知**：D1 `bug_reports.choice_sequence TEXT`（可為 NULL）。通知信只加一行「操作記録：あり（N手・記録開始時 x.y.z）」或「操作記録：なし」，不含序列本身。
- **開發端重播**：`qa-replay-e2e` 增加手動參數 `--sequence=<檔案>`，讀取 D1 匯出的 `choice_sequence`，補上固定測試姓名後從開局重播，並回報走到的步數與年份。只在手動使用，不進 Quick／Full。

**12-3. 部署順序（重要）**

新的 `INSERT` 會寫 `choice_sequence`。**資料庫沒有這個欄位時，所有報告（含沒有附帶的）都會送出失敗。**

1. 新增 `ops/bug-reports/002-choice-sequence.sql`：`ALTER TABLE bug_reports ADD COLUMN choice_sequence TEXT;`。`001` 不改；新資料庫依序套用 `001`、`002`。`002` 只能套用一次，重跑會回報欄位重複。
2. 使用者先在 **Preview** D1 套用，以 `PRAGMA table_info(bug_reports);` 確認欄位後，才併入 dev。
3. 正式環境同樣先套用並確認，才併入 main。
4. 現行 Worker 的 `INSERT` 明列欄位，所以先加欄位不影響現行版本；需要退版時也不必移除欄位。

2026-12-24 使用者回報 Preview 與 Production D1 均已新增欄位。2.19.0 的實際保存與通知已在 Preview 確認（使用者回報，2026-12-24）。正式環境使用 GitHub Pages＋獨立 Worker，發布時須另部署 Worker（見 [運用手順](../ops/bug-reports/README.md)）。

**12-4. 限制**

- 2.17.0 以前開始並從舊存檔繼續的生涯只有 `SAVE` 序列，不能附帶。
- 生涯中途換過版本時，序列只記開始時的版本（§11 Q5）。報告同時有送出時版本，可看出是否跨版本；跨版本的重播不保證一致。
- 序列能重現遊戲狀態，不能重現畫面大小、瀏覽器或通訊造成的問題。
- 姓名不附帶。讀碼上姓名只用於顯示與引退文字置換（§9），是否除姓名文字外完全一致，由 12-6 實測。

**12-5. 分類與版本**：R2＋伺服器變更，MINOR，版本依合併順序採番。不改年初存檔、`progress` 項目、`S`、RNG。若實作中發現需要改這些，重新分類為 R3。

**12-6. 驗證**

- **單元**：`reportChoiceSequence`（正常、`SAVE`、`invalid`、0 步、上限邊界、姓名不出現在輸出）；Worker（省略、正常、多餘鍵、含姓名、seed 不符、不正步驟、超過上限、重複欄位、總量 64 KiB、去重與改動後 409、沒有附帶時雜湊值與現行相同）；`002` 套用後的資料庫；通知信不含序列。
- **接線**：`bug-report-wiring.test` 的函式全文與核准置換鏈依本計畫更新。
- **E2E**（`bug-report-e2e`，1280／390／320px、特大字級）：預設不勾選且請求沒有 `choices`；勾選後送出值等於折疊區顯示值與 D1 保存值；姓名不在請求中；三種不能附帶的原因；結果不明時鎖定並以相同內容重送；S、RNG、存檔不變。`error-capture-e2e` 確認從錯誤提示開啟時不預先勾選。
- **重播**（`qa-replay-e2e`，audit）：以附帶的內容加上不同姓名重播投手、野手各一條，最終 `S` 除姓名與含姓名的文字外一致，`rngState` 與抽籤次數一致。
- **負向控制**：保留姓名、忽略勾選狀態、Worker 不檢查鍵、簽章漏掉 `choices`，各自必須 FAIL。
- 本機 Quick；reviewer；GitHub 手動 Full 由使用者決定。Preview 由使用者以測試報告確認實際保存與通知信。

**12-7. 待決事項**（Q1～Q5 的 (a) 為 2026-12-23 對話中同意寫入計畫的建議；核准本節時一併確認）

- Q1 預設：(a) 不勾選（建議）；(b) 預先勾選。
- Q2 姓名：(a) 完全不送，Worker 也拒絕（建議）；(b) 另設選項讓玩家附上。
- Q3 `SAVE` 序列：(a) 不能附帶並顯示原因（建議）；(b) 仍可附帶，供人工閱讀。
- Q4 上限：(a) 16 KiB（建議，約為估計值的 5 倍）；(b) 32 KiB（各欄位都填滿時可能超過 64 KiB 總上限）。
- Q5 保存：(a) `bug_reports` 新增欄位（建議，與報告同一次寫入）；(b) 另建資料表（漏套用時只有附帶的報告失敗，但要處理兩表一致）。
- Q6 開發端重播：(a) `qa-replay-e2e --sequence=<檔案>`（建議，否則收到序列也沒有現成的重播方法）；(b) 本次不做，只保存。
- Q7 文案：12-2 的日文是否採用。

**12-8. 實作記錄（2026-12-23，`feat/qa-replay-2c`，2.19.0）**

- 基準 dev `da00da1`（2.18.0）。依 12-2 實作；R2＋伺服器，MINOR。`S`、RNG、存檔、共有 URL 未改。
- 與計畫的差異或補充：
  - `--sequence` 遇到頁面錯誤時不停止：關閉產品的錯誤提示（2b）後繼續，並把步數、年份、訊息列在 `pageErrors`。原本第一個錯誤就會中止，無法重播「先出錯、之後又繼續玩」的報告。
  - 報告視窗的焦點循環（Tab）加入 `summary` 與預覽欄，否則 Shift+Tab 會從折疊區跳到「送信する」。
  - `scripts/test-manifest.mjs` 的 `qa-replay-e2e` 由 60 秒改為 120 秒（換姓名重播使每個案例多一次完整重播）。
- 實測大小：整個生涯 448～532 步為 1,890～2,170 字元，約為上限的 13%。
- 換姓名重播（`probe33-3` 投手、`probe33-1` 野手、背番号案例）：除姓名文字外，最終 `S`、引退前 `S`、各年檢查點、`rngState`、抽籤次數與數值全部一致。
- 負向控制皆 FAIL（`ERR_ASSERTION`）：保留姓名、忽略勾選狀態、Worker 不比對完整字串、簽章漏掉 `choices`、焦點循環漏掉折疊區。
- 驗證（本機 macOS＋Brave，非 CI）：Quick 152 PASS／0 FAIL／0 SKIP／0 BLOCKED；`bug-report-e2e` 173 項（含 1280／390／320px、320px 特大字級）、`error-capture-e2e` 47 項、`qa-replay-e2e`（audit）4 案例 PASS。
- reviewer：無 critical／high；medium 1（焦點循環）、low 3（重播中止、秒數預算、文件狀態）皆已修正。
- GitHub 手動 Full [#448](https://github.com/tt-chin/yakyujinsei/actions/runs/51347506972)（`1803a67`）：186／187，`dialog-back-e2e` FAIL（`Execution context was destroyed`）。原因是測試的競態：`evaluate` 內呼叫 `history.back()` 離開頁面，跳轉可能早於回覆；測試檔與 dev 相同，在不含 2c 的程式上延後回覆可重現。已改為回覆後才返回，須以新 commit 重跑 Full。
- GitHub 手動 Full [#449](https://github.com/tt-chin/yakyujinsei/actions/runs/51354539159)（`a03b8839453fd98b00a5c49a00a8dec048f76ed3`）：186／187，`display-preferences-e2e` 等待字級選項逾時，原因未查明。同一 commit 的 [#450](https://github.com/tt-chin/yakyujinsei/actions/runs/51381447506)：187／187 PASS，本機設定畫面重跑20次未重現（依 PR #209 原驗證紀錄）。
- 2026-12-24 審查修正：整合 dev `f0b1907`（#208、#210 已合併，2.18.2），保留兩版歷史與現行規格；版本 2.19.0。附帶文字變更或錯誤提示重開可編輯表單時取消勾選、收合確認區，保留相同文字由選單重開的草稿狀態與結果不明的重送。相關 E2E 新增覆蓋；修正後以實際表單模組與模擬 DOM（背景鎖定與 HTTP 回應為替身）確認初始不勾選、同內容保留、變更／錯誤提示取消、未知結果原鍵原內容重送、新草稿及不再同意時不附帶，均 PASS。JS 語法及版本歷史生成確認通過。本機 Chromium 執行檔不存在，完整瀏覽器 E2E 與 Quick 尚未執行。不改遊戲狀態／RNG。兩套 D1 已套用 002（使用者回報）。
- **合併**：PR #209 已於 2026-12-24 併入 dev（`87d2bbd7be63e49e24575d8abe1642cd70c1154c`）。
- 合併後驗證（2026-12-24）：
  - CI Quick [#455](https://github.com/tt-chin/yakyujinsei/actions/runs/51523903377)（push，`87d2bbd`）PASS。
  - GitHub 手動 Full [#456](https://github.com/tt-chin/yakyujinsei/actions/runs/51593367357)（`87d2bbd7be63e49e24575d8abe1642cd70c1154c`）：187／187 PASS，`issues: []`。合併前的 [#454](https://github.com/tt-chin/yakyujinsei/actions/runs/51518438625)（`b9cce3c552205ecb7254262dd0863abbb6d6c7f0`，git tree 與 `87d2bbd` 相同）亦成功。
  - 本機（macOS＋Brave，非 CI）對 `87d2bbd` 個別執行相關 E2E 14 支，全部 PASS：`bug-report`（183 項）、`error-capture`（47 項）、`dialog-back`、`qa-replay`（audit）、`ui-redesign-review`、`game-view-dom`、`display-preferences`、`season-summary`、`share-image-intl`、`replay-share-theme`、`design-tokens-03`、`trait-display`、`trait-system`、`stat-layout-retirement`。#449 的 `display-preferences-e2e` 逾時未重現，原因仍未查明。
- dev Preview：附帶／不附帶兩種報告的 D1 保存、管理者通知信、Reply-To、受理番號均已確認（使用者回報，2026-12-24）。
- **未完成**：正式發布時更新獨立 Worker，並在正式環境確認保存與通知。
