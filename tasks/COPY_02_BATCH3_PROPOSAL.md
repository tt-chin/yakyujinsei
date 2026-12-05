# COPY-02 第 3 批：待確認候選的判定提案（2026-12-05）

依 [COPY-02 範圍提案](COPY_02_SCOPE_PROPOSAL.md) §4 第 3 批（先確認再決定：#11、#12、#17、#18、#20、#21、#23、#25）。**本文件只提出判定與建議，未修改程式。** 位置以 `dev` `1e7d62de8193e7996f0e97f12b762424d58fd278`（VERSION 2.6.1）為準；以 `tools/copy-inventory/scan.mjs` 在該版本重掃（3,450 筆：DISPLAY 2,862／JUDGMENT 345／UNKNOWN 222／COMPAT 21；HIDDEN 92），方法同[第 0 批盤點](../docs/reviews/COPY_02_INVENTORY_2026-11-28.md)。各候選的原始疑點見[舊盤點](../docs/reviews/COPY_01_INVENTORY_2026-11-28.md)待審候選表。改寫案尚未經日文母語審查（範圍提案 §8-4）。

## 1. 結論一覽

| # | 現行位置（`1e7d62d`） | 原始疑點 | 判定 | 建議 |
|---|---|---|---|---|
| 11 | `engine/award-consumer-policy.js:80` | 繁體「中繼王」是否顯示 | COMPAT（降格保護的舊獎項別名） | 維持，自本項移除 |
| 12 | `data/jp-data.js:1` | 「國學院皇典大学」的舊字體 | 專名 | 維持 |
| 17 | `engine/career-retirement.js:321`；`engine/career-movement.js:325`～`:327`；`engine/career-policy.js:13` | 「残当」；戦力外／リリース混用 | DISPLAY | 維持（「残当」請母語審查確認） |
| 18 | `ui/salary-detail.js:13` | `dt` 內長括號說明 | DISPLAY | **需決定**（§3） |
| 20 | `ui/seed-share.js:24`、`:36`、`:69`、`:73`；`engine/career-retirement.js:337`、`:357`；`ui/share-image.js:236`；`docs/index.html:8`、`:11`、`:14`；`docs/guide.html:6`、`:7`、`:20` | リプレイURL／共有URL；產品名與標題是否一致 | DISPLAY（已核准標籤） | 維持 |
| 21 | `engine/season-phases.js:75` | 動態組句未解析 | DISPLAY | 維持 |
| 23 | `engine/career-retirement.js:106` | 台北ドーム是否對所有聯盟顯示 | DISPLAY（同時是 JUDGMENT 的比對對象） | 維持，原疑點不成立 |
| 25 | `data/event-cards-jp.js`（`sourceName` 92 筆） | 繁體中文來源名是否顯示 | HIDDEN（來源出處資料） | 維持，自本項移除 |

## 2. 各項依據

- **#11**：「中繼王」位於 `award-consumer-policy.js:78-80` 的 `demotion` 保護表，與「金手套」「上壘王」「賽揚獎」「澤村賞」「盜壘王」「打點王」等台灣版舊榮譽名並列，是讀取舊紀錄時比對用的別名（`:43` `protection.has(id)`）。整個 `docs/src` 只有這一處，不會顯示。改字會使舊紀錄比對不到，所以不改。
- **#12**：學校名單的 `name`（`schoolId` `U_009`），是以國學院大學（正式名稱也用舊字體「國學院」）為原型的遊戲內專名。不是中文混入，依範圍提案「不直接替換遊戲內名稱」維持。
- **#17**：
  - 「二軍落ち拒否して結果も出せず。給料泥棒呼ばわりも残当」是引退時的球迷留言池（`picks`，同池有「引退スレでその話はやめろ」「〜や」「悲しいなあ」等網路語氣）。「残当」符合該池的網路用語風格（AGENTS 第 4 章），建議維持；是否保留請母語審查判斷。
  - 戦力外：顯示用 3 筆（`career-movement.js:325`～`:327`）與選項文字 `career-policy.js:13`（由 `demotionChoiceText` 回傳，`career-movement.js:110` 作為選項顯示；盤點標為 UNKNOWN，實為 DISPLAY）。顯示文字中的「リリース」只有 `career-retirement.js:109`（新聞稿）及 `:192`（リリースポイント），都不是「釋出」的意思，沒有混用。
- **#20**：
  - 產品名「野球人生シミュレーター」在 `index.html` 標題與 OG、`guide.html`、`navigator.share` 標題、共有画像頁首一致；使用者可見文字沒有「YaKyoLife」，原疑點不成立。
  - 「リプレイURL」是 CURRENT_SPEC 已核准的標籤（開發版 1.13.7 一節；共有ダイアログ一節「リプレイURLを共有」），在對話框、引退畫面、複製訊息與歷次 RELEASE_NOTES 中用法一致。對話框另有「選択・版号による結果差」的注記，seed-only URL 的性質已有說明。依 AGENTS 第 4 章不獨斷改已核准表示，維持。
- **#21**：組合後的 5 種句子為「開幕前の投球プラン（腕の状態：リハビリ中／肘に鈍い痛み／腕にやや疲労／まずまず／腕が軽い）」，括號為全形；掃描的半形括號旗標來自樣板內的 `(function(){…})()`，不是顯示文字。維持。
- **#23**：此句位於 `if(lg==='CPBL'){ if(i===0) … }`（`career-retirement.js:105-106`），只在代表聯盟為 CPBL 且評價最高級時顯示，原疑點「對所有聯盟顯示」不成立。另外，`ui/career-review.js:59` 的 `farewell()` 以子字串「9回裏、最後の打席を終えると」等替換成投手版（「最後の登板」），**日後改寫此句時須同步修改該替換**，否則投手會顯示「最後の打席」。
- **#25**：`sourceName` 只出現在 `data/event-cards-jp.js` 本身；`engine`、`ui` 讀取 `EVENT_CATALOG.events`（`engine/game.js:122`、`ui/career-presenter.js:82`）後都沒有存取此欄位。這是原始中文版事件卡的出處資料（`effectPolicy` `CN157_CLASSIFIED_JP_LOCALIZED`），維持。

## 3. 需決定：#18 ポスティング譲渡金的標籤

現況（同一筆金額，三處說法）：

| 位置 | 文字 |
|---|---|
| `ui/salary-detail.js:13`（年俸明細，`dt`） | `ポスティング譲渡金（球団への支払い・生涯収入対象外）` |
| `ui/player-detail.js:17`（選手詳細） | `ポスティング譲渡金` |
| `engine/career-contract.js:236`（簽約卡片敘述） | `ポスティング譲渡金 {金額}（球団への支払い・生涯収入対象外）。` |

選項：

- **(a) 維持**：說明直接跟著標籤，不會漏看。缺點是 `dt` 很長，窄螢幕可能換行成 2～3 行。
- **(b) 標籤縮短，說明移到數值後（建議）**：`<dt>ポスティング譲渡金</dt><dd>{金額}（球団への支払い・生涯収入対象外）</dd>`。標籤與選手詳細一致，說明仍保留。`tests/global-contract-market.test.mjs:40` 只斷言 HTML 含「生涯収入対象外」，(b) 仍滿足。
- **(c) 標籤縮短，說明刪除**：最簡潔，但年俸明細看不到「不計入生涯收入」，玩家可能誤以為漏算。不建議。

卡片敘述（`career-contract.js:236`）是句子，不在本項修改範圍。

實作時（選 (b) 或 (c)）：R2／PATCH，版本依合併順序採番。只改 `salary-detail.js` 的顯示文字，不改狀態、判定、RNG；以 320／390px 及大字級截圖確認標籤與數值無截斷、重疊、橫向捲動。實作前另確認凍結 `salary-detail.js` 的原始碼比對測試（`tests/salary-detail-ui.test.mjs` 等）。**截圖與畫面行數尚未實測。**

## 4. 第 2 批遺留項目的狀態（供對照）

- #13、#14（收入用語）：code owner 決定本批維持，日後與收入分類名稱一併另案（[第 2 批提案](COPY_02_BATCH2_PROPOSAL.md) §7-2）。
- #15（入札／ポスティング）：維持（同提案 §3）。
- #16（才／歳）：無對象（同提案 §3）。

## 5. 後續

- 本提案決定後，25 個候選只剩 #18（若選 (b)／(c)）需要實作；#13、#14 另案。
- 第 4 批以後依範圍提案 §4，按畫面分批處理其餘文案。本文件不提出第 4 批範圍；母語審查人選仍未定（範圍提案 §8-4）。
- 本文件屬 R0（只新增文件），不需執行測試。
