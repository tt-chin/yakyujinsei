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
