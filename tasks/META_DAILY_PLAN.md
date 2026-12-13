# META-DAILY-01 實作計畫：今日のシード（2026-12-13）

**使用者已核准（2026-12-13，對話中）：Q1～Q6皆採建議（粗體）。**

## 1. 依據與範圍

- 提案：[GAME_QUALITY_PROPOSAL](GAME_QUALITY_PROPOSAL.md) §3 D。
- code owner決定（[PR #176留言](https://github.com/tt-chin/yakyujinsei/pull/176#issuecomment-7670252499)，2026-12-13）：採用，優先進行；**R2**；**只新增今日seed字串的產生與入口，不改RNG演算法或呼叫順序**。
- 讀碼基準：實作開始時的 dev `5f2a97c`（2.13.1）。PR #197（2.14.0）已於 2026-12-13 合併至 dev，合併後 dev 為 `1d7ef02`；本 PR 版本確定為 **2.15.0**（MINOR，新功能）。

**不做**：改RNG／`normalizeSeed`／開局流程；改分享網址（仍只有`?seed=`，`AGENTS.md` §3）；伺服器端；預設seed改為今日seed；每日排行或成績比較。

## 2. 現況（讀碼）

- タイトル「詳細設定」（`docs/index.html:60-65`）：`<input id="seed-show" maxlength="24">` ＋ `· <a href="#" id="seed-re">新しいシード</a>`。
- `game.js:356` `seed-re`：`generateSeed()`（`crypto`，不經遊戲RNG）寫入`seed-show`與`SEED`。
- `career-entry.js:14` `startNew()`：`normalizeSeed(seed-show.value || URL的seed)`，空值才`generateSeed()`，再`setSeed`。開局只讀`seed-show`，所以入口只要寫入`seed-show`即可，與手動輸入同一字串完全相同。
- 分享：共有對話框已有「同じシードでも、選択やバージョンが異なると結果は変わります。」；キャリア画像左下印`seed: …`、右下印`VERSION`。
- 樣式：`base.css:180` `#seed-re{display:inline-flex;align-items:center;min-height:44px;color:var(--blue)}`；`mobile-readability-e2e`檢查`#seed-re`高度≥44px。

## 3. 設計

### 3-1 seed字串

`daily-YYYY-MM-DD`，日期取**日本時間**（`Asia/Tokyo`，無夏令時間），例：`daily-2026-12-13`（16字，在24字上限內，`normalizeSeed`後不變）。

- 日期在**按下入口時**計算（不是載入頁面時），跨日不重新整理也會拿到新日期。
- 依裝置時鐘；時鐘錯誤時日期也錯，不另處理（無伺服器）。

### 3-2 新模組 `docs/src/ui/daily-seed.js`

```js
export function dailySeed(now=new Date()) // → 'daily-2026-12-13'（Intl.DateTimeFormat，timeZone 'Asia/Tokyo'）
export function dailyLabel(now=new Date()) // → '12/13'
export function initializeDailySeed({documentRef=document,now=()=>new Date()}={})
```

`initializeDailySeed`：找`#seed-daily`，按下時`preventDefault`、把`dailySeed(now())`寫入`#seed-show`，並更新入口文字中的日期。不呼叫RNG、不寫`S`／storage／URL。

由`main.js`呼叫（新增1個import與1行呼叫；`award-identity-policy`的`main.js`凍結需追加核准置換，前例：2b）。**不改`game.js`**（避免RNG／原始碼計數類測試連鎖）。

> 不寫`SEED`變數：`seed-re`會同時寫`SEED`，但開局只讀`seed-show`；`SEED`在開局時由`setSeed`覆寫，開局前只有共有按鈕的後備值用到它，而共有按鈕優先讀`seed-show`。

### 3-3 畫面

`seedline`在「新しいシード」之後追加：`· <a href="#" id="seed-daily">今日のシード（12/13）</a>`（與`seed-re`同型的連結；日期由JS填入，HTML初始文字為「今日のシード」）。CSS：`#seed-re`規則擴為`#seed-re,#seed-daily`（44px、`--blue`）。

### 3-4 分享

**不改**。seed字串本身含日期；版本差異已由共有對話框的既有說明與キャリア画像的VERSION表示。提案中「分享文字附日期與VERSION」不納入（code owner範圍：只新增產生與入口）。

## 4. 測試

| 測試 | 內容 | 模式 |
|---|---|---|
| `tests/daily-seed.test.mjs`（新） | 日界：`2026-12-12T14:59:59Z`→`daily-2026-12-12`、`15:00:00Z`→`daily-2026-12-13`；年界、閏日；`normalizeSeed`等價（長度≤24、無變化）；label；fake DOM：按下寫入`seed-show`、`preventDefault`、日期更新、無`#seed-daily`時不拋錯 | Quick（自動） |
| `tests/daily-seed-e2e.mjs`（新） | 固定時鐘（`page.clock`）；1280與390：入口文字、按下後`seed-show`；開局後`S.seed`＝`daily-…`、URL `?seed=daily-…`；與**手動輸入同字串**開局的`S`／`rngState`／抽籤次數一致；按下入口本身不消耗RNG、不寫storage；連結高度≥44px；Console／page error 0 | Quick＋Full |
| 既有 | `mobile-readability-e2e`的44px清單加`#seed-daily`；`design-tokens-09-e2e`的`#seed-re`規則比對若因選擇器改寫而失敗，改為比對新規則（只改期待值的字面，屬表示例外）；`award-identity-policy`（main.js置換）；`verify-modularization`、`check-syntax`、`test.mjs list` | — |

負向控制：時區改用UTC、按下不寫入、`preventDefault`拿掉、日期在載入時固定（跨日案例）各須FAIL。

驗證：R2 → 關連單元＋E2E＋Quick；Full在GitHub由使用者手動執行（本機不跑Full）。

## 5. 文件與版本

`config.js` 2.15.0、`CHANGELOG.md`、`RELEASE_NOTES.md`＋`node scripts/update-release-notes.mjs`、`CURRENT_SPEC.md`（版頭＋新節：格式、日本時間、按下時計算、不改RNG／URL）、BACKLOG META-DAILY-01狀態、本計畫實作記錄。遊び方頁（`guide.html`）是否加一行說明見Q5。

## 6. 決定（粗體為採用項，2026-12-13使用者核准）

| # | 問題 | 選項 |
|---|---|---|
| Q1 | seed格式 | **(a) `daily-2026-12-13`**；(b) `20261213`（短，但與一般seed難區分）；(c) `今日-2026-12-13` |
| Q2 | 入口文字 | **(a)「今日のシード（12/13）」**（提案POC示意）；(b)「今日のシード」不帶日期 |
| Q3 | 入口形式 | **(a) 與「新しいシード」同型的連結**；(b) 獨立按鈕 |
| Q4 | 名字／位置限制 | **(a) 不限制**（同seed不同位置／名字是不同人生）；(b) 當日固定 |
| Q5 | 遊び方頁說明 | **(a) 不加**；(b) 在seed說明處加一句 |
| Q6 | 新E2E是否進Quick | **(a) Quick＋Full**；(b) 只Full／audit |

## 7. 實作記錄與計畫差異（2026-12-13，分支 `feat/meta-daily-01`，基準 dev `5f2a97c`）

**檔案**：新增 `docs/src/ui/daily-seed.js`、`tests/daily-seed.test.mjs`（Quick 自動）、`tests/daily-seed-e2e.mjs`（manifest `quick:[]`，Quick＋Full）；修改 `docs/index.html`（`seedline` 加 `#seed-daily`）、`docs/src/main.js`（1 個 import、1 行呼叫）、`docs/styles/base.css`、`tests/award-identity-policy.test.mjs`（`main.js` 核准置換 2 組）、`tests/mobile-readability-e2e.mjs`（44px 清單加 `#seed-daily`）、`scripts/test-manifest.mjs`。`game.js` 未改。

**與計畫的差異**
- §3-2：`dailyLabel` 回傳完整文字「今日のシード（12/13）」（計畫寫只回傳日期部分），呼叫端直接寫入連結文字。
- §3-3：CSS 不把 `#seed-re` 改為 `#seed-re,#seed-daily`，改為另立內容相同的 `#seed-daily{…}`。原因：`design-tokens-09-e2e` 依原文把 `#seed-re` 規則換回舊版後比較（不一致時伺服器回 404，`base.css` 缺失使卡片尺寸失敗）；`design-tokens-06.test` 也以 `'\n#seed-re{'` 計數。另立規則後兩者不需改動。
- §3-2：`initializeDailySeed()` 放在 `await game.initializeBrowserSave()` 之後（reviewer 指出：若在 `game.js` 載入前綁定，載入期間按下的 `daily-…` 會被 `game.js` 求值時設定的隨機 seed 覆蓋而無提示；改後與「新しいシード」相同，`game.js` 載入完成後才生效）。

- §3-3 追加（PR 截圖檢查時發現，使用者 2026-12-13 核准方案 A）：`#seed-show` 固定 120px（為 8 字元隨機 seed 設計），`daily-2026-12-13`（16 字元）只顯示到 `daily-2026-`；390px 時連結換行並在行尾留下「·」。修正：`.seedline #seed-show{width:19ch;max-width:100%}`（另立選擇器，因 `design-tokens-06.test` 要求 `#seed-show{` 規則只有一條；不用 `--space-*` token 以免改變其使用數），「· 今日のシード」以 `.seed-daily-group{white-space:nowrap}` 包成一組。`daily-seed-e2e` 追加「欄內顯示完整 seed」「分隔號與連結同一行」（34 斷言）。`design-tokens-09-e2e` 不比較此寬度（拿掉核准項目仍 PASS），所以不改。負向控制：移除寬度規則 → 1280 FAIL；移除 nowrap → 390 FAIL。

**本機驗證**（macOS＋Brave，非 CI）：`daily-seed.test` PASS；`daily-seed-e2e` 34 斷言 PASS（1280／390；日本時間 23:59:30 與跨午夜 00:00:01；按下不抽籤、不寫 storage、URL 不變；以每日 seed 開局與手動輸入同字串的 `S`（含 `rngState`）與抽籤次數一致；seed-only URL；44px）；`mobile-readability-e2e`、`design-tokens-09-e2e`（0 differences）、`award-identity-policy`、`verify-modularization`、`check-syntax`、`test.mjs list`、`test-runner`、`ci-full-batches` 與讀取 `index.html` 的單元測試 PASS。負向控制 4 項（UTC、按下不寫入、不 `preventDefault`、日期在載入時固定）在單元與 E2E 皆於預期斷言 FAIL。reviewer：low 2 項（載入競態、計畫文字），已處理。

**未完成**：將最新 dev（含已合併的 PR #197／2.14.0；目前 dev `1d7ef02`）合併進本分支後，更新本 PR 為 2.15.0：`config.js`、`CHANGELOG.md`、`RELEASE_NOTES.md`＋`update-release-notes.mjs`、`CURRENT_SPEC.md`；更新 BACKLOG 狀態；Full（GitHub 手動）；Preview 確認。
