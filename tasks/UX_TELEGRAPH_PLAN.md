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
| `社会人野球へ`（各處）、`社会人野球を続ける` | `企業給与420万〜900万（能力次第）｜3年目終了後からドラフト再挑戦可`（続ける只顯示前半） | 規則 |
| `独立リーグへ`／`独立リーグへ移籍`、`独立リーグに残留` | `年俸は毎年の評価で決定｜毎年ドラフト再挑戦可`（残留只顯示前半） | 規則 |
| `指名を受けて入団` | `${LV[lv].n}契約｜契約金○○｜新人年俸○○`；育成為`NPB育成契約｜育成支度金290万｜新人年俸300万` | 確定值 |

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
- Full 歷史生涯比對以按鈕完整`innerText`／`#act` outerHTML與舊SHA比較，會在第一個加了預告的選單出現差異：確定受影響`draft-income-e2e`（Full路徑）、`kbo-renewal-e2e`、`salary-history-e2e`、`global-contract-market-e2e`、`game-view-dom-e2e`、`replay-share-theme-e2e`；可能受影響`npb-return-e2e`、`championship-intl-e2e`、`trait-system-e2e`、`trait-display-e2e`、`stage10-risk-e2e`、`event-system-e2e`、`smallschool-c-e2e`、`display-preferences-e2e`、`ui-redesign-*`。只取第一行的`draft-income` fixture、`contract-salary-e2e`不受影響。
- **Full比對的處理方式：採A（使用者核准2026-12-18）**
  - A：預告文字包在`<span data-telegraph>`內，於`tests/support`新增共用投影，比對前雙邊移除含`[data-telegraph]`的`<small>`，各比對測試套用。只移除核准標記，不放寬其他比對。
  - B：各測試依文字regex剝除第二行；依賴文案，較脆弱。
- 實作前再以scout完整掃描所有Full比對入口（本次盤點自述未涵蓋全部）。

## 6. 驗證

- 單元：`draftOdds`與以stub `ri`逐一執行實際`runDraftRule`的結果一致；邊界（0%、100%、育成帶）。
- RNG：固定seed投手／野手，顯示預告前後抽籤次數、順序、`rngState`與最終`S` digest一致（版本號暫改回比較）。
- E2E：各選單預告文字、PC／320／390px折行與重疊；Quick；受影響Full比對入口個別本機執行。
- Full實行需GitHub手動（AGENTS 6.2）。
