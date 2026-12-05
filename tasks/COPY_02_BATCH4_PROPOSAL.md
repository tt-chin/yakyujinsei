# COPY-02 第 4 批：依畫面分群與第一群對象（2026-12-05）

依 [COPY-02 範圍提案](COPY_02_SCOPE_PROPOSAL.md) §4 第 4 批（其餘文案依畫面分批，每批一個畫面群）。**本文件只定分群、順序與第一群的實際對象，未修改程式；改寫前後文案與手機畫面於對象確認後另行提出**（比照[第 1 批](COPY_02_BATCH1_PROPOSAL.md)）。

## 1. 基準與重新掃描

- 基準：`dev` `a3c613839f7f5accb01a5455a9e2d1d6ec3c7a08`（PR #168 合併後，VERSION 2.7.1）。行號以此為準。
- 以 `tools/copy-inventory/scan.mjs` 在該版本的乾淨 checkout 重掃，方法、稽核檔同[第 0 批盤點](../docs/reviews/COPY_02_INVENTORY_2026-11-28.md)（稽核檔 SHA-256 `eacc6f27…c62` 未變）。
- 全部 3,459 筆（NOT_COVERED 3,283／COVERED 84／HIDDEN 92；DISPLAY 2,871／JUDGMENT 345／UNKNOWN 222／COMPAT 21）。
- 套用第 0 批的範圍條件（NOT_COVERED，排除 `docs/src/data/*` 與 `league-catalog.js`）：**DISPLAY 1,351 筆**（第 0 批 `a56ea9c` 為 1,283 筆）。JUDGMENT／UNKNOWN／COMPAT 不列入改字（範圍提案 §8-2）。

## 2. 依畫面分群

模組依主要顯示畫面歸屬；一個模組只歸一群。DISPLAY 為改字候選母體，JUDGMENT 為同群中不可改的判定用字串（參考）。

| 群 | 畫面 | 模組 | 檔數 | DISPLAY | JUDGMENT |
|---|---|---|---|---|---|
| A | 戀愛／人際事件 | `engine/player-romance.js` | 1 | 99 | 29 |
| B | 業餘期 | `engine/amateur-career.js`、`engine/career-entry.js` | 2 | 69 | 1 |
| C | 球季進行（事件、傷病、守備位置、能力、配點、季末頒獎與結算、國際賽） | `engine/season-phases.js`、`season-events.js`、`professional-season.js`、`player-injury.js`、`defense-position-review.js`、`player-ability.js`、`season-awards.js`、`season-settlement.js`、`international-tournament.js`；`ui/allocation-presentation.js`、`injury-risk-view-model.js`、`event-result-view.js` | 12 | 266 | 47 |
| D | 移籍、契約、年俸 | `engine/career-movement.js`、`career-contract.js`、`jersey-flow.js`；`ui/salary-detail.js`、`fa-market-presentation.js`、`contract-labels.js`、`player-detail.js`、`income-summary.js`、`jersey-dialog.js` | 9 | 282 | 23 |
| E | 引退、回顧、共有画像 | `engine/career-retirement.js`；`ui/career-review.js`、`share-image.js`、`trait-result-card.js`、`retirement-stats-view.js`、`career-record.js` | 6 | 239 | 33 |
| F | 紀錄與年度表示 | `ui/stat-columns.js`、`season-summary.js`、`career-presenter.js`、`career-event-history.js`、`yearly-stats-view.js`、`desktop-overview.js`、`international-personal-stats.js`、`record-view.js`、`ability-view.js`、`condition-view-model.js`、`stat-summary-view.js`、`international-history.js` | 12 | 173 | 11 |
| G | 外殼與系統（標題、存檔、不具合報告、說明、設定、共有） | `docs/index.html`；`engine/game.js`、`browser-save-controller.js`、`browser-save-codec.js`、`year-flow.js`、`initial-state.js`、`career-traits.js`；`ui/bug-report.js`、`information-dialog.js`、`seed-share.js`、`preferences.js`、`browser-save-ui.js`、`game-view.js`、`decision-presentation.js`、`choice-prompt.js`、`theme-catalog.js`、`confirmation-dialog.js`、`event-category-badge.js` | 18 | 223 | 11 |
| 計 | | | 60 | **1,351** | 155 |

- F 群的 `ui/stat-columns.js`（DISPLAY 53）是 UI-STAT-LAYOUT-01 的共用欄名表，屬該項 G1 母語校對的對象（審查人 code owner；BACKLOG 記為結果待確認），建議自本項排除，避免重複審查。
- `S.log` 的 `line` 等存入狀態的字串，不屬純顯示變更，各群實作時依[第 2 批提案](COPY_02_BATCH2_PROPOSAL.md) §3 的原則排除。掃描的 usage 為啟發判定，DISPLAY 不等於已證明可安全改字（盤點 §1、§7）。

## 3. 順序

1. **A 群（戀愛事件）先行，作為試辦**（code owner 決定，§7）：單一模組、全為敘事卡片與選項，「あなた」與敬體混用集中，規模小，便於先建立母語審查的流程。
2. 其後建議依玩家接觸頻率處理 E（引退・共有画像）、D（移籍・契約）。C、B、G、F 的順序與各群的實際對象，於每批提出時再確認。

## 4. A 群的實際對象（`engine/player-romance.js`）

`a3c6138` 的 NOT_COVERED DISPLAY 共 99 筆。另有 `:157` 的 2 筆已在 COPY-01 稽核範圍內（COVERED），不重列。

### 4.1 列入（94 筆）

| 類別 | 筆數 | 位置 | 內容 |
|---|---|---|---|
| 卡片標題 | 24 | `:42`～`:165` 的 `card(…)` 第 2 參數 | 破局（2）／深夜のドライブ／正解／オールスターで公開いちゃつき／長年の交際／グラウンド外の話題／交際公表／一方的な交際宣言／つづく／新しい家族／深夜の密会／家族のもとへ／球場に来たパパ／結婚記念日／一面スキャンダル／どん底を越えて（2）／謝罪届かず（2）／離婚／結婚式／今はまだ／浮気発覚 |
| 卡片本文 | 30 | 同上，第 3 參數 | 交往、公開、求婚、結婚、外遇、離婚等事件敘述 |
| 選項的情境文 | 6 | `:48`、`:69`、`:91`、`:123`、`:136`、`:156`（`choose(…)` 第 1 參數） | 例：「食事会の帰り、${t}が『同じ方向だから車に乗せて』…」 |
| 選項文字 | 11 | `:49`～`:163` 的 `t` | 例：「車に乗せる（勝負に出る）」「今こそプロポーズする」 |
| 選項補足 | 9 | 同上的 `s` | 成功／失敗的效果說明 |
| 交往對象的職業 | 14 | `:10` `PARTNER_JOB` 的值（13）、`:11` 預設值「タレント」 | 例：「チアリーダー」；顯示於 `:68`、`:77` 的本文 |

掃描旗標（審閱提示，非判定）：「あなた」`:58`、`:68`、`:126`、`:142`、`:151`；敬體 `:151`「２度目の現行犯で捕まりました。…」、`:155`；非日文用字 7 筆（`:49`、`:68`、`:92`、`:103`×2、`:106`、`:118`），實作前逐一確認。

### 4.2 不列入

| 位置 | 筆數 | 理由 |
|---|---|---|
| `:9`～`:12` 交往對象姓名（`CHEER`、`PARTNER_JOB` 的鍵、`CHEER_SAFE`） | 26（JUDGMENT） | 遊戲內專名，並作為物件鍵；姓名也存入 `S.love.partner`、`S.love.exes[].name` |
| `:75`「隠し称号：女友達止まり」、`:118`、`:151`「隠し特性解放：クズ男」的卡片標題 | 3（JUDGMENT） | `ui/trait-result-card.js:15` 以 regex 判定（同第 1 批 #5）；本文仍列入 4.1 |
| `:120`、`:153` 的 `extra`（「全能力 −5」等） | 2 | 能力效果標記，與其他模組共用格式；特性名為已核准表示 |
| `:172`、`:174`、`:175` `loveGainTxt` 的回傳文字 | 3 | 能力加算的效果標記；`:174` 的「（…は潜在能力以上のため、ポイントを変換）」是 COPY-027 已核准文案 |

## 5. 改寫方針與審查

- 方針比照第 1 批：敘述用常體；去除「あなた」與翻譯腔；選項維持短句；HTML（`<b class="hl">` 等）與 `${…}` 置換、交往對象姓名、特性名不動。
- 母語審查人：**code owner**（§7）。開發端提出修改前後文案、出現位置與手機畫面，審查集中在需要改寫的文字（範圍提案 §8-4）。
- 下一步：另行提出 A 群的改寫前後對照（全 94 筆，標明維持原文者）與 390px 截圖，經 code owner 審查後才實作。

## 6. 實作時的分類與驗證（預告）

- R2／PATCH，版本依合併順序採番。只改顯示文字，不改狀態、判定、RNG。
- 已知相關測試（實作前逐一確認）：
  - `tests/salary-flow.test.mjs:16` 讀取 `player-romance.js` 原始碼，比對 `R(`／`chance(`／`pick(` 等 RNG 呼叫數；改寫後的文字不得含這些字樣。
  - 固定 seed 的歷史比對（`game-view-dom-e2e`、`display-preferences-e2e` 等）若到達戀愛事件卡，比照第 1、2 批在 `tests/support/copy-02-comparison.mjs` 加入第 4 批的新舊對照；是否到達於實作時實測。
- 年初存檔 v3 保存已完成年度的卡片，舊存檔讀取後仍顯示當時的文案（與第 1、2 批相同）。
- 驗證：相關單元、上述比對入口、Quick；卡片與選項在 320／390px 及大字級無截斷、重疊。Full 依實際影響判斷。

## 7. code owner 決定（2026-12-05，對話中）

1. **分群與第一群**：依 §2 分群；第 4 批第一群為 A 群（戀愛事件）。其餘群的順序與對象於各批提出時確認。
2. **母語審查人**：code owner。
3. 本文件屬 R0（只新增文件），不需執行測試；A 群改寫仍需依 §5 另行確認。
