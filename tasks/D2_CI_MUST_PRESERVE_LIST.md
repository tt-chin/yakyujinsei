# D2-CI-ARTIFACT-01 必須保存原件清單（草案，2026-11-28）

依 [開發端決定](DEV_DECISIONS_2026-11-28.md) §2（A 案，使用者核准）：先定「哪些原件必須保存、哪些可由固定來源重新產生」，再談 collector 接入與容量。本檔只是清單草案，**不改 workflow、collector 或測試，也不構成接入授權**。

- 調查基準：`origin/dev` `3885d83baff235a2b230e0caae7af4308ec066b7`。行號以此為準。
- 依據：[保存缺口](../docs/reviews/D2_G9_CI_EVIDENCE_ACCEPTANCE.md) §3～§7、[G9 保存分層](../docs/reviews/PITCHER_AWARDS_D2_G9_ACCEPTANCE.md) §6、[發布準備](../docs/reviews/PITCHER_AWARDS_D2_G9_RELEASE_PREPARATION.md) §5、`.github/workflows/test.yml`、`scripts/collect-ci-evidence.mjs`。
- 保存缺口文件 :94 指出缺少「Gate→case→raw 檔案依賴映射」，§7.2（:137）要求分類由程式／Gate 證據支撐，不能看檔名猜。本草案的分類依據是下面 §1 的程式事實與附錄的逐入口輸出表，每列附 file:line。

## 1. 程式事實（分類的前提）

1. **判定不讀原始檔。** runner 只以子程序 exit code 判定 PASS／FAIL（`scripts/test.mjs:58`）。各 E2E 在程序內斷言後寫出 JSON／PNG，**沒有任何 E2E 讀回自己的輸出**；唯一讀回自身輸出的是 `test-runner.test`（`runner-contract-*`，`tests/test-runner.test.mjs:12`）與 `scripts/test-browser-progress.mjs`。因此原始檔不是判定的輸入，而是事後追溯與重現的證據。
2. **內容由固定來源產生。** 生涯／S／RNG／Decision 類 JSON 由固定 seed、受測樹與 `git show` 的基準 SHA 產生；牆鐘內容限於 `seconds`、`browserProgress` 時間戳（`tools/test-support/browser-progress.mjs:8`、:13）及 browser／node 版本（`tests/support/stage6-browser.mjs:76`）。多數比較型 E2E 本身就斷言 old／current／repeat 完全一致。
3. **輸出位置有三種。** runner 把 TEMP／TMP／TMPDIR 設為 `<output>/tmp`（`scripts/test.mjs:45-47`），manifest 不傳 `--output`。
   - (a) `tmp/yakyujinsei-*`：符合 CI 上傳 glob。
   - (b) `tmp/<name>`（stage6 harness，`tests/support/stage6-browser.mjs:58`）：**不符合** glob。除文件已列的 4 個目錄外，`hof-retirement-policy`（`tests/hof-retirement-policy-e2e.mjs:30`）是第 5 個。
   - (c) `test-results/<name>`（repo 相對、不在 run 目錄內、跨 run 覆寫）：只有 `summary.json` 偶然符合 `test-results/*/summary.json`，Full 分批完全不收。PR-1（§5-3）後 9 個入口改寫入 `os.tmpdir()/<name>`，即 (b) 同類位置。
4. **PRIVATE_PATH 規則排除 `/home/runner`。** `collect-ci-evidence.mjs:27` 的判定為 `/Users/<name>`、`<drive>:\Users\`、`/home/<非 runner>`。文件中 Quick 3／62、Full 13／81 被拒的數字來自 Windows 本機（保存缺口 :56、:77、:86）；真正 Linux CI 輸出是否觸發仍為 NOT_RUN（:139）。Linux CI 既有 artifact 實測為 0 筆，見 §4-1。

## 2. 分類草案

| # | 類別 | 範圍 | 分類 | 理由 |
|---|---|---|---|---|
| A | runner `summary.json`、各入口 `<id>.log`、Full `plan.json`／batch receipt／aggregate | 每次 run | **必須保存原件** | 判定結果本身；含時間與環境，無法重產。現行已上傳（`test.yml:70-76`、:155-161、:194-205） |
| B | FAIL／BLOCKED／timeout 入口的全部輸出（S、RNG、Decision、Receipt、生涯 JSON、per-case JSON、PNG） | 依入口→目錄對照（附錄） | **必須保存原件** | 失敗可能來自環境或間歇問題（例：SIGSEGV、exit 143 OOM），同 SHA 重跑不保證重現。對應發布準備 §5「失敗case優先保留」 |
| C | 一般回歸測試中 PASS 入口的生涯／S／RNG／Decision／Receipt JSON（含 §1-3 (b) 的 5 個大目錄；正式指定原件除外） | 依入口→目錄對照 | **確認可重產後**：只保存索引（path、size、sha256）＋受驗 head／baseline／browser 版本 | §1-1、§1-2：判定不讀檔，內容由 seed＋樹＋基準 SHA 決定，且 E2E 自身斷言 repeat 一致。重產＝同 SHA、同 `--baseline`、同 browser 重跑該入口 |
| D | 一般回歸測試中 PASS 入口的 PNG（正式指定或人工驗收所需的截圖除外） | 同上 | **非判定證據**：不保存，或只保存已人工審核 hash 者 | write-only；保存缺口 :47 已規定 PNG 只接受審核過的 hash |
| E | `browser-progress-*.json`、browser profile、`test-results/<name>`（§1-3 (c)） | 全部 | **診斷／非證據** | 牆鐘檔名與內容；profile 不可讀（保存缺口 :79、:88）；(c) 跨 run 覆寫，不能當作單次 run 的證據 |
| F | D2 獎項 G0～G9 的封存（A 三份封存、v2、A→B 完整 S／選擇／RNG、B Decision／Receipt revisions） | 發布證據 | **不在 CI collector 範圍** | G0～G9 是 D2 實作批次（`tasks/PITCHER_AWARDS_D2_PHASED_IMPLEMENTATION_PLAN.md` §3），其保存依 G9 保存分層 §6（兩處獨立儲存、刪除前需候選清單與核准），與每次 CI run 的 artifact 分開管理 |

**正式驗收或發布要求優先。** 已由正式驗收條件或發布規則指定的原始 S／RNG／Decision／Receipt、代表截圖等，即使 run 為 PASS，仍依既有規則保存原件。C、D 的一般分類不適用於此類原件；索引、摘要、雜湊或事後重跑都不能取代原件。D2 G0～G9 的封存仍依 F 分開管理。

**一般回歸測試。** PASS 的 run 至少保存 A；C 類輸出只有在證明可重產後才改為只保存索引，未證實前保留原件。FAIL／BLOCKED／timeout 的 run 另保留 B 類失敗入口的已產出原件；其餘入口仍依 A、C、D 與正式驗收要求分類。只有入口→目錄對照已驗證且可追溯時（§3-3），才能縮小保存缺口 :45 所述的失敗 run 保守保存範圍；在此之前維持現行做法。

## 3. 待決事項

1. **C 的前提。** 依入口及輸出類別，以相同受測 SHA、基準 SHA、seed、執行參數與環境（含 Node／瀏覽器版本）實測重產，事先定義並核對必要內容是否一致。測試 PASS 或原件未被測試讀取，不能單獨證明可重產；未驗證的輸出先保留原件，正式指定原件仍按既有規則保存。
2. **B 超過 64 MiB。** 最大單檔約 237.88 MiB（`full-power-pitching` 生涯 JSON，保存缺口 :89），48 檔超過 64 MiB（:88）。這些數字來自 Windows 1.12.0 B Full，已過期；Linux CI 實測見 §4-2。失敗時需另定：分段、另一儲存通道，或提高上限（上限不可由 CLI 調高，:44）。Linux CI 失敗 run 實測（§5-7）：run 48348998723 batch 2 有 14 檔超過 64 MiB（72.12～239.18 MiB），bundle 只記索引，原件完整保存在 `failure-tmp-2` artifact，SHA-256 與 index 一致；依使用者決定 A（2026-12-12），以 `failure-tmp` artifact 作為另一儲存通道，不分段、不提高上限。
3. **入口→目錄對照的來源。** 附錄由程式碼掃描得出，若要讓 collector 依此縮小保存範圍，對照應改由 manifest 宣告（例如各入口的輸出目錄欄位），並以測試確認每個入口實際寫入的位置與宣告一致。這是測試基盤變更，需另行核准。
4. **§1-3 (b)、(c) 的位置。** (b) 的 5 個目錄與 (c) 的 `test-results/<name>` 不在 CI 上傳範圍。若 B 需要它們，應先決定改輸出位置（測試變更）或擴大 glob（workflow 變更，需核准）。Linux CI 失敗 run 中，失敗入口的原件因此未上傳，見 §4-3。
5. **Linux 實測。** 已以既有 CI artifact 離線量測 PRIVATE_PATH、容量與下載／還原（§4）；collector 已接入 Full（PR-4），成功路徑於 [Tests #368](https://github.com/tt-chin/yakyujinsei/actions/runs/47510709251) 實測通過（§5-6）；CI 上的失敗路徑已以自然發生的失敗實測（§5-7）：collector 於失敗 batch 皆執行並 `NARROWED`，4 個 bundle 皆為 `EVIDENCE_BLOCKED`、`--restore` 拒絕還原；使用者決定失敗時以原件 artifact 為準（A），已確認 331 個必須檔全部可由原件 artifact 取得且 SHA-256 一致。

## 4. Linux CI 既有 artifact 實測（2026-11-28）

未重跑 Full。對象為保留期限內（`retention-days: 14`，`test.yml:68`、:106、:152、:199）的兩次 GitHub Full，artifact 以登入瀏覽器下載，解壓後在本機唯讀掃描及執行 collector（輸出只寫至暫存目錄），量測後刪除。

| Run | 受測 SHA | 結果 | 下載 artifact | 解壓後 |
|---|---|---|---|---|
| [Full #293](https://github.com/tt-chin/yakyujinsei/actions/runs/45826779978) | `7d71c8cc11e66bf99bf77bb187a5c8f25387c315`（dev） | 141 PASS／7 FAIL | 10／10 | 1,330 檔、2.0 GiB |
| [Tests #319](https://github.com/tt-chin/yakyujinsei/actions/runs/46124622303) | `34712bf59a0424fff3386c76d94f4b12b99d50cd`（`test/aud-02-low-cost`） | 152 PASS | 10／10 | 1,338 檔、2.1 GiB |

1. **PRIVATE_PATH／敏感內容。** 以 `collect-ci-evidence.mjs:27-28` 的同一 regex 掃描所有 `.json`／`.log`／`.txt`／`.ndjson`／`.md`：兩次 run 皆 PRIVATE_PATH 0、SENSITIVE 0、非 UTF-8 0；collector 實跑亦無這兩種代碼。§1-4 的 Windows 數字不適用於 Linux CI。
2. **容量。** #293：超過 64 MiB 共 11 檔，最大 140.89 MiB（`yakyujinsei-contract-salary/local/all/career-IF.json`），其餘為 contract-salary `career-P.json`、kbo-renewal `fixed-career.json`、draft-income 6 個生涯 JSON、act-audit 2 個 run JSON（皆 64.29～136.96 MiB）。#319：同樣 11 檔，最大 182.08 MiB（同一 `career-IF.json`，兩次 run 間增加約 41 MiB）。以上取代 §3-2 的 Windows 數字（237.88 MiB／48 檔）。
   - collector 對 #293 失敗 batch-6 回報 `FILE_LIMIT` 9 筆，**全部屬於同 batch 內 PASS 的入口**（contract-salary、draft-income、kbo-renewal）；原因是有 FAIL 時 collector 把全部 `tmp/` 列為必須（`collect-ci-evidence.mjs:113`）。PASS batch（#319 batch-4、batch-6）的大檔只存索引，無 `FILE_LIMIT`。這是 §3-3 入口→目錄對照的直接用途。
3. **B 類缺口（#293 的 7 個 FAIL 入口）。**

   | 入口 | 原件位置 | 是否上傳 |
   |---|---|---|
   | `display-preferences-e2e` | (a) `yakyujinsei-v170-e2e` | 是 |
   | `full-power-pitching-e2e`、`full-power-pitching-jp3-pitcher-02-e2e`、`international-personal-stats-e2e` | (b) `tmp/<name>` | **否，只有 log** |
   | `ui-redesign-review-e2e` | (c) `test-results/<name>` | **否，只有 log** |
   | `game-view-dom-e2e`、`verify-modularization` | 未發現寫檔（入口檔 grep `mkdtemp`／`tmpdir`／`test-results`／`writeFile`） | 只有 log（含第一差異） |

   即 §3-4 不只是選項：現行 glob 下，失敗入口的原件有 4 個未保存。
4. **下載／還原。** 20 個 zip 的 sha256 與 API `digest` 一致，`unzip -t` 全部通過。collector 的 collect → verify → restore 在 #293 batch-1（全 PASS）還原 26 檔，逐檔 `cmp` 與輸入一致。
   - 限制：summary 的 `log` 為 CI 絕對路徑 `/__w/yakyujinsei/yakyujinsei/test-results/…`，離線執行一律得 `LOG_OUTSIDE_INPUT` 而 `EVIDENCE_BLOCKED`，restore 拒絕；上述 round-trip 是在副本上把 17 個 `log` 改為本機路徑後執行的**模擬**。CI 內以原路徑執行時預期不發生，但仍為 NOT_RUN。

## 5. §3-3／§3-4 實作計畫（2026-11-28，方向已由使用者核准）

**狀態：PR-1 已實作（分支 `ci/d2-failure-tmp-upload`，本機驗證見 §5-3 末）；PR-2 已實作（分支 `ci/d2-runner-tmp-outputs`，本機驗證見 §5-4 末）；PR-3 已實作（分支 `ci/d2-collector-narrow-tmp`，見 §5-5）；PR-4 已由 PR #167 併入 dev（`5c2b18c`），CI 成功路徑已驗收（見 §5-6）。** 本節記錄已核准的方向與實作前提，供後續分支依此進行；各 PR 的程式變更仍依 AGENTS 第6章分類、驗證。基準 `dev` `a56ea9c`。

### 5-1. 已決定事項

| 項目 | 決定 |
|---|---|
| §3-4 (b)／(c) 原件 | 一般回歸測試的補充原件**只在失敗或取消時上傳**（不採每次上傳）。`tmp/yakyujinsei-*`、`tmp/runner-contract-*` 維持每次上傳；正式驗收或發布指定原件仍依 §2 保存，即使 PASS 也不例外 |
| §3-3 入口→目錄對照 | **2a**：runner 觀測各入口實際寫入的 tmp 第一層名稱，記入 `summary.json`；不加 manifest 宣告欄位 |
| Full | 兩個 PR **各跑一次**（GitHub 手動，由使用者執行） |
| 失敗路徑驗證 | 在暫時分支讓 1 個入口先寫出內容已知的原件，再故意失敗。由使用者手動跑一次 Full，下載失敗專用 artifact 核對原件（驗收條件見 §5-3） |

容量判斷依據：本 repo 目前有 572 個未過期 artifact、約 15.8 GB（2026-11-28 以 API 合計），遠超 GitHub Free 的 500 MB 而上傳未被封鎖；官方文件未明示公開 repo 的 artifact 儲存是否計費，儲存計入 repo 擁有者帳號。只在失敗時上傳可避免 PASS run 增加容量。

### 5-2. 逾時時的觸發條件（實測）

暫時分支 `tmp/ci-timeout-probe`（已刪除）上的探測 workflow（[run 46141407379](https://github.com/tt-chin/yakyujinsei/actions/runs/46141407379)）：

| 步驟條件 | 一般失敗（`exit 1`） | job 逾時（`timeout-minutes: 1`） |
|---|---|---|
| job 結論 | failure | **cancelled** |
| `failure()` | 執行 | **略過** |
| `cancelled()` | 略過 | 執行 |
| `always()` | 執行 | 執行 |
| `!cancelled()` | 執行 | 略過 |
| `always() && steps.<id>.outcome != 'success'` | 執行 | 執行 |
| `always()` 的 upload-artifact | — | 上傳成功 |

結論：只用 `failure()` 時，job 逾時（`timeout-minutes: 120`）不會上傳。單一入口逾時由 runner 自行 SIGKILL 並記為 FAIL（`scripts/test.mjs:55-58`），屬一般失敗。官方文件未明示逾時時 `failure()` 的值；cancel 後有 5 分鐘緩衝期。本次探測只證明該情境下上傳步驟可以執行、且能上傳小檔（artifact 140 bytes），不證明取消後的大型原件可以完整傳完。

### 5-3. PR-1：失敗時上傳 tmp 原件

- **tests/（9 檔、各 1 行）**：(c) 的預設 `arg('output')||'test-results/<name>'` 改為 `arg('output')||path.join(os.tmpdir(),'<name>')`，名稱不變、不加 `yakyujinsei-` 前綴（缺 `os` 時補 import）。對象：`american-service-e2e`（`test-results/american-service-native`）、`ui-redesign-shell-e2e`、`ui-redesign-allocation-e2e`、`ui-redesign-decision-e2e`、`ui-redesign-review-e2e`、`season-summary-e2e`、`fa-market-presentation-e2e`、`player-random-name-e2e`、`design-tokens-03-e2e`（`test-results/design-tokens-03-copy-control`）。(b) 不改；`tests/support/stage6-browser.mjs:58` 不改（會連帶改 tools/ 的手動工具）。
- **`.github/workflows/test.yml`**：`full-batch` 與 `tests`（Quick；(c) 有 7 個入口在 Quick）各加一步：
  - 位置：既有 always() 上傳步驟**之後**（`scripts/check-workflow.mjs:79` 要求 always() 上傳緊接在 run 之後）。
  - 條件：run 步驟加 `id: batch`（Quick 為對應 id），新步驟 `if: ${{ always() && (steps.batch.outcome == 'failure' || steps.batch.outcome == 'cancelled') }}`（§5-2）。前置步驟失敗而 run 被略過（`skipped`）時不上傳。使用者取消或 `cancel-in-progress` 也會觸發，且需在 5 分鐘內完成。
  - 名稱：`tests-full-${{ github.run_id }}-${{ github.run_attempt }}-failure-tmp-${{ matrix.batch }}`。**不可含 `-batch-`**：aggregate 以 `pattern: tests-full-<id>-<attempt>-batch-*` 下載全部 batch artifact（`test.yml:184-189`、`check-workflow.mjs:95`）。
  - 路徑：`…/tmp/**`，排除 `tmp/yakyujinsei-*/**`、`tmp/yakyujinsei-*.json`、`tmp/runner-contract-*/**`（已另行上傳）與 `tmp/playwright*/**`（browser profile 可能不可讀）。`retention-days: 14`、`compression-level: 1`、`if-no-files-found: ignore`、`continue-on-error: true`。
- **`scripts/check-workflow.mjs`**：新增斷言（兩個 job 都有新步驟、條件、名稱不符合 aggregate pattern、路徑與排除項），並做負向控制（名稱含 `-batch-`、移除條件時 FAIL）。
- **失敗路徑驗收**：在 (b) 或 (c) 的輸出目錄寫入內容已知的測試原件後再故意失敗。確認原入口仍為 FAIL；以該 run／attempt／batch 下載失敗專用 artifact，核對預期相對路徑、檔名及內容（逐位元組或 SHA-256），並確認它不被 aggregate 的一般分批下載規則選中。新步驟執行、job 結論或出現 artifact 名稱都不能單獨算通過；因無檔而略過、上傳失敗、無法下載、缺檔或內容不符時，證據保存驗收記為未通過，即使用了 `if-no-files-found: ignore` 或 `continue-on-error: true` 也一樣。故意失敗的 Full 與正常 Full 分開記錄；大型原件在 job 逾時／取消時能否完整保存，保留為未驗證。
- **正式原件**：失敗專用上傳只用於一般回歸測試的補充證據。正式驗收或發布指定的原始 S／RNG／Decision／Receipt、代表截圖等仍依 §2 走保留原件的流程，PASS 也不能省略。若變更預設輸出位置，需確認這些原件仍能從指定的保存管道取得。
- **文件**：`scripts/TESTING.md`（(c) 預設位置、失敗上傳規則）、本檔 §1-3／附錄、`BACKLOG.md`。
- 分類 R2（workflow＋測試基盤），不升版本。本機：`node scripts/check-workflow.mjs`、可在本機執行的 (c) 入口、Quick。**Full 實行が必要（GitHub 手動・未実行）**，另加 §5-1 的失敗路徑驗證。
- **本機驗證結果（2026-11-28，macOS＋Brave，非 CI）**：`node scripts/check-workflow.mjs` PASS。負向控制 7 種（名稱含 `-batch-`、只用 `failure()`、缺 `cancelled`、run 步驟無 id、缺 `playwright*` 排除、未排除既有證據、缺 `continue-on-error`）於副本上皆 exit 1／`ERR_ASSERTION`，未修改的副本 exit 0；名稱含 `-batch-` 由「只有 batch 證據可符合 aggregate pattern」斷言擋下。Quick 120 PASS／0 FAIL，其中 8 個 (c) 入口的 `summary.json` 寫在該次 `tmp/<name>/`；Full 專用的 `player-random-name-e2e` 以相同 TMPDIR 單獨執行 PASS，輸出於 `tmp/player-random-name/`。實際 CI 的失敗時上傳仍為 NOT_RUN。
- **GitHub 手動 Full（[Tests #324](https://github.com/tt-chin/yakyujinsei/actions/runs/46149315772)，`16e10beeb055172b65d560950452a73f72588ea3`）**：
  - attempt 1：`FAIL_OR_INCOMPLETE`，expected 152／acceptedPass 146（FAIL 2、BLOCKED 4）。原因不在本 PR：同日刪除已合併分支後，歷史基準 `ad8e77f`、`eddc464`、`ce5f732`、`4ba12c5` 無法從 origin 到達（manifest 55 個歷史 ref 中只有這 4 個），`fetch-depth: 0` 取不到。`design-tokens-09-e2e` 的 log 為 `git show ad8e77f:docs/index.html` 失敗；`ui-redesign-shell-e2e` 引用同一 ref，推定同因（未下載確認）。已推送 tag `fixture/ad8e77f`、`fixture/eddc464`、`fixture/ce5f732`、`fixture/4ba12c5`（使用者核准）使其可到達；防止刪除的 ruleset 需 code owner 設定。
  - attempt 1 的失敗 batch 3、4、5、8 各產生 `tests-full-46149315772-1-failure-tmp-<N>`（約 76 MB、46 MB、123 MB、0.6 MB），PASS batch 未產生；內容未下載檢查。Re-run all jobs 後 attempt 1 的 artifact 已無法取得（API 與網頁皆無），因此不能代替 §5-1 的失敗路徑驗證。
  - attempt 2（Re-run all jobs）：8 batch 與 aggregate 皆 success，`{"status":"PASS","expected":152,"acceptedPass":152,"issues":[]}`；`failure-tmp` artifact 0 個。
- **§5-1 失敗路徑驗證（[Tests #326](https://github.com/tt-chin/yakyujinsei/actions/runs/46155001491)，暫時分支 `tmp/d2-failure-path-probe` `7632421ef72739289f3cead701465999189bb72a`，驗證後刪除）**：只在 `design-tokens-03-e2e` 寫完全部輸出後加入故意失敗。
  - aggregate `{"status":"FAIL_OR_INCOMPLETE","expected":152,"acceptedPass":151}`，issues 只有 batch 5；FAIL 只有該入口（訊息為故意失敗），其餘 7 batch success。
  - 只產生 `tests-full-46155001491-1-failure-tmp-5`（20 檔、125 MB，`unzip -t` 通過）；PASS batch 無；aggregate 照常只彙整 8 個 batch 證據。
  - 內容：失敗入口的 `design-tokens-03-copy-control/summary.json`（未指定 `--shots` 時只寫此檔）；同 batch 的 (b) `full-power-pitching-yakyo-test-001/`（生涯 JSON 等 16 檔）與 (c) `ui-redesign-review/`（summary、PNG 4 張）。同 batch 一般證據中的 4 個 `yakyujinsei-*` 目錄未重複上傳。
  - 未確認：該次 tmp 是否有 `playwright*` profile（排除僅能推定）。故意失敗在 summary 寫入後才發生，summary 仍記 PASS。同 batch 中 PASS 入口的原件也會上傳，容量隨 batch 組成變動。
- **§5-1 原件一致性補驗（[Tests #328](https://github.com/tt-chin/yakyujinsei/actions/runs/46163602277)，探測提交 `7f7f643413e6afa69b8529077338b69da17b5bc0`）**：`design-tokens-03-e2e` 在寫完原件並記錄 SHA-256 後故意失敗；只有 batch 5 失敗並上傳 `tests-full-46163602277-1-failure-tmp-5`（artifact ID `15271320298`），其餘七批通過；aggregate 如預期為 `FAIL_OR_INCOMPLETE`（151／152，只有 batch 5）。下載後核對 `design-tokens-03-copy-control/summary.json`：10,409 bytes，SHA-256 `c7c0866fde26995d5204f313b94fc11809308439fde2db55a5dda4c1d325d960`，與同一次執行上傳前的日誌一致。**原件一致性驗收通過。** 這是故意失敗的探測，不取代 #324 的正常 Full；大型原件於 job 逾時／取消時的完整性仍未驗證。
- **行為變化**：PASS 的 Quick 不再上傳 (c) 入口的 `summary.json`（舊位置偶然符合 `test-results/*/summary.json`），依 §5-1 只在失敗／取消時上傳。

### 5-4. PR-2：runner 記錄 `tmpOutputs`（PR-1 之後）

- `scripts/test.mjs`：runner 依序執行入口（迴圈 `await execute(e,args)`），每個 Full batch 有獨立 tmp。於每個入口執行前後列出 `tempRoot` 第一層名稱，差集排序後記為該 result 的 `tmpOutputs`；重用結果（`reusedFrom`）不加。
- 不改 manifest、collector。實作前確認 `tests/test-runner.test.mjs`、`scripts/ci-full-batches.mjs` aggregate（:71-95 驗證 result 欄位）與 collector 對未知欄位的處理。
- **對照限制與回退**：第一層名稱差集只記錄新出現的名稱；寫入已存在的目錄或檔案不一定會被記錄。若 job 取消、runner 提前退出或結果重用，完整的 `summary.json` 或單一入口的對照也可能缺失。空陣列或缺少欄位不代表沒有原件。日後 collector 只有在對照已驗證完整、可追溯時才可縮小保存範圍；若對照缺失、未完成或內容不確定，維持現行保守保存（§2、§3-3），不得據此省略原件。
- `test-runner.test` 加 `tmpOutputs` 斷言與負向控制，至少覆蓋新增目錄與寫入既有目錄的差異，並確認缺少對照不會被當成已驗證沒有原件。
- 分類 R2（共通測試基盤），不升版本。本機：`test-runner.test`、`ci-full-batches.test`、`check-workflow`、Quick。**Full 實行が必要（GitHub 手動・未実行）**。
- collector 依 `tmpOutputs` 縮小 FAIL 時的必須範圍（§4-2 的 `FILE_LIMIT` 誤擋）是之後的步驟，不在本 PR。
- **PR-2 本機驗證（2026-11-29，macOS＋Brave，非 CI，基準 `dev` `0dab473`）**：`execute()` 於 spawn 前與 `close` 後列出 `tempRoot` 第一層名稱，差集排序後記為 `tmpOutputs`；重用結果刪除此欄位；新增 `--self-test-tmp-outputs`（兩個假入口）。`test-runner.test` 斷言新建名稱排序記錄、寫入已存在目錄記為 `[]`（並確認檔案確實寫入）、BLOCKED 與重用結果無此欄位。負向控制 4 個各以 `ERR_ASSERTION` 失敗：執行前列表為空、執行前列表改在 `close` 時取、重用時保留欄位、排序改為反序。拿掉 `.sort()` 在本機不失敗：APFS 的 `readdir` 本身依名稱排序（47 個名稱實測），此突變在 macOS 為等價突變，Linux 上未驗證。`ci-full-batches.test`、`local-full-batches.test`、`ci-evidence-collector.test`、`check-workflow` PASS；aggregate 與 collector 不檢查未知欄位。Quick 120 PASS／0 FAIL，120 入口皆有 `tmpOutputs`，19 個非空，均為該入口自己的輸出目錄。reviewer：無 high／medium，2 項 low（排序未被斷言、殘留程序可能使名稱記到後續入口）已修正。

### 5-5. PR-3：collector 依 runner 歸屬縮小失敗 run 的 tmp 必須範圍（2026-11-29，使用者核准）

- **目的**：§4-2 的 `FILE_LIMIT` 誤擋。現行只要 summary 有 FAIL／BLOCKED，`tmp/` 全部列為必須（`collect-ci-evidence.mjs` 原 :113），同 batch PASS 入口的大檔因此超過 64 MiB 上限。
- **為何不能只靠 `tmpOutputs`**：它不記錄寫入已存在目錄的檔案（§5-4）。失敗入口若寫進先前 PASS 入口建立的目錄，只看名稱會把失敗原件誤判為 PASS 輸出。
- **規則**：runner 另記每個實際執行入口的 `startedAtMs`／`endedAtMs`（epoch 毫秒；重用結果刪除）。collector 只有在明示 `--narrow-tmp`（API `narrowTmp:true`）時，對失敗 run 的 `tmp/` 檔案逐一判斷：第一層名稱屬於某 PASS 入口 E 的 `tmpOutputs`，**且**檔案 mtime 在 E 自己的執行時間內（`startedAtMs` 至 `endedAtMs − 100 ms`），**且** E 在第一個實際執行的非 PASS 入口開始之前開始，才只存索引（`attributedTo`=E、`reason: PASS_ENTRY_TMP_OUTPUT`）；其餘一律必須。失敗入口寫入 E 的目錄、之後的入口改寫 E 的檔案、mtime 因 kernel 時鐘略早於起點等情況，都落在必須保存的一側。FAIL／逾時入口結束後殘留的程序可能在之後的入口期間建立新名稱（runner 只在逾時時終止程序群組），所以第一個非 PASS 入口之後的 PASS 入口一律不縮小。結尾 100 ms 的邊界用來吸收 Linux 檔案時鐘（粗粒度，最多落後一個 tick）與 `Date.now()` 的差，避免下一個入口開頭寫進 E 目錄的檔案落回 E 的時間範圍。已宣告的必須原件與所有 `.log`／`summary.json` 不受影響。
- **退回保守**：下列任一情況，`tmpAttribution` 記為 `FALLBACK_ALL_TMP` 及原因，全部 `tmp/` 必須：沒有有效 summary（`NO_SUMMARY`）、有重用結果（`REUSED_RESULTS`）、實際執行的入口缺 `tmpOutputs` 或時間欄位或時間顛倒（`MISSING_ATTRIBUTION`）、名稱不是排序過的單一段安全路徑（`INVALID_TMP_OUTPUTS`）、同名稱屬於兩個入口（`DUPLICATE_TMP_OUTPUT`）、實際執行入口的時間範圍重疊或倒序（`OVERLAPPING_WINDOWS`，首尾相接允許）、`tmp/` 第一層有名稱不屬於任何入口（`UNATTRIBUTED_TMP_NAME`）。未加旗標為 `NOT_REQUESTED`（必須範圍的判斷與 PR-3 前相同；index 多了 `tmpAttribution` 欄位，所以位元組與 SHA-256 不同），沒有 FAIL／BLOCKED 的 run 為 `NOT_APPLICABLE_NO_FAILURE`。index 頂層記錄 `tmpAttribution`。
- **只在 CI 原始輸出目錄使用**：artifact zip 的 mtime 只精確到 2 秒，離線解壓的檔案可能落入相鄰 PASS 入口的時間範圍，所以預設不啟用。collector 接入 CI（含是否加 `--narrow-tmp`）是之後的步驟，本 PR 不改 workflow；collector 仍未接入，`ci-evidence-collector.test` 的 workflow 案例照舊確認。
- 分類 R2（共通測試基盤），不升版本；runner 有改動，比照 PR-2 跑一次 GitHub 手動 Full。依 BACKLOG 不為本項另跑 CI 失敗探測。
- **本機驗證（2026-11-29，macOS＋Brave，非 CI，基準 `ci/d2-runner-tmp-outputs` `8d52938`）**：`ci-evidence-collector.test` 66 PASS／0 FAIL（新增 17 案：預設行為不變仍為 `FILE_LIMIT`、名稱與時間一致時只存索引且失敗原件保留、同目錄的 `.log`／`summary.json`／已宣告原件仍必須、失敗入口寫入 PASS 目錄仍必須、mtime 在起點前／結尾邊界內／兩入口之間／終點後仍必須、FAIL 之後的 PASS 入口不縮小、BLOCKED 無 `command` 不影響、11 種退回含 `NO_SUMMARY` 與 `OVERLAPPING_WINDOWS`、無 FAIL 時不變、選項型別與 CLI 只接受無值旗標）。collector 負向控制 11 個中 10 個以斷言失敗：拿掉 mtime 條件、拿掉未歸屬檢查、拿掉重複檢查、拿掉重用檢查、不加旗標也縮小、拿掉「FAIL 之後不縮小」、拿掉重疊檢查、拿掉結尾邊界、縮小時刪除已必須的檔案、拿掉已必須檔案的保護；拿掉 PASS 條件不失敗，是等價突變（實際執行的非 PASS 入口開始時間必然不早於第一個非 PASS 入口，已被「FAIL 之前開始」排除），PASS 條件保留為第二道保護。runner 負向控制 2 個以 `ERR_ASSERTION` 失敗：重用時保留時間欄位、不記時間欄位。拿掉未歸屬檢查最初以 `TypeError` 失敗，`owner()` 改為找不到歸屬時回傳 `null`（必須保存）後改由斷言抓到。reviewer：2 項 medium（FAIL 入口殘留程序使失敗原件被歸給之後的 PASS 入口；`.log`／`summary.json`／已宣告原件的保護未被測試）與 2 項 low（時間範圍順序與交界時鐘；`NO_SUMMARY` 與 BLOCKED 路徑未測）已依使用者核准修正。真實 runner 輸出：`quick --only=board-menu-stacking-e2e --self-test-failure`（PASS 入口 2,086 ms 寫出 3 張 PNG，之後故意失敗）不加旗標時 3 張列為必須而被擋為 `UNREVIEWED_BINARY`（與 `FILE_LIMIT` 同類誤擋），加旗標後 3 張歸屬 `board-menu-stacking-e2e` 只存索引；`quick --only=choice-action.test --self-test-failure --self-test-tmp-outputs` 的假入口在故意失敗之後、執行約 20 ms（短於 100 ms 邊界），加旗標後仍全部必須。兩者在兩種模式都只有本機 summary 的 `PRIVATE_PATH`（`/Users/…`，CI 不適用）。`test-runner.test`、`ci-full-batches.test`、`local-full-batches.test`、`check-workflow` PASS；Quick 120 PASS／0 FAIL，120 入口都有時間範圍且依序不重疊。

### 5-6. PR-4：collector 接入 Full（2026-12-05，使用者核准）

- **範圍（使用者決定 Q1～Q4）**：只接 `.github/workflows/test.yml` 的 `full-batch`（Quick 不接）；每個 batch `always()` 執行；加 `--narrow-tmp`；不為本項專門製造失敗的 Full，CI 上的失敗路徑記為 NOT_RUN，等自然發生的失敗再補，本機以真實 runner 的 `--self-test-failure` 輸出代替。
- **步驟**：在「Save failed batch tmp outputs」之後新增兩步。
  - 「Collect bounded evidence」：`id: evidence`、`if: always()`、`continue-on-error: true`、`timeout-minutes: 10`，執行 `node scripts/collect-ci-evidence.mjs --input=test-results/ci-full/batch-${{ matrix.batch }} --output=test-results/ci-full/evidence-${{ matrix.batch }} --narrow-tmp`。collector 在 `EVIDENCE_BLOCKED` 時結束碼為 2，`continue-on-error` 讓它不影響 batch 與 Full 的判定；步驟逾時讓它不把 job 推到 120 分鐘上限（PR #165 分支的手動 Full run 47502390079，8 個 `full-batch` job 各 5.8～14.6 分鐘，2026-12-05 以 GitHub API `actions/runs/47502390079/jobs` 的開始／結束時間計算）。
  - 「Save bounded evidence」：同樣 `always()`、`continue-on-error`、10 分鐘，artifact 名稱 `tests-full-<run_id>-<attempt>-evidence-<batch>`（不含 `-batch-`，避開 full-aggregate 的下載 pattern），保留 14 天，`if-no-files-found: warn`。
- **輸出位置**：原計畫的 `test-results/ci-evidence/batch-N` 本機實跑以 `ENOENT` 失敗——collector 對輸出目錄的上層做 `realpath`（`collect-ci-evidence.mjs:116`），上層必須已存在。改為 `test-results/ci-full/evidence-N`：上層 `test-results/ci-full` 在 `Load Full plan` 後必定存在，且與輸入 `batch-N` 互不包含。
- **測試**：`scripts/check-workflow.mjs` 以 `deepEqual` 鎖定兩個步驟的完整物件與位置（失敗 tmp 上傳之後），collector 只出現在 `full-batch`。`tools/development-g9/ci-evidence-collector.test.mjs` 原本斷言「workflow 不可接入 collector」，改為「只接入一次，且為上述 `full-batch` 指令」（期待值變更，使用者核准），比對前正規化 CRLF。
- **已知限制**：
  - collector 遇到 symlink、socket 等非一般檔案會在寫出任何檔案前丟出 `UNSUPPORTED_FILESYSTEM_ENTRY`（`collect-ci-evidence.mjs:50`）。batch 的 `tmp/` 是 runner 的 TMPDIR，瀏覽器被強制結束時可能留下 `playwright*` profile 內的 `SingletonLock`／`SingletonSocket`，此時失敗的 batch 沒有 bundle，只剩 stderr 與上傳警告。依使用者決定（A），PR-4 不改 collector；日後若在 CI 發生，另案把非一般檔案改記為 index 的 problem（結果仍為 `EVIDENCE_BLOCKED`）。
  - collector 在寫出部分檔案後丟錯時，上傳的 `-evidence-N` 可能缺 `index.json` 或含未通過驗證的 index。**取用者必須先以 `--verify` 確認，才能信任該 artifact。**
- **本機驗證（2026-12-05，macOS＋Brave，非 CI，基準 dev `1e7d62d`）**：`check-workflow` PASS；collector 測試 66 PASS／0 FAIL。workflow 負向控制 11 個皆以 `ERR_ASSERTION` 失敗（拿掉 `continue-on-error`、拿掉任一步驟逾時、多加 `working-directory`／`env`、拿掉 `--narrow-tmp`、`if: failure()`、名稱落入 batch pattern、保留天數、刪除 collector、在 tests job 另接 collector）；collector 測試的負向控制 3 個（多一處引用、拿掉 `--narrow-tmp`、刪除 collector）以 detached commit 執行皆 FAIL，CRLF 版本為正向對照 PASS。真實 runner 輸出：`quick --only=syntax,ability-allocation.test`（PASS）的 `tmpAttribution` 為 `NOT_APPLICABLE_NO_FAILURE`；`quick --only=choice-action.test --self-test-failure --self-test-tmp-outputs` 為 `NARROWED`、故意失敗後寫出的 tmp 檔保留為必須。兩者唯一的 problem 為本機 summary 的 `PRIVATE_PATH`（`/Users/…`，CI 不適用）。Quick 134/134 PASS：`0649d6a`（步驟逾時與整物件鎖定加入之前）與 `df4a6b1`（加入之後）各一次。
- **CI 驗收（2026-12-05，GitHub 手動 Full [Tests #368](https://github.com/tt-chin/yakyujinsei/actions/runs/47510709251)，run 47510709251，`ci/d2-collector-wiring` `88d646550a010fd51fe910e6519c7e98103c06a1`）**：
  - Full：full-aggregate `{"status":"PASS","expected":166,"acceptedPass":166,"issues":[]}`。
  - 8 個 batch 的「Collect bounded evidence」「Save bounded evidence」皆 success，各 0～2 秒（同 batch 的「Run Full batch」387～849 秒）。8 個 `tests-full-47510709251-1-evidence-N` artifact 皆產生（42～80 KB）。
  - 下載後以 `collect-ci-evidence.mjs` 在本機（macOS）逐一 `--verify`、`--restore`：8 個皆 `DECLARED_EVIDENCE_COMPLETE`／integrity PASS、`RESTORED_DECLARED_EVIDENCE`，結束碼 0；必須檔案全數保留（batch 1～8：24／34／23／29／29／25／26／27），`problemCounts` 為空，未出現 `PRIVATE_PATH`、`FILE_LIMIT`、`UNREVIEWED_BINARY`、`EVIDENCE_BLOCKED`；`tmpAttribution` 皆為 `NOT_APPLICABLE_NO_FAILURE`。
  - 未驗證：本次 Full 全數通過，CI 上的失敗路徑（`NARROWED`、tmp 原件、非一般檔案時無 bundle）仍為 NOT_RUN，等自然發生的失敗時再確認（結果見 §5-7）。
- 分類 R2（共通測試基盤＋workflow），不升版本。

### 5-7. CI 失敗路徑實測（2026-12-12，自然發生的失敗，未改程式）

依 §5-6「等自然發生的失敗再補」，以兩次已失敗的手動 Full 的 artifact 離線驗證（下載到本機暫存區，macOS，以 `feat/layout-combo-batch3` 的 `scripts/collect-ci-evidence.mjs` 執行 `--verify`／`--restore`）。第二批 Full run 48803551120 的 attempt 1 也失敗，但 Re-run 後只剩 attempt 2 的 artifact，未納入。

| run（受測 SHA） | batch | 失敗入口 | 必須／保留 | `tmpAttribution` | problems | `--verify` | `--restore` |
|---|---|---|---|---|---|---|---|
| [48348998723](https://github.com/tt-chin/yakyujinsei/actions/runs/48348998723)（`c930f694`，2.8.0） | 2 | `information-dialog-e2e` | 179／81 | `NARROWED`，index-only 3 | `UNREVIEWED_BINARY` 84、`FILE_LIMIT` 14 | `EVIDENCE_BLOCKED`，integrity PASS，exit 2 | 拒絕（`EVIDENCE_BLOCKED`），exit 2 |
| 同上 | 4 | `ui-redesign-allocation-e2e` | 34／28 | `NARROWED`，index-only 221 | `UNREVIEWED_BINARY` 6 | 同上 | 同上 |
| 同上 | 8 | `share-image-intl-e2e` | 53／40 | `NARROWED`，index-only 30 | `UNREVIEWED_BINARY` 13 | 同上 | 同上 |
| [48910450062](https://github.com/tt-chin/yakyujinsei/actions/runs/48910450062)（`361ccec`，2.10.0） | 8 | `board-collapse-e2e` | 65／36 | `NARROWED`，index-only 3 | `UNREVIEWED_BINARY` 29 | 同上 | 同上 |
| 對照：48348998723 | 3（PASS） | — | 24／24 | `NOT_APPLICABLE_NO_FAILURE` | 無 | `DECLARED_EVIDENCE_COMPLETE`，exit 0 | `RESTORED_DECLARED_EVIDENCE`，24 檔，exit 0 |

- **環境與證據位置**：受測環境為 Linux、Node v24.15.0、Chromium 151.0.7922.34、Playwright 1.62.1。兩個受測 SHA 與驗證所用的 `scripts/collect-ci-evidence.mjs` 為同一 blob（`37fd09e`）。失敗 batch 的 `evidence-N`、`failure-tmp-N` 與 run 48348998723 的 `batch-2`、run 48910450062 的 `batch-8` 共 11 個 zip，SHA-256 皆與 GitHub API 的 `digest` 一致。artifact 保留至 2026-12-23（48348998723）、2026-12-26（48910450062），之後只剩本記錄與 GitHub 上的 log。CI log（job 150424338139、148464231823）顯示 collector `Process completed with exit code 2`，因 `continue-on-error` 步驟結論為 success，不影響 batch 判定（與 §5-6 設計一致）。
- **已確認**：collector 在 4 個失敗 batch 都執行完成（0.17～1.37 秒），`--narrow-tmp` 皆為 `NARROWED`，失敗前已 PASS 入口的 tmp 改為 index-only。4 個 bundle 的 185 個 GZIP payload 解壓後與 index 的 bytes／SHA-256 全數一致。同 batch 的 `failure-tmp-8`（兩個 run）所有檔案（19／20 檔）都在 index 中；bundle 與 `failure-tmp-8` 都有的 7 檔，SHA-256 全數一致。
- **阻擋原因**：`collectEvidence` 對必須檔只收 `.json／.log／.txt／.ndjson／.md`，PNG 必須列在 requirements 的 `reviewedBinaries`（`collect-ci-evidence.mjs:161`），workflow 沒有傳 requirements，所以必須範圍內的 PNG 一律 `UNREVIEWED_BINARY`；超過 64 MiB 的檔案為 `FILE_LIMIT`（:158）。任一 problem 即 `EVIDENCE_BLOCKED`，`restoreEvidence` 只還原 `DECLARED_EVIDENCE_COMPLETE`（:232），已保留的 JSON／log 也無法以工具還原。
- **必須範圍的來源**：縮小只排除「第一個失敗入口開始前、已 PASS 入口」的 tmp（:96）；失敗入口本身與其後入口的 tmp 都列為必須。上表 PNG 來自失敗入口本身（batch 2 的 `information-dialog-e2e`、batch 4 的 `ui-redesign-allocation-e2e`）與其後執行的入口（例：batch 8 的 `share-image-intl-e2e`、`board-collapse-e2e` 本身沒有 tmp 輸出，PNG 來自其後的 `ui-redesign-decision-e2e`，或 `replay-share-theme-e2e`、`ui-redesign-allocation-e2e`）。另有失敗前已 PASS 入口的少數檔案仍列為必須（batch 4 的 `full-power-pitching-fixtures`、`yakyujinsei-act-audit` 等 4 目錄共 6 檔），原因應是 mtime 不在該入口的時間窗內（未逐檔確認）。`FILE_LIMIT` 14 檔是 `international-personal-stats` 的生涯 JSON（含 state／rng），屬原件，只存在於 `failure-tmp-2`（約 148 MB，本次未下載，未確認）。
- **使用者決定（2026-12-12，對話中）**：A 案。失敗時的原件以 `failure-tmp-N` 與 `tests-full-<run>-<attempt>-batch-N` artifact 為準；bundle 的 `EVIDENCE_BLOCKED` 視為預期的 fail-closed（PNG 未審查、超過 64 MiB 不收入 bundle），collector 不改。
- **原件對照（2026-12-12）**：另下載同兩次 run 的 `failure-tmp-2`、`failure-tmp-4`（run 48348998723）與 `batch-2`、`batch-4`、`batch-8`（兩個 run），對 4 個 bundle 的每個必須檔，依 index 的路徑在原件 artifact 中尋找並比對 bytes 與 SHA-256：

| bundle | 必須 | 於 `failure-tmp-N` | 於 `batch-N` | 不一致／找不到 |
|---|---|---|---|---|
| run 48348998723 batch 2 | 179 | 98（含 `FILE_LIMIT` 14 檔，72.1～239.2 MiB） | 81 | 0／0 |
| run 48348998723 batch 4 | 34 | 8 | 26 | 0／0 |
| run 48348998723 batch 8 | 53 | 15 | 38 | 0／0 |
| run 48910450062 batch 8 | 65 | 17 | 48 | 0／0 |

  `UNREVIEWED_BINARY` 的 PNG 132 檔、`FILE_LIMIT` 14 檔全部包含在內。(b)／(c) 位置的原件在 `failure-tmp-N`，log、`summary.json` 與 (a) `yakyujinsei-*` 在 `batch-N`。
- **剩餘限制（接受）**：原件 artifact 只保留 14 天（`retention-days: 14`），原件逾期後無法再從該次 run 的 artifact 下載；Re-run 過的 run（例：第二批 run 48803551120），API 的 artifact 清單只列出最後一次 attempt，前一次失敗 attempt 的原件本次未能取得；tmp 內有非一般檔案時不產生 bundle（§5-6 已知限制）在 CI 上仍未發生；`--restore` 不適用於失敗 batch，取用失敗原件需直接下載上述 artifact。

## 附錄：入口 → 輸出位置 → 內容

只列會寫檔的自動入口。「CI」欄：是否符合現行上傳 glob。所有輸出皆為 write-only（不被測試讀回），例外已在 §1-1 註明。

| 位置 | 入口（輸出路徑，file:line） | 內容 | CI |
|---|---|---|---|
| (a) `tmp/yakyujinsei-*` | `draft-income-e2e`（`yakyujinsei-draft-income/…`，:30） | minimum／fixture JSON、`career-<seed>-{baseline,current}`（步驟含 state、rng）、summary | 是 |
| | `contract-salary-e2e`（`yakyujinsei-contract-salary/…`，:63） | per-case JSON、summary | 是 |
| | `bug-act-01-02-e2e`（`yakyujinsei-act-audit/…`，:28） | 各 seed／守位／寬度的 run JSON（含 final state）與 PNG、draft、summary | 是 |
| | `stage10-risk-e2e`、`stage6-ability-e2e`、`stage6-state-transaction-e2e`、`stage7-safety-e2e`（harness `yakyujinsei-stage*`） | per-case JSON（before／after state、RNG 計數）、summary | 是 |
| | `jersey-e2e`（`yakyujinsei-jersey-e2e-<Date.now()>`，:9） | PNG、summary | 是 |
| | `information-dialog-e2e`、`income-display-e2e`（:11） | PNG、summary | 是 |
| | `kbo-renewal-e2e`（:45） | `first-failure.json`（基準側 state）、PNG | 是 |
| | `display-preferences-e2e`（:76） | PNG；失敗時 `name-preservation-failure.json` | 是 |
| | `event-fix-e2e`、`event-system-e2e`、`event-history-e2e`、`event-category-badge-e2e`、`injury-risk-e2e`、`international-history-e2e`、`board-menu-stacking-e2e`、`trait-system-e2e`、`hof-first-ballot-e2e`、`replay-share-theme-e2e`、`championship-intl-e2e`、`global-contract-market-e2e`、`salary-history-e2e`、`npb-return-e2e` | PNG（分享圖等） | 是 |
| (b) `tmp/<name>` | `full-power-pitching-e2e`（`full-power-pitching[-part]`，:76） | 生涯 JSON（steps 含 before／after state、呼叫、年度）、per-case、summary、PNG | **否** |
| | `international-personal-stats-e2e`（:18） | 生涯 JSON {actions,state,rng,awards}、per-case、PNG、summary | **否** |
| | `smallschool-c-e2e`（:11） | 生涯 JSON {initial,steps,state,rng}、PNG、summary | **否** |
| | `trait-display-e2e`（:16） | 生涯 JSON（before／after state、rng）、PNG、summary | **否** |
| | `hof-retirement-policy-e2e`（:30） | `<seed>.json`、causality、approved-summary、PNG、summary | **否** |
| (c) `test-results/<name>`（PR-1 後為 `tmp/<name>`，失敗時上傳） | `american-service-e2e`、`ui-redesign-shell-e2e`、`ui-redesign-allocation-e2e`、`ui-redesign-decision-e2e`、`ui-redesign-review-e2e`、`season-summary-e2e`、`fa-market-presentation-e2e`、`player-random-name-e2e`、`design-tokens-03-e2e` | summary（cases／checks）、PNG | PR-1 前只有 summary（非 Full 分批，偶然符合 `test-results/*/summary.json`）；PR-1 後 PASS 時不上傳，失敗／取消時全部上傳（含 Full 分批） |

未確認：(c) 各 `summary.json` 的 cases 是否內嵌完整 S／RNG；`bug-act` run 物件、`draft-income` history、harness `awards`／`trace`／`final` 的完整鍵。若 B 要依賴這些檔，需先確認。
