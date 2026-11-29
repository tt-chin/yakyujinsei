# 成績表版面改版提案：MLB／CPBL 式欄位排列（2026-11-29）

**本文件只提出方案與 POC 截圖，未修改產品程式碼；經 code owner 決定後才另案實作。** 基準：`dev` `fcdbe9aa137060462ddf1ccb93a49deab38d4a88`（VERSION 2.3.2）。使用者已決定的方向（2026-11-29）：範圍為下表 4 處全部；參考 MLB.com 與 CPBL 官網的**欄位排列與版面結構**，不使用其配色、標誌或字型；欄名採日文。

## 1. 參考網站的版面（2026-11-29 以瀏覽器實際讀取）

| | MLB.com 球員頁 | CPBL 官網「個人成績表」 |
|---|---|---|
| 頁首 | 姓名＋背號，位置｜投打｜身高體重｜年齡；其下出生、出身校、初出場 | 定義清單：位置、投打習慣、身高/體重、生日、初出場、學歷、國籍、選秀順位 |
| 摘要列 | 「今季」「生涯」兩列對照。投手：G／W-L／ERA／IP／SO／WHIP；打者：AB／AVG／HR／RBI／SB／OPS | 無 |
| 年度表 | Season／Team／LG 後先列累計數，比率（AVG OBP SLG OPS／ERA WHIP）在後；表尾「MLB Career」合計列；Standard／Expanded 分頁 | 第一欄「年度＋球隊」疊成一格；累計數在前、比率在後；表尾 TOTAL；以下拉切換一軍例行賽／二軍／季後賽等；表格可橫向捲動並附提示文 |
| 其他 | Awards（獎項、年度、球隊、聯盟）、League Rankings | 個人獎項（年度、獎項）、歷年排名 |

兩者共通：**每列以年度＋球隊開頭、累計數在前比率在後、表尾合計列、層級或賽事別切換**。

## 2. 現行資料的限制（已讀碼確認）

- 每季成績只記錄 `G PA AB H HR RBI SB BB W L SV HLD IP SO ER AS DEF`（`docs/src/engine/season-stats.js:9`）。MLB／CPBL 表上的得点、二塁打、三塁打、盗塁死、先発、完投、被本塁打等**不存在**，本提案只重排現有欄位與現行已計算的比率，不新增模擬項目（新增屬 R3、影響 RNG，另案）。
- 長打率是推估值：沒有二、三塁打紀錄，`slgOf`（`docs/src/ui/stat-format.js:11`）以安打的 22%／3% 推算塁打數。改版後仍是推估，是否註記由 code owner 決定（§6-7）。
- `S.log` 的年度列只有 `y age tm p line inj st`（`docs/src/engine/professional-season.js:83`），**沒有層級欄位**。球團名有時帶層級字尾（例：「東京グランズ NPB二軍」），但 KBO 等不一定帶，不能可靠解析。CPBL 式的「依層級切換」需要另加層級資訊（§5-1）。
- POC 的層級是由截圖腳本在進行中比對 `statsByLevel` 各層級 `yr` 的增加推得；兩條生涯的推得結果與 `statsByLevel` 年數一致（投手 NPB一軍 6／NPB二軍 2／NPB育成 5／KBO一軍 11；全休年 2 列無層級）。這只是 POC 手段，不是實作方案。

## 3. POC 截圖

做法：以固定 seed 實際玩完生涯（`probe33-3` 投手、`probe33-5` 內野手，自動選擇第一個選項），在現行頁面上以唯讀方式把新版面注入同一個 DOM 位置，沿用現行 CSS 與主題 token（標準主題）後截圖。POC 腳本放在本機 scratchpad，未進版控；截圖在 [`assets/stat-layout-poc/`](assets/stat-layout-poc/)。截圖未經日文母語審查。

### 3-1 左側欄（≥1100×700）：MLB 式摘要列

在選手資訊與能力之間加「成績」面板：最近一季與「現所屬層級通算」兩列，6 欄。

| 現行 | 改版（投手） | 改版（打者） |
|---|---|---|
| ![](assets/stat-layout-poc/pitcher-01-sidebar-before-1280.png) | ![](assets/stat-layout-poc/pitcher-02-sidebar-after-1280.png) | ![](assets/stat-layout-poc/batter-02-sidebar-after-1280.png) |

### 3-2 手機（<1100px，無左側欄）：摘要列的位置

| 現行（選手→能力） | 方案 A：選手→能力 的最上方 | 方案 B：ホーム 最上方（可折疊） |
|---|---|---|
| ![](assets/stat-layout-poc/pitcher-03-mobile-player-before-390.png) | ![](assets/stat-layout-poc/pitcher-04-mobile-A-player-tab-390.png) | ![](assets/stat-layout-poc/pitcher-05-mobile-B-home-390.png) |

不建議放進 `#board`：它是 sticky 頁首，加高會壓縮手機的可視範圍。

### 3-3 キャリア→年度別

アマチュア列維持現行；プロ列改為新表，各年的「イベント」折疊列保留在該年之下。

| 現行（1280） | 改版（1280） | 改版（390） |
|---|---|---|
| ![](assets/stat-layout-poc/pitcher-06-career-yearly-before-1280.png) | ![](assets/stat-layout-poc/pitcher-07-career-yearly-after-1280.png) | ![](assets/stat-layout-poc/pitcher-08-career-yearly-after-390.png) |

### 3-4 引退畫面「キャリア年表」

第一欄固定（橫向捲動時不動），內含年度、年齢、球団；表尾為各層級通算列（取自 `statsByLevel`，與現行「カテゴリー別通算成績」同源）。

| 現行（390） | 方案 A：全年度 | 方案 A：NPB一軍 分頁 | 方案 B：無分頁 |
|---|---|---|---|
| ![](assets/stat-layout-poc/pitcher-09-retire-yearly-before-390.png) | ![](assets/stat-layout-poc/pitcher-10-retire-yearly-A-all-390.png) | ![](assets/stat-layout-poc/pitcher-11-retire-yearly-A-NPB1-390.png) | ![](assets/stat-layout-poc/pitcher-12-retire-yearly-B-390.png) |

| 方案 A 320px | 方案 A 1280（投手） | 方案 A 1280（打者） |
|---|---|---|
| ![](assets/stat-layout-poc/pitcher-10-retire-yearly-A-all-320.png) | ![](assets/stat-layout-poc/pitcher-10-retire-yearly-A-all-1280.png) | ![](assets/stat-layout-poc/batter-10-retire-yearly-A-all-1280.png) |

### 3-5 引退畫面「通算成績」（各聯盟表）

POC 只重排、改日文欄名並改為可橫向捲動；現行表沒有打数／四球欄，`S.stats` 有此資料，實作時可補（§5-4）。

| 現行（390，打者） | 改版（390，打者） |
|---|---|
| ![](assets/stat-layout-poc/batter-13-retire-totals-before-390.png) | ![](assets/stat-layout-poc/batter-14-retire-totals-after-390.png) |

**現行缺陷（附帶發現）**：390px 時打者「通算成績」表的數字被拆成兩行（例「5／9」「.32／6」），見左圖。改版的橫向捲動可一併解決；若本提案不採用，此缺陷應另立項目。

### 3-6 共有画像（canvas，邏輯寬 920px）

「通算成績」「キャリア年表（プロ成績）」兩段改為日文欄名與新順序，打者另加打数、四球（以 scratchpad 內修改過的 `share-image.js` 副本產生）。

| 現行（投手） | 改版（投手） | 改版（打者） |
|---|---|---|
| ![](assets/stat-layout-poc/pitcher-share-before.png) | ![](assets/stat-layout-poc/pitcher-share-after.png) | ![](assets/stat-layout-poc/batter-share-after.png) |

## 4. 欄位（日文，提案）

| 對象 | 欄位順序 |
|---|---|
| 打者 年度表 | 年度・球団（含年齢）｜試合 打席 打数 安打 本塁打 打点 盗塁 四球｜打率 出塁率 長打率 OPS｜守備 |
| 投手 年度表 | 年度・球団（含年齢）｜登板 勝利 敗戦 セーブ ホールド 投球回 奪三振 与四球｜防御率 WHIP |
| 打者 摘要列 | 打数 打率 本塁打 打点 盗塁 OPS |
| 投手 摘要列 | 登板 勝-敗 防御率 投球回 奪三振 WHIP |

- 比率欄以左側分隔線與粗體區分（CPBL／MLB 皆把比率集中在後段）。
- 「守備」對應現行 `DEF`（守備貢献值，帶正負號），名稱待決定（§6-6）。
- 現行年度表把年齢獨立成欄；POC 併入第一欄以節省手機寬度。

## 5. 實作時的影響（確認後）

1. **層級分頁（方案 A）需要每列的層級**，三種取得方式：
   - (a) 新的年度列加 `lv` 欄：改動存入狀態，屬 R3（狀態、存檔相容、固定 seed 比對）；舊存檔沒有 `lv` 時只顯示「全年度」。
   - (b) 從球團名字尾解析：不可靠（§2），不建議。
   - (c) 不做分頁＝方案 B：只用現有資料，屬 R2。
2. **引退畫面的 HTML 由 `endGame`（`docs/src/engine/career-retirement.js`）產生，同一函式也呼叫 RNG**（殿堂得票、第二の人生、ファン掲示板）。實作時將表格交給 UI 模組唯讀產生，`endGame` 的 RNG 呼叫與順序不動，並以 S／RNG 前後比對證明。
3. **受影響的測試**（實作前逐一確認）：
   - `ui-redesign-review-e2e`（Quick）：`career-retirement.js` 等相對 `ce5f732` 逐位元組凍結，並比對引退畫面 `#log` DOM；需比照 COPY 批次加入承認差分的投影。
   - `game-view-dom-e2e`、`display-preferences-e2e`（Full 專用）：`#log`／`#board` outerHTML 比對。
   - `ui-redesign-shell-e2e`（Quick）：`#desktop-player` 等版面尺寸；`design-tokens-09-e2e`（Full 專用）：`#desktop-player` 間距。
   - `design-tokens-06.test`（Quick）：CSS 字級使用處計數，新增 CSS 會改變計數。
   - `replay-share-theme-e2e`（Full 專用）、`design-tokens-03-e2e`（Quick）：共有画像像素比對，需承認的新基準。
   - `trait-display-e2e`（Full 專用）：引退畫面與共有画像的 fillText。
4. 「通算成績」表補打数／四球：`S.stats` 各聯盟合計有 `AB`、`BB`，可直接顯示。
5. 分類與版本：方案 B（不加狀態）為只改顯示的 R2，但引退畫面接近 RNG 路徑，需做 S／RNG 前後比對；方案 A(a) 為 R3。版本為 MINOR（畫面擴充），依合併順序採番。需要 GitHub 手動 Full。
6. 與 COPY-02 第 2 批的順序：[第 2 批提案](COPY_02_BATCH2_PROPOSAL.md) #9 把「キャリア年表 (キャリアの実績)」改為「キャリア年表（プロ成績）」，本提案的 POC 沿用現行標題；兩者同一處，需決定先後或合併。

## 6. 待 code owner 決定

1. 4 處（左側欄、キャリア→年度別、引退畫面、共有画像）是否都照 POC 方向改版，或分批。
2. 層級切換：方案 A（a：新增 `lv`，R3）或方案 B（不分頁，R2）。
3. 手機摘要列位置：方案 A（選手→能力）或方案 B（ホーム）。
4. 摘要列的「通算」：現所屬層級通算（POC）、主要4リーグ一軍通算，或プロ通算。
5. 年齢：併入第一欄（POC）或保留獨立欄。
6. 欄名：「守備」（`DEF`）的名稱；「勝-敗」或分成「勝利」「敗戦」。
7. 長打率是推估值，是否需要註記。
8. 「通算成績」表是否補打数／四球；390px 數字斷行缺陷若本案不採用，是否另立項目。
9. 日文欄名的母語審查（COPY-02 審查人選未定）。
