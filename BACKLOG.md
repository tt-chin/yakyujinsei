# BACKLOG — 野球人生（日文版）

本檔只管理未實作、未確認、待決策的工作及完成條件。現行行為見 [CURRENT_SPEC](CURRENT_SPEC.md)，版本變更見 [CHANGELOG](CHANGELOG.md)，玩家摘要見 [RELEASE_NOTES](RELEASE_NOTES.md)，開發與交付規則見 [AGENTS](AGENTS.md)。

## Tests #344／#345 後続確認

- [ ] 同じ6 FAILのテスト側修正は `cf59a9c4f2926d298748ed8588616b1479b3270e` の[Quick #346](https://github.com/tt-chin/yakyujinsei/actions/runs/46372022697)で126 PASS／0 FAIL／SKIP／BLOCKED。Cloudflare Pagesも同SHAで成功。製品コード・版号・凍結基準は変更していない。残り：2.3.4を含むGitHub手動Full確認（Full実行が必要・未実行）、既存のPreview／実機確認。ローカルは依頼どおり関連入口のみ。失敗原因・比較範囲・実行記録は[TESTING](scripts/TESTING.md)の「Tests #344／#345」を参照。この結果追記はBACKLOGだけのR0変更で、検証済みコードとテストは同一。再テスト不要であり、新SHAでQuickを実行したとは扱わない。
- [x] [Tests #347](https://github.com/tt-chin/yakyujinsei/actions/runs/46407834795)（`6fcf4ea`、手動Full）は143 PASS／15 FAIL。2.3.6（`fix/npb-registration-load-init`）で読込時の`npbRegistration`初期化を2.3.4未満のセーブの移行だけに限定し、歴史比較を検証付き投影で追従。本機は15入口中13入口PASS、Quick 126 PASS。game-view-dom（jp3-outfielder-01）とcontract-salary（IF）の`contractStage` CONTROL／FA分岐は、code ownerがD（製品修正、seed変更・比較緩和なし）を選択（2026-11-30、PR #162留言）。DESIGN_ONLY調査は完了：旧版のtrueは5年旗標でなく他リーグからの移籍規則で、2.3.4のNPB季末上書きがKBO／CPBLの判定へ持ち越されていた（v1.3.0 §4.3「NPB門檻で上書きしない」と不一致）。差分は移籍年度の明細ラベルだけで、年俸・契約年数・移籍・RNGは不変。code ownerがD1(a)（closure）を承認（2026-12-01）し、2.3.6へ実装：同じ季末のKBO／CPBL契約（海外移籍オファー、降格時CPBL1、海外FA市場）だけに季末窓を持ち越す。本機でcontract-salary・game-view-dom全8生涯PASS、`6baf268`比較は`faElig`／`contractStage`のみ、季末再読込はlive一致、Quick 127 PASS、[設計](tasks/NPB_FAELIG_CROSS_LEAGUE_DESIGN.md)。[Tests #348](https://github.com/tt-chin/yakyujinsei/actions/runs/46672103917)（`c07b167`、手動Full）は159／159 PASS。PR #162はdevへ併合（`954f23b`、`c07b167`と同一ツリー）、dev Quick [#349](https://github.com/tt-chin/yakyujinsei/actions/runs/46676655904) 127 PASS、PreviewはVERSION 2.3.6を配信（ユーザー確認・main反映は未実施）。詳細は[TESTING](scripts/TESTING.md)の「Tests #347」。

## アマチュア成績回顧の表示統一（2.3.5）

- [ ] 実装済み・Preview確認待ち。主な記録／引退年表／共有PNG／キャリア年度別で能力点注記のみ省略。関連単体とP／IF・390／1280pxの旧存檔読込／4画面・計測前の整形・生データ／当季カード／S／RNG不変を確認。Safari実機は未確認。Quick／Fullは本機未実行。

## NPB FA 登録進度修正（2.3.4）

- [ ] 実装済み・GitHub Full／Preview確認待ち。NPB初回8／9、再行使3／4、未行使留隊／宣言残留／取消、旅外帰国、145日端数、旧存檔下限を関連単体で確認。頁首は「発展途上型」のみ省略。旧データの正確な通算復元を保証せず「以上（旧記録）」を表示する。Full実行が必要（GitHub手動・未実行）。本機は依頼どおり関連テストのみ、Quick／Fullを起動しない。実機Safariは未確認。

## 1. 最新進度總覽

- ホーム年度履歴（2.2.0）：8年度上限廃止、閉じた年度の詳細DOMを解放、年初セーブv3に完了年度のカードと当時の年俸明細を保存。v2は読込以降の履歴を蓄積する。2 MiB上限維持。390pxのdev Previewで開始・跨年・再開・折りたたみを確認。2.2.0 Preview配信確認、[Quick #294](https://github.com/tt-chin/yakyujinsei/actions/runs/45827896512)は `808216cdf041bf18cf38fcf2b85be6d74606057a` でPASS。[Full #293](https://github.com/tt-chin/yakyujinsei/actions/runs/45826779978)の旧SHAは141 PASS／7 FAIL。5入口の後続修正は[実作計畫](tasks/NPB_MLB_SEASON_END_IMPLEMENTATION_PLAN.md) §11。PR #131（dev→main）の[Full #297](https://github.com/tt-chin/yakyujinsei/actions/runs/45838234691)は `1477317ab6ba80ff27e111cd996ae6b415122649` で149 PASS／0 FAIL。PR #131はmainへ反映済み（スクリーンショット用のPR #132 revert後、PR #133で復元。main `489430d` のtreeは `1477317` と同一）。実機受入待ち。

- 2.1.0：[Full #286](https://github.com/tt-chin/yakyujinsei/actions/runs/45549669028)的10項失敗已修正，本地相關E2E及Quick（115 PASS）通過；修正提交的Full已由[Full #297](https://github.com/tt-chin/yakyujinsei/actions/runs/45838234691)（`1477317`）涵蓋，尚待Safari實機排序確認。原失敗與修正範圍見[測試說明](scripts/TESTING.md)；PR #128入札方案與保有權年度海外報價已實作（2026-11-25，使用者授權），已合併dev（`00fc40d`）；[Full #289](https://github.com/tt-chin/yakyujinsei/actions/runs/45645665227)為143 PASS／4 FAIL（歷史生涯比對），PR #130修正於`197aef4f03be19b312d44c2421c6af2c7b6b4328`經[Tests #291](https://github.com/tt-chin/yakyujinsei/actions/runs/45778946981) Full PASS；PR #130後續收緊`contract-salary-e2e`／`kbo-renewal-e2e`的季末比對判定，`f4215c553cbe0d11d17293ad38ddc1912a946543`經[Tests #300](https://github.com/tt-chin/yakyujinsei/actions/runs/46021284417) Full 149 PASS／0 FAIL（見[實作計畫](tasks/NPB_MLB_SEASON_END_IMPLEMENTATION_PLAN.md) §11）；延長交涉年的順序由code owner決定(a)（2026-11-28），2.3.0於`feat/season-end-extension-order`實作（計畫§12），`1524687`經[Tests #311](https://github.com/tt-chin/yakyujinsei/actions/runs/46105290500) Full 150 PASS；依code owner留言補E2E後，最終SHA `36c44680d338310c5890fe50ecf8d88136e57e07` 經[Tests #312](https://github.com/tt-chin/yakyujinsei/actions/runs/46109049151) Full 150 PASS，PR #140已併dev（`f02b7cd`），待Preview確認。
- TEST-RELEASE-NOTES-LIMITS-01已結案（2026-11-28）：唯讀`tests/release-notes.test.mjs`納入Quick／Full／Audit（PR #138，dev `e0fc269`）；每版1～3條、每條80字、生成一致等9種不合法輸入於本機負向控制均exit 1／`ERR_ASSERTION`；CI已執行（[Tests #308](https://github.com/tt-chin/yakyujinsei/actions/runs/46101274962) Full、#309、#310，其後Full #312／#314亦含此入口），測試失敗即令CI失敗。未曾在CI實際注入不合法摘要。2.1.0依code owner決定合併為3條，未放寬規則。
- 2.0.0開發已告一段落，目前已交付功能的實機驗收已由使用者確認完成。未來依AGENTS第9章正常採番，不再固定2.0.0。
- 受驗提交 `875a8af62189e7ddcc2eac27afd3c80783d45210` 的 [Quick #280](https://github.com/tt-chin/yakyujinsei/actions/runs/45510842813) 與 [Full #281](https://github.com/tt-chin/yakyujinsei/actions/runs/45512251900) 均成功；Full 146 PASS、0 FAIL／SKIP／BLOCKED。此結果只對應該提交，不代表後續提交已執行Full。
- 目前有 **8項未完成工作**，列於下節。已完成功能不重列待驗收；研究、全量稽核及CI證據封存仍各自保留。本次整理不構成新實作或正式發布授權。

## 2. 未完成工作

### 2.1 規格、架構與文案稽核（2項）

- [ ] **COPY-01** — `IMPLEMENTED_UNVERIFIED`。
  - 剩餘：第二、三批的Preview確認；全量清查已移至COPY-02。COPY-001～005已完成，不重做；023／024已移除。第二批（2.2.1，2026-11-28使用者核准）已實作006～012、014、015、027（採「（能力名は潜在能力以上のため、ポイントを変換）」）、028、030～033；011／012／031採報告08:57建議，015不加「端末によって」。`fix/copy-01-batch2` `1b94de747614c194a34e62f4735d88c5d0689d53` 經[Tests #302](https://github.com/tt-chin/yakyujinsei/actions/runs/46040174220) Full 149 PASS／0 FAIL，本機Quick 117 PASS；dev Preview與390px「Nシーズン」換行尚未確認。第三批（2.3.1，code owner決定見[待決事項](tasks/CODE_OWNER_DECISIONS_2026-11-28.md) §2、§3）：029採A案，共有画像通算行改「主要4リーグ一軍通算」並只合計statsByLevel的NPB1／MLB／KBO1／CPBL1，無可確認一軍紀錄時不顯示；013改「年俸（万円）」，於`fix/copy-01-029-013`實作（PR #141），`1cf78248f159095ae54852deb4179f0a8b3b8327`經[Tests #314](https://github.com/tt-chin/yakyujinsei/actions/runs/46116069889) Full 151 PASS／0 FAIL，本機Quick 119 PASS；已併入dev（`3885d83`），第三批Preview驗收結果尚未記錄。
  - 完成條件：013須在Preview以iPhone Safari確認390px，並確認320px＋投手四欄＋大字級＋巨額年俸時標籤與數值完整顯示（無截斷、換行、重疊、橫向捲動），任一不通過則改回「年俸（万）」；029 Preview確認共有画像通算行；第二批Preview確認。以上確認後COPY-01結案，全量清查移至COPY-02。文案方向決定不等於全面實作授權。
  - 依據：[文案稽核與決定](docs/reviews/COPY_01_JAPANESE_TEXT_AUDIT.md)、[已完成五項](docs/reviews/COPY_01_P1_IMPLEMENTATION_ACCEPTANCE.md)；[開發端決定](tasks/DEV_DECISIONS_2026-11-28.md) §6。

- [ ] **COPY-02** — `SCOPE_PENDING / NOT_IMPLEMENTED`（2026-11-28，自COPY-01分出）。
  - 剩餘：全量可到達日文文案、術語及畫面位置清查。盤點TSV（基準`54aa2ce`，早於第三批）扣除事件卡與人名、隊名、主資料後剩1,724行；另併入018（原「維持」判斷已失效，現行選項見`career-movement.js:253-254`）及25個未編號待審候選。020／021經查投手個人賞D2已於1.13.0實作，原「等待D2」前提不成立。殿堂評價理由文字N1：沢村賞也顯示「最優秀投手賞受賞による評価」（讀碼推論未實跑）。code owner決定（2026-11-28，PR #147留言，[提案](tasks/COPY_02_SCOPE_PROPOSAL.md) §8）：020／021以「維持」結案；N1依實際獎項顯示理由（沢村賞「沢村賞受賞による評価」），以固定案例驗證兩種獎項及引退畫面；先進行第0批（最新dev重新掃描、更新TSV與候選位置、分開純顯示文案與判定／相容字串），1,724行為舊基準；第1批對象須另行確認；母語審查人選未定。第0批已完成（2026-11-28，基準`a56ea9c`）：[重新盤點](docs/reviews/COPY_02_INVENTORY_2026-11-28.md)以`tools/copy-inventory/scan.mjs`（納入版控）重掃3,380筆並新增usage分類；對應舊1,724行的範圍為1,716筆（DISPLAY 1,283／JUDGMENT 210／UNKNOWN 206／COMPAT 17）；25候選的現行位置與第1批實際對象已列出。第1批範圍已由code owner決定（PR #148留言，[提案](tasks/COPY_02_SCOPE_PROPOSAL.md) §8-5）：N1、018、#1～#5、#22敘事文案；#5只改本文、保留卡片標題；#22的`career-retirement.js:195`、`:345`保留。第1批改寫提案（[提案](tasks/COPY_02_BATCH1_PROPOSAL.md)，PR #152）經code owner修訂#4、#22 `:187`文案與N1驗證項後併入dev（`0dab473`）。第1批已於`fix/copy-02-batch1-impl`實作為2.3.2：N1依授獎identity選理由（沢村賞優先於最優秀投手賞、MVP優先不變；沢村賞只在有完成的受賞Decision時計入，與既往相同），文案依提案§1；歷史比對以`tests/support/copy-02-comparison.mjs`將新文案對回舊文案。本機驗證（2026-11-29，macOS＋Brave，非CI）：Quick 120 PASS；Full專用的`game-view-dom-e2e`、`display-preferences-e2e`（基準`origin/main`）、`hof-retirement-policy-e2e`、`trait-display-e2e`、`hof-first-ballot-e2e`個別執行PASS；N1以P08實際產生的沢村賞Decision確認政策結果，並以真實`endGame`在390px顯示「NPB スター選手（沢村賞受賞による評価）」（僅沢村賞、兩者皆有兩例）。GitHub手動Full：Tests #331（run 46218726111，`29765d6`）PASS 152/152，全8 batch與aggregate成功，無failure-tmp artifact。PR #154併入dev（`1febff1`），使用者已確認Preview（2026-11-29），第1批完成；本項其餘範圍仍未完成。
  - 完成條件：先另定範圍、分批方式與優先度並經核准，再依批實作，每批屬R2／PATCH；範圍決定不等於全面實作授權。
  - 依據：[盤點](docs/reviews/COPY_01_INVENTORY_2026-11-28.md)、[文案稽核](docs/reviews/COPY_01_JAPANESE_TEXT_AUDIT.md)、[開發端決定](tasks/DEV_DECISIONS_2026-11-28.md) §6、[COPY-02範圍提案](tasks/COPY_02_SCOPE_PROPOSAL.md)。

### 2.2 殿堂研究（0項）

- HOF-NATURAL-SAMPLE-01、HOF-PITCHER-BALANCE-01已依code owner決定以本輪研究結案（2026-11-28），見§3。

### 2.3 已批准設計、實作待驗證（2項）

- [ ] **NPB-OFFER-WINDOW-01** — `IMPLEMENTED_UNVERIFIED`（2026-11-25，使用者授權實作，併入2.1.0）。
  - 現況：保有權年度及年資8的季末顯示KBO／CPBL報價與入札申請，留隊後才續約，年資8可取消國內FA宣言返回；本地相關E2E、固定seed比對及Quick通過，見[實作計畫](tasks/NPB_MLB_SEASON_END_IMPLEMENTATION_PLAN.md) §7、§10。
  - 完成條件：GitHub手動Full於最終提交PASS（產品提交`1477317`經[Full #297](https://github.com/tt-chin/yakyujinsei/actions/runs/45838234691) 149 PASS，已滿足；Q4反映後的新提交需重新Full）；計畫§8 Q4已由code owner決定(a)（2026-11-28），2.3.0實作見計畫§12（`1524687d44a198bafbe02d7dbea839a4cf995311`經[Tests #311](https://github.com/tt-chin/yakyujinsei/actions/runs/46105290500) Full 150 PASS；PR #140依code owner留言補E2E，最終SHA `36c4468`經[Tests #312](https://github.com/tt-chin/yakyujinsei/actions/runs/46109049151) Full 150 PASS，已併dev `f02b7cd`）；Preview確認。屬R3／MINOR。
  - 依據：[定案規格](tasks/NPB_OFFER_WINDOW_DESIGN.md)、[兩案實作計畫草案](tasks/NPB_MLB_SEASON_END_IMPLEMENTATION_PLAN.md)（Q4由code owner決定(a)；Q1、Q2、Q6已由使用者決定，Q3、Q5由開發端決定）。

- [ ] **MLB-POSTING-DESIGN-01** — `IMPLEMENTED_UNVERIFIED`（2026-11-25，使用者授權實作，併入2.1.0）。
  - 現況：NPB年資<9的赴美改為申請→同意→入札→玩家決定，成功不付70%買斷；同意率、無報價、每年一次、限制型美國契約、RNG順序已以單元測試與E2E驗證，見[實作計畫](tasks/NPB_MLB_SEASON_END_IMPLEMENTATION_PLAN.md) §7、§10。延長交涉年依code owner決定(a)改為季末選單在前、留隊後才延長（2.3.0，計畫§12）。
  - 完成條件：GitHub手動Full於最終提交PASS（產品提交`1477317`經[Full #297](https://github.com/tt-chin/yakyujinsei/actions/runs/45838234691) 149 PASS，已滿足；Q4反映後的新提交需重新Full）；計畫§8 Q4已由code owner決定(a)（2026-11-28），2.3.0實作見計畫§12，規格§2.2、§4第1點已更正（`1524687d44a198bafbe02d7dbea839a4cf995311`經[Tests #311](https://github.com/tt-chin/yakyujinsei/actions/runs/46105290500) Full 150 PASS；PR #140依code owner留言補E2E，最終SHA `36c4468`經[Tests #312](https://github.com/tt-chin/yakyujinsei/actions/runs/46109049151) Full 150 PASS，已併dev `f02b7cd`）；Preview確認。屬R3／MINOR。
  - 依據：[定案規格](tasks/MLB_POSTING_DESIGN.md)、[兩案實作計畫草案](tasks/NPB_MLB_SEASON_END_IMPLEMENTATION_PLAN.md)（Q4由code owner決定(a)；Q1、Q2、Q6已由使用者決定，Q3、Q5由開發端決定）。讀碼更正：`extensionOffer`接受或拒絕後都呼叫`crossOffers`（`career-contract.js:92-103`），與規格§2.2、§4第1點不符；延長交涉年的處理順序及規格更正列為計畫§8 Q4。

### 2.4 保留設計（1項）

- [ ] **PLY-02** — `DESIGN_DEFERRED / NOT_IMPLEMENTED`。
  - 剩餘：永久欠番設計。PLY-01背號已完成；本項只依同球團一軍年資、成績、榮譽另案討論。
  - 完成條件：先批准門檻與判定規格，再授權實作及驗證。目前不設門檻、不抽選、不加效果。
  - 依據：[批准範圍](tasks/HOF_JERSEY_APPROVED_SPEC.md)；code owner決定A維持保留（PR #142，2026-11-28）：[待決事項B](tasks/CODE_OWNER_DECISIONS_2026-11-28B.md) §3。日後若重啟，另案決定同球團一軍年資算法、判定依據及欠番是否影響選號。

### 2.5 測試環境與證據保存（1項）

- [ ] **D2-CI-ARTIFACT-01** — `ARTIFACT_COVERAGE_BLOCKED`。
  - 剩餘：bounded collector未接入正式CI，原始S／RNG／Decision／Receipt的安全封存與可還原保證未完成。這是證據保存缺口，不代表Full漏測或功能驗收失敗。必須保存原件清單草案已起草（PR #145，基準`3885d83`），待核准；待決事項見該檔§3（C類可重產實測、B類超過64 MiB、入口→目錄對照改由manifest宣告、(b)／(c)輸出位置不在上傳glob、Linux實測）。Linux實測已以既有CI artifact（Full #293、Tests #319）離線完成（該檔§4，2026-11-28）：PRIVATE_PATH／敏感內容0筆；超過64 MiB 11檔、最大182.08 MiB；#293的7個FAIL入口中4個的原件因(b)／(c)位置未上傳，只剩log；collector在真實CI上執行仍為NOT_RUN。§3-3／§3-4的方向已由使用者核准（失敗時才上傳(b)／(c)原件、runner記錄`tmpOutputs`、兩個PR各跑一次Full），實作計畫與job逾時的實測見該檔§5。PR-1（失敗／取消時上傳tmp原件，(c) 9入口改寫入`os.tmpdir()`）已於`ci/d2-failure-tmp-upload`實作，本機check-workflow與負向控制、Quick 120 PASS（該檔§5-3末）；GitHub手動Full [Tests #324](https://github.com/tt-chin/yakyujinsei/actions/runs/46149315772)於`16e10be`為152 PASS（attempt 2；attempt 1因已刪分支使4個歷史基準無法到達而FAIL，已推送`fixture/*` tag修復）；§5-1失敗路徑驗證以[Tests #326](https://github.com/tt-chin/yakyujinsei/actions/runs/46155001491)（暫時分支，故意讓`design-tokens-03-e2e`失敗）完成：只有失敗batch產生`failure-tmp-5`，含失敗入口及同batch (b)／(c)原件，不含已上傳的`yakyujinsei-*`（該檔§5-3末）。[Tests #328](https://github.com/tt-chin/yakyujinsei/actions/runs/46163602277)補驗：下載的`design-tokens-03-copy-control/summary.json`與上傳前SHA-256一致，原件一致性驗收通過（見§5-3）。PR-2（runner記錄`tmpOutputs`）已於`ci/d2-runner-tmp-outputs`實作，本機`test-runner.test`與4個負向控制、Quick 120 PASS（該檔§5-4末）；GitHub手動Full [Tests #332](https://github.com/tt-chin/yakyujinsei/actions/runs/46249115414)於`02f8ea4`為152 PASS（全8 batch與aggregate成功，無failure-tmp artifact），batch 8 summary的22個入口都有`tmpOutputs`（Linux）。PR-3（collector以`--narrow-tmp`明示時，依runner名稱＋時間歸屬縮小失敗run的tmp必須範圍；runner另記`startedAtMs`／`endedAtMs`）已於`ci/d2-collector-narrow-tmp`實作，本機collector 66 PASS與負向控制（該檔§5-5）；collector仍未接入CI；GitHub手動Full未執行。
  - 完成條件：先起草必須保存的原件清單（A案，使用者核准，2026-11-28；文件，不改workflow），再確認容量與敏感路徑處理，接入並完成真實CI下載／還原驗證；不可用summary／log或hash代替原件。不得僅為本項重跑Full或刪除舊證據。
  - 依據：[保存缺口](docs/reviews/D2_G9_CI_EVIDENCE_ACCEPTANCE.md)、[分批限制](docs/reviews/LINUX_CI_FULL_1130_STABILITY_ACCEPTANCE.md)；[開發端決定](tasks/DEV_DECISIONS_2026-11-28.md) §2、[原件清單草案](tasks/D2_CI_MUST_PRESERVE_LIST.md)。

### 2.6 配點畫面視覺改善（1項）

- [ ] **UI-DICE-ALLOC-01** — `IMPLEMENTED_UNVERIFIED`（2026-11-29，2.3.3）。
  - 現況：骰子配點畫面的視覺改善提案（[提案](tasks/DICE_ALLOCATION_VISUAL_PROPOSAL.md)，PR #157）。code owner決定（PR #157留言，提案§8）：採A′＋B＋C；整列覆蓋層不採用，手機不閃現；B的資料來源採(a)，`player-ability.js`的`render()`只加一行由`hist`輸出的唯讀顯示資料，兩個凍結測試改為驗證該行恰好一次、其餘與基準一致；保留「今回 →（+n）」；飛入約300 ms；不做標記合併。
  - 讀屏（PR #157留言定案）：可投入時念出點數（「スタミナに5のサイコロを割り当てる」）；達上限的列念「スタミナ：上限に達しました」（骰子同時用完亦同）；骰子用完但未達上限的列只保留能力名稱與`aria-disabled="true"`，不加可見文字；剩餘骰子從有到無時由底部狀態欄播報配點完成一次。
  - 實作（`feat/dice-allocation-visuals` `5c0e650`，2.3.3，R2／PATCH）：`player-ability.js`只加輸出`hist`的一行`data-allocated-dice`；點數圖、能力旁標記、A′、飛入、讀屏文字與完成播報在UI層。完成播報依使用者決定（2026-11-29）改用`#al-btm`外、不隨重繪消失的播報區（`#al-btm`每次重繪都會重建），播報文字與底部狀態欄相同，狀態欄本身不再設`aria-live`；A′的暫時隱藏以`<head>`內的樣式規則實作，不改`#act`的DOM。共用投影`decision-dom-comparison`以白名單驗證並移除新增節點；兩個凍結測試只允許該行恰好一次；`design-tokens-06`間距計數+2。
  - 本機驗證（2026-11-29，macOS＋Brave，非CI）：Quick 120 PASS／0 FAIL；Full專用且經過投影的`game-view-dom-e2e`（8 careers vs `4f39a73`）、`display-preferences-e2e`（基準`origin/main` `489430d`）、`trait-display-e2e`、`player-random-name-e2e`、`hof-first-ballot-e2e`、`design-tokens-09-e2e`個別PASS；`ui-redesign-allocation-e2e`新增檢查（320／390／1280×標準／大きめ下7顆標記單行不重疊、列高不變，四主題點數顏色，hover／鍵盤的A′隱藏與恢復，飛入、捲動與連續投入，完成播報與Undo後再播報，投影負向控制）並以5個變異確認會FAIL。GitHub手動Full：[Tests #341](https://github.com/tt-chin/yakyujinsei/actions/runs/46277189307)（`58494a0`）PASS 152/152，全8 batch與aggregate成功（`expected`／`acceptedPass` 152）；其後只加入本BACKLOG記錄。PR #160（→dev）待合併；Preview與iPhone Safari實機（快速連點、Undo／Reset後標記一致）未確認。
  - 同PR補正（2026-11-30，使用者指定）：手機／短視窗不再隱藏姓名補足行，恢復顯示既有守位、投手角色、選手類型與天才印記；寬PC仍為行內顯示。純CSS顯示修正（R2表示例外），無狀態／RNG改動，併入2.3.3。補充shell E2E的SP／MR／CL／DH／SS與角色缺省、7種視窗及標準／大字檢查。更新摘要檢查、design-tokens-06（11項）、E2E語法及diff檢查PASS；shell E2E為BLOCKED（環境Chromium執行檔缺失，下載被403阻擋），Preview與Safari未確認。先前Full #341只對應原58494a0，不涵蓋本補正。
  - 補正PR #161（2026-11-30，PR #160 code owner留言，使用者授權另開PR）：A′暫時隱藏的解除依投入方式區分。滑鼠投入維持「指標移出原列或焦點移到他處」；鍵盤（Enter／Space）投入只在焦點離開原列時解除（Tab或blur到document），只移動滑鼠不解除。原實作的`pointermove`與`focusin`共用判斷，以留言的三步驟在`7cd6c60`重現（新E2E斷言FAIL）。`allocation-presentation.js`記錄投入方式（只計可投入列的Enter／Space），併入2.3.3。`ui-redesign-allocation-e2e`補滑鼠只移動指標、鍵盤Enter＋Tab、Space＋blur、上限列Enter後無pointerdown的click；6個負向控制均exit 1／`ERR_ASSERTION`（「指標移動永不解除」在補滑鼠檢查前未被抓到：原測試點擊「元に戻す」時已先以focusin解除）。本機驗證（2026-11-30，macOS＋Brave，非CI，`90c4caf`＋本補正，與dev `bb1eabb`同tree）：Quick 120 PASS／0 FAIL（含`ui-redesign-shell-e2e` PASS）；`game-view-dom-e2e`（vs `4f39a73`）、`display-preferences-e2e`（基準`489430d`）、`trait-display-e2e`、`player-random-name-e2e`、`hof-first-ballot-e2e`、`design-tokens-09-e2e`個別PASS。GitHub手動Full未執行；Preview與iPhone Safari未確認。
  - 完成條件：本項先實作，COPY-02第2批（PR #158）在其後實作。屬R2純顯示變更（不改資料、計算規則、事件順序、RNG）；版本依合併順序採番。本機相關E2E與Quick；320px＋大きめ＋7顆投入同一能力不換行、不重疊、列高不變；四種主題、`prefers-reduced-motion`；Preview以iPhone Safari確認快速連點與Undo／Reset後標記一致。
  - 依據：[提案](tasks/DICE_ALLOCATION_VISUAL_PROPOSAL.md) §5、§6、§8。

### 2.7 版面改版（1項）

- [ ] **UI-STAT-LAYOUT-01** — `DECIDED / NOT_IMPLEMENTED`（2026-11-29）。
  - 現況：成績表版面改版的提案與 POC 截圖（[提案](tasks/STAT_LAYOUT_PROPOSAL.md)，PR #159）。參考 MLB.com、CPBL 官網的欄位排列，以及愛爾達、緯來轉播字卡的排列方式，不使用其配色與標誌。code owner 決定（PR #159 留言，提案 §8）：採B＋C混用。桌機左欄與手機摘要用C1；手機的年度別與引退年表用C2（打序卡式，點開看完整成績）；桌機年表與共有画像用B（表格、不分頁）。C3暫緩，C2′不採用；不新增`lv`等存檔欄位；配色採(a)，保留主題機制；引退年表標題沿用COPY-02第2批（#158）的「キャリア年表（プロ成績）」。
  - 追加決定（PR #159留言，提案§8）：桌機左欄採C1，只在現有側欄加入成績摘要；C1′（整欄字卡化）超出成績表範圍，留作後續提案。本批不加故障リスク燈號，保留現有百分比。
  - 第一批實作計畫草案（2026-11-30，`tasks/STAT_LAYOUT_BATCH1_PLAN.md`，與第一批實作分支一同提交，尚未進版控）：讀碼確認職業年度列`S.log[].st`有每季數值（年度別現只顯示`row.line`字串）、現所屬層級通算＝`statsByLevel[S.lv]`、與COPY-02第2批（只改`docs/src/engine/`）無檔案重疊；列出待決細節D1～D8的建議（摘要6欄、不加識別帶、1100px切換、C2每年單層展開含イベント、C2固定3個關鍵數字、推估註記、特殊列）、網頁與共有画像共用欄名表（母語校對對象）及受影響測試。開工前關卡：日文欄名母語校對（審查人選未定；先校對再實作，或先以共用欄名表實作、合併前校對，待決）；D1～D8待確認。
  - 完成條件：分兩批實作，每批屬R2、版本為MINOR（依合併順序採番）。第一批為桌機左欄、手機摘要、キャリア→年度別；第二批為引退畫面、共有画像，並含通算表補打数／四球及390px打者「通算成績」數字斷行的修正（決定8）。引退畫面的表格改由UI模組唯讀產生，`endGame`的RNG呼叫順序不變，以S／RNG前後比對證明。正式實作前完成日文欄名母語校對，網頁與共有画像共用欄名表。各批完成本機相關E2E與Quick；第二批須GitHub手動Full PASS；各批Preview確認。
  - 依據：[提案](tasks/STAT_LAYOUT_PROPOSAL.md) §2（現行資料限制）、§5（影響測試）、§8（決定）。

## 3. 文件與歷史索引

- 已完成80項的ID、結案範圍、歷史PASS／FAIL、開發過程與原始量測，保留於[整理前固定Git版本](https://github.com/tt-chin/yakyujinsei/blob/b56b5c4f6188ce002ac0037608469286c8e3753d/BACKLOG.md)。不在待辦檔重複收錄已完成清單。
- 2026-11-28結案：TEST-DISPLAY-ENTER-TIMEOUT-01 由 PR #137（`3a4495d`）修正並併入dev（`158ffff`）；原因、修正與負向控制見該commit的BACKLOG條目與PR說明。
- 2026-11-28結案：REFACTOR-AUDIT-01 依[開發端決定](tasks/DEV_DECISIONS_2026-11-28.md) §5（使用者核准）以決定結案：overlay與21個舊本體已刪除（`22e33e0`、`34c9c7b`，靜態確認）；`S.*`以外的動態寫入、頂層覆寫與各市場路線callback可達性列為已接受風險，日後若再重構由該計畫自行提出證據。
- 2026-11-28結案：TEST-EVENT-SIGSEGV-01 依[開發端決定](tasks/DEV_DECISIONS_2026-11-28.md) §1（A案，使用者核准），統一runner只在darwin-arm64執行`event-integration.test`時加`--no-sparkplug`（PR #144，dev `d3ade55`）。Node 24.14.0 darwin-arm64平行32量測：不加參數1,280次中23次SIGSEGV（負向對照），加參數1,280次0次；本機Quick 119 PASS／0 FAIL；dev push的[Tests #46124389692](https://github.com/tt-chin/yakyujinsei/actions/runs/46124389692) Quick 119 PASS／0 FAIL，Linux上此入口仍以`node tests/event-integration.test.mjs`執行。V8 SIGSEGV本身未修正，只以停用Sparkplug迴避。
- 2026-11-28結案：AUD-02 依[開發端決定](tasks/DEV_DECISIONS_2026-11-28.md) §3、§4（使用者核准）：4項差異以文件處理（#143）；「成本低」群組03a／03b／03c、06d、14c的測試由PR #146（`34712bf`，dev `f20260b`）補上，GitHub手動Full [Tests #46124622303](https://github.com/tt-chin/yakyujinsei/actions/runs/46124622303) 152 PASS／0 FAIL（`expected`／`acceptedPass` 152）；其餘需實際執行的列記為殘餘未驗證，不宣稱已驗收。列別、觀察（浮點x.5邊界等）與殘餘清單見[AUD-02分類](docs/reviews/AUD_02_TRIAGE_2026-11-28.md)末段追記。
- 2026-11-28結案：HOF-PITCHER-BALANCE-01 依code owner決定A（PR #142留言，[待決事項B](tasks/CODE_OWNER_DECISIONS_2026-11-28B.md) §1）維持現行投手殿堂評分，本輪研究結案：現行公式不計HLD；S4樣本中繼投手每季分數中位數83、先發197；25組配對只有13組由偏先發策略得分較高，且受一軍季數、角色轉換與樣本規模影響，證據不足以決定新的HLD權重或門檻。不改評分公式、係數或門檻。依據：[S4](docs/reviews/HOF_NATURAL_SAMPLE_S4.md)、[批准範圍](tasks/HOF_JERSEY_APPROVED_SPEC.md)。
- 2026-11-28結案：HOF-NATURAL-SAMPLE-01 依code owner決定A（PR #142留言，[待決事項B](tasks/CODE_OWNER_DECISIONS_2026-11-28B.md) §2）停在S4、記錄限制後結案：保留S1～S4結果；以MLB為目標的36條生涯有24條未赴美、取樣早於海外報價修正、MLB樣本不足、未達4,000條有效生涯目標。延續#120，S5保留未授權，不執行4,000條或其他擴大批次；日後重啟需另案核准研究範圍與執行環境。依據：[研究計畫](tasks/HOF_NATURAL_SAMPLE_PLAN.md)、[S3b](docs/reviews/HOF_NATURAL_SAMPLE_S3B.md)、[S4](docs/reviews/HOF_NATURAL_SAMPLE_S4.md)。
- 實機驗收為使用者回報，不補造裝置／OS與逐項紀錄；CI PASS只對應實際受驗SHA。
- 詳細設計及未實作定案放在`tasks/`，驗證過程放在`docs/reviews/`或固定Git證據；封存資料只供追溯，不自動成為現行規則。
- 共同開發、測試、RNG、版本與公開流程引用AGENTS，不在本檔重訂。後續工作需按各項既有授權與完成條件進行。
