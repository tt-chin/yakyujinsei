# QA-FUZZ-01 計畫：隨機策略生涯測試＋明示 invariants（2026-12-13，已核准）

**使用者已核准本計畫與 §6 的 Q1～Q6（2026-12-13，對話中，皆採建議）。** 依據：[品質工程提案](GAME_QUALITY_PROPOSAL.md) §3 B、PR #176 code owner 留言（2026-12-08：先放手動 Audit，不加入 Quick）、BACKLOG §2.7。位置以 dev `a7a7bc8`（2.13.0）讀碼為準。

## 1. 目的與範圍

- 目的：用與遊戲 RNG 分離的隨機策略跑完整生涯，在每步／每年檢查明示的 invariants，找出固定策略（balanced-stay 等）走不到的路徑上的錯誤、卡死與狀態破損。
- **只改測試端**：不改 `docs/`、存檔格式、workflow；產品行為與 RNG 不變，不升版本。只放 `audit`，不需 GitHub 手動 Full。
- 失敗時輸出 seed＋fuzz seed＋選擇序列（QA-REPLAY-01 的 `yakyujinsei-choice-sequence` 格式），以同一 fuzz seed 重跑即可重現。

## 2. 讀碼事實

| # | 事實 | 位置 |
|---|---|---|
| F1 | `tests/support/replay.mjs` 的 `pageHook` 附加在 `game.js` 後，可讀 `S`、`careerRng`、`flowHooks`；`__qr.screen()` 回傳可按的配點列與 `#act` 按鈕，`__qr.cp()` 每年記錄 checkpoint，`__qr.blocked()` 判斷 `S.done`／對話框 | `tests/support/replay.mjs:49-82` |
| F2 | balanced-stay 策略在 `replay.mjs` 的 `record()` 與 `retirement-hof-pilot.mjs` 各有一份，`tests/support` 沒有共用的策略模組 | `replay.mjs:57-68`、`retirement-hof-pilot.mjs:27-62` |
| F3 | 能力範圍為 1～80（`clamp(…,1,80)`）；**潛在值不是上限**：超過潛在值後成長成本為投手 ×4／野手 ×3，到 80 為止 | `CURRENT_SPEC.md:554,556,639`；`engine/player-ability.js:67,123`、`season-phases.js:22,64-65`、`event-policy.js:38-43` |
| F4 | 年齡／年份只在年度交接處各 +1（`age+1`、`targetYear=fromYear+1`、`stageYr+1`） | `engine/year-flow.js:19-20` |
| F5 | 年初存檔：`createSaveEnvelope`／`validateSaveEnvelope`（2 MiB、深度 32、陣列 1024、節點 131072），`hydrateSavedState` 還原；`salary`／`orgTeam`／`teamName` 是還原時重新掛上的存取子，不在可列舉資料內 | `engine/browser-save-codec.js:8-10,17-54,55-91,109-115`、`browser-save-runtime.js:15-29`、`CURRENT_SPEC.md:1053-1063` |
| F6 | 金額：`careerEarnings` 等 `career*` 欄位；合約年度金額與年度履歴的 `currentSalary` 在存檔驗證時要求有限且 ≥0。`careerEarnings` 本身的正負與是否整數，規格未寫 | `browser-save-state-contract.js:16,108-109`、`browser-save-codec.js:86,101-102` |
| F7 | 既有涵蓋：整個生涯 console／page error＝0 已由 `qa-replay-e2e`、`retirement-hof-pilot` 檢查（固定策略）；卡死只有「等待逾時」型（`REPLAY_NO_ACTION`、pilot `no-action`），沒有 livelock 檢查；`browser-save-routes-e2e` 對固定生涯每年實際存檔＋重新載入 | `qa-replay-e2e.mjs:54-78`、`retirement-hof-pilot.mjs:68-82`、`scripts/test-browser-save-routes.mjs:31,151` |

## 3. 設計

**3-1. 隨機策略**：在頁面 hook 中以 fuzz seed 初始化獨立的 PRNG（測試端 mulberry32，不呼叫 `careerRng`／`R`），每步從 `__qr.screen()` 的可按配點列與 `#act` 按鈕中均勻抽一個。排除「元に戻す」「すべてリセット」（Q2）；自願引退依 Q3。每步以 replay 格式記錄（`ROW`＋`key`／`BUTTON`＋`index`＋`label`），所以同一份序列可交給 QA-REPLAY 的重播。

**3-2. invariants**（每步後或每年 checkpoint 檢查；違反即 FAIL 並輸出序列）

| ID | 內容 | 依據 |
|---|---|---|
| V1 | `pageerror` 與 console error 為 0（沿用 `assertClean`） | F7 |
| V2 | 步數上限內到達 `S.done`；沒有可按的元素時（等待逾時）為 deadlock；同一年度內步數超過上限（Q4）為 livelock | F7 |
| V3 | 相鄰 checkpoint 的 `year`、`age`、`stageYr` 各恰好 +1 | F4 |
| V4 | 每個 `S.ab[k]` 為 1～80 的有限數；**不檢查 ≤ 潛在值** | F3 |
| V5 | `career*` 金額欄位為有限數（`FUZZ_MONEY_NONFINITE`），且 7 個金額累計（`MONEY_KEYS`）為 ≥0 的安全整數（`FUZZ_MONEY_RANGE`，依 Q5 實測後追加；以欄位名稱檢查，缺少或非數值也 FAIL，只有 `careerOutsideIncome` 在事件狀態建立前允許不存在；不檢查「不減少」） | F6 |
| V6 | 每年 checkpoint：`createSaveEnvelope(S)` 通過 `validateSaveEnvelope`、編碼後 ≤2 MiB，`hydrateSavedState` 還原後可列舉資料的 JSON 與原 `S` 相同（只比資料，不比 F5 的存取子） | F5 |
| V7 | 檢查本身不增加抽籤：每年 checkpoint 的 `__rngCalls` 與 `onDraw` 記錄數相同（沿用 replay 的觀測方式） | F1 |

V6 在頁面內以 `import('./src/engine/browser-save-codec.js')`／`browser-save-runtime.js` 呼叫正式函式；若 `hydrateSavedState` 需要的依賴（`DATA`、`teamRec` 等）無法從 hook 取得，改為只做 encode＋validate＋大小檢查，並在實作記錄註明差異。

**3-3. 對話框**：隨機策略可能按到會開啟對話框的選項（背番号、確認）。replay 格式目前不支援對話框（`REPLAY_UNSUPPORTED_DIALOG`）。處理依 Q6。

**3-4. 案例與時間**：投手／捕手／內野／外野 × 每守位 N 個 fuzz seed（seed 字串由 fuzz seed 衍生，例 `fuzz-<n>`）。參數 `--count=`、`--fuzz-seed=`、`--seeds=`，供本機大量執行。預設案例數與 manifest `seconds` 依 Q1。

**3-5. 負向控制（本機，暫存副本，不 commit）**：hook 注入 (1) 某年 `S.ab` 一項設為 81 → V4；(2) 某年 `S.age` 多加 1 → V3；(3) 某步丟出例外 → V1；(4) 隱藏所有 `#act` 按鈕 → V2 deadlock；(5) 存檔前在 `S` 放入 `undefined` → V6；(6) 檢查時多抽一次 `R()` → V7。皆須以對應的錯誤代碼 FAIL。

## 4. 檔案與分類

- 新增：`tests/support/fuzz.mjs`（PRNG、隨機選擇 hook、invariants 檢查）、`tests/qa-fuzz-e2e.mjs`（入口，結構比照 `qa-replay-e2e.mjs`）。
- 修改：`scripts/test-manifest.mjs`（登記入口與 support 說明，`modes:['audit']`）。`tests/support/replay.mjs` 原則不改；若需要共用 `screen()`／checkpoint，只新增 export，不改既有行為。
- 分類：R2（測試基盤，新增入口）；產品程式不變，不升版本。

## 5. 驗證

- 本機（Brave）：新入口預設案例 PASS；§3-5 負向控制 6 項皆 FAIL；`qa-replay-e2e` 仍 PASS（若動到 `replay.mjs`）；`node scripts/test.mjs list` 顯示新入口；Quick（manifest 變更）。
- 執行中若發現真正的產品錯誤：不改產品程式，記錄 seed＋fuzz seed＋序列，另列 BACKLOG 項目報告。

## 6. 決定（使用者，2026-12-13，皆採各項第一個建議）

- **Q1 預設案例數**：(a) 每守位 2 個、共 8 條，manifest `seconds` 約 120（建議；本機一條約 4 秒，隨機路徑長短不一）；(b) 每守位 5 個、共 20 條；(c) 每守位 1 個。大量執行一律以 `--count` 在本機手動。
- **Q2 「元に戻す」「すべてリセット」**：(a) 排除（建議；第一版先求走完生涯，Undo 已有專門測試）；(b) 以低機率納入，順便測 Undo 路徑。
- **Q3 自願引退**：(a) 只在 30 歲以後以低機率（例 5%）允許（建議，可走到引退分支又不至於多數生涯過早結束）；(b) 完全排除；(c) 與其他按鈕同機率。
- **Q4 livelock 門檻**：(a) 同一年度超過 300 步即 FAIL（建議；balanced-stay 平均約 17 步／年）；(b) 依實測分布決定後再寫入計畫。
- **Q5 金額規則**：(a) 第一版只檢查有限數，≥0／整數性先以本機實測（例 40 條生涯）調查後另行提案寫入 CURRENT_SPEC（建議，規格未寫，不臆測）；(b) 直接要求 ≥0。
- **Q6 對話框**：(a) 開啟對話框時該案例記為 `FUZZ_UNSUPPORTED_DIALOG`（FAIL，附序列），先實測出現頻率；頻率高到妨礙測試時，再把實測到的開啟對話框按鈕文字加入排除清單（建議）；(b) 擴充序列格式加入對話框步驟（會改 `replay.mjs` 格式，schemaVersion 2），與 QA-REPLAY 第二階段一起做。

## 7. 實作記錄與計畫差異（2026-12-13，分支 `test/qa-fuzz-phase1`，基準 dev `c33e4b7`）

- **檔案**：`tests/support/fuzz.mjs`（PRNG、隨機選擇、V1～V7）、`tests/qa-fuzz-e2e.mjs`（入口）、`scripts/test-manifest.mjs`（`modes:['audit']`、`seconds:120`）。`tests/support/replay.mjs` 未改。參數：`--count`、`--fuzz-seed`、`--positions`、`--seeds`、`--output`；未知參數直接失敗。案例 seed 超過 24 字元（產品 `normalizeSeed` 的上限）時直接失敗。輸出寫到 `--output` 下每次執行各自的 `run-<fuzz seed>-<時刻>/`（`sequence-*.json`、`failure-*.json`、`summary.json`）。
- **V3 差異**：`stageYr` 在換階段／簽約時於年度中途重設為 0（`career-contract.js:236`、`amateur-career.js:31,33`、`career-movement.js:313`），所以改為「+1，或重設後為 1」；`year`、`age` 仍要求恰好 +1。
- **Q6 實測**：第一次 4 條中有 3 條按到「背番号を選ぶ」開啟背番号對話框；依 Q6 (a) 加入排除清單。其他對話框仍以 `FUZZ_UNSUPPORTED_DIALOG` 失敗；40 條擴大執行未再出現。
- **Q3 補充**：引退判斷擴大為所有自願引退選項的文字（`現役引退|現役を引退|引退を選択|現役を退く|野球をやめる|引退記者会見`）。原本漏掉「野球をやめる」等，2 條生涯在 18／23 歲以均等機率引退，等於繞過 Q3。`replay.mjs` 的 balanced-stay 也使用較窄的判斷，本計畫範圍外，未改。
- **V6 做法**：包裝 `BrowserSaveController.prototype.capture`，在正式存檔前以 `createSaveEnvelope` 建立同一份 envelope，檢查大小（≤2 MiB）、以 `hydrateSavedState` 還原 JSON 副本，與原 `S`（去掉根層的 `salary`、`orgTeam` 存取子）逐欄比較，並確認 `S` 未被改動。hook 拿不到獎項證明的授權，所以還原時清空 `awardProofs`，獎項證明的還原不在 V6 範圍內。開局年度也會存檔（`career-entry` → `startYear` → `capture`），所以要求每個年度都有檢查。
- **V7 做法**：每次檢查（年度、狀態、存檔、結束）前後比較抽籤次數與 `rngState`，必須不變。
- **逾時**：每次頁面呼叫上限 15 秒（`FUZZ_PAGE_HANG`），每條 45 秒（PR #193 code owner 留言 2026-12-13 後補齊：`setDefaultTimeout`／`setDefaultNavigationTimeout` 15 秒涵蓋 goto、waitForFunction、locator 操作，`newPage` 另以 15 秒包住；45 秒期限包住開頁到收尾全程，§8 起含產品重播在內共用同一上限（逾時後不再寫 sequence／product 檔）；逾時與頁面錯誤記錄 `phase`＝open／play／final／product replay／product replay end。負向控制：newPage、goto、click、final 卡住 → `FUZZ_PAGE_HANG`，開頁慢於期限 → `FUZZ_TIMEOUT`，開頁階段的頁面錯誤 → `FUZZ_PAGE_ERROR`，皆附正確 phase）；每批步驟回傳 Node 端累積，卡住時失敗紀錄仍保有最後一批之前的步驟（同一 fuzz seed 可完全重現）。
- **本機結果（macOS＋Brave，非 CI）**：預設 8 條 PASS（約 26 秒；runner `audit --only=qa-fuzz-e2e` PASS），全部進入職業（NPB1／NPB_DEV／KBO1／CPBL1／CPBL2）；同一 fuzz seed 兩次執行的序列與最終狀態摘要相同；`--fuzz-seed=2 --count=10` 40 條 PASS（137 秒，最大存檔 518 KB，CORP～MLB）。Quick 144 PASS／0 FAIL（manifest 變更後、reviewer 修正前；修正只動兩個測試檔）。
- **負向控制（暫存副本，未 commit）**：11 項皆以預期代碼 FAIL：能力 81 → `FUZZ_ABILITY_RANGE`；年齡多 +1 → `FUZZ_YEAR_PROGRESS`；頁面例外 → `FUZZ_PAGE_ERROR`；無可按元素 → `FUZZ_DEADLOCK`；門檻降為 5 → `FUZZ_LIVELOCK`；還原副本改值 → `FUZZ_SAVE_ROUNDTRIP`；`S` 放入 `undefined` → 正式存檔拒絕（`FUZZ_PAGE_ERROR`）；只在檢查副本放入 `undefined` → `FUZZ_SAVE_REJECTED`；檢查中多抽一次 → `FUZZ_CHECK_DREW_RNG`；頁面無限迴圈 → `FUZZ_PAGE_HANG`；某年略過存檔檢查 → V6 斷言失敗。
- **reviewer 指摘（medium 2、low 5）皆已處理**：V6 由次數比較改為每年包含檢查；頁面呼叫加逾時並在 Node 端累積步驟、每條上限 45 秒；永遠成立的抽籤計數斷言改標為一致性檢查；seed 長度與實際 seed 檢查；先判定 `FUZZ_SAVE_MUTATED` 再比 round trip；每次執行獨立輸出目錄；實作 `--seeds` 並拒絕未知參數。
- **Q5 金額（實測與決定，2026-12-13）**：
  - 實測：用本分支（2.13.0）`--fuzz-seed=2`、`--fuzz-seed=3` 各 `--count=10`，共 80 條生涯 PASS，每一步都檢查 `career*` 數值欄位，共 38,246 次觀測。7 個欄位全部 ≥0 且為整數，沒有任何負值或小數。最大值：`careerEarnings` 1,763,640,000、`careerBaseSalary` 1,508,490,000、`careerBuyout` 387,620,000、`careerSigningBonus` 139,400,000、`careerIncentive` 87,460,000、`careerOutsideIncome` 7,570,000、`careerDevelopmentStipend` 5,800,000。收集用的程式只放在暫存副本，序列 digest 與不加收集時相同。
  - 讀碼：這些累計值只有加法（`+=`），沒有減法；`careerBaseSalary`／`careerIncentive` 的舊資料遷移以 `Number(x)||0` 補值（`career-contract.js:132`）。
  - 決定（使用者，2026-12-13，採建議）：V5 追加 `FUZZ_MONEY_RANGE`（≥0 的安全整數），CURRENT_SPEC 的收入節寫入同一條件。
  - 驗證（本機 macOS＋Brave，非 CI）：預設 8 條 PASS；負向控制 6 項（第 24 歲注入小數、負值、`-1`、`null`、字串、刪除欄位）皆以 `FUZZ_MONEY_RANGE` FAIL；Quick 144 PASS／0 FAIL（reviewer 修正前；修正只改只在 audit 執行的 `fuzz.mjs` 與文件）。reviewer low 3 項已處理：規格註明 V5 不檢查「不減少」、改以欄位名稱檢查、BACKLOG 連結補錨點。

## 8. QA-REPLAY 2a 擴充：背番号對話框與產品序列重播（2026-12-13，分支 `test/qa-fuzz-2a`）

依 QA_REPLAY_PLAN §9-3（使用者核准）：`qa-fuzz-e2e` 取消「背番号を選ぶ」的排除，每條案例重播產品記錄的序列並要求一致。PR #193（QA-FUZZ phase 1）與 PR #194（QA-REPLAY 2a）已先後併入 `dev`；本次 PR #195 已整理為以最新 `dev` 為基底的獨立差分，只包含本擴充與對應文件／manifest 更新。

- **策略**：
  - `EXCLUDED` 只剩「元に戻す」「すべてリセット」。
  - 背番号對話框開啟時：以 1/3 機率取消，否則從選單中均勻抽一個號碼，並記錄為 `JERSEY` 步驟。
  - 其他對話框仍以 `FUZZ_UNSUPPORTED_DIALOG` FAIL。記分板改號（`n`）不在 `#act`，隨機策略不會點到。
  - `BUTTON` 步驟另存選項索引 `option`。
- **產品序列檢查**：每條案例結束後：
  - 以 `validateProductSequence` 驗證產品的 v2 記錄（`FUZZ_PRODUCT_SEQUENCE_INVALID`）。
  - 開局輸入、步數、逐步對應都必須一致（`FUZZ_PRODUCT_MISMATCH`），對應規則與 `qa-replay-e2e` 相同。
  - 在新頁面以 `__qr.replay2` 重播，最終 `S`、endGame 前的 `S`、checkpoints、`rngState`、抽籤次數與值都必須相同（`FUZZ_PRODUCT_REPLAY_DIVERGED`／`_STATE`／`_RNG`；重播中出現其他對話框為 `FUZZ_PRODUCT_REPLAY_DIALOG`）。
  - 逾時：fuzz 與產品重播共用每條 45 秒（`CASE_MS`），重播的每一步都檢查；重播階段逾時為 `FUZZ_TIMEOUT`（detail 的 `phase` 為 `'product replay'`）。
  - 產物：`product-*.json` 在驗證前寫出，記錄器標為不可用時也保留原樣。
  - **重播用哪一份**：含 `JERSEY` 步驟的 `sequence-*.json`（v1）不能用 v1 的 `__qr.replay` 重播（對話框會回傳 `REPLAY_UNSUPPORTED_DIALOG`），要用 `product-*.json`（v2，`replay2`）。v1 序列只用於以同一 fuzz seed 重現策略。§3-1「同一份序列可交給 QA-REPLAY 的重播」只適用於沒有 `JERSEY` 的案例。
- **與計畫的差異**：FA 比較表的排序按鈕（`data-fa-sort`）只重新排列表格、不改狀態，產品不記錄。fuzz 照常會點，步驟標上 `sort:true`，比對時略過。第一次執行時兩條投手案例因此步數差 1。
- **本機結果（macOS＋Brave，非 CI）**：
  - 預設 8 條 PASS，每條約 7～8 秒（含重播），產品重播全部一致；6 條走到背番号對話框（含取消）。
  - `--fuzz-seed=2 --count=10` 共 40 條 PASS，產品重播全部一致：25 條有背番号步驟，共 65 個（取消 22），排序點擊 14 次，最長 8.8 秒。
- **負向控制（暫存副本，未 commit）**：5 項皆以預期代碼 FAIL。
  - 產品不記 `j` → `FUZZ_PRODUCT_MISMATCH`
  - 自動點擊不經 `quietInput` → `FUZZ_PRODUCT_MISMATCH`
  - 選項索引 +1 → `FUZZ_PRODUCT_MISMATCH`
  - 不略過排序點擊 → `FUZZ_PRODUCT_MISMATCH`
  - 交叉比對後竄改一個產品步驟 → `FUZZ_PRODUCT_REPLAY_DIVERGED`／`_STATE`
  - 共用上限改為 5 秒 → 重播階段 `FUZZ_TIMEOUT`（`phase:'product replay'`，reviewer 修正後追加）
- **runner 與 Quick**：`audit --only=qa-fuzz-e2e` PASS（63 秒）；Quick 145 PASS／0 FAIL（reviewer 修正前；修正只改只在 audit 執行的 `qa-fuzz-e2e.mjs` 與文件，修正後預設 8 條再跑 PASS）。
- **reviewer**：low 4 項已處理：fuzz 與重播共用 `CASE_MS` 並每步檢查；`product-*.json` 在驗證前寫出；註明含 `JERSEY` 的案例要以產品序列重播；§7／§8 的逾時與錯誤代碼。
- **PR #195 分支整理（2026-12-13）**：因 PR #193、#194 已併入 dev，分支已以 dev `4e8eadbf87064f21852e1febf6cf6c65baa6d085` 為基底重建，保留本擴充的五檔差分。上述本機 Audit／負向控制結果是在分支整理前執行；重新整理後的分支 HEAD 尚未重新執行 Audit，合併前須以新 HEAD 重跑 `audit --only=qa-fuzz-e2e`。此入口不在 GitHub Quick／Full CI。
