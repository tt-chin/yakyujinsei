# COPY-02 第 2 批：表記統一提案（2026-11-29）

依 [COPY-02 範圍提案](COPY_02_SCOPE_PROPOSAL.md) §4 第 2 批（表記統一：#6～#10、#13～#16、#19、#24）。**本文件只提出術語表與改寫案，尚未修改程式；決議見 §7；待骰子配點實作合併後，再另案實作。** 位置以 `dev` `fcdbe9aa137060462ddf1ccb93a49deab38d4a88`（VERSION 2.3.2）為準；以 `tools/copy-inventory/scan.mjs` 在該版本重掃（3,381 筆，與[第 0 批盤點](../docs/reviews/COPY_02_INVENTORY_2026-11-28.md)同方法）。改寫案尚未經日文母語審查（範圍提案 §8-4，人選未定）。

## 1. 術語表（提案）

| 類別 | 採用 | 不用 | 備註 |
|---|---|---|---|
| 訓練骰子 | サイコロ | ダイス | 現況サイコロ 11、ダイス 3（顯示文字） |
| 潛在能力 | 潜在能力（上限） | 潜在力 | 現況潜在能力 11、潜在力 1 |
| 括號 | 全形（） | 半形 ( ) | 日文文字內一律全形；程式判定或存檔用的字串除外（§3） |
| 下一季 | 来季 | 翌年、翌季 | 「今季／来季」成對使用。「シーズン全休」保留為名詞 |
| 年齡 | 歳 | 才 | 現行程式已無表示年齡的「才」（§3 #16） |

## 2. 改寫案（依 §7 定案）

| # | 位置 | 修改前 | 修改後 |
|---|---|---|---|
| #6 | `engine/player-ability.js:123`（隱藏特性「大器晩成」解放時的能力列） | `${ABL[k]} <b class="up">+5</b>(最大潜在力+10 →${S.pot[k]}）` | `${ABL[k]} <b class="up">+5</b>（潜在能力上限 +10 → ${S.pot[k]}）` |
| #7 | `engine/player-ability.js:112`（特性「小細工無用」） | シーズン前に**ダイス**を1個自動で振り、… | シーズン前に**サイコロ**を1個自動で振り、… |
| #7 | `engine/player-ability.js:124`（「大器晩成」本文） | 今後、トレーニング**ダイス**は… | 今後、トレーニングの**サイコロ**は… |
| #7 | `engine/season-phases.js:66`（「天才」本文） | 今後、すべてのトレーニング**ダイス**が… | 今後、すべてのトレーニングの**サイコロ**が… |
| #9 | `engine/career-retirement.js:227`（引退畫面的年度成績表標題） | キャリア年表 (キャリアの実績) | キャリア年表（プロ成績） |
| #10 | `engine/career-retirement.js:35` | `'スイングマン('+…+')'` | `'スイングマン（'+…+'）'` |
| #10 | `engine/career-retirement.js:43` | `'ユーティリティープレーヤー('+…+')'` | `'ユーティリティープレーヤー（'+…+'）'` |
| #24 | `engine/player-injury.js:33`（選項說明） | 失敗＝TJ級の大けが（翌年全休・能力も再低下） | 失敗＝TJ級の大けが（来季全休・能力も再低下） |
| #24 | `engine/player-injury.js:66` | 翌年は<b class="dn">シーズン全休</b>。 | 来季は<b class="dn">シーズン全休</b>。 |
| #24 | `engine/player-injury.js:95` | <b class="dn">来季開幕にも間に合わない</b>（翌季全休）。 | 来季はシーズン全休となる。 |
| #19 | `engine/career-movement.js:139`（選項說明） | 「チームの癌」が発動。翌年に結果を出せば返上、… | 「チームの癌」が発動。来季に結果を出せば返上、… |

- #6：格式與 `season-phases.js:66`「天才」解放時的同類文字一致。
- #7：「トレーニングダイス」直接換成「トレーニングサイコロ」不自然，改為「トレーニングの」。
- #9：此表只收 `S.log` 中有 `st` 的列（`career-retirement.js:199` 起以 `!r.st` 分出アマチュア；有 `st` 的只由 `professional-season.js:83` 及 PRO 階段的 `season-phases.js:28` 寫入），即プロ階段；與相鄰的「キャリア年表（アマチュア成績）」對稱。
- #10：名稱「スイングマン」「ユーティリティープレーヤー」為已核准的顯示名（`CURRENT_SPEC.md:215`），只改括號。「プレーヤー」不改為「選手」。

## 3. 維持或無對象

| # | 判斷 | 理由 |
|---|---|---|
| #8 | 維持 | 「オールスターゲーム(ファン投票選出)」由 `engine/season-awards.js:67` 寫入 `S` 的 honors，`award-transaction-policy.js:16` 以 regex 比對（JUDGMENT），`award-identity-policy.js:23` 保存舊名（COMPAT），`award-consumer-policy.js:76` 也有對照（UNKNOWN）。改字會改變判定與舊檔相容。若要改，只能在顯示層轉換，屬另案 |
| #13 | 維持 | 年俸（NPB／独立／海外）、給与（社会人，員工身分）、給料（敘事口語；「給料泥棒」為特性名，JUDGMENT）各有對象，不是同義混用 |
| #14 | 維持（§7-2） | 「年俸・報酬」為 `CURRENT_SPEC.md` §「開発版1.13.4：収入表示の分類統一」定義的分類名；測試 8 檔（`income-summary.test`、`draft-bonus-display.test`、`career-presenter.test`、`income-display-e2e`、`draft-income-e2e`、`replay-share-theme-e2e`、`tests/support/dom-snapshot.mjs`、`scripts/test-ui-desktop-acceptance.mjs`）與分享圖片使用 |
| #15 | 維持 | 「入札」是已核准規格 MLB-POSTING-DESIGN-01 的流程名（申請→同意→入札→玩家決定），「ポスティング入札」也是常見說法 |
| #16 | 無對象 | 現行程式沒有表示年齡的「才」。COPY-01 計到的 9 筆是「天才」「才能」 |

### 存入狀態的字串（不改）

以下文字寫入 `S.log` 的 `line`，會存進存檔並出現在固定 seed 比對的狀態中。改字會使新舊存檔顯示不一致，並改變狀態比對，不屬純顯示變更，本批不改：

- `engine/amateur-career.js:84`「全休」
- `engine/season-phases.js:28`「リハビリ年・シーズン全休」
- `engine/professional-season.js:83`「怪我でシーズン全休」

## 4. 原待決事項（決議見 §7）

1. **§1 術語表與 §2 改寫案**是否照案。
2. **D2：收入用語的兩處不一致**（開發端建議維持）。
   - `engine/season-settlement.js:87` 的卡片標題「独立リーグ年間報酬」，本文卻是「今季年俸…を受領した」。
   - `ui/income-summary.js:6`「年俸・報酬」實際合計 `careerBaseSalary`＋`corpIncome`（含社会人給与）。若改為「年俸・給与」，需同時修改 `CURRENT_SPEC.md` 與 §3 #14 所列 8 檔測試、分享圖片的確認。
3. **與骰子配點提案（PR #157）的順序**：#6、#7 修改 `engine/player-ability.js`，此檔由 `tests/ui-redesign-review-e2e.mjs:30`（基準 `ce5f732`，經 `revertCopy02Batch1Source` 還原第 1 批文字後比對）與 `tests/ui-redesign-allocation-e2e.mjs:34`（基準 `eddc464`，逐位元組、無核准清單）凍結。PR #157 的方案 (a) 也要修改這兩個測試。開發端建議先合併 PR #157 的實作，再於本批延伸同一機制。

## 5. 範圍外、供判斷

- 「怪我」與「けが」混用（例：`engine/professional-season.js:66`「今季はけがで全休」、`:83`「怪我でシーズン全休」）。後者存入狀態（§3），本批不處理。
- 掃描的半形括號旗標 26 筆中，其餘多為樣板字串的 `${fn(…)}` 片段，不是顯示文字。

## 6. 實作時的分類與驗證（確認後）

- R2／PATCH（2.3.2 → 2.3.3；若 PR #157 先發布，依合併順序採番）。只改顯示文字，不改狀態、判定、RNG。
- 須更新的測試期望（承認的文案差分）：
  - #10：`tests/trait-display-e2e.mjs:55`（`/^スイングマン\(/` 等）、`tests/design-tokens-07.test.mjs:28`、`tests/retirement-hof-balance.test.mjs:64`、歷史顯示名對照 `tests/support/display-name-comparison.mjs`；`CURRENT_SPEC.md:215` 同步改為全形。
  - #6、#7：§4-3 的兩個凍結測試。
  - 固定 seed 的歷史比對若到達修改後的文字，比照第 1 批在 `tests/support/copy-02-comparison.mjs` 加入新舊對照。引用 `season-phases.js`、`player-injury.js`、`career-movement.js` 原始碼並與基準 SHA 比對的測試（例：`tests/season-phases.test.mjs`、`tests/career-movement-policy.mjs`），實作前逐一盤點。
- 驗證：相關單元測試與 E2E、Quick；引退畫面（#9、#10）與分享圖片標題（#10 括號變寬）在 320／390px 確認不截斷、不重疊。Full 依實際影響判斷。
- 手機畫面：本批多為括號與單詞替換，每處最多增加 2 字（#9 反而變短），修改前後截圖於實作時一併提供；需要事先截圖的項目請指定。

## 7. code owner 決定（2026-11-29，PR #158 留言）

以下各點取代 §1～§4 中與之不同的描述。

1. **§1 術語表與 §2 改寫案大致照案**：統一「サイコロ」「潜在能力上限」與日文全形括號；引退年表標題用「キャリア年表（プロ成績）」，與「キャリア年表（アマチュア成績）」對應。
   - **#24 `engine/player-injury.js:95` 改為「来季はシーズン全休となる。」**。§2 已同步定案文案，避免重複使用「来季」。實作時確認此句的 `<b class="dn">` 標示範圍，再於本文件補上修改後的原文。
   - 「翌年」「翌季」只在確實指下一球季時改成「来季」。§2 的 #24 `:33`、`:66` 與 #19 `career-movement.js:139` 須在實作時逐一確認語意。
   - #8 的全明星舊字串維持原樣：獎項判定與舊檔相容邏輯會讀取它（§3）。
2. **D2：收入用語本批維持**。「年俸・報酬」也包含社会人給与；只改成「年俸・給与」的話，又不再涵蓋獨立聯盟使用的「報酬」。若日後統一，收入分類名稱、相關卡片與分享圖片一起處理，另案進行。
3. **實作順序**：先合併骰子配點提案（PR #157）的實作，再實作本批，因為兩者都會修改 `engine/player-ability.js` 與同一組原始碼比對測試（§4-3）。本批只允許已核准的文案差異，其餘原始碼維持嚴格比對。版本依合併順序採番。
4. 本提案文件可與 PR #157 的提案文件各自合併到 `dev`；這一輪只改文件，不需要跑 Full。

## 8. 實作記錄（2.4.1，`fix/copy-02-batch2-impl`，基準 dev `8f4f187`）

- 行號已隨骰子配點（2.3.3）偏移：`player-ability.js:113`、`:124`、`:125`；`season-phases.js:66`；`career-retirement.js:36`、`:44`、`:228`；`player-injury.js:33`、`:66`、`:95`；`career-movement.js:140`。
- #24 `:95` 依使用者決定（2026-12-05）保留 `dn` 標示，與 `:66` 一致。修改後原文：`医師は首を横に振った。<b class="dn">来季はシーズン全休</b>となる。`（修改前：`医師は首を横に振った。<b class="dn">来季開幕にも間に合わない</b>（翌季全休）。`）。
- 語意確認：#24 `:33`、`:66`（TJ 斷裂的下一球季全休）、`:95`（`S.rehab=1`，下一球季為復健年）、#19 `career-movement.js:140`（拒絕降級後的下一球季）都指下一球季，改為「来季」。
- 範圍外、未改：`engine/trait-policy.js:12`「翌季の衰えを半減」（特性說明）、`ui/career-review.js:51`「翌年年俸」（標籤）。
