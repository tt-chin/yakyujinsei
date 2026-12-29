# 配色主題 POC：候選比較（2026-12-05）

狀態：**歷史提案（2026-12-05 的 #172 決定已由 2026-12-29 的 #214 決定取代，見 §7）**。本文件與截圖只改文件，未修改程式（R0）。

## 1. 目的

使用者希望參考外部設計風格更新遊戲外觀，先以 POC 比較多個方向。使用者個人偏好 **マジカル（魔法少女アニメ風）** 與 **ホワイトボード（Miro 風）**，但提供全部候選，由 code owner 選擇（可複選，也可都不採用）。

## 2. 方法

- 基準：`dev` `9a10c642c8e9976225ca24b333cf67dd109bb347`（2.7.2）。
- 以本機 Playwright（Brave）開啟遊戲，載入後注入 `:root[data-theme="<id>"]` 的 CSS 並設定 `<html data-theme>`；`themes.css`、`preferences.js` 等程式未修改。CSS 全文見附錄。
- 同一 seed `blitz-poc-01`、同一選擇規則（內野手；依序選配點列、確定類按鈕、第一個可按按鈕）。所有主題都在 279 步到達引退，頁面錯誤 0。主題不影響狀態與 RNG，所以各主題截到的是同一段生涯。
- 截圖前等待 0.4 秒，讓卡片淡入動畫（`docs/styles/base.css:41` 的 `pop`，0.25 秒）播完。
- 對比度：以 `tests/display-preferences.test.mjs` 的 37 組規則（用 `tests/support/theme-colors.mjs` 解析）檢查。現行 `night` 作為對照，37 組全數通過。
- 截圖：PC 1280×800、手機 390×844（2x）。本目錄只收 4 個畫面 × 2 種尺寸、JPEG 品質 80（`tasks/theme-style-poc/<id>/`）；各 14 個畫面的 PNG 原檔只留在本機，不入版控。

## 3. 候選一覽

| id（暫） | 名稱（暫） | 參考來源 | 明暗 | 對比度（37 組） | 超出現行主題規則的部分 |
|---|---|---|---|---|---|
| `standard` | 現行（對照） | — | 淺 | 全數通過 | — |
| `night` | 現行（對照） | — | 深 | 全數通過 | — |
| `neon` | ネオン | [uikits.tech Blitz](https://uikits.tech/kits/blitz)（MIT） | 深 | **4 組未達**（§4.1） | 無（只改基本色與圓角） |
| `blackgold` | 黒金 | [getdesign.md 的 Lamborghini 整理](https://getdesign.md/lamborghini/design-md)（第三方） | 深 | 全數通過 | 主要按鈕需黑字（覆寫衍生 token） |
| `whiteboard` | ホワイトボード | [getdesign.md 的 Miro 整理](https://getdesign.md/miro/design-md)（第三方） | 淺 | 調整 2 色後全數通過 | 無 |
| `magical` | マジカル | 魔法少女動畫共通的視覺語言（不參考特定作品） | 淺 | 調整 1 色後全數通過 | 按鈕漸層、字體、背景、標題文字色 |

現行主題規則：`themes.css` 的主題區塊只放 17 個基本色，以及 base.css／preferences.css 的非顏色 token（圓角、陰影、字體、間距）；衍生顏色由基本色計算（UI-DESIGN-TOKENS-05／-06）。球場照片背景寫在 `docs/styles/stadium-background.css`，不隨主題切換。

## 4. 各候選

### 4.1 `neon`（ネオン）

- 深色、電光青強調、紫色主要按鈕、螢光綠焦點框，圓角略大（8／12／14／16px）。
- 對比度未達 4 組：`--bad`/`--panel2` 4.31、`--bad`/`--metric-bg` 4.44（需 4.5）；`--control-edge`/`--panel` 2.86、`--control-edge`/`--panel2` 2.58（需 3）。`--control-edge` 為補充值（參考來源沒有），正式採用時調亮即可，但會偏離參考值。
- 參考來源的字體（Space Grotesk、Inter）沒有日文字形，換了也幾乎看不出差別，本 POC 未換。立體按鈕、玻璃效果需改元件 CSS，未做。
- 停用中的「確定」按鈕在紫底上偏淡（停用狀態不在 37 組規則內）。

### 4.2 `blackgold`（黒金）

- 純黑底、單一金色強調、直角（`--radius-xs` 2px，其餘 0）、無陰影。和現行 `scoreboard`（深綠＋金）方向接近，改動小。
- 金色主要按鈕需黑字，但現行 `--primary-button-text` 固定為白色，本 POC 在主題區塊覆寫 `--primary-button-text`、`--primary-button-detail`（超出現行規則，§6 A1）。
- `--good`、`--bad`、`--control-edge`、`--clay` 為補充值。

### 4.3 `whiteboard`（ホワイトボード）

- 淺色、深藍強調、黑底白字主要按鈕、圓角大（8／12／16／20px）。主要按鈕白字符合現行規則，不需覆寫衍生 token。
- 參考頁原值的連結藍 `#4262ff` 在淺灰底上 4.24～4.47、控制框線 `#8e91a0` 2.80，未達標；本 POC 改用 `--blue #3451e6`、`--control-edge #80838f` 後全數通過。
- 參考來源的黃色在白底上不能當文字色，只用於潛在能力標記等裝飾，所以整體不太像參考來源。膠囊形按鈕、粉彩卡片需改元件 CSS，未做。

### 4.4 `magical`（マジカル）

- 淺色粉彩（粉紅、薰衣草紫、淡藍）漸層背景與自繪星形、洋紅→紫漸層主要按鈕（白字）、大圓角（10／16／20／24px）、日文圓體字 Zen Maru Gothic（Google Fonts，SIL Open Font License 1.1）。數字欄仍為現行等寬字體 IBM Plex Mono。
- 不使用任何作品名稱、角色、標誌、官方插圖或台詞；星形為 CSS 內自繪的 SVG。
- `--good` 由 `#2b7a4b`（`--panel2` 上 4.49）調為 `#277045` 後全數通過。
- 超出現行規則（§6 A1～A3）：覆寫衍生 token `--primary-button-end`（漸層）；覆寫 `--sans` 並新增字型；以元件層 CSS 把球場照片換成粉彩漸層＋星形，並把標題畫面的白字改為深色。
- 觀察：PC 頂部的星形有時疊在小字後方；停用中的「確定」按鈕偏淡。敘事中有外遇、離婚、ネット用語等內容，在可愛畫面下有反差，建議只作為「表示設定」中的選用主題。

## 5. 截圖對照

各列由左至右：`standard`、`night`、`neon`、`blackgold`、`whiteboard`、`magical`。點圖可開原尺寸。

### 5.1 PC 1280×800

| 畫面 | standard | night | neon | blackgold | whiteboard | magical |
|---|---|---|---|---|---|---|
| 標題 | <img src="theme-style-poc/standard/pc-01-title.jpg" width="200"> | <img src="theme-style-poc/night/pc-01-title.jpg" width="200"> | <img src="theme-style-poc/neon/pc-01-title.jpg" width="200"> | <img src="theme-style-poc/blackgold/pc-01-title.jpg" width="200"> | <img src="theme-style-poc/whiteboard/pc-01-title.jpg" width="200"> | <img src="theme-style-poc/magical/pc-01-title.jpg" width="200"> |
| 配點 | <img src="theme-style-poc/standard/pc-03-alloc.jpg" width="200"> | <img src="theme-style-poc/night/pc-03-alloc.jpg" width="200"> | <img src="theme-style-poc/neon/pc-03-alloc.jpg" width="200"> | <img src="theme-style-poc/blackgold/pc-03-alloc.jpg" width="200"> | <img src="theme-style-poc/whiteboard/pc-03-alloc.jpg" width="200"> | <img src="theme-style-poc/magical/pc-03-alloc.jpg" width="200"> |
| 主畫面（出路選擇） | <img src="theme-style-poc/standard/pc-04-mid.jpg" width="200"> | <img src="theme-style-poc/night/pc-04-mid.jpg" width="200"> | <img src="theme-style-poc/neon/pc-04-mid.jpg" width="200"> | <img src="theme-style-poc/blackgold/pc-04-mid.jpg" width="200"> | <img src="theme-style-poc/whiteboard/pc-04-mid.jpg" width="200"> | <img src="theme-style-poc/magical/pc-04-mid.jpg" width="200"> |
| 引退 | <img src="theme-style-poc/standard/pc-06-retire.jpg" width="200"> | <img src="theme-style-poc/night/pc-06-retire.jpg" width="200"> | <img src="theme-style-poc/neon/pc-06-retire.jpg" width="200"> | <img src="theme-style-poc/blackgold/pc-06-retire.jpg" width="200"> | <img src="theme-style-poc/whiteboard/pc-06-retire.jpg" width="200"> | <img src="theme-style-poc/magical/pc-06-retire.jpg" width="200"> |

### 5.2 手機 390×844

| 畫面 | standard | night | neon | blackgold | whiteboard | magical |
|---|---|---|---|---|---|---|
| 標題 | <img src="theme-style-poc/standard/sp-01-title.jpg" width="130"> | <img src="theme-style-poc/night/sp-01-title.jpg" width="130"> | <img src="theme-style-poc/neon/sp-01-title.jpg" width="130"> | <img src="theme-style-poc/blackgold/sp-01-title.jpg" width="130"> | <img src="theme-style-poc/whiteboard/sp-01-title.jpg" width="130"> | <img src="theme-style-poc/magical/sp-01-title.jpg" width="130"> |
| 配點 | <img src="theme-style-poc/standard/sp-03-alloc.jpg" width="130"> | <img src="theme-style-poc/night/sp-03-alloc.jpg" width="130"> | <img src="theme-style-poc/neon/sp-03-alloc.jpg" width="130"> | <img src="theme-style-poc/blackgold/sp-03-alloc.jpg" width="130"> | <img src="theme-style-poc/whiteboard/sp-03-alloc.jpg" width="130"> | <img src="theme-style-poc/magical/sp-03-alloc.jpg" width="130"> |
| 主畫面（出路選擇） | <img src="theme-style-poc/standard/sp-04-mid.jpg" width="130"> | <img src="theme-style-poc/night/sp-04-mid.jpg" width="130"> | <img src="theme-style-poc/neon/sp-04-mid.jpg" width="130"> | <img src="theme-style-poc/blackgold/sp-04-mid.jpg" width="130"> | <img src="theme-style-poc/whiteboard/sp-04-mid.jpg" width="130"> | <img src="theme-style-poc/magical/sp-04-mid.jpg" width="130"> |
| 引退 | <img src="theme-style-poc/standard/sp-06-retire.jpg" width="130"> | <img src="theme-style-poc/night/sp-06-retire.jpg" width="130"> | <img src="theme-style-poc/neon/sp-06-retire.jpg" width="130"> | <img src="theme-style-poc/blackgold/sp-06-retire.jpg" width="130"> | <img src="theme-style-poc/whiteboard/sp-06-retire.jpg" width="130"> | <img src="theme-style-poc/magical/sp-06-retire.jpg" width="130"> |

## 6. 正式採用時的共通事項

- 每採用一套即新增一個 `data-theme`，屬 R2／MINOR，建議一套一個 PR。影響範圍（實作前逐一確認）：`ui/preferences.js` 的主題清單與驗證、表示設定 UI、`themes.css`、主題數相關測試（`display-preferences.test` 的 37 組×主題數、`design-tokens-06` 的計數等）、共有画像（讀目前主題的 token，會自動套用，需驗證）、`CURRENT_SPEC.md`。預設主題建議維持 `standard`。
- 架構決定（只在採用需要它的候選時）：
  - **A1** 允許主題區塊覆寫衍生顏色 token（`blackgold` 的按鈕文字、`magical` 的按鈕漸層）。
  - **A2** 允許主題覆寫 `--sans` 並新增 Google Fonts 日文字型（`magical`）。新增外部資源，字型檔較大。
  - **A3** 背景照片隨主題切換（`magical`）。目前寫死在 `stadium-background.css`。
- 名稱與權利：主題名稱用中性名稱，不使用參考來源的品牌名、字體或標誌。Blitz 為 MIT 授權，本提案只取色值、不複製檔案。getdesign.md 的兩份整理為第三方對公開網站的觀察，沒有授權條款，本提案只取一般原則，正式採用時建議再微調色值。`magical` 不使用任何特定作品的名稱、角色、標誌、插圖或台詞。
- 未驗證：共有画像 PNG、iPhone Safari 實機、大字級與密度設定、停用按鈕的可讀性。

## 7. code owner 決定（2026-12-05，[PR #172 留言](https://github.com/tt-chin/yakyujinsei/pull/172#issuecomment-7447501802)）

原待決事項：採用哪些候選、`blackgold`／`magical` 的 §6 A1～A3、正式日文名稱。

決定：四套候選全部採用。保留現有主題，預設仍為 `standard`；新主題由玩家在「表示設定」自行切換。依下列順序，每套各開一支實作 PR（R2／MINOR）：

1. **ホワイトボード（`whiteboard`）**：沿用現有主題規則及 POC 已調整的對比色值。
2. **マジカル（`magical`）**：同意 §6 A1～A3，允許主要按鈕漸層、使用 Zen Maru Gothic 圓體字，並依主題切換為星形背景。正式實作時記錄字型載入方式，確認 iPhone Safari、大字級、停用按鈕的可讀性及分享圖片輸出。
3. **黒金（`blackgold`）**：同意 §6 A1，允許覆寫主要按鈕的文字色，讓金色按鈕使用黑字。
4. **ネオン（`neon`）**：先修正 POC 中 4 組未達標的色彩對比，再正式加入。

本 PR（#172）維持文件與截圖提案；決定不等於實作，四套主題另案實作。

**2026-12-29 方向更新**：依[PR #214 留言](https://github.com/tt-chin/yakyujinsei/pull/214#issuecomment-8170672942)，上述四套新配色改為三套獨立風格主題（スローライフ、野球漫画、レトロRPG），原四套配色不再列為待實作；既有主題與預設 `standard` 保留。#213 已關閉、未合併。後續以 [風格主題 POC §7](GENRE_THEME_POC.md#7-code-owner-決定2026-12-29) 為準。

## 附錄：POC CSS

本 POC 注入的 CSS 原文（`neon`、`whiteboard` 的檔名已改為中性 id）。

### `neon`

```css
:root[data-theme="neon"]{
  color-scheme:dark;
  --bg:#0f1117;--panel:#17191f;--panel2:#1c2233;--edge:#2a3245;
  --chalk:#f8fafc;--dim:#94a3b8;--amber:#00e5ff;--clay:#6842ff;
  --good:#c7ff5b;--bad:#f43f5e;--blue:#5b8cff;--control-edge:#56627a;
  --gold:#fbbf24;--primary:#6842ff;--shadow-base:#000;--focus-ring:#c7ff5b;--potential-marker:#c7ff5b;
  --radius-sm:8px;--radius-md:12px;--radius-lg:14px;--radius-xl:16px;
}
```

### `blackgold`

```css
:root[data-theme="blackgold"]{
  color-scheme:dark;
  --bg:#000000;--panel:#181818;--panel2:#202020;--edge:#3a3a3a;
  --chalk:#ffffff;--dim:#969696;--amber:#ffc000;--clay:#ffce3e;
  --good:#5fd08a;--bad:#ff6b6b;--blue:#1eaedb;--control-edge:#8c8c8c;
  --gold:#ffc000;--primary:#ffc000;--shadow-base:#000;--focus-ring:#ffc000;--potential-marker:#ffc000;
  --primary-button-text:#000000;--primary-button-detail:#1a1a1a;
  --radius-xs:2px;--radius-sm:0px;--radius-md:0px;--radius-lg:0px;--radius-xl:0px;
}
```

### `whiteboard`

```css
:root[data-theme="whiteboard"]{
  color-scheme:light;
  --bg:#f7f8fa;--panel:#ffffff;--panel2:#f1f2f6;--edge:#e0e2e8;
  --chalk:#1c1c1e;--dim:#555a6a;--amber:#2a41b6;--clay:#ff9999;
  --good:#187574;--bad:#c62828;--blue:#3451e6;--control-edge:#80838f;
  --gold:#ffd02f;--primary:#1c1c1e;--shadow-base:#0500381f;--focus-ring:#4262ff;--potential-marker:#ffd02f99;
  --radius-sm:8px;--radius-md:12px;--radius-lg:16px;--radius-xl:20px;
}
```

### `magical`

```css
:root[data-theme="magical"]{
  color-scheme:light;
  --bg:#fff4fa;--panel:#ffffff;--panel2:#fde7f3;--edge:#f2b5d4;
  --chalk:#3b1748;--dim:#764882;--amber:#b0155a;--clay:#9c4dcc;
  --good:#277045;--bad:#c2185b;--blue:#3d54c4;--control-edge:#b0609a;
  --gold:#f2b705;--primary:#d0237b;--shadow-base:#9c4dcc40;--focus-ring:#8e3cc8;--potential-marker:#ffd54fb3;
  --primary-button-end:#8e3cc8;
  --radius-sm:10px;--radius-md:16px;--radius-lg:20px;--radius-xl:24px;
  --sans:'Zen Maru Gothic','Noto Sans JP','Hiragino Sans','Yu Gothic','Meiryo',sans-serif;
}
/* POC only: component-level overrides (themes.css holds tokens only today). */
:root[data-theme="magical"] body{background-color:#fff4fa}
:root[data-theme="magical"] body::before{opacity:1;background-color:#fff4fa;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cpath d='M20 8 L23 17 L32 20 L23 23 L20 32 L17 23 L8 20 L17 17Z' fill='%23ffffff' opacity='.9'/%3E%3Cpath d='M86 58 L88 64 L94 66 L88 68 L86 74 L84 68 L78 66 L84 64Z' fill='%23ffd54f'/%3E%3Ccircle cx='60' cy='100' r='2.5' fill='%23f48fb1'/%3E%3Ccircle cx='104' cy='18' r='2' fill='%23ce93d8'/%3E%3C/svg%3E"),linear-gradient(160deg,#ffe3f1 0%,#f3e5ff 45%,#e3f2ff 100%);background-size:120px 120px,cover;background-repeat:repeat,no-repeat}
:root[data-theme="magical"] #start::before{background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cpath d='M20 8 L23 17 L32 20 L23 23 L20 32 L17 23 L8 20 L17 17Z' fill='%23ffffff' opacity='.9'/%3E%3Cpath d='M86 58 L88 64 L94 66 L88 68 L86 74 L84 68 L78 66 L84 64Z' fill='%23ffd54f'/%3E%3Ccircle cx='60' cy='100' r='2.5' fill='%23f48fb1'/%3E%3Ccircle cx='104' cy='18' r='2' fill='%23ce93d8'/%3E%3C/svg%3E") 0 0/120px 120px repeat,linear-gradient(160deg,#ffd1e8 0%,#ead6ff 50%,#d6ebff 100%)}
:root[data-theme="magical"] #board{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cpath d='M20 8 L23 17 L32 20 L23 23 L20 32 L17 23 L8 20 L17 17Z' fill='%23ffffff' opacity='.9'/%3E%3Cpath d='M86 58 L88 64 L94 66 L88 68 L86 74 L84 68 L78 66 L84 64Z' fill='%23ffd54f'/%3E%3Ccircle cx='60' cy='100' r='2.5' fill='%23f48fb1'/%3E%3Ccircle cx='104' cy='18' r='2' fill='%23ce93d8'/%3E%3C/svg%3E"),linear-gradient(120deg,#ffe3f1,#f3e5ff 60%,#e3f2ff);background-size:120px 120px,cover;background-repeat:repeat,no-repeat}
:root[data-theme="magical"] #start .home-title,:root[data-theme="magical"] #start .sub,:root[data-theme="magical"] #start .home-title #app-version{color:#3b1748!important;text-shadow:0 1px 0 #ffffffcc}
:root[data-theme="magical"] #start h1{color:#b0155a}
```
