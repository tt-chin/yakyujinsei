# 風格主題 POC：スローライフ、野球漫画、レトロRPG（供 code owner 決定，2026-12-28）

狀態：**code owner 已決定（2026-12-29，PR #214 留言，§7）**。本文件只含說明、截圖與 POC 用的 CSS／JS，未修改產品程式（R0），不授權實作。

## 1. 背景

- [PR #172](THEME_STYLE_POC.md) §7（2026-12-05）決定四套配色（ホワイトボード、マジカル、黒金、ネオン）全部採用。
- [PR #175](LAYOUT_COMBO_POC.md) §7 第 7 點（2026-12-08）決定漫畫風、RPG 風保留作參考，スローライフ只取部分手法、顏色隨主題切換。
- 使用者與 code owner 討論後轉達（2026-12-28）：要做的是 PR #175 §8 的三種風格，不是 PR #172 的四套配色。使用者決定關閉ホワイトボード的 PR #213（未合併），並把三種風格作為獨立主題加入「表示設定」。
- 這會取代上述兩項決定，請 code owner 於本 PR 留言確認。BACKLOG 等決定後再更新。

## 2. 方法

- 基準：dev `dbfec86`（2.19.0）的副本。把三套主題加進主題清單，載入 [`genre-themes.css`](genre-theme-poc/genre-themes.css)（色值與形狀）和 [`genre-poc.js`](genre-theme-poc/genre-poc.js)（擬聲字、台詞、逐段訊息）。
- 副本另改 4 個檔案：`theme-catalog.js`、`share-theme.js`（主題清單）、`year-history.js`（存入年度履歷前移除裝飾）、`index.html`（載入上述檔案，追加 Rampart One 與 Zen Maru Gothic 的字重）。
- 截圖：本機 Playwright（Brave），seed `blitz-poc-01`、內野手、固定的自動選擇規則。390×844、320×568＋特大字級、1280×800。
- 現有四套主題與預設值（`standard`）不變。主題名稱為暫定。

## 3. 內容

| 主題 | 外觀 | 追加要素 |
|---|---|---|
| スローライフ | Zen Maru Gothic、米色斜紋、圓形総合徽章、膠囊按鈕與分頁、橫線便條紙 | 監督台詞、年度標題的小花 |
| 野球漫画 | 黑白網點、粗框分格、Dela Gothic One、金色事件的集中線 | 擬聲字、教練台詞 |
| レトロRPG | DotGothic16、深藍底、雙框視窗、分段能力條 | ▶ 游標、故障風險條、逐段訊息 |

- **台詞**：7 類事件（選手誕生、NPBドラフト、指名漏れ、重傷、優勝、キャリアハイ、引退の日），依卡片標題固定對應，不抽籤。頭像為自繪 SVG。
- **擬聲字**：裝飾用，對讀屏隱藏。
- **逐段訊息**：一次顯示一張事件卡，「つぎへ」推進，「すべて表示」跳過；可在表示設定關閉。系統設為減少動態效果時直接顯示全文，引退畫面不使用。文字以 CSS Custom Highlight API 遮住，DOM 內始終是全文；不支援的瀏覽器會直接顯示整張卡。

日文台詞、擬聲字、設定文字皆為草稿，未經校對。

## 4. 截圖

### 4.1 手機 390×844

| 畫面 | 現行 `standard` | スローライフ | 野球漫画 | レトロRPG |
|---|---|---|---|---|
| タイトル | ![](genre-theme-poc/standard-390-01-title.jpg) | ![](genre-theme-poc/slowlife-390-01-title.jpg) | ![](genre-theme-poc/manga-390-01-title.jpg) | ![](genre-theme-poc/rpg-390-01-title.jpg) |
| ホーム（開局） | ![](genre-theme-poc/standard-390-02-home.jpg) | ![](genre-theme-poc/slowlife-390-02-home.jpg) | ![](genre-theme-poc/manga-390-02-home.jpg) | ![](genre-theme-poc/rpg-390-02-home.jpg) |
| 配點 | ![](genre-theme-poc/standard-390-03-alloc.jpg) | ![](genre-theme-poc/slowlife-390-03-alloc.jpg) | ![](genre-theme-poc/manga-390-03-alloc.jpg) | ![](genre-theme-poc/rpg-390-03-alloc.jpg) |
| 事件選擇 | ![](genre-theme-poc/standard-390-04-choice.jpg) | ![](genre-theme-poc/slowlife-390-04-choice.jpg) | ![](genre-theme-poc/manga-390-04-choice.jpg) | ![](genre-theme-poc/rpg-390-04-choice.jpg) |
| 金色事件 | ![](genre-theme-poc/standard-390-05-draft.jpg) | ![](genre-theme-poc/slowlife-390-05-draft.jpg) | ![](genre-theme-poc/manga-390-05-draft.jpg) | ![](genre-theme-poc/rpg-390-05-draft.jpg) |
| 引退 | ![](genre-theme-poc/standard-390-10-retire.jpg) | ![](genre-theme-poc/slowlife-390-10-retire.jpg) | ![](genre-theme-poc/manga-390-10-retire.jpg) | ![](genre-theme-poc/rpg-390-10-retire.jpg) |

| 畫面 | スローライフ | 野球漫画 | レトロRPG |
|---|---|---|---|
| 選手 | ![](genre-theme-poc/slowlife-390-06-player.jpg) | ![](genre-theme-poc/manga-390-06-player.jpg) | ![](genre-theme-poc/rpg-390-06-player.jpg) |
| キャリア | ![](genre-theme-poc/slowlife-390-07-career.jpg) | ![](genre-theme-poc/manga-390-07-career.jpg) | ![](genre-theme-poc/rpg-390-07-career.jpg) |
| 表示設定 | ![](genre-theme-poc/slowlife-390-09-settings.jpg) | ![](genre-theme-poc/manga-390-09-settings.jpg) | ![](genre-theme-poc/rpg-390-09-settings.jpg) |

RPG 逐段訊息（顯示途中）：

![](genre-theme-poc/rpg-390-11-pager.jpg)

### 4.2 手機 320×568＋特大字級

| 畫面 | スローライフ | 野球漫画 | レトロRPG |
|---|---|---|---|
| ホーム（開局） | ![](genre-theme-poc/slowlife-320-02-home.jpg) | ![](genre-theme-poc/manga-320-02-home.jpg) | ![](genre-theme-poc/rpg-320-02-home.jpg) |
| 配點 | ![](genre-theme-poc/slowlife-320-03-alloc.jpg) | ![](genre-theme-poc/manga-320-03-alloc.jpg) | ![](genre-theme-poc/rpg-320-03-alloc.jpg) |

### 4.3 PC 1280×800

| 畫面 | スローライフ | 野球漫画 | レトロRPG |
|---|---|---|---|
| ホーム（中期） | ![](genre-theme-poc/slowlife-1280-08-midhome.jpg) | ![](genre-theme-poc/manga-1280-08-midhome.jpg) | ![](genre-theme-poc/rpg-1280-08-midhome.jpg) |
| 配點 | ![](genre-theme-poc/slowlife-1280-03-alloc.jpg) | ![](genre-theme-poc/manga-1280-03-alloc.jpg) | ![](genre-theme-poc/rpg-1280-03-alloc.jpg) |

## 5. 檢查結果（本機 macOS＋Brave，非 CI）

- **遊戲結果**：`blitz-poc-01`／內野手（177 步）與 `probe33-3`／投手（356 步）在 `standard` 與三套主題下，選擇序列與引退時的紀錄文字（除去裝飾）相同。未直接比對 `S` 與 RNG 次數。
- **存檔**：`standard`、`manga`、`slowlife` 的年初存檔不含裝飾，大小相同（28,092）。對照組（不移除裝飾）存入 15 個裝飾，確認檢查有效。
- **版面**：三種尺寸都到達引退，無橫向溢出、頁面錯誤與 Console error；配點畫面的記分板無截字或重疊。
- **對比度**：依 `display-preferences.test` 與標籤、徽章的規則，三套共 144 組全部達標。直接寫在形狀 CSS 內的固定色不在此計算內。
- **逐段訊息**：Enter 與點擊可推進，跳過、關閉與減少動態效果皆有效；`blitz-poc-01` 一生出現 88 次訊息視窗。

配點畫面內容區（記分板與分頁以下）占畫面高度：

| 尺寸 | `standard` | スローライフ | 野球漫画 | レトロRPG |
|---|---|---|---|---|
| 390×844 | 71% | 68% | 71% | 64% |
| 320×568＋特大 | 52% | 48% | 53% | 42% |

## 6. 未涵蓋與已知問題

- 未確認：共有画像、iPhone Safari／Android Chrome 實機、讀屏、長紀錄的捲動效能、產品 Quick／Full。
- RPG 的頁面底色由形狀 CSS 設定，`--bg` 為米色，因此瀏覽器的 `theme-color` 會是米色而不是深藍。
- `slowlife` 的年俸膠囊高 29px，POC 以外擴的點擊範圍補足，正式版須驗收觸控目標。
- POC 的 JS 以 `MutationObserver` 附加裝飾；正式版應改在 `game-view.js` 的 `card()` 處理。

## 7. code owner 決定（2026-12-29）

依[PR #214 留言](https://github.com/tt-chin/yakyujinsei/pull/214#issuecomment-8170672942)，六項均核准：

1. 以三套風格取代 #172 的四套新配色；保留既有四套主題，預設仍為 `standard`。
2. 正式名稱為「スローライフ」「野球漫画」「レトロRPG」。
3. RPG 外框縮小，320×568／特大字級的內容區比例以接近現行版為目標。
4. RPG 逐段訊息預設關閉、另開 PR；支援跳過與減少動態效果。
5. 採用台詞與擬聲字；監督台詞先限現有 7 類事件，實作前由 code owner 確認日文。台詞依穩定的事件類型／識別資訊觸發，不以寬鬆的標題比對判斷，避免在錯誤情境出現。
6. 依スローライフ → 野球漫画 → レトロRPG 的順序，每套一支 MINOR PR。

驗收需維持主題識別、既有狀態、存檔、操作紀錄與 RNG；用固定 seed 覆蓋投手及野手。另確認スローライフ年俸觸控區、漫畫裝飾不遮擋內容、共有画像、字型備援、iPhone Safari／Android Chrome、大字級、鍵盤、讀屏及實際配色對比度，RPG 的 `theme-color` 也需驗收。逐段訊息另驗切換主題、跳過、關閉、重載、鍵盤焦點及避免重複觸發。

以下保留決定前的原提問：

1. 以這三套取代 PR #172 的四套配色，並改寫 PR #175 §7 第 7 點，是否正確？
2. 主題名稱：「スローライフ」「野球漫画」「レトロRPG」是否採用？
3. RPG 的頂部較高：建議正式版縮小外框，以接近現行比例為目標。是否同意？
4. 逐段訊息：建議預設關閉，由玩家開啟；並與 RPG 外觀分開，另開一支 PR。是否同意？
5. 台詞與擬聲字：是否採用？若採用，日文由誰校對、範圍是否先限於現有 7 類事件？
6. 實作順序：建議スローライフ→野球漫画→レトロRPG，每套一支 PR（MINOR）。是否同意？
