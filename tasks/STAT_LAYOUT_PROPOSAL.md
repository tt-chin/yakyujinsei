# 成績表版面改版提案：MLB／CPBL 式欄位排列（2026-11-29）

**本文件只提出方案與 POC 截圖，未修改產品程式碼；經 code owner 決定後才另案實作。** 基準：`dev` `fcdbe9aa137060462ddf1ccb93a49deab38d4a88`（VERSION 2.3.2）。使用者已決定的方向（2026-11-29）：左側欄、キャリア→年度別、引退畫面、共有画像 4 處都改版，待決的是分批順序與各處採用的方案（§6，已由 code owner 決定，見 §8）；參考 MLB.com 與 CPBL 官網的**欄位排列與版面結構**，不使用其配色、標誌或字型；欄名採日文。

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

> 更正（2026-11-29）：第一版的 1280px 截圖被捲動容器（`#app`、`#view-host`、`#desktop-player`）裁切或拍錯位置，`pitcher-08` 也誤拍成現行版面；共有画像的改版圖只改了欄名，和現行看起來幾乎相同（第二次修正時「通算成績」仍只改欄名，已改為依層級列出）。以上已重拍或重做，檔名不變，舊版留在本 PR 第一個 commit（`661780a`）。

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

以 scratchpad 內修改過的 `share-image.js` 副本產生，套用方案 A／B 的表格規則：

- 「通算成績」：由「依聯盟」（`S.stats`，NPB 一列混合一軍／二軍／育成）改為「依層級」（`statsByLevel`，NPB一軍／NPB二軍／NPB育成／KBO一軍…各一列），與キャリア→通算成績的「カテゴリー別通算成績」同一分類；日文欄名、累計在前比率在後，比率欄（防御率／打率起）前加縱向分隔線；打者另加打数、四球。
- 「キャリア年表（プロ成績）」：日文欄名與新順序、比率欄分隔線；球団欄加寬，投手的球團名不再截斷（打者仍會截斷）。各層級通算只放在「通算成績」，年表不重複。
- 「国際大会通算」：日文欄名，比率移到最後。
- 圖片高度隨層級數增加（投手例 1517→1569 邏輯 px）。方案 C 的共有画像未做。

兩段的放大對照（投手）：

| 通算成績・国際大会 現行 | 改版 |
|---|---|
| ![](assets/stat-layout-poc/pitcher-share-crop-totals-before.png) | ![](assets/stat-layout-poc/pitcher-share-crop-totals-after.png) |

| キャリア年表（プロ成績） 現行 | 改版 |
|---|---|
| ![](assets/stat-layout-poc/pitcher-share-crop-yearly-before.png) | ![](assets/stat-layout-poc/pitcher-share-crop-yearly-after.png) |

整張：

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
6. 與 COPY-02 第 2 批的順序：[第 2 批提案](COPY_02_BATCH2_PROPOSAL.md) #9 把「キャリア年表 (キャリアの実績)」改為「キャリア年表（プロ成績）」，本提案的 POC 沿用現行標題。code owner 決定：實作時沿用 #158 的「キャリア年表（プロ成績）」，避免兩個實作 PR 各改一次（§8）。

## 6. 待 code owner 決定

> 0～11 與 C1′ 的採用範圍都已由 code owner 決定（2026-11-29，PR #159 留言），見 §8。

0. 採用哪個方向：§3 的 MLB／CPBL 表格式（方案 A／B）、§7 的轉播字卡式（方案 C），或混用（例：摘要列與手機年表用 C，桌機與共有画像的年度表用 A／B）。
1. 分批順序：4 處（左側欄、キャリア→年度別、引退畫面、共有画像）都改版，先後如何分批。
2. 層級切換：方案 A（a：新增 `lv`，R3）或方案 B（不分頁，R2）。
3. 手機摘要列位置：方案 A（選手→能力）或方案 B（ホーム）。
4. 摘要列的「通算」：現所屬層級通算（POC）、主要4リーグ一軍通算，或プロ通算。
5. 年齢：併入第一欄（POC）或保留獨立欄。
6. 欄名：「守備」（`DEF`）的名稱；「勝-敗」或分成「勝利」「敗戦」。
7. 長打率是推估值，是否需要註記。
8. 「通算成績」表是否補打数／四球；390px 數字斷行缺陷若本案不採用，是否另立項目。
9. 日文欄名的母語審查（COPY-02 審查人選未定）。
10. 配色：方案 C 在「スコアボード」主題下的配色要怎麼採用——(a) 維持主題機制，玩家選該主題時才是這個外觀；(b) 設為預設主題；(c) 字卡元件在所有主題下固定用這套深色配色（會偏離「顏色由主題 token 決定」的做法，需重新確認 4 種主題的對比）。
11. 故障リスク燈號（C1′）：要不要用燈號；用的話門檻怎麼訂（POC 的 15%／30% 是自訂值）。

## 7. 方案 C：轉播字卡式（2026-11-29 追加，使用者要求）

### 7-1 參考畫面

以瀏覽器播放兩台在 YouTube 公開的中職全場精華並截取畫面（只作參考，不收入本 repo）：[愛爾達 6/13 台鋼雄鷹 vs. 富邦悍將](https://www.youtube.com/watch?v=sDSQtzPcrQg)、[緯來 08/14 台鋼雄鷹 VS 中信兄弟](https://www.youtube.com/watch?v=5ZvFoR3N7XY)。只參考排列方式，不使用兩台的台標、配色、隊標。

| | 愛爾達 | 緯來 |
|---|---|---|
| 比分角標 | 右下，由上而下疊放：打者列「打序 姓名 打率」→ 投手列「P 姓名｜背號｜球數」→ 壘包菱形＋兩隊比分 | 右下，橫向三層：「P 投手名 NP:球數」→ 兩隊比分＋壘包＋「局數▲▼ B●● S● O●」→ 打者「打序 姓名 AVG」 |
| 其他 | 先發打序卡：每列「打序｜背號｜姓名｜守位｜投打」 | 左側九宮格好球帶（進壘點、球速），球速／轉速小標籤 |

共通語法：小塊疊放；每列只放「識別＋1～3 個關鍵數字」；數字大、標籤小；以色帶區分層次。

### 7-2 POC（標準主題與「スコアボード」主題）

顏色只用現有主題 token。關鍵數字：投手「防御率・勝敗・奪三振」（通算セーブ 30 以上的投手改為セーブ，整張卡統一），打者「打率・本塁打・打点」。

**C1 摘要列**（對應打者／投手字卡）：識別列「P／背號／姓名／層級」＋最近一季＋現所屬層級通算。

| 左側欄 標準 | 左側欄 スコアボード | 左側欄 打者 |
|---|---|---|
| ![](assets/stat-layout-poc/pitcher-c1-sidebar-standard-1280.png) | ![](assets/stat-layout-poc/pitcher-c1-sidebar-scoreboard-1280.png) | ![](assets/stat-layout-poc/batter-c1-sidebar-standard-1280.png) |

| 手機 選手→能力 標準 | 手機 スコアボード |
|---|---|
| ![](assets/stat-layout-poc/pitcher-c1-mobile-standard-390.png) | ![](assets/stat-layout-poc/pitcher-c1-mobile-scoreboard-390.png) |

**C1′ 整個左側欄改為字卡式**（2026-11-29 追加，在 code owner 決定之後；code owner 決定桌機左欄採 C1，C1′ 不在本批，留作後續提案，見 §8）：從現行側欄的 DOM 唯讀取值，不重新計算。
- 識別帶「P／背號／姓名／総合」，其下是所属、層級、位置・役割・特性。
- 成績摘要（C1，省略重複的識別帶）。
- 能力：每項一列，橫條顯示現在值，直線標記潛在值（刻度以能力上限 80 計）。
- コンディション：稼働率、故障リスク（燈號）、TJ ゲージ（短條）三格，其餘 5 項為小格。**燈號門檻（<15% 綠、<30% 黃、其餘紅）是 POC 自訂，現行規格沒有**（§6-11）。
- 所属・契約：契約、残り期間，以及年俸大數字。

| 標準 | スコアボード | 打者（標準） |
|---|---|---|
| ![](assets/stat-layout-poc/pitcher-c1-sidebar-full-standard-1280.png) | ![](assets/stat-layout-poc/pitcher-c1-sidebar-full-scoreboard-1280.png) | ![](assets/stat-layout-poc/batter-c1-sidebar-full-standard-1280.png) |

**C2 打序卡式年表**（引退畫面キャリア年表）：每季一列「年度｜背番号｜球団・層級・年齢｜3 個關鍵數字」，不必橫向捲動；點一列展開該季全部成績（POC 展開第一個 NPB一軍年度）；表尾為各層級通算列。背番号取自 `jerseyHistory`。

| 390 標準 | 390 スコアボード | 320 標準 | 390 打者 |
|---|---|---|---|
| ![](assets/stat-layout-poc/pitcher-c2-retire-lineup-standard-390.png) | ![](assets/stat-layout-poc/pitcher-c2-retire-lineup-scoreboard-390.png) | ![](assets/stat-layout-poc/pitcher-c2-retire-lineup-standard-320.png) | ![](assets/stat-layout-poc/batter-c2-retire-lineup-standard-390.png) |

**C2′ 寬螢幕版**（2026-11-29 追加，1280；**不採用**：code owner 決定桌機年表用方案 B，見 §8）：同樣的字卡列，每列直接顯示完整成績，不必展開；頂端一條欄名帶。1280 時引退卡片約 650px 寬，投手放得下 10 欄，打者為了放得下只排 11 欄（不含長打率、OPS），較長的球團名會以「…」截斷。

| 投手 標準 | 投手 スコアボード | 打者 標準 |
|---|---|---|
| ![](assets/stat-layout-poc/pitcher-c2-retire-lineup-wide-standard-1280.png) | ![](assets/stat-layout-poc/pitcher-c2-retire-lineup-wide-scoreboard-1280.png) | ![](assets/stat-layout-poc/batter-c2-retire-lineup-wide-standard-1280.png) |

**C3 大數字成績卡**（對應全螢幕成績字卡）：引退畫面回顧區開頭，主要4リーグ一軍通算的 6 個數字。

| 投手 標準 | 投手 スコアボード | 打者 標準 |
|---|---|---|
| ![](assets/stat-layout-poc/pitcher-c3-retire-bigcard-standard-390.png) | ![](assets/stat-layout-poc/pitcher-c3-retire-bigcard-scoreboard-390.png) | ![](assets/stat-layout-poc/batter-c3-retire-bigcard-standard-390.png) |

### 7-3 評估

- C 在手機上比表格易讀：C2 不需橫向捲動，320px 也能完整顯示。代價是一列只看到 3 個數字，其餘要展開；比較多年度的完整成績不如 A／B 方便。
- 390px 時較長的球團名（例「ロサンゼルス・エンジェルズ」）會以「…」截斷；實作時需決定改為兩行或縮寫。
- C2 每列的層級與 A 案相同，需要 §5-1 的層級資訊（POC 以腳本推得）。不加層級欄位時可省略層級小字，只顯示球団與年齢。
- C3 的「主要4リーグ一軍通算」沿用 2.3.1 共有画像的定義（NPB一軍／MLB／KBO一軍／台湾プロ野球一軍）；只在其他層級打球的生涯會沒有數字，需要替代顯示。
- 不建議把 `#board` 改成比分角標：`#board` 已有燈號 `#lp0-2` 與「スコアボード」主題，且是 sticky 頁首，加高會擠壓手機可視範圍並影響版面尺寸測試。
- 未做共有画像的 C 版：canvas 版面需大幅重排，建議方向決定後再做。
- C1′ 的能力列表目前由 `renderAbility` 產生，選手→能力分頁也共用。只改側欄需分開兩邊的樣式，或兩邊一起改。
- 影響測試與分類同 §5（只改顯示；年表的層級資訊仍是 R2／R3 的分界）；側欄另牽動 `ui-redesign-shell-e2e`（尺寸）、`design-tokens-09-e2e`（間距）、`design-tokens-06`（字級使用處計數）。

## 8. code owner 決定（2026-11-29，PR #159 留言）

採 **B＋C 混用：手機用轉播字卡，桌機與共有画像用表格**。第一階段只用現有資料做版面，不新增存檔欄位。

| 待決事項 | 決定 |
|---|---|
| 0. 版面方向 | 桌機左欄與手機摘要用 C1；手機的年度別與引退年表用 C2，展開看完整數據；桌機年表與共有画像用 B。C3 暫緩，避免與引退摘要重複。 |
| 1. 分批順序 | 4 處都做，分兩批：第一批桌機左欄、手機摘要、キャリア→年度別；第二批引退畫面、共有画像。 |
| 2. 層級 | 不新增 `lv`。年表不做層級分頁，C2 暫不顯示每年的層級小字。通算表用既有 `statsByLevel` 顯示已知層級；舊存檔若只有聯盟通算，標為聯盟通算，不能當成一軍成績。 |
| 3. 手機摘要位置 | 「選手→能力・コンディション」最上方，首頁與固定頁首維持現有高度。 |
| 4. 摘要的「通算」 | 現所屬層級通算並寫清楚層級（例「NPB一軍通算」）；升降級後該層級沒有成績時顯示「—」；「最近一季」另標年度和球団。 |
| 5. 年齢 | 併入年度與球団所在的第一欄；手機球団名過長時允許換兩行。 |
| 6. 欄名 | `DEF` 用「守備貢献（推定）」；摘要合寫「勝敗」，詳細表分成「勝利」「敗戦」。 |
| 7. 長打率與 OPS | 保留兩欄，並註明都是推估值（OPS 也使用推估的長打率）。 |
| 8. 打数、四球與斷行 | 通算表補上「打数」「四球」，並修正 390px 下單一數字被拆成兩行的問題。 |
| 9. 日文欄名 | 正式實作前做一次母語校對；網頁與共有画像共用欄名表。 |
| 10. 配色 | 採 (a)，保留現有主題機制：「スコアボード」主題使用示範配色，其他主題維持各自設定。 |
| 引退年表標題 | 沿用 #158 的「キャリア年表（プロ成績）」。 |

- 本 PR 只有提案文件與原型截圖，可合併到 `dev`，不需要 Quick 或 Full。正式實作涉及引退畫面與共有画像，屆時依提案執行 GitHub 手動 Full。
- 因此 C2′ 寬螢幕版不採用（桌機年表用 B），C3 暫緩。
- 追加決定（2026-11-29，PR #159 留言）：
  - 桌機左欄採 **C1**，只在現有側欄加入成績摘要。C1′ 的整欄字卡化會同時改到能力、健康、契約與年俸，超出本批成績表的範圍，留作後續提案。
  - §6-11：本批**不加**故障リスク燈號，保留現有的百分比。POC 的 15%／30% 只是示意門檻，本批不訂燈號門檻。
