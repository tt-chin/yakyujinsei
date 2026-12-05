# UI-STAT-LAYOUT-01 第二批實作計畫

- 狀態：E1～E9全部依建議核准（使用者，2026-12-05），**未實作**。開工條件：第一批合併到dev（G2）。
- 前提：第一批（PR #164，2.6.0）合併到dev後，從最新dev開分支。版本依合併順序採MINOR（若之前沒有其他升版先合併，預定為2.7.0）。
- 依據：[提案](STAT_LAYOUT_PROPOSAL.md) §2、§3-4～3-6、§5、§8；[第一批計畫](STAT_LAYOUT_BATCH1_PLAN.md)；BACKLOG UI-STAT-LAYOUT-01的完成條件。
- 範圍（§8-1、§8-8）：引退畫面（キャリア年表（プロ成績）、通算成績表）、共有画像，以及通算表補上打数／四球、修正390px時數字斷行。

## 1. 開工前關卡

| # | 關卡 | 狀態 |
|---|---|---|
| G1 | 日文欄名母語校對：網頁和共有画像共用同一張欄名表（§8-9）。第二批新增的欄名（見§4）也要校對。 | 審查人為code owner。校對表貼於PR #164留言，第32～36項為第二批預定欄名（E9已採行，2026-12-05）。 |
| G2 | 第一批合併到dev | PR #164審查中 |

## 2. 現況（讀碼結果，2026-12-05，`feat/stat-layout-batch1` @ 140b836）

- **引退畫面**：由`engine/career-retirement.js`的`endGame`（L158起）逐張以`card(cls,title,html)`輸出HTML字串，經`game.js:172`的`gameView.card`寫進`#log`。
  - `statTable(bucket)`（L63-84）依`S.stats[MLB|NPB|KBO|CPBL|MINOR]`輸出各聯盟通算表`table.fin`。欄名是英文縮寫：
    - 投手：Yrs G IP W L SV HLD SO BB ERA WHIP
    - 打者：Yrs G PA AVG OBP SLG OPS H HR RBI SB DEF
    - 打者沒有打数／四球欄。表格`width:100%`，沒有`nowrap`也沒有捲動外框，所以390px時數字會斷成兩行（§3-5）。
  - キャリア年表（プロ成績）（L200-229）的表頭是「年 年齢 チーム」加上英文縮寫，每列的數值在函式內就地計算，外層有`.career-table-scroll`。
  - 国際大会通算是`table.st`（L231-238），欄名中英混用。
- **endGame裡的RNG呼叫**：
  - `retireScene`：L136 `ri(2,6)`、L139 `R()`、L145 `R()`＋`ri(3,9)`
  - 第二の人生：L196 `R()`
  - ファン掲示板：L300 `R()`
  - 產生表格的程式碼（`statTable`、年表列、`intlTable`、`jerseyTable`）都沒有RNG呼叫。endGame也會寫入`S.hofInfo`、`S.legendLeague`和`S.traits.*`，這次不改這些寫入。
- **engine引用ui的前例**：`career-retirement.js`已經import `../ui/amateur-result-format.js`、`../ui/income-summary.js`、`../ui/seed-share.js`。
- **共有画像**（`ui/share-image.js`，canvas，邏輯寬度920）：
  - 通算表（L276-294）依`S.stats`各聯盟輸出（不含MINOR），用英文縮寫和固定像素欄寬。
  - 年度表（L327-376）用12px mono，欄寬放不下時逐字截斷。數值計算和endGame重複。
  - 高度先估算（L205-223）。
- **現有資料**：每季只記錄`G PA AB H HR RBI SB BB W L SV HLD IP SO ER AS DEF`（§2）。這次只重新排列既有欄位，不新增存檔欄位（§8-2，不加`lv`）。

## 3. 決定事項（E1～E9全部依建議核准，使用者，2026-12-05）

| # | 事項 | 建議 |
|---|---|---|
| E1 | 引退年表在手機用C2、桌機用B（§8-0）。引退畫面是一次性寫入的HTML字串，切換方式要選一種：(a) 寫出一個空容器，由UI模組掛載第一批的`yearly-stats-view`，以`matchMedia`切換並重繪；(b) 同時輸出表格和C2兩套DOM，用CSS media切換；(c) 一律輸出B表格，只加捲動外框。 | (a)。和第一批D4一致，不同時輸出兩套DOM，並沿用第一批已測過的檢視。但`#log`會被複製或保存（`captureGameView`重新clone、回顧畫面重讀），需要先確認掛載後的DOM是否能在這些路徑下保留。若不可行，退回(b)，並說明對DOM快照的影響。<br>**讀碼結果（2026-12-05）：可行。** 引退區塊永遠是year-history的最後一塊，`collapse()`不會序列化或清空它；`S.done`後存檔一律被拒（`browser-save-codec.js:73`），重新載入不會從字串重建引退畫面；`career-review`只clone「引退する」與「通算評価」卡。另需處理三件事：①`card()`不回傳元素，以`logTarget().lastElementChild`取得（前例`season-events.js:51`）；②第一批`yearly-stats-view`每個document只有一個watcher，第二個掛載點會把它搶走，キャリア分頁的年度別就不再跟著寬度切換。須改成能同時追蹤多個section（會修改第一批的模組）；③`ui-redesign-review-e2e`（Quick）與`game-view-dom-e2e`（Full）以outerHTML逐字比對舊基準，掛載內容依寬度不同，須加投影。 |
| E2 | 引退年表的C2卡片要不要接該年イベント | 不接。現行引退年表沒有イベント，§8也沒有要求。 |
| E3 | 通算成績表改依`statsByLevel`按層級列出（§8-2：「通算表用既有statsByLevel顯示已知層級」），還是維持`S.stats`按聯盟列出 | 依§8-2改按層級。只有聯盟通算的舊存檔，標為「{聯盟}通算」，不當成一軍成績。殿堂評價（tier）仍讀`S.stats`，不改。 |
| E4 | 通算表的欄位 | 用第一批的年度表欄位（打者補上打数／四球，§8-8），前面加「年数」欄。比率欄放在累計欄之後（同POC §3-6）。 |
| E5 | 390px斷行的修正方式 | 通算表和年表一樣，外層加`.career-table-scroll`，`th`／`td`設`nowrap`。必須保留`career-movement-policy`斷言的既有選擇器原文。 |
| E6 | 国際大会通算表是否改成日文欄名 | 改。共有画像的POC已改，網頁和画像共用同一張欄名表（§8-9）。維持`table.st`，因為`international-history-e2e`和DOM快照依賴這個class。 |
| E7 | 共有画像的範圍 | 依POC §3-6：通算表改按層級、改日文欄名、累計欄在前並在比率欄前加分隔線、打者補打数／四球；年度表改日文欄名和新欄序、加寬球団欄；高度隨層級數增加。不另做C版本。 |
| E8 | 數值計算的位置 | endGame和共有画像都改用`stat-columns.js`的`formatStat`，刪除兩處重複的就地計算，並把下列差異列為許可差異。<br>**讀碼結果（2026-12-05）**：①每季年表（引退畫面、共有画像）的ERA／WHIP（打者的打率也一樣）現在都從計數重算（`ER*9/IP`），`formatStat`則優先使用`st.era`／`st.WHIP`／`st.avg`的模擬值（也就是第一批年度別和賽季卡片顯示的值）。`st.ER`是由`st.era`四捨五入回推的，兩者可能不同（例：era=3.456、IP=100，現行顯示3.42，formatStat顯示3.46）。也就是說，目前同一年在年度別和引退年表可能顯示不同的ERA。改用formatStat後三處一致。通算表和国際大会表沒有存比率，結果相同。②分母為0時的符號：現行是ASCII「-」，formatStat是「—」（引退畫面和共有画像共6處）。③`formatStat`沒有`Yrs`／`yr`欄（會拋錯），須在`stat-columns.js`加`yr`計數欄（年数）。另外，国際大会的資料沒有`BB`，不可套用`whip`（現行也沒有顯示）。 |
| E9 | 新增欄名的校對 | 「年数」、国際大会表的日文欄名、層級通算列標籤，併入G1校對表一起校對。 |

### 3.1 實作中追加的決定（2026-12-05）

| # | 事項 | 決定 |
|---|---|---|
| F1 | 引退年表沿用第一批年度別檢視（E1）帶來的顯示差異 | 使用者同意：全休年改顯示該年成績文字（同D8），不再顯示整列0與「-」；球団欄改為年度別的「球団（年齢）」加背號標示，不再顯示打者守備位置。共有画像的年表則保留原本的「球団·位置」。 |
| F2 | 受傷年度的紅色粗體列 | 使用者選(b)：在共用的`yearly-stats-view`加`ui-yearly-injured`（依`S.log[].inj`），引退年表與キャリア→年度別都顯示；模型列新增`injured`欄位（`dom-snapshot.mjs`以`!!S.log[i].inj`驗證後移除）。 |
| F3 | 層級與聯盟的對應 | `ShareImage`沒有`LV`，為不改`game.js`，在`ui/retirement-stats-view.js`以靜態表`BUCKET_LEVELS`定義（只含MLB／NPB／KBO／CPBL／MINOR），由`retirement-stats-view.test`確認與`league-catalog`的`statBucket`一致。網頁與共有画像共用`leagueTotalRows()`。 |
| F4 | 共有画像表格的字級 | 使用者核准(a)：`drawStatTable`依實測文字寬度決定欄寬，放不下時從12／13px逐級縮小，最小9px。原本3處固定字級的mono字型改為4處可變字級；`design-tokens-07.test`將這4處另外核對，其餘17處維持原字級。 |
| F5 | 共有画像的高度估算 | 使用者選(a)：通算表高度維持舊式`(列數+1)*26`（表頭實際只畫24px，舊式會多估2px），因此層級列數相同時圖片高度與批次2之前相同。`design-tokens-03-e2e`改為只比較通算成績區段以外的文字與像素（相同／必須不同兩種斷言），表頭改以舊欄名對新欄名逐項核對。 |

### 3.2 實作進度（分支`feat/stat-layout-batch2`，本機，未push）

- 第0步 `fd29c50`、`6d62ea1`：計畫檔與BACKLOG。
- 第1步 `018330e`：`tests/stat-layout-retirement-e2e.mjs`（舊`career-retirement.js`@`1e7d62d`對新版的完整S／RNG比對；負向控制2個皆FAIL）。
- 第2步 `1665c4a`：`totalColumns`／`intlColumns`／`yr`欄，`yearly-stats-view`改為依slot追蹤；本機Quick 135 PASS。
- 第3步 `de8bb12`、`171b552`：`ui/retirement-stats-view.js`、引退畫面三處表格替換、受傷列（F2）。
- 第4步 `9b6638c`：共有画像改用共用欄名與層級列，比率欄前加分隔線。
- 第5步（Quick部分）`05f6cb0`：新增`tests/support/stat-layout-comparison.mjs`（`career-retirement.js`三處修改還原為1e7d62d原文供凍結比對；引退三種成績表在新舊兩側換成同一token），更新`ui-redesign-review-e2e`、`season-summary-e2e`、`design-tokens-03-e2e`／`-06`／`-07`、`career-movement-policy`，以及F5的`share-image.js`高度估算。本機Quick 136/136 PASS（reviewer修正前；修正後重跑相關3項PASS）。負向控制：改動表格以外的文字、頁尾位置、外框線寬，以及只有表格區段不同的圖，各自對應的測試都FAIL。国際大会表的投影pattern沒有fixture覆蓋。
- 第5步（Full專用，本機逐項直接執行，未經runner Full）`e10ce68`：`design-tokens-07-e2e`、`trait-display-e2e`、`home-year-history-e2e`、`hof-retirement-policy-e2e`未修改即PASS。`game-view-dom-e2e`：`dom-snapshot.mjs`在新舊兩側把引退年表／通算表換成註解，国際大会表保留`table.st`、只清空內容（国際大会出場履歴的契約需要它）；PASS（8 careers vs 4f39a73）。`replay-share-theme-e2e --ui-only`：共有画像裁切範圍改為排除核准的成績表區段（通算成績、プロ年表，各從標題頂端+8px起），其餘文字與像素須一致；国際大会標題依COPY-01對應，該路徑沒有fixture覆蓋；PASS（2個區段，裁切3060列）。`design-tokens-03-e2e`的區段起點也改為+8px。負向控制（聯盟行、国際大会標題、外框線寬）皆FAIL。Quick 136/136 PASS（`e10ce68`的最後修正之前；之後重跑相關4項PASS）。其餘Full專用入口未在本機執行，由GitHub手動Full確認。
- 第6步 `545499a`：升版2.7.0（`config.js`、CHANGELOG、RELEASE_NOTES與`docs/src/data/release-notes.js`、CURRENT_SPEC新增2.7.0一節並更新共有画像字級說明、BACKLOG第二批改為`IMPLEMENTED / PR_REVIEW`）。本機Quick 136/136 PASS（2.7.0）。分支已push，開[PR #165](https://github.com/tt-chin/yakyujinsei/pull/165)（dev ← `feat/stat-layout-batch2`，head `545499ab69d0299b39056a2a7c4204564f6d0976`）。
- GitHub手動Full第1次：run 47498465560（`70362fb`）167/168，唯一FAIL為Full專用的`display-preferences-e2e`：引退步驟的`#log`文字與main（`489430d`）只在核准的引退年表／通算表處不同。修正`b1934bb`：`dom-snapshot.mjs`的成績表token化抽成export的`tokenizeRetireTables`（經`GAME_VIEW_HOOK`注入），`display-preferences-e2e`在新舊兩側套用；本機同參數PASS、負向控制FAIL，reviewer無指摘。
- GitHub手動Full第2次：run 47502390079（`b1934bb49c945b9974d53ac97f2a0a922c720239`）PASS，`{"status":"PASS","expected":168,"acceptedPass":168}`。之後僅有文件變更，不影響測試。
- PR #165 code owner留言（2026-12-05）：共有画像的国際大会通算表仍為固定欄寬`rowIntl`，與CURRENT_SPEC:11／:836及CHANGELOG 2.7.0不一致，並要求補有國際大會成績的共有画像測試。使用者選A（與其他成績表一致）：国際大会表改用`drawStatTable`（`headStep`24／`rowStep`28，高度與後續區段不變）；reviewer指出`drawStatTable`的比率欄分隔線範圍在`textBaseline='top'`下偏上（從表頭上方1字高到最後一列上緣附近），使用者選(a)一併修正為表頭上緣至最後一列文字下緣（三張表共用）。新增`tests/share-image-intl-e2e.mjs`（Full／Audit；P／IF×一般／20位數×1280／390px，欄名欄序、數值、不重疊、邊界內、右對齊、9～13px與極端值縮小、分隔線位置與範圍，區段外文字與圖片尺寸與`5c5f281`一致）；`design-tokens-07.test`字型設定計數17→16、mono 4→3。本機：新測試8例PASS、負向控制6個皆FAIL；Quick 136/136 PASS；Full專用`design-tokens-07-e2e`、`replay-share-theme-e2e --ui-only`、`income-display-e2e`、`hof-first-ballot-e2e`個別PASS。最終SHA的GitHub手動Full未執行。
- 待辦：最終SHA的GitHub手動Full（使用者）、合併到dev（code owner審查）、Preview確認（PC與390／320px引退畫面、四主題共有画像）、G1日文欄名校對（PR #164留言第32～36項）。

## 4. 預定新增或變更的欄名（G1對象）

| 位置 | 現行 | 預定 |
|---|---|---|
| 通算表首欄 | 聯盟名（MLB等） | 層級名（NPB一軍等）或「{聯盟}通算」（舊存檔） |
| 通算表 | Yrs | 年数（新欄名，待校對） |
| 通算表、年表、画像 | G PA AVG … ERA WHIP | 第一批`stat-columns.js`的日文欄名 |
| 国際大会通算 | 出場 打席 打率 … ERA | 日文欄名；比率欄放最後 |

## 5. 實作方式

1. `ui/stat-columns.js`：加入`yr`（年数）計數欄，以及国際大会表用的欄位清單（不含`whip`）。`ui/yearly-stats-view.js`的watcher改成能同時追蹤多個section（E1②）。
2. 新增UI模組（例：`ui/retirement-stats-view.js`）：從`S`唯讀產生通算表和国際大会表的HTML字串，以及年表的掛載點。不寫入`S`，不呼叫`R`。
3. `career-retirement.js`：只把L63-84、L200-229、L231-238的表格產生部分，替換成呼叫上述模組。RNG呼叫的位置與順序、`card`的輸出順序都不變。
4. `share-image.js`：改用共用欄名表和`formatStat`，依E7重排；高度估算隨層級列數調整。
5. CSS：`stat-layout.css`補通算表的捲動外框和`nowrap`。

## 6. 受影響的測試（需事先核准的期待值變更）

- **Quick**：
  - `ui-redesign-review-e2e`：`career-retirement.js`相對ce5f732逐字凍結，需新增核准插入；並比較引退`#log` DOM，需加上投影。
  - `design-tokens-06.test`：career-retirement.js的inline style清單含年表的`${cS}`兩處；CSS字級使用數。
  - `award-identity-policy.test`：career-retirement.js的核准編輯清單。
  - `career-movement-policy`：`career-table-scroll`和`fin career-table`的原文斷言。
  - `design-tokens-03-e2e`：共有画像PNG須與9956ca3逐位元相同，需更新為核准後的基準。
  - `international-history-e2e`：`TABLE.st`。
  - `amateur-result-review-e2e`。
  - `verify-modularization`和`fixed-seed-v160.test`的原文斷言。
- **Full專用**：
  - `game-view-dom-e2e`與`dom-snapshot.mjs`（通算成績卡的投影）
  - `replay-share-theme-e2e`（画像像素比較）
  - `trait-display-e2e`（`fillText`文字）
  - `design-tokens-07-e2e`（字型token）
  - `hof-retirement-policy-e2e`、`smallschool-c-e2e`、`international-personal-stats-e2e`（S／RNG全生涯比較）
- 以上清單由讀碼（grep）整理，尚未逐一確認各測試的核准清單內容。開工時再逐檔確認。

## 7. 驗證（R2；接近RNG路徑，比照提案§5-5）

- 本機：相關單元測試和E2E、Quick；Full專用入口個別執行（不跑本機Full）。
- 以固定seed（投手、野手各至少一個，含引退時`S.age<25`和殿堂入選的情況）比對變更前後：endGame前後的`S`、RNG呼叫次數和順序一致。比較基準為合併第一批後的dev完整SHA。
- PC和390／320px的引退畫面，四個主題的共有画像。
- **GitHub手動Full**：BACKLOG完成條件要求（由使用者執行）。另需Preview確認。
