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
| V5 | `career*` 金額欄位為有限數；≥0 與整數性依 Q5 | F6 |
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
