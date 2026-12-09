# NPB→KBO／CPBL 移籍時的 `faElig` 與契約階段（DESIGN_ONLY）

狀態：code owner 於 2026-12-01 核准 D1(a)（closure），已實作於 2.3.6（見第 7 節）。原調查（2026-11-30）期間不修改產品程式。

對象：PR #162（`fix/npb-registration-load-init`，`6baf268374862c3d1c397520ca555faf1758cc9d`）第 4 節的 `contractStage` CONTROL／FA 分岔。

## 1. 現行規則（讀碼）

| 項目 | 位置 | 規則 |
|---|---|---|
| `getContractStage()` | `docs/src/engine/control-period-policy.js:26` | MLB：`serviceTime.MLB` <3 CONTROL、3–5 ARBITRATION、≥6 FA。NPB：`npbFaStatus(npbState).domestic`。KBO／CPBL：只看傳入的 `faEligible`。其他：CONTROL |
| `contractStageFor()` | `docs/src/engine/career-contract.js:137` | `faEligible: Boolean(S.faElig)`，NPB 另傳 `npbState:S` |
| `faElig` 季末更新 | `docs/src/engine/career-movement.js:336-341` | 僅頂級（`LV[S.lv].top`）時：非 MLB／NPB 且 `svcOrg≠org` → true；`svc++`；MLB 由 stage 推導；非 NPB 且 `svc>=5` → true。之後 NPB 一律 `faElig=npbFaStatus(S).domestic` |
| `npbOfferWindow` | `career-movement.js:335` | `S.org==='NPB'&&S.lv==='NPB1'&&((S.svc||0)+1>=5\|\|S.svcOrg&&S.svcOrg!=='NPB')` |
| `faElig` 行為讀取點 | `career-movement.js:404`、`:409` | 延長交涉閘門（`chance(45)` 前）與契約到期進 `faFlow`；兩者都只在頂級，且在 `:336-341` 重算之後 |
| `decision.contractStage` | `career-contract.js:167`（寫入）、`docs/src/ui/salary-detail.js:16`（唯一讀取） | 只用於年俸明細標籤：「MLB年俸調停対象」／「{org}球団保有期間」／「FA契約対象」 |
| `serviceTime` | `movement-gate.js:11` | NPB 由登錄進度累計；MLB 為 MLB 階級且 `seasonFactor>=.5`；KBO1／CPBL1 為 `seasonFactor>0`。KBO／CPBL 的契約階段不讀 `serviceTime` |

## 2. KBO／CPBL `faElig` 的歷史語意與時點

- 換聯盟規則（`svcOrg≠org`）與 `svc>=5` 規則自初版 `8b1dabf` 即存在；`svc` 是跨聯盟累計的頂級季數（含 NPB1）。
- v1.3.0 年俸設計（`docs/archive/imported/history/YAKYUJINSEI_SALARY_DESIGN_V1.3.0.md` §4.3）：KBO／CPBL「現行FA資格判定若存在則保留；不得以NPB門檻覆蓋」。
- 2.3.4 前（基準 `d2645a26593342f00853b4ecbc072ea6f306c756`）NPB1 季末：`movement-gate` 先設 `faElig=serviceTime.NPB>=8`，再由 `movement()` 依換聯盟／`svc>=5` 規則設 true。結果 = NPB≥8 ∨ `npbOfferWindow`，此值帶到移籍後的 KBO／CPBL。
- 2.3.4（`8b36fd5`）讓 NPB 不再套用換聯盟／`svc>=5` 規則（符合 `CURRENT_SPEC.md:9`），但 NPB 季末的覆寫 `faElig=domestic` 也成為帶進 KBO／CPBL 的值，等於以 NPB 門檻覆蓋了 KBO／CPBL 的既有判定，與 v1.3.0 §4.3 不符。
- 時點：帶進來的值只在「新聯盟第一個頂級季末之前」有效。該季末 `svcOrg`（NPB）≠ 新 org，`:336` 必定設 true，之後才到 `:404`／`:409`。在 KBO2／CPBL2 期間沿用帶進來的值，但兩個行為讀取點都要求頂級。

## 3. 實證（contract-salary-e2e，`jp3-infielder-01`／IF／balanced，基準 `origin/main`）

來源：上一個 session 的生涯 dump（新舊各 530 筆），以唯讀腳本比對。dump 產生於 `6baf268` 之前，兩者的產品差異只在讀檔路徑（`browser-save-runtime.js`），此生涯未在 HEAD 重跑。

| 筆 | 年 | 所屬 | `svc`／`svcOrg` | 現行 `faElig`／stage | 舊版 `faElig`／stage |
|---|---|---|---|---|---|
| 195–243 | 2038–39 | KBO1（首次從 NPB 移籍） | 0→2／null→KBO | false／CONTROL | false／CONTROL |
| 257 | 2040 | NPB1（從 KBO 回 NPB，首個 NPB1 季） | 3／NPB | false／CONTROL | **true**（換聯盟進 NPB）／CONTROL |
| 258 | 2041 | KBO1（經海外報價移籍） | 3／NPB | false／**CONTROL** | true／**FA** |
| 273 | 2041 季末 | KBO1 | 4／KBO | true／CONTROL（簽約時的決定） | true／FA |
| 274 起 | 2042 起 | CPBL1 | | true／FA | true／FA |

- 舊版的 true 來自換聯盟規則，不是 5 年旗標（`svc`=3）。PR #162 說明中的「5 年旗標」應更正。
- 排除 `npbRegistration`、`faElig`、`contractStage` 後：動作、RNG、calls、狀態全部 0 差異，最終狀態一致。
- 未確認：`game-view-dom-e2e` 的 `jp3-outfielder-01`（step 190，2038）是否同一機制；該入口其餘 4 份生涯未驗證。

## 4. 方案與影響

| | D1（建議） | D2 | 對照：現狀（A） |
|---|---|---|---|
| 內容 | NPB1 季末 `npbOfferWindow` 為 true、且在該季移出 NPB 前往 KBO／CPBL 時，簽約前設 `faElig = faElig \|\| window`；留在 NPB 時不變（仍為 domestic） | KBO／CPBL 在決定當下自行評估 `svc>=5 \|\| svcOrg≠org`，不採用帶進來的值 | 不改產品，放寬歷史比對 |
| NPB 資格（原則 1） | 不變 | 不變 | 不變 |
| KBO／CPBL 標籤 | 恢復 2.3.4 前的值 | 其他情境也會改（例：僅打過 NPB1、`svc<5` 移籍 KBO 會在簽約時變 FA，舊版為 CONTROL） | 維持 CONTROL |
| 年俸 | 不變（`salaryCandidate` 不讀 stage） | 不變 | 不變 |
| 契約年數 | 不變（由報價決定） | 不變 | 不變 |
| 海外移籍／續約路徑 | 不變（第一個頂級季末重算在前） | 不變 | 不變 |
| 相同 seed 生涯 | 此類情境預期與 2.3.4 前完全一致；與 `6baf268` 只差簽約年度的 `faElig`／標籤 | 與 2.3.4 前、與 `6baf268` 都出現新的標籤差異 | 與 2.3.4 前保留標籤差異 |
| MLB | 不適用（MLB stage 只看 `serviceTime.MLB`） | 不適用 | — |

D1 符合原則 2、3：恢復的是 KBO／CPBL 自初版以來的既有判定（v1.3.0 §4.3），不是為了測試而強制設 FA。

## 5. D1 的設計風險與待確認

1. **取值時點**：簽約（`signTo`）時 `svcOrg` 已在 `:337` 改為 `NPB`、`svc` 已加 1，無法再還原 window。候選做法：
   - (a) 在 `movement()` 以 closure 保留 window，傳到跨聯盟接受路徑（不增加存檔欄位）。
   - (b) 新增持久欄位（牽動 `browser-save-state-contract.js`／codec，R3 範圍擴大）。
   - 採 (a) 前須確認：季末選單中途存檔／讀檔時，恢復流程（`restorePendingChoice`、年初快照重播）能否重算出同一個 window。**未驗證。**
2. **適用路徑**：除海外報價選單外，戰力外／其他在同一 NPB1 季末移籍 KBO／CPBL 的路徑是否也須套用。**未盤點。**
3. **game-view-dom `jp3-outfielder-01`** 是否同一機制。**未確認。**

## 6. 必要測試（草案）

- 單元測試：NPB→KBO、NPB→CPBL，window 為 true／false；留在 NPB 時 `faElig===npbFaStatus(S).domestic`；NPB→MLB 不受影響；非 NPB 來源不受影響。
- `contract-salary-e2e` IF 改回嚴格比對並 PASS（不放寬）。
- `game-view-dom-e2e` 5 份生涯全部執行。
- 與 `6baf268` 比較 P／IF 固定 seed：完整 S／RNG 順序與消費數相同，只允許簽約年度的 `faElig`／`contractStage`。
- 季末選單中途存檔／讀檔與 live 遊玩一致（`browser-save-routes-e2e` 或專用案例）。
- 負向控制：拿掉 carry 後 `contract-salary-e2e` FAIL。
- 本機 Quick；最終 SHA **Full實行が必要（GitHub手動・未実行）**。

分類：R3（契約階段、狀態）。版號：PATCH（2.3.6 內或 2.3.7，依 PR #162 合併方式另定）。

## 7. 實作前確認與實作結果（2026-12-01）

- 存檔：只在年度開始時自動存檔（`year-flow.js` `startReadyYear` → `capture`），讀檔從年初重跑整年，`movement()` 以相同狀態與 `rngState` 重算 window；同頁 `restorePendingChoice` 保留原選項 closure。實測 jp3-outfielder-01 於 2037 季末選單重新載入→2038 簽 KBO1，與 live 逐步整份 S 差分 0。
- 路徑：套用於 `overseasOffer`（季末海外報價，四個入口）、`handleDemotion` 的 CPBL1 報價、`acceptFaOffer`（海外 FA 後；`exerciseNpbFa` 會設 `faElig=false`，舊版不會）。`outOfOrg` 從 NPB1 不可達（o<30 先引退，o≥30 必有 NPB_DEV／NPB2 降格目標），不改。第 5 節第 2 項已解決。
- `jp3-outfielder-01`：同一機制（2036 NPB→KBO1、2037 回 NPB1 `svcOrg`=KBO、`svc`=2，舊版依換聯盟規則得 true，2038 經海外報價移籍 KBO1）。第 5 節第 3 項已解決；PR 說明及 TESTING 的「5 年旗標／二軍・育成のみ」描述有誤。
- 實作：`career-movement.js` 的 `npbWindowCarry`（state／year 綁定）與 `carryNpbOfferWindow(org)`，只在 KBO／CPBL 簽約前設 `faElig=true`；不抽 RNG、不新增存檔欄位。
- 驗證見 `scripts/TESTING.md`「Tests #347」的 D1 段落。`6baf268` 比較中 jp3-pitcher-02（2040）也屬同類，差分僅 `faElig`／`contractStage`。
