# COPY-KBO-FUTURES-01 影響盤點與實作計畫（2026-12-19，已決定）

- 依據：[COPY-02 第4批提案](COPY_02_BATCH4_PROPOSAL.md) §10.5、§10.7-3（code owner 2026-12-12：另立項目）；BACKLOG COPY-KBO-FUTURES-01。
- 基準：dev `e9fa039`（2.17.0）。分支：`fix/kbo-futures-01`。
- 盤點方式：scout 讀碼（只讀）後，持久化與測試的關鍵位置由開發端以 grep／原始碼逐處確認。行號為 `e9fa039`。

## 1. 名稱的來源

KBO 二軍階級 `KBO2` 的顯示名「KBOフューチャース」有兩處各自定義：

- `docs/src/engine/league-catalog.js:23`：`levels.KBO2.n`。經 `LeagueCatalog`（`game.js:117-119` 的 `LV`）注入各 engine 模組；`teamDisplay(id,lv)`（`league-catalog.js:83`）對 KBO2 等階級回傳「〈球團名〉 〈階級名〉」，即 `S.teamName()`。
- `docs/src/ui/career-record.js:11`：`LEVEL_DEFINITIONS` 重複定義同一字串，供 `levelLabel()` 與 `careerRecordModel`（キャリア、引退の通算成績、成績表）使用。

沒有另外的 `levelName()`；`LG_N` 只有聯盟名，沒有階級名。

## 2. 會留在狀態與存檔的寫法（舊寫法會保留）

| 位置 | 寫入內容 |
|---|---|
| `professional-season.js:83` | `S.log` 的 `tm`＝`S.teamName()`，KBO2 球季為「〈球團〉 KBOフューチャース」 |
| `season-phases.js:28` | リハビリ年的 `S.log` `tm`（PRO 時同上） |
| `year-flow.js:63` | 年度分隔線「{年}・{歳}・`stageLabel()`」（`career-contract.js:251` 以 `LV[S.lv].n` 結尾），寫入 `#log` |
| `career-movement.js:129`、`:406` 等 | 降格通告、昇格通知卡片中的 `LV[..].n`，寫入 `#log` |

`#log` 的 HTML 經 `year-history.js` 擷取為年初存檔的 `yearHistory`（v3／v4）。因此 2.17.1 以前保存的年度保留舊寫法，之後新玩的年度為新寫法；不做存檔移轉（屬 R3，不採用）。選擇序列只記錄選項番號，不含名稱。

## 3. 只在顯示時讀取的位置（舊存檔也顯示新寫法）

`career-record.js` 的 `levelLabel()`／`careerRecordModel`（`career-presenter.js:27`、`retirement-stats-view.js`、`record-view.js`）、`defense-position-review.js:27`、`:69` 的「（{階級}基準）」、`career-policy.js:16` 的降格選項、`career-review.js:20` 的聯盟名後備（`game.js:168` `leagueName`）、選項按鈕文字（`career-movement.js`、`amateur-career.js`，暫時的 `#act` DOM）。

## 4. 比對與判定

- 沒有任何程式以「フューチャース」或階級顯示名作判定。以球團名開頭比對的 `game.js:168` `teamLeague`、`jersey-flow.js:14` 只比對空白前的球團名，不受影響。階級鍵（`KBO2`）的判定不受影響。
- `career-review.js:13` 比較相鄰兩年的 `tm` 字串。舊存檔在 KBO2 期間繼續遊玩時，同一球團的舊年度與新年度寫法不同，生涯回顧可能多一行「所属の変化」（只影響顯示）。依決定接受，不另寫正規化。
- 共有画像（`share-image.js:359`、`:371`）印出 `S.log` 的 `tm`，舊年度顯示舊寫法。

## 5. 會受影響的測試

- 逐字使用舊寫法：`tests/information-architecture.test.mjs:27`（league-catalog 原始碼）、`tests/stat-summary.test.mjs:21`、`:75`、`tests/ui-redesign-review-e2e.mjs:89`（引退通算列的標籤）。
- 與舊原始碼逐值比對：`tests/league-catalog.test.mjs` 以 `8b489b2` 的 `game.js` 比對 `levels` 與 `teamDisplay()`（KBO2）；需在舊側加入核准的置換。
- 依固定 seed 的狀態／DOM 比對：會到達 KBO2 的案例，`S.log.tm`、年度分隔線與昇降格卡片在現行側為新寫法。候選為 `kbo-renewal-e2e`（fixture 以「KBO二軍へ降格」到達 KBO2）、`contract-salary-e2e`（KBO2→KBO1 昇格）、`game-view-dom-e2e`、`display-preferences-e2e`、`season-summary-e2e` 等；實際到達與否於實作時實測，比照 COPY-02 以投影把新寫法對回舊寫法。

## 6. 決定（使用者，2026-12-19，對話中）

1. 更正為「KBOフューチャーズ」（兩處來源、`CURRENT_SPEC.md` 4 處）；CHANGELOG 的舊版記錄不改。
2. 接受舊存檔已保存的年度維持舊寫法，不做顯示時正規化。
3. 與 COPY-02 第4批 E1（PR #203）分開為另一個 PR；R2／PATCH，版本暫定 2.17.2（依併入順序採番）。

## 7. 實作步驟

1. `league-catalog.js:23`、`career-record.js:11` 改為「KBOフューチャーズ」；`CURRENT_SPEC.md` 4 處同步。
2. 測試：逐字期待值更新；`league-catalog.test` 於舊側置換 KBO2 名稱（exactly once）；固定 seed 比對實測到達後加入投影（新→舊，只對現行側）。
3. 升 PATCH：`config.js`、CHANGELOG、RELEASE_NOTES、`update-release-notes.mjs`、CURRENT_SPEC 標頭。
4. 驗證：相關單元、Quick、會到達 KBO2 的 Full 專用比對入口個別執行；PC／320／390px 確認キャリア成績表與引退通算的標籤；舊存檔（2.17.1 以前、KBO2 期間保存）讀入後的顯示（舊年度舊寫法、新年度新寫法、生涯回顧）。負向控制：移除投影或置換時比對須 FAIL。
5. reviewer → draft PR（→dev）→ GitHub 手動 Full → Preview。
