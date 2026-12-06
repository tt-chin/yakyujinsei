# 版面組合 POC：スコアボード頭部＋名鑑時間軸（供 code owner 參考，2026-12-06）

狀態：**待 code owner 決定（§7）**。本文件與截圖只改文件，未修改程式（R0），不授權實作。

## 1. 目的

[版面方向 POC](LAYOUT_DIRECTION_POC.md)（PR #174）的四種隱喻是靜態 mockup。使用者從五張 mockup 中挑出喜歡的部分（第一版改版示意タイトル、スポーツ新聞、選手名鑑、球場スコアボード、野球カード的上半部），希望採「組合版」：各區塊取不同方向的手法。

本 POC 把組合版寫成 CSS，注入現行遊戲實機截圖，確認在 4 個現行主題、手機與 PC、從入部到引退的實際內容上撐得住。對應 [版面方向 POC](LAYOUT_DIRECTION_POC.md) §7 的第 3 點（以實機注入 CSS 延伸 POC）與第 6 點（元件語法寫在共用 CSS、主題只換色）。

## 2. 方法

- 基準：dev `8c20a63`（2.7.2）。本機 Playwright（Brave）開啟遊戲，載入後設定 `<html data-layout="combo">` 並注入 [`combo.css`](layout-combo-poc/combo.css)；字體以 Google Fonts 載入 Dela Gothic One、DotGothic16。程式與 `docs/styles/` 未修改。
- 主題以 `<html data-theme>` 切換：`standard`、`night`、`classic`、`scoreboard`。
- 與[配色主題 POC](THEME_STYLE_POC.md) 相同的 seed `blitz-poc-01`、內野手、同一自動選擇規則（依序選配點列、「確定」、第一個可按按鈕）。4 個主題 × 2 種尺寸皆在 279 步到達引退，頁面錯誤與 Console error 皆 0。
- 第二版（PR #175 review 調整）：`combo.css` 末尾附加 review 的分頁與事件調整（原文照錄，見該段註解）。事件左欄的年份無法只靠 CSS 拿掉，截圖腳本在截圖前刪除期間文字開頭的「`NNNN年・`」模擬（需 DOM）。同條件重跑，`standard`、`night`、`classic`、`scoreboard`（手機）與 `standard`（PC）皆 279 步到達引退，頁面錯誤與 Console error 皆 0。
- 截圖：手機 390×844（2x）、PC 1280×800，JPEG 品質 80。本目錄收 25 張；組合版的ホーム、配點、引退、通算成績表與 PC 中期ホーム為第二版重拍，タイトル不受調整影響，沿用第一版；其餘畫面（中期ホーム、引退成績表的各主題版本等）只留在本機。

## 3. 組合內容

| 區塊 | 採用 | 做法 | 是否需要新資料／文案 |
|---|---|---|---|
| タイトル | 第一版改版示意タイトル | 深色帶＋Dela Gothic One 的 logo（「シミュレーター」為強調色）、版號用點陣字；輸入框實線；ポジション改為相連的分段控制，選中填色；主要按鈕實色；「表示設定」等改為底線文字連結 | 否 |
| ホーム頂部 | 球場スコアボード | 選手名用 Dela Gothic One、位置為強調色小標籤；年・歳與數值格用 DotGothic16；數值格改為記分板式（標籤在上、數字在下、細線分隔）；季節燈號三段全顯示（現行只顯示目前一段） | 否：燈號沿用「シーズン前／シーズン中／シーズン終了」全文，不縮寫 |
| 分頁 | スポーツ新聞 | 選中分頁為文字色＋3px 底線、不填色（第二版）；未選中無框。`night`、`scoreboard` 的底線用 `--amber`（`--primary` 在底色上只有 2.30／2.14:1） | 否 |
| 事件 | 選手名鑑 | 去除卡片盒子，左欄只顯示期間、右欄為見出し與本文，以細線分隔；拿掉 ◆，事件類別色改到期間文字（第二版）；含表格的事件（通算成績等）改為全寬 | 左欄去掉年份需改 DOM（`decision-presentation.js:238` 的 `${year}年・`），POC 以截圖腳本模擬；其餘沿用現行的期間、`h4` 見出し、本文三層 |
| 年度總結・引退總結 | 新聞的雙線分隔 | `career-review` 去盒子，上下雙線；引退標題用 Dela Gothic One | 否 |
| 骰子（配點） | 現行 | 維持現行的圓角點數骰子（使用者指定，2026-12-06），不改樣式 | 否 |
| 能力列（配點） | 選手名鑑 | 去盒子、細線分隔，進度條為實色直角 | 否 |
| 主要按鈕 | 共通 | 實色、無漸層、無陰影，圓角 4px | 否 |

- 顏色全部取自現行主題 token。另加深色帶用的 `--band-bg`／`--band-text`／`--band-dim`／`--band-accent`：淺色主題以 `--chalk` 加深，`night`、`scoreboard` 個別指定。
- 頁面背景改為單色 `--bg`，隱藏球場照片層（`stadium-background.css` 的 `body::before`、`#start::before`）。
- 未使用的 mockup 要素：讀音、事件月份、評價字母（RANK）、選手插畫、報頭、事件新見出し文案、英文標籤（INFORMATION）。

## 4. 截圖對照

### 4.1 現行 vs 組合（standard，手機）

| 畫面 | 現行 | 組合 |
|---|---|---|
| タイトル | ![](layout-combo-poc/sp-cur-standard-01-title.jpg) | ![](layout-combo-poc/sp-combo-standard-01-title.jpg) |
| ホーム（開始直後） | ![](layout-combo-poc/sp-cur-standard-02-home.jpg) | ![](layout-combo-poc/sp-combo-standard-02-home.jpg) |
| 配點 | ![](layout-combo-poc/sp-cur-standard-03-alloc.jpg) | ![](layout-combo-poc/sp-combo-standard-03-alloc.jpg) |
| 引退 | ![](layout-combo-poc/sp-cur-standard-06-end.jpg) | ![](layout-combo-poc/sp-combo-standard-06-end.jpg) |

引退後的通算成績表（全寬）：![](layout-combo-poc/sp-combo-standard-07-end-stats.jpg)

### 4.2 組合 × 4 主題（手機）

| 畫面 | `standard` | `night` | `classic` | `scoreboard` |
|---|---|---|---|---|
| タイトル | ![](layout-combo-poc/sp-combo-standard-01-title.jpg) | ![](layout-combo-poc/sp-combo-night-01-title.jpg) | ![](layout-combo-poc/sp-combo-classic-01-title.jpg) | ![](layout-combo-poc/sp-combo-scoreboard-01-title.jpg) |
| ホーム | ![](layout-combo-poc/sp-combo-standard-02-home.jpg) | ![](layout-combo-poc/sp-combo-night-02-home.jpg) | ![](layout-combo-poc/sp-combo-classic-02-home.jpg) | ![](layout-combo-poc/sp-combo-scoreboard-02-home.jpg) |
| 配點 | ![](layout-combo-poc/sp-combo-standard-03-alloc.jpg) | ![](layout-combo-poc/sp-combo-night-03-alloc.jpg) | ![](layout-combo-poc/sp-combo-classic-03-alloc.jpg) | ![](layout-combo-poc/sp-combo-scoreboard-03-alloc.jpg) |
| 引退 | ![](layout-combo-poc/sp-combo-standard-06-end.jpg) | ![](layout-combo-poc/sp-combo-night-06-end.jpg) | ![](layout-combo-poc/sp-combo-classic-06-end.jpg) | ![](layout-combo-poc/sp-combo-scoreboard-06-end.jpg) |

### 4.3 現行 vs 組合（standard，PC 1280×800）

| 畫面 | 現行 | 組合 |
|---|---|---|
| タイトル | ![](layout-combo-poc/pc-cur-standard-01-title.jpg) | ![](layout-combo-poc/pc-combo-standard-01-title.jpg) |
| 中期ホーム（2032年） | ![](layout-combo-poc/pc-cur-standard-04-mid.jpg) | ![](layout-combo-poc/pc-combo-standard-04-mid.jpg) |

## 5. 對比度（新增配色組合）

只計算本 POC 新增的 10 組前景／背景組合（WCAG 相對亮度），4 個主題皆達標：文字 ≥ 4.5:1，選中分頁底線（非文字）≥ 3:1。現行 37 組對比度規則未全部重算。

| 組合 | `standard` | `night` | `classic` | `scoreboard` |
|---|---|---|---|---|
| 見出し文字／深色帶 | 15.77 | 17.81 | 14.43 | 16.00 |
| 次要文字／深色帶 | 9.94 | 11.23 | 9.10 | 10.08 |
| 総合・年份（強調色）／深色帶 | 10.58 | 12.11 | 9.69 | 11.18 |
| 位置標籤文字／強調色底 | 10.58 | 12.11 | 9.69 | 11.18 |
| 選中分頁文字（`--ink`）／底色 | 15.82 | 16.99 | 12.47 | 14.41 |
| 選中分頁底線／底色（`standard`、`classic`：`--primary`；`night`、`scoreboard`：`--amber`） | 5.89 | 7.18 | 7.06 | 10.26 |
| 期間文字（類別色 `--amber`／`--bad`／`--good`／`--blue` 的最小值）／底色 | 5.10 | 7.18 | 5.42 | 6.78 |
| 內文／底色 | 15.82 | 16.99 | 12.47 | 14.41 |
| 次要文字（`--dim`）／底色 | 5.30 | 9.01 | 5.18 | 8.94 |
| 主要按鈕 | 6.18 | 8.22 | 8.31 | 7.72 |

## 6. 已知問題與未涵蓋範圍

- `night`、`scoreboard` 的深色帶與頁面底色明度接近，頂部與內容的分界較弱。
- 事件左欄只顯示期間（第二版）需改 DOM，做法待決：從 DOM 拿掉年份，或保留在 DOM、只在畫面上隱藏。`data-reader-period` 也是讀屏跳讀卡片時的期間資訊，拿掉年份後跳讀聽不到是哪一年。
- 期間文字的類別色：`standard` 的 `--amber`（#a71930）與 `--bad`（#c62828）都是紅色，gold 與 bad 事件不易區分（現行 ◆ 也相同）；`classic` 的 `--amber` 與 `--primary` 同色。
- card 內部巢狀的 `h4`（例：通算成績內的「背番号」）仍顯示 ◆；第二版只拿掉 `#log .card>h4` 的 ◆。
- 通算成績表（`sp-combo-standard-07-end-stats.jpg`）右端看似截斷，實測為 `.career-table-scroll` 內的橫向捲動（手機：`scrollWidth` 649 ＞ `clientWidth` 362、`overflow-x:auto`，頁面無橫向溢出），不是截斷；但畫面上沒有可捲動的提示。
- 第二版只去掉分頁填色，記分板帶高度未變。「2026年の開始時点をセーブしました」改 toast、「タイトルへ」移入 ☰ 選單需 DOM，留待正式計畫。
- DotGothic16 的「%」字形較特殊（`15%`）。
- 新增 2 種字體目前由 Google Fonts 載入，載入量與離線時的備援字體未評估；共有画像未使用新字體。
- 組合版的記分板帶在所有主題都出現，與現行主題 `scoreboard`（スコアボード）的差異變小。
- 未調整：PC 左側欄（選手資料、能力、コンディション，仍為原盒子樣式）、選手／キャリア分頁內容、出路選擇等對話框、共有画像、320px 寬。
- 正式實作時，元件規則會寫入共用 CSS，影響 `display-preferences`、`design-tokens-*`、`stat-layout` 等 CSS／DOM 相關測試，並需更新 `CURRENT_SPEC.md` 的字體與主題規定。

## 7. 待 code owner 決定

1. 是否以本組合版作為版面主軸；如需修改，請指出區塊與替代方向（例：「事件＝新聞」）。
2. 字體：logo、選手名、引退標題用 Dela Gothic One，數字用 DotGothic16，是否採用；或只採其一、改用其他字體（例：數字用 Oswald）。
3. 深色主題（`night`、`scoreboard`）的深色帶：維持現狀，或另設與底色區隔較大的色值。
4. 是否保留球場照片背景（本 POC 隱藏）。
5. 下一步：先把 §6 的未調整畫面（PC 左側欄、選手／キャリア分頁、對話框、共有画像）延伸做 POC（仍為 R0），或直接起草實作計畫（R2／MINOR）。
6. 與 [配色主題](THEME_STYLE_POC.md)（UI-THEME-STYLE-01，四套已決定採用）的實作順序：先版面後主題（主題的對比度只需在新版面上算一次），或主題先行。
7. ジャンル方向（§8）：是否採用其中一種作為整體方向；只取部分手法併入組合版（例：金色事件的集中線、RPG 的雙框視窗、便條紙的事件卡）；或不採用。若採用，與配色主題的關係：取代主題、作為第五個主題，或ジャンル × 主題各自獨立。
8. 使用者選擇的組合（§9）：是否以此為版面方向；此組合把分頁改回第一版的「選中填色」，與 review 第 1 點（只留底線）相反，事件卡也不再採用 review 第 4 點的時間軸左欄。

## 8. 追加：ジャンル方向（野球漫画風、掌機RPG風、スローライフ風）

使用者要求（2026-12-06）一併放入本 PR。三張 mockup 來自與 [版面方向 POC](LAYOUT_DIRECTION_POC.md) 相同的 claude.ai 設計 canvas（`Manga.dc.html`、`Rpg.dc.html`、`Cozy.dc.html`）。和 §1～§7 的隱喻（新聞、名鑑、記分板）不同，這三種借用的是「遊戲／作品類型的語法」。仍為 R0，不授權實作。

### 8.1 方法

- mockup：把 canvas 的 `.dc.html` 轉成靜態 HTML（骰子依原邏輯展開；RPG 的訊息固定為第一段、游標停在第一個指令，▼ 閃爍在截圖中靜止），以 Brave 在 390×844（2x）、Google Fonts 載入後截圖，JPEG 品質 80。mockup 的資料與文案（山本義男、総合 26、骰子 3 3 4 1 2 等）為示意。
- 實機：與 §2 相同的基準、seed `blitz-poc-01`、內野手、自動選擇規則。設定 `<html data-layout="manga|rpg|cozy">` 並注入 [`genre/manga.css`](layout-combo-poc/genre/manga.css)、[`genre/rpg.css`](layout-combo-poc/genre/rpg.css)、[`genre/cozy.css`](layout-combo-poc/genre/cozy.css)；字體另載入 Rampart One、Zen Maru Gothic（加上已在用的 Dela Gothic One、DotGothic16，皆為 SIL OFL）。程式與 `docs/styles/` 未修改，也不改 DOM 與文案（不做 §2 的年份刪除）。
- 只在 `standard` 主題、手機尺寸上拍攝；配色固定取自 mockup，不使用主題 token。三套都在 279 步到達引退，頁面錯誤與 Console error 皆 0，`scrollWidth` 等於視窗寬（無橫向溢出）。
- 金色事件截圖：引退後展開所有年度（只改顯示狀態，不影響遊戲狀態），捲到第一個「NPBドラフト」（本生涯的金色事件共 7 個）。
- 截圖放在 `layout-combo-poc/genre/`（mockup 3 張＋實機 12 張）。
- 更正：`3e83cc1` 的三張「引退」截圖（`sp-*-06-end.jpg`）誤拍到 2026 年的「今季の振り返り」，原因是截圖腳本先展開所有年度、再捲到第一個總結。已改為先拍引退、再展開年度，以同一 CSS 重拍替換。

### 8.2 截圖：mockup vs 實機（`standard`，手機）

| 畫面 | 野球漫画風 | 掌機RPG風 | スローライフ風 |
|---|---|---|---|
| mockup（canvas） | ![](layout-combo-poc/genre/mock-manga.jpg) | ![](layout-combo-poc/genre/mock-rpg.jpg) | ![](layout-combo-poc/genre/mock-cozy.jpg) |
| ホーム（開始直後） | ![](layout-combo-poc/genre/sp-manga-02-home.jpg) | ![](layout-combo-poc/genre/sp-rpg-02-home.jpg) | ![](layout-combo-poc/genre/sp-cozy-02-home.jpg) |
| 配點 | ![](layout-combo-poc/genre/sp-manga-03-alloc.jpg) | ![](layout-combo-poc/genre/sp-rpg-03-alloc.jpg) | ![](layout-combo-poc/genre/sp-cozy-03-alloc.jpg) |
| 金色事件（NPBドラフト） | ![](layout-combo-poc/genre/sp-manga-05-gold.jpg) | ![](layout-combo-poc/genre/sp-rpg-05-gold.jpg) | ![](layout-combo-poc/genre/sp-cozy-05-gold.jpg) |
| 引退 | ![](layout-combo-poc/genre/sp-manga-06-end.jpg) | ![](layout-combo-poc/genre/sp-rpg-06-end.jpg) | ![](layout-combo-poc/genre/sp-cozy-06-end.jpg) |

### 8.3 只改 CSS 做到的 vs 需要 DOM／新文案的

| 方向 | 實機已做到（CSS） | 做不到（需要 DOM、新文案或新素材） |
|---|---|---|
| 野球漫画風 | 黑白墨色；選手名、見出し、數值用 Dela Gothic One；総合格與事件卡為網點；事件卡改為粗框分格、內文放在白色框內；金色事件（現行 `.card.gold`）背景加集中線；年度標題用 Rampart One；主要按鈕為黑底加紅色偏移陰影；分頁為粗底線 | 擬聲字「ドンッ」、教練台詞的對話框、事件見出し改寫（「山本、入部！」）、事件卡內嵌骰子。「選手誕生」在現行不是金色事件，所以開局沒有集中線 |
| 掌機RPG風 | 全部文字用 DotGothic16；選手資訊、分頁、事件、選項區、能力列都改為雙框視窗；深藍底；能力條為分段綠條；目前分頁加 ▶ | 訊息框逐段顯示＋▼（要把事件改成分段訊息，點擊推進＝新互動）；指令選單的 ▶ 游標（現行按鈕文字已自帶 ▸，加上會重複，POC 已移除）；平假名標籤（こしょう、ねんぽう、せんしゅ）與「Lv」（皆為新文案）；故障リスク的血條（需要新元素）；事件月份（現行沒有這項資料） |
| スローライフ風 | Zen Maru Gothic；米色斜紋底；総合改為圓形徽章、其餘數值改為膠囊；分頁為膠囊軌道；事件為橫線便條紙加膠帶、交錯傾斜；按鈕為膠囊加厚底陰影 | 監督頭像與台詞、季節花朵圖示、「おしらせ」標籤、口語化的事件文案（「どんな毎日になるかな」） |

三者的 mockup 都有「誰在說話」的元素（教練、訊息框、監督），這部分只靠 CSS 做不出來。要做到 mockup 的感覺，需要另外決定是否新增台詞文案（新增日文文案屬 AGENTS.md 第 4 章的範圍）。

### 8.4 對比度

| 方向 | 配對 | 對比 |
|---|---|---|
| 野球漫画風 | 本文 `#111111`／`#FFFFFF` | 18.88 |
| | 未選中分頁 `#555555`／`#FFFFFF` | 7.46 |
| | 期間（紅）`#C8102E`／`#FFFFFF` | 5.88 |
| | 期間（綠）`#1E7A4C`／`#FFFFFF` | 5.33 |
| 掌機RPG風 | 本文 `#1B1E33`／`#FBF7EA` | 15.31 |
| | 次要文字 `#4A4E6A`／`#FBF7EA` | 7.57 |
| | 年度標題 `#FBF7EA`／`#232847` | 13.37 |
| スローライフ風 | 本文 `#4A3B2A`／`#F4ECD6` | 9.14 |
| | 次要文字 `#6E5B44`／`#F4ECD6` | 5.49 |
| | 未選中分頁 `#5E4C37`／`#E3D6B4` | 5.67 |
| | 主要按鈕 `#FFFFFF`／`#2F7A3A` | 5.30 |

文字配對皆 ≥4.5:1。RPG 視窗外框 `#1B1E33` 在深藍底 `#232847` 上只有 1.15:1，但視窗邊緣由米色底（13.37:1）界定，不影響辨識。

### 8.5 已知問題與未涵蓋範圍

- 配色固定，未對應 4 個主題。現行主題的 `--dim` 等 token 仍出現在未覆寫處，例如：
  - 配點列的次要文字、「配分方法」連結為 `standard` 的紅褐色；
  - 骰子維持現行樣式；
  - 「年俸の内訳を見る」等按鈕仍是現行樣式。

  採用時需要決定與主題的關係（§7 第 7 點）。
- 金色事件的特殊樣式只有漫畫風做了；RPG、スローライフ的金色事件與一般事件相同。
- RPG 的長文（引退總結、年度總結）全部是點陣字，閱讀負擔待評估。
- スローライフ的事件卡傾斜 ±0.6～0.8°；網點、集中線、斜紋都是 CSS 漸層，未量測長日誌的捲動效能。
- 未拍 PC、タイトル、選手／キャリア分頁與對話框（截圖腳本有拍タイトル、中期ホーム、通算成績表，只留在本機）。

### 8.6 追加：スローライフ風（マジカル配色）

使用者要求（2026-12-06）以魔法少女動畫風的粉彩色重製スローライフ風。形狀不變（便條紙＋膠帶、膠囊、圓形総合徽章、膠囊按鈕），只換顏色；色值取自[配色主題 POC](THEME_STYLE_POC.md) 的 `magical`（該 POC 的 CSS 未提交，本次由其截圖取色）。與該 POC 相同，只借用此類動畫共通的視覺語言，不使用任何作品名稱、角色、標誌、插圖或台詞；✦ 為文字字元與自繪 SVG。

- mockup：把 `mock-cozy` 的色值替換（米色→粉紅・薰衣草・淡藍漸層，咖啡→深紫 `#4A1F5C`，綠色按鈕→洋紅 `#C2185B`→紫 `#8E3CC8` 漸層），日期旁加一顆自繪星形。
- 實機：[`genre/cozy-magical.css`](layout-combo-poc/genre/cozy-magical.css)＝`cozy.css` 換色，加上能力條（紫→洋紅）、年度標題前的 ✦；並在 `data-layout="cozy"` 下把主題基本色（`--bg`、`--panel`、`--panel2`、`--edge`、`--chalk`、`--dim`、`--amber`、`--clay`、`--primary`、`--control-edge`、`--focus-ring`）與 `--dice-six`、`--dice-stitch` 換成マジカル色，讓配點標題、「配分方法」、骰子、事件本文強調一併統一（`--good`、`--bad`、`--blue`、`--gold` 未改）。同 §8.1 條件 279 步到達引退，頁面錯誤與 Console error 皆 0，無橫向溢出。

| 畫面 | 原色 | マジカル配色 |
|---|---|---|
| mockup（canvas） | ![](layout-combo-poc/genre/mock-cozy.jpg) | ![](layout-combo-poc/genre/mock-cozy-magical.jpg) |
| ホーム（開始直後） | ![](layout-combo-poc/genre/sp-cozy-02-home.jpg) | ![](layout-combo-poc/genre/sp-cozy-magical-02-home.jpg) |
| 配點 | ![](layout-combo-poc/genre/sp-cozy-03-alloc.jpg) | ![](layout-combo-poc/genre/sp-cozy-magical-03-alloc.jpg) |
| 金色事件（NPBドラフト） | ![](layout-combo-poc/genre/sp-cozy-05-gold.jpg) | ![](layout-combo-poc/genre/sp-cozy-magical-05-gold.jpg) |
| 引退 | ![](layout-combo-poc/genre/sp-cozy-06-end.jpg) | ![](layout-combo-poc/genre/sp-cozy-magical-06-end.jpg) |

| 配對 | 對比 |
|---|---|
| 本文 `#4A1F5C`／便條紙 `#FFFDFF` | 12.64 |
| 本文 `#4A1F5C`／底色 `#FBEAF6` | 11.09 |
| 次要文字 `#7A4E86`／`#FFFDFF`・`#FAE4F8`・`#E4F2FF`・`--panel2` `#FCE6F3` | 6.36・5.37・5.65・5.44 |
| 未選中分頁 `#6E3F7E`／`#F6D9EE` | 6.01 |
| 主要按鈕白字／`#C2185B`・`#8E3CC8` | 5.87・5.78 |
| `--amber` `#C2185B`（強調・星形）／`--panel2`・`--panel`・底色 | 4.96・5.80・5.09 |
| `--control-edge` `#A0679F`／`--panel`・`--panel2`（框線，需 ≥3） | 4.20・3.60 |
| 現行 `--bad` `#c62828`・`--blue` `#356f9f`／新 `--panel2` | 4.75・4.52 |

- 已知問題：主題基本色在此版面下被覆寫，等於多了一組固定配色，與 4 個主題的關係同 §8.5（§7 第 7 點）；`--blue` 在新 `--panel2` 上 4.52，餘裕小。隊名前的圓點為隊伍色（資料），未改。

## 9. 使用者選擇的組合（A：スローライフ原色）

使用者（2026-12-06）在本機選擇頁比較六種方案（現行、組合第一版、組合第二版、三種ジャンル）的同一區塊，逐區塊選定後，從兩種配色（A：スローライフ區塊沿用 mockup 原色；B：改用主題 token）中選了 A。此為使用者偏好，供 code owner 判斷（§7 第 8 點），仍為 R0，不授權實作。

### 9.1 組合內容

| 區塊 | 採用 |
|---|---|
| 整體、タイトル、ホーム頂部、分頁、引退總結 | 組合第一版（`fb8659c`）：深色記分板帶、分頁選中填色、引退總結上下雙線 |
| 年度標題＋事件卡、金色事件 | スローライフ風：橫線便條紙＋膠帶、交錯傾斜，年度標題置中；金色事件與一般事件同樣式 |
| 配點能力列 | スローライフ風：圓角框、膠囊能力條、膠囊「サイコロを投入」 |
| 主要按鈕 | スローライフ風：綠色膠囊＋厚底陰影 |
| 骰子 | 現行的圓角點數骰子 |

- CSS：[`mix/mix-a.css`](layout-combo-poc/mix/mix-a.css)＝`fb8659c` 的 `combo.css`＋配色變數＋スローライフ區塊（以 `[data-layout="combo"]` 覆寫，並重設組合版的事件時間軸格線）。スローライフ區塊的顏色（米白 `#FFFDF6`、咖啡 `#4A3B2A`、綠 `#2F7A3A`）與字體 Zen Maru Gothic 固定，不隨主題變化。
- 驗證：同 §2 的 seed、內野手、自動選擇規則，`standard`、手機，279 步到達引退，頁面錯誤與 Console error 皆 0，無橫向溢出。

### 9.2 截圖：現行 vs 組合 A（`standard`，手機）

| 畫面 | 現行 | 組合 A |
|---|---|---|
| タイトル | ![](layout-combo-poc/sp-cur-standard-01-title.jpg) | ![](layout-combo-poc/mix/sp-mixa-01-title.jpg) |
| ホーム（開始直後） | ![](layout-combo-poc/sp-cur-standard-02-home.jpg) | ![](layout-combo-poc/mix/sp-mixa-02-home.jpg) |
| 配點 | ![](layout-combo-poc/sp-cur-standard-03-alloc.jpg) | ![](layout-combo-poc/mix/sp-mixa-03-alloc.jpg) |
| 金色事件（NPBドラフト） | ![](layout-combo-poc/mix/sp-cur-05-gold.jpg) | ![](layout-combo-poc/mix/sp-mixa-05-gold.jpg) |
| 引退 | ![](layout-combo-poc/sp-cur-standard-06-end.jpg) | ![](layout-combo-poc/mix/sp-mixa-06-end.jpg) |

### 9.3 對比度（新增配對）

| 配對 | 對比 |
|---|---|
| 年度標題 `#6E5B44`／`standard` `--bg` `#fff8f8` | 6.18 |
| 事件本文 `#4A3B2A`／便條紙 `#FFFDF6` | 10.58 |
| 事件期間 `#6E5B44`／`#FFFDF6` | 6.36 |
| 能力列按鈕 `#4A3B2A`／`#FFF4D6` | 9.83 |
| 主要按鈕 `#FFFFFF`／`#2F7A3A` | 5.30 |

### 9.4 已知問題與未涵蓋範圍

- 兩套色系並存：頂部與分頁為主題色（`standard` 為深紅），事件卡與按鈕為米白・咖啡・綠。其他 3 個主題未拍；スローライフ區塊的顏色固定，深色主題（`night`、`scoreboard`）上會是淺色卡片配深色頁面。
- 次要按鈕（元に戻す、すべてリセット）、「年俸の内訳を見る」等未選擇的元件維持組合第一版或現行樣式。
- 金色事件沒有特別標示，與一般事件無法區分。
- 未拍 PC、選手／キャリア分頁與對話框。
