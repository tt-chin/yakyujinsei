# UX-TELEGRAPH-01 實作計畫（2026-12-18核准）

- 依據：[品質工程提案](GAME_QUALITY_PROPOSAL.md) §3 C；code owner決定（2026-12-13）：範圍限出路選擇與入団／拒否，先盤點再提計畫。
- 使用者決定（2026-12-18）：入団按鈕顯示契約條件（確定值）；ドラフト按鈕顯示指名確率（解析計算，不抽籤）；其他出路寫規則說明；不做表示設定開關。
- 基準：dev `417f511`（2.15.3）。分支：`feat/ux-telegraph-01`。

## 1. 盤點結果（只讀，2026-12-18）

出路handler不寫能力、故障率、TJ、出場機会；故障率公式（`engine/injury-risk-policy.js:10-24`）不含stage／level，提案POC的「故障リスク ↑」在現行規則不成立。

| 決策點 | 位置 | 按鈕顯示時已知 | 按下後才抽籤 |
|---|---|---|---|
| 高校卒業 | `engine/amateur-career.js:41-62` `pathChoiceHS` | `ovr()`、年齡 | 大学／隊伍（`pickRecord`）、指名結果、巡目、契約金 |
| 大学卒業 | `:63` `pathChoiceU4` | 同上 | 同上 |
| 社会人季末 | `:114` `seasonEndMovement`（`corpYears>=3`才有再挑戦） | 同上＋`corpYears` | 同上 |
| 独立季末 | `:114`（每年可再挑戦） | 同上 | 同上 |
| 指名漏れ／拒否後 | `:33` `draftFallback` | — | 去向隊伍 |
| 入団／拒否 | `:34-38` `runDraftRule` | 所屬、新人年俸、契約金／育成支度金（closure內已算好） | 無 |

- 指名分數 `ovr + max(0,22-age)×2 + ri(-4,4)`，≥37即被指名（37～41為育成）；按下到抽籤之間ovr、age不變（`:32-34`）。
- 社会人企業給与：季末`salaryFor('CORP',S.lastD)`，固定420万～900万（`career-contract.js:116-118`、`season-settlement.js:87`）。
- 独立年俸：`salaryCandidate`×守備位置倍率`DP_MULT` 0.92～1.15（`defense-position.js:18`），約170万～580万，不寫數字。
- 既有預告做法：option的`s`欄位，`renderChoices`畫成按鈕內`<small>`（`ui/game-view.js:102`、`.btn small{display:block}`）。

## 2. 顯示內容（日文草案）

| 按鈕 | 新增`s` | 性質 |
|---|---|---|
| `NPBドラフトへ`（高校／大学）、`NPBドラフトへ再挑戦`（社会人／独立） | `指名確率 ○%（育成指名を含む）` | 確定值（9個等機率值中≥37的比例，四捨五入整數） |
| `大学へ進学`（高校卒業、指名漏れ後） | `大学で4年間プレー｜卒業時に再びドラフトへ` | 規則 |
| `社会人野球へ`（各處）、`社会人野球を続ける` | `企業給与420万円〜900万円（能力次第）｜3年目終了後からドラフト再挑戦可`（続ける只顯示前半） | 規則 |
| `独立リーグへ`／`独立リーグへ移籍`、`独立リーグに残留` | `年俸は毎年の評価で決定｜毎年ドラフト再挑戦可`（残留只顯示前半） | 規則 |
| `指名を受けて入団` | `${LV[lv].n}契約｜契約金○○｜新人年俸○○`；育成為`NPB育成契約｜育成支度金290万円｜新人年俸300万円` | 確定值 |

- 文案照本表（使用者核准2026-12-18）。預告文字包在`<span data-telegraph>`內（見§5）。
- 不變：`指名を拒否する`、`米国プロ組織と契約する`的既有`s`；`現役を退く`、`野球をやめる`不加。
- 用語避開測試選擇regex：不含`NPBドラフト`、`入団`、`完了`、`次へ`、`契約を結`、`オファーを受ける`、`プロ志望`及引退語（`tests/support/fuzz.mjs:6`）。

## 3. 實作

- 新增純函式`draftOdds({overall,age})`（新模組`engine/draft-odds-policy.js`），不呼叫RNG、不寫`S`；`amateur-career.js`各選單加`s`。不改`renderChoices`、DOM順序、`S`、存檔、RNG。
- `choice-recorder.js`只記index（`c<index>`），QA-REPLAY序列不受影響。

## 4. 分級與版本

- R2：顯示追加；`runDraftRule`有RNG呼叫但不改其順序與次數，故做RNG前後比較（`rng-instrument`）。
- 版本：MINOR 2.16.0（新增資訊顯示；使用者核准2026-12-18）。

## 5. 測試影響（scout盤點＋抽查）

- Quick `tests/income-summary.test.mjs:30-34`：`runDraftRule`原文與2e69096逐字比對，入団按鈕加`s`需新增第4組核准替換（使用者核准2026-12-18）。
- Quick `salary-flow.test.mjs:148`：`amateur-career.js`的RNG文字計數`[1,9,0,0]`，新程式不得含`R(`／`ri(`等文字。
- Full 歷史生涯比對以按鈕完整`innerText`／`textContent`／`#act` outerHTML與舊SHA比較，會在第一個加了預告的選單出現差異（實作前全量掃描後更正，2026-12-19）：`draft-income-e2e`（Full路徑）、`kbo-renewal-e2e`（Full路徑）、`display-preferences-e2e`、`game-view-dom-e2e`、`hof-first-ballot-e2e`、`trait-display-e2e`、`international-personal-stats-e2e`、`full-power-pitching-e2e`（fixtures、yakyo-test-001、jp3-pitcher-02三入口）、`home-year-history-e2e`，共11入口。`salary-history`、`replay-share-theme`、`global-contract-market`、`trait-system`、`championship-intl`因manifest的`--ui-only`／`--quick`跳過生涯比對，其餘為同版比較或PRO fixture。只取第一行的`draft-income` fixture、`contract-salary-e2e`不受影響。
- **Full比對的處理方式：採A（使用者核准2026-12-18）**
  - A：預告文字包在`<span data-telegraph>`內，於`tests/support`新增共用投影，比對前雙邊移除含`[data-telegraph]`的`<small>`，各比對測試套用。只移除核准標記，不放寬其他比對。
  - B：各測試依文字regex剝除第二行；依賴文案，較脆弱。
- 投影接入點：`tests/support/allocation-comparison.mjs`（`action`／`choices`／`areaText`）、`tests/support/dom-snapshot.mjs`（`captureGameView`的`#act`）、`kbo-renewal-e2e`、`scripts/test-browser-save-routes.mjs`（`--year-history`）。`draft-signing-policy.test` Case F的vm `LV`補`NPB2`／`NPB_DEV`。
- 產品端不得為`AmateurCareer`新增建構子參數：`hof-retirement-policy-e2e`舊模式以舊game.js載入現行`amateur-career.js`。

## 6. 驗證

- 單元：`draftOdds`與以stub `ri`逐一執行實際`runDraftRule`的結果一致；邊界（0%、100%、育成帶）。
- RNG：固定seed投手／野手，顯示預告前後抽籤次數、順序、`rngState`與最終`S` digest一致（版本號暫改回比較）。
- E2E：各選單預告文字、PC／320／390px折行與重疊；Quick；受影響Full比對入口個別本機執行。
- Full實行需GitHub手動（AGENTS 6.2）。

## 7. 實作記錄（2026-12-19，分支`feat/ux-telegraph-01`，基準dev `417f511`）

- 版本2.15.3 → 2.16.0（MINOR）。社会人文案依使用者決定改為與其他金額一致的「420万円〜900万円」（原核准文案「420万〜900万」）；入団預告同樣以`fmtMoney`顯示「290万円」「300万円」。
- 新增`docs/src/engine/draft-odds-policy.js`、`tests/draft-odds-policy.test.mjs`、`tests/support/telegraph-projection.mjs`；`scripts/test-manifest.mjs`登記support檔。
- 本機驗證（macOS＋Brave 159，非CI）：
  - 單元：`draft-odds-policy`以ri(-4,4)的9個值逐一執行實際`runDraftRule`（4個年齡×overall 20～50）一致；選單顯示時0次抽籤；負向控制（門檻37→36、預告內插入`ri`）均FAIL。
  - Quick（2.15.3時）149 PASS／0 FAIL。
  - 受影響的11個Full比對入口個別執行全部exit 0（`draft-income`、`display-preferences`帶`--baseline=dfbf829`即origin/main）。負向控制：投影改為不處理時，`hof-first-ballot`、`home-year-history`、`kbo-renewal`、`trait-display`、`draft-income`、`game-view-dom`均在第一個預告選單FAIL。
  - RNG：`qa-replay-e2e`於HEAD與dev `417f511`（皆2.15.3）3案例的steps、rngCalls（1061／684／684）、rngState、最終S digest完全一致。
  - 畫面：1280／390／320px的高校卒業與入団選單無溢出，補足文字12px；320px時社会人與入団補足文字換行為2行。
  - Quick（2.16.0升版後）149 PASS／0 FAIL。
- reviewer（2026-12-19）：無中級以上問題。依使用者決定：
  - `draft-odds-policy.test`補實際執行`accept`（記錄`signTo`），以簽約後狀態重建預告文字並比對卡片；負向控制（`accept`的契約金+1万円）FAIL。另一負向控制（新人年俸+1万円）由產品端`INVALID_SIGNED_DRAFT_STATE`先擋下。
  - 已知限制：`withoutTelegraph`無自動單元測試（Node無真實`innerText`換行）；以上述6個真瀏覽器負向控制為證據，不另補。
- [PR #200](https://github.com/tt-chin/yakyujinsei/pull/200)→dev（2026-12-19）；畫面截圖見PR留言。
- Full：[Tests #433](https://github.com/tt-chin/yakyujinsei/actions/runs/50351596947)（`workflow_dispatch`，`d67c0537b58ab9e815129ef916d7a6b71af711aa`）PASS，`full-aggregate` `{"status":"PASS","expected":184,"acceptedPass":184}`。其後只改本計畫與BACKLOG（不影響測試），未重跑。
