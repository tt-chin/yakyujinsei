# UI-STAT-LAYOUT-01 第一批實作計畫（草案，2026-11-29）

對象：桌機左欄（C1）、手機「選手→能力・コンディション」最上方摘要（C1）、キャリア→年度別（桌機B表格／手機C2）。
依據：[提案](STAT_LAYOUT_PROPOSAL.md) §4、§5、§7、§8；[BACKLOG](../BACKLOG.md) §2.6。§1的關卡與§3的待決細節已由使用者確認（2026-12-05），依本計畫開始實作。

分類：R2純顯示變更（AGENTS §6.1表示例外：既有資料的唯讀分類・合算）。不改 `S`、存檔、RNG、事件順序，不動 `docs/src/engine/`。版本MINOR，依合併順序採番。第一批不需GitHub手動Full（BACKLOG完成條件只要求第二批），但受影響的Full專用入口在本機個別執行（§6）。

## 1. 開工前關卡

| # | 關卡 | 狀態 |
|---|---|---|
| G1 | 日文欄名母語校對（提案§8-9：正式實作前）。校對對象為§4欄名表。 | 決定(b)（使用者，2026-12-05）：先以共用欄名表實作，合併前校對。審查人為code owner（使用者，2026-12-05），校對表貼於PR #164留言；校對完成前不合併。 |
| G2 | 與COPY-02第2批的順序。 | 第2批各項只改`docs/src/engine/`，與本批UI檔案無重疊。但第2批分支的`67fc8bd`改了`design-tokens-06.test`與`award-identity-policy.test`，本批也須改這兩個測試，因此本批分支`feat/stat-layout-batch1`疊在`fix/copy-02-batch2-impl`（`67fc8bd`，PR #163未併）上建立（使用者決定，2026-12-05）。PR先以該分支為base，#163併dev後改為dev。#163於2026-12-05併入dev，同日dev已到2.5.1（遊玩指南），本批合併dev後版本依合併順序為2.6.0（使用者核准，2026-12-05）。 |
| G3 | PR #160（UI-DICE-ALLOC-01）合併。 | 已解除：PR #160／#161已併入dev，UI-DICE-ALLOC-01已結案（2026-12-04）。 |

## 2. 讀碼確認（2026-11-29，基準 dev `4dfc315`）

- **每季數值存在**：職業年度列 `S.log[]` 自 `4c44cc2`（2026-08-26）起即有 `st`（`professional-season.js:83`），含 `G PA AB H HR RBI SB BB W L SV HLD IP SO ER DEF`、`avg`、`era`、`WHIP`；交易年 `tm` 為「A→B」且 `st` 為合計。目前年度別只顯示預先組好的字串 `row.line`（`career-presenter.js` `career()`）。
- **列種類判別**：職業列 `st` 為物件；業餘列無 `st`（`amateur-career.js:84`、`:113`）；職業的復健全休年 `st` 為 `dummySt`、`line` 為「リハビリ年・シーズン全休」（`season-phases.js:28`）；`seasonFactor===0` 的全休年 `line` 為「怪我でシーズン全休」。
- **現所屬層級**：PRO階段的賽季以 `S.lv` 為鍵累加到 `statsByLevel`（`professional-season.js:65`），因此「現所屬層級通算」＝`statsByLevel[S.lv]`。CORP／IND（`S.lv`為`'CORP'`／`'IND'`）的賽季走`amateurSeason`，不累加`statsByLevel`，因此摘要只在`S.stage==='PRO'`時顯示，HS／U／CORP／IND不顯示（使用者決定，2026-12-05）；層級名稱沿用 `career-record.js` 的定義表（NPB一軍等）。該層級無成績時顯示「—」（§8-4）。
- **比率算式**：出塁率 `(H+BB)/PA`、長打率 `slgOf`（推估）、OPS已在 `career-presenter.js` 的 `statLine` 實作，本批重用，不另寫算式。
- **繪製位置**：
  - 側欄：`ui/desktop-overview.js` `initializeDesktopOverview`（身分區→能力→`#desktop-career`）；能力區由 `renderAbility` 產生，手機分頁共用同一函式。
  - 手機分頁：`ui/navigation.js:18` `selectPlayer` → `renderAbility`。
  - 年度別：`ui/player-detail.js` `renderCareer` 的年度別分支（4欄表 年度/年齢/所属/成績）；イベント折疊為 `ui/career-event-history.js` `appendYearEvents(tbody,history,at,columns)`，欄數可指定。

## 3. 細節決定（使用者核准建議案，2026-12-05）

| # | 事項 | 決定 |
|---|---|---|
| D1 | C1摘要的數字個數 | 採§4的6欄（投手：登板 勝敗 防御率 投球回 奪三振 WHIP；打者：打数 打率 本塁打 打点 盗塁 OPS）。§8-6「摘要合寫勝敗」以6欄為前提；POC 3-1在1280／390都放得下。 |
| D2 | 側欄是否加識別帶（P／背號／姓名／層級） | 不加。側欄上方已有姓名、位置、所属；§8只授權「加入成績摘要」。層級寫在通算列標籤（「NPB一軍通算」）。手機分頁同樣不加。 |
| D3 | 摘要位置 | 側欄：身分區與能力之間（提案§3-1）。手機：分頁最上方（§8-3）。 |
| D4 | 年度別的桌機／手機切換點 | 寬度≥1100px用B表格，以下用C2，與側欄的寬度門檻一致（不加側欄的高度條件）。以`matchMedia`判斷並在變化時重繪，不同時輸出兩套DOM。 |
| D5 | C2一列的展開方式（現行已有イベント折疊） | 每年度一個展開：摘要列＝年度｜球団・年齢｜3個關鍵數字；展開後先列該季全部成績，其下接該年イベント。不做兩層折疊。 |
| D6 | C2的3個關鍵數字 | 固定：投手「防御率・勝敗・奪三振」，打者「打率・本塁打・打点」。不採POC的「通算セーブ30以上改顯示セーブ」，理由同§6-11燈號：門檻是POC自訂。展開後可看到セーブ／ホールド。 |
| D7 | 推估值註記 | 長打率／OPS欄名不加記號，在表下（桌機）或展開區末（手機）加一行註「長打率・OPSは二塁打・三塁打を記録しないための推定値」。守備欄名本身已含「（推定）」。 |
| D8 | 特殊列 | 業餘列維持現行（年度・年齢・所属・成績字串；成績字串為2.3.5起經`formatAmateurResultLine`整形的顯示值）；全休年整列顯示現行`line`；打席／打數為0時比率顯示「—」；交易年照`tm`顯示「A→B」，數字為合計。 |

## 4. 共用欄名表（G1校對對象）

放在新模組 `docs/src/ui/stat-columns.js`，網頁與第二批的共有画像共用。

| 鍵 | 欄名 | 用途 |
|---|---|---|
| G（打者） | 試合 | 年度表 |
| G（投手） | 登板 | 年度表、摘要 |
| PA／AB／H／HR／RBI／SB／BB | 打席／打数／安打／本塁打／打点／盗塁／四球 | 年度表（摘要用打数・本塁打・打点・盗塁） |
| avg／obp／slg／ops | 打率／出塁率／長打率／OPS | 年度表（摘要用打率・OPS） |
| DEF | 守備貢献（推定） | 年度表 |
| W／L | 勝利／敗戦；摘要合寫「勝敗」（值為「8勝5敗」） | |
| SV／HLD／IP／SO／BB（投手） | セーブ／ホールド／投球回／奪三振／与四球 | 年度表（摘要用投球回・奪三振） |
| era／whip | 防御率／WHIP | 年度表、摘要 |
| 第一欄 | 年度・球団（年齢） | 年度表 |
| 摘要列標籤 | 「{年度}年 {球団}」／「{層級}通算」 | 摘要 |
| 推估註記 | 長打率・OPSは二塁打・三塁打を記録しないための推定値 | D7 |

## 5. 實作方式

- **新模組**（不改舊檔的既有邏輯，降低`award-identity-policy`等來源凍結測試的影響）：
  - `ui/stat-columns.js`：§4欄名表與格式化（重用`stat-format.js`的`fmtIP`／`slgOf`）。
  - `ui/stat-summary-view.js`：由state唯讀產生C1模型（最近職業年度列的`st`＋`statsByLevel[S.lv]`）並繪製。
  - `ui/yearly-stats-view.js`：年度別的B表格與C2列表。
- **既有檔案的最小改動**：`desktop-overview.js`（插入摘要區）、`navigation.js:18`（能力分頁前插入摘要）、`player-detail.js`年度別分支（改呼叫新view）、`career-presenter.js` `career()`的yearly列加唯讀的`st`參照（或由新view直接讀state，實作時擇一並說明）。
- **CSS**：新增`docs/styles/stat-layout.css`，只用現有主題token；「スコアボード」主題配色依§8-10(a)由該主題的token決定。
- 不新增存檔欄位，不改`S.log`內容，不改`row.line`字串。
- 實作與上述的差異（PR #164審查，2026-12-05）：C1模型改由`CareerPresenter.statSummary()`（`career-presenter.js`）唯讀產生，`stat-summary-view.js`只負責繪製；另把`levelLabel`／`LEVEL_DEFINITIONS`抽到`career-record.js`、`eventsList`抽到`career-event-history.js`共用。兩處抽出不改行為（`award-identity-policy`、`career-event-history.test`通過）。

## 6. 受影響測試與驗證

| 類別 | 入口 | 模式 |
|---|---|---|
| 版面尺寸／溢出 | `ui-redesign-shell-e2e`（`#desktop-player`、1280／390） | Quick |
| 側欄＋能力分頁內容 | `injury-risk-e2e` | Quick |
| 年度別＋イベント折疊 | `event-history-e2e`（4主題、1280／390） | Quick |
| 計算樣式比較 | `design-tokens-09-e2e`（`#desktop-player`、各分頁、`ui-yearly-table` fixture） | Full專用 |
| CSS計數 | `design-tokens-06.test`（字級／間距使用處） | Quick |
| 來源文字 | `ui-foundation.test`、`information-architecture.test`、`japanese-copy-contract-ui.test`、`award-identity-policy.test`（舊檔核准編輯清單） | Quick |
| presenter模型 | `career-presenter.test`（`yearly`列，比對歷史ref） | Quick |
| 讀`#player-content`／`#career-content`的Full專用E2E | `championship-intl-e2e`、`contract-salary-e2e`、`hof-first-ballot-e2e`、`income-display-e2e`、`jersey-e2e`、`trait-display-e2e`等 | Full專用 |
| 年度別職業列改顯示數值（D8核准） | `amateur-result-review-e2e`（`'プロ成績（能力点+99）'`斷言，fixture職業列有`st`） | Quick |
| 檢視模型快照 | `game-view-dom-e2e`＋`tests/support/dom-snapshot.mjs`：新增`player.statSummary`、`career.yearlyColumns`、`career.yearly[].stats`的projection（先與`S`驗證一致再delete，比照`incomeRows`／`events`／`international`；使用者已核准，2026-12-05） | Full專用 |
| 年度與背番號同一行 | `jersey-e2e`（`innerText`逐行找「年度＋背番号」）：`.ui-yearly-year`／`.ui-yearly-team`不可設為block | Full專用 |

- 新增E2E（新檔或併入`event-history-e2e`）：投手／打者固定seed；1280、390、320×標準／大きめ；4主題；全休年、交易年、業餘列、無現層級成績（「—」）、打數0；`matchMedia`跨1100px重繪；C2展開與イベント並存；鍵盤操作與`aria-expanded`；`S`與RNG狀態在開關分頁前後不變。
- 每項新斷言做負向控制（變異後須FAIL）。
- 本機：相關單元／E2E、上表Full專用入口個別執行、Quick。Preview以iPhone Safari確認390px與320px。

## 7. 未確認事項

- 已確認（2026-12-05，`tests/award-identity-policy.test.mjs:174-238`）：凍結對象為`287dd1a`時已存在的`docs/src/`檔案。`player-detail.js`只允許逐字核准的改動，年度別分支的改動須在`approvedIncomeEdits`新增核准項目（使用者已同意）；`navigation.js`只檢查不含award／Journal／Receipt／RNG呼叫，插入摘要不需改測試；`career-presenter.js`、`desktop-overview.js`在`287dd1a`後新增，不受此凍結。
- `design-tokens-06.test`：新CSS的字級／間距使用處依`67fc8bd`處理`bug-report.css`的方式，逐項嚴格斷言並從總數排除（使用者已同意）。
- `S.log`投手列的`p`（`S.dpos`）內容未確認，本批不使用。
- C2的長球團名換行（§8-5允許兩行）在320px的列高尚未實測。
- 既有CSS `ui-navigation.css` 的 `.ui-yearly-table td:last-child{white-space:normal;min-width:180px}` 會套到B表格最後的數值欄；`stat-layout.css` 須限定為 `.ui-yearly-line`。`tbody th`（第一欄）不在既有inherit規則內。
- 已知限制（使用者接受，2026-12-05）：寬度跨過1100px（含瀏覽器縮放）重繪時，已展開的`details`收起、焦點回到`body`。B表格的`details`是イベント列、C2是年度卡片，兩者無對應，不還原。
