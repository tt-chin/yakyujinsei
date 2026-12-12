# BACKLOG — 野球人生（日文版）

本檔只管理未實作、未確認、待決策的工作及完成條件。現行行為見 [CURRENT_SPEC](CURRENT_SPEC.md)，版本變更見 [CHANGELOG](CHANGELOG.md)，玩家摘要見 [RELEASE_NOTES](RELEASE_NOTES.md)，開發與交付規則見 [AGENTS](AGENTS.md)。

## 遊び方リニューアル（2.5.0）

- [ ] Previewと実機iPhone Safariで独立ページ、章リンク、ゲーム内ダイアログ、文字拡大とスクロール復元を確認する。
- [ ] Tests #357の修正後、GitHub Quickのテスト本体・job全体の時間を同じRunner設定で比較する。最終SHA `77438ec4a41451c81ebdcd88ec24825a7644cce7` の[手動Full #362](https://github.com/tt-chin/yakyujinsei/actions/runs/47477438765)は162/162 PASSで確認済み（`5da2d5c`のFull #359はFAIL、その後修正）。[検証範囲](scripts/TESTING.md#tests-357-の修正と-quick-の代表ケース)

## ゲーム内不具合報告（2.4.0）

- 画像アップロードを削除した2.4.0のローカル検証はAPI 11グループ、ブラウザー90断言PASS。2.4.0はdevへpush済み（8f4f187）。Previewでの実送信は未確認。
- `8f4f187`ではQuickの`award-identity-policy.test`（`main.js`の承認済み接続一覧に不具合報告のimport／初期化がない）と`design-tokens-06.test`（`bug-report.css`の字級1・間隔10か所で総数82≠81、241≠231）がFAIL（未変更の`8f4f187`で再現）。`fix/copy-02-batch2-impl`で、2.4.0仕様どおりの2行を承認一覧へ追加し、`bug-report.css`のtokenを個別に厳密断言して総数から除外（製品コード不変、版号不変）。3つの負向制御（間隔・字級tokenの追加、`main.js`の1行追加）は新しい断言でFAIL。
- devの修正コミット `11e9aeceaa7bc90105614b4550742e8495322f18` は [Quick #353](https://github.com/tt-chin/yakyujinsei/actions/runs/47444915306) 成功、[手動Full #354](https://github.com/tt-chin/yakyujinsei/actions/runs/47447618695) 162/162 PASS。PR #163は最新devを取り込み、重複した回報テストの修正を統合し、COPY-02の比較検証を保持。PR #163はdevへマージ済み（`d1982c6`）で、マージ後の最終SHA `d1982c687aa0c7bcaf51b82152df69877c5ab4a9` は[手動Full #356](https://github.com/tt-chin/yakyujinsei/actions/runs/47451951802) 162/162 PASS。
- [ ] 管理者の固定受信先と送信ドメインは設定済み（ユーザー報告）。環境別D1 bindingと残りのPages設定を確認する。[設定・保守手順](ops/bug-reports/README.md)。
- [ ] 設定後のPreviewで実際のD1保存と管理者通知、Reply-To、受理番号を確認。mockを実保存／実寄信PASSと扱わない。
- [ ] 実機iPhone Safariでフォーム入力・送信、鍵盤中のスクロール、縦横・URLバー変化を受入。ローカルChromeの手機幅は代替の模擬検証のみ。
- [ ] R3：GitHub手動Full（ユーザー実施）とPreview受入後、明示承認を受けて本番反映。本機Full・dispatch／main反映は行わない。

## Tests #344／#345 後続確認

- [x] 同じ6 FAILのテスト側修正は `cf59a9c4f2926d298748ed8588616b1479b3270e` の[Quick #346](https://github.com/tt-chin/yakyujinsei/actions/runs/46372022697)で126 PASS／0 FAIL／SKIP／BLOCKED。Cloudflare Pagesも同SHAで成功。製品コード・版号・凍結基準は変更していない。後続の統合確認：2.3.4の修正を含む2.3.6は下記の手動Full #348で159／159 PASS。Preview／実機の受入は各項目に記録する。ローカルは依頼どおり関連入口のみ。失敗原因・比較範囲・実行記録は[TESTING](scripts/TESTING.md)の「Tests #344／#345」を参照。この結果追記はBACKLOGだけのR0変更で、検証済みコードとテストは同一。再テスト不要であり、新SHAでQuickを実行したとは扱わない。
- [x] [Tests #347](https://github.com/tt-chin/yakyujinsei/actions/runs/46407834795)（`6fcf4ea`、手動Full）は143 PASS／15 FAIL。2.3.6（`fix/npb-registration-load-init`）で読込時の`npbRegistration`初期化を2.3.4未満のセーブの移行だけに限定し、歴史比較を検証付き投影で追従。本機は15入口中13入口PASS、Quick 126 PASS。game-view-dom（jp3-outfielder-01）とcontract-salary（IF）の`contractStage` CONTROL／FA分岐は、code ownerがD（製品修正、seed変更・比較緩和なし）を選択（2026-11-30、PR #162留言）。DESIGN_ONLY調査は完了：旧版のtrueは5年旗標でなく他リーグからの移籍規則で、2.3.4のNPB季末上書きがKBO／CPBLの判定へ持ち越されていた（v1.3.0 §4.3「NPB門檻で上書きしない」と不一致）。差分は移籍年度の明細ラベルだけで、年俸・契約年数・移籍・RNGは不変。code ownerがD1(a)（closure）を承認（2026-12-01）し、2.3.6へ実装：同じ季末のKBO／CPBL契約（海外移籍オファー、降格時CPBL1、海外FA市場）だけに季末窓を持ち越す。本機でcontract-salary・game-view-dom全8生涯PASS、`6baf268`比較は`faElig`／`contractStage`のみ、季末再読込はlive一致、Quick 127 PASS、[設計](tasks/NPB_FAELIG_CROSS_LEAGUE_DESIGN.md)。[Tests #348](https://github.com/tt-chin/yakyujinsei/actions/runs/46672103917)（`c07b167`、手動Full）は159／159 PASS。PR #162はdevへ併合（`954f23b`、`c07b167`と同一ツリー）、dev Quick [#349](https://github.com/tt-chin/yakyujinsei/actions/runs/46676655904) 127 PASS、PreviewはVERSION 2.3.6を配信。ユーザーが実機受入完了を報告（2026-12-04）。main反映は未実施。詳細は[TESTING](scripts/TESTING.md)の「Tests #347」。

## アマチュア成績回顧の表示統一（2.3.5）

- [x] 実装済み・実機受入完了（2026-12-04、ユーザー報告）。主な記録／引退年表／共有PNG／キャリア年度別で能力点注記のみ省略。関連単体とP／IF・390／1280pxの旧存檔読込／4画面・計測前の整形・生データ／当季カード／S／RNG不変を確認。Quick／Fullは本機未実行。2.3.5の変更を含む2.3.6の統合版は手動Full #348（`c07b167`）で159／159 PASS。

## NPB FA 登録進度修正（2.3.4）

- [x] 実装済み・GitHub Full確認済み、実機受入完了（2026-12-04、ユーザー報告）。NPB初回8／9、再行使3／4、未行使留隊／宣言残留／取消、旅外帰国、145日端数、旧存檔下限を関連単体で確認。頁首は「発展途上型」のみ省略。旧データの正確な通算復元を保証せず「以上（旧記録）」を表示する。2.3.6の統合版で手動Full #348（`c07b167`）159／159 PASS、dev Quick #349（`954f23b`）127 PASS。2.3.4単独のFull結果ではない。

## 1. 最新進度總覽

- Preview實機驗收的待驗項目已整理為[Preview實機驗收清單](tasks/PREVIEW_ACCEPTANCE_CHECKLIST.md)（2026-12-12，dev `5a86e27`／2.8.0；含固定seed路線）。驗收結果仍記錄在各項目，清單不作為驗收紀錄。

- ホーム年度履歴（2.2.0）：8年度上限廃止、閉じた年度の詳細DOMを解放、年初セーブv3に完了年度のカードと当時の年俸明細を保存。v2は読込以降の履歴を蓄積する。2 MiB上限維持。390pxのdev Previewで開始・跨年・再開・折りたたみを確認。2.2.0 Preview配信確認、[Quick #294](https://github.com/tt-chin/yakyujinsei/actions/runs/45827896512)は `808216cdf041bf18cf38fcf2b85be6d74606057a` でPASS。[Full #293](https://github.com/tt-chin/yakyujinsei/actions/runs/45826779978)の旧SHAは141 PASS／7 FAIL。5入口の後続修正は[実作計畫](tasks/NPB_MLB_SEASON_END_IMPLEMENTATION_PLAN.md) §11。PR #131（dev→main）の[Full #297](https://github.com/tt-chin/yakyujinsei/actions/runs/45838234691)は `1477317ab6ba80ff27e111cd996ae6b415122649` で149 PASS／0 FAIL。PR #131はmainへ反映済み（スクリーンショット用のPR #132 revert後、PR #133で復元。main `489430d` のtreeは `1477317` と同一）。実機受入はユーザー確認済み（2026-12-05）。

- 2.1.0：[Full #286](https://github.com/tt-chin/yakyujinsei/actions/runs/45549669028)的10項失敗已修正，本地相關E2E及Quick（115 PASS）通過；修正提交的Full已由[Full #297](https://github.com/tt-chin/yakyujinsei/actions/runs/45838234691)（`1477317`）涵蓋，尚待Safari實機排序確認。原失敗與修正範圍見[測試說明](scripts/TESTING.md)；PR #128入札方案與保有權年度海外報價已實作（2026-11-25，使用者授權），已合併dev（`00fc40d`）；[Full #289](https://github.com/tt-chin/yakyujinsei/actions/runs/45645665227)為143 PASS／4 FAIL（歷史生涯比對），PR #130修正於`197aef4f03be19b312d44c2421c6af2c7b6b4328`經[Tests #291](https://github.com/tt-chin/yakyujinsei/actions/runs/45778946981) Full PASS；PR #130後續收緊`contract-salary-e2e`／`kbo-renewal-e2e`的季末比對判定，`f4215c553cbe0d11d17293ad38ddc1912a946543`經[Tests #300](https://github.com/tt-chin/yakyujinsei/actions/runs/46021284417) Full 149 PASS／0 FAIL（見[實作計畫](tasks/NPB_MLB_SEASON_END_IMPLEMENTATION_PLAN.md) §11）；延長交涉年的順序由code owner決定(a)（2026-11-28），2.3.0於`feat/season-end-extension-order`實作（計畫§12），`1524687`經[Tests #311](https://github.com/tt-chin/yakyujinsei/actions/runs/46105290500) Full 150 PASS；依code owner留言補E2E後，最終SHA `36c44680d338310c5890fe50ecf8d88136e57e07` 經[Tests #312](https://github.com/tt-chin/yakyujinsei/actions/runs/46109049151) Full 150 PASS，PR #140已併dev（`f02b7cd`），待Preview確認。
- TEST-RELEASE-NOTES-LIMITS-01已結案（2026-11-28）：唯讀`tests/release-notes.test.mjs`納入Quick／Full／Audit（PR #138，dev `e0fc269`）；每版1～3條、每條80字、生成一致等9種不合法輸入於本機負向控制均exit 1／`ERR_ASSERTION`；CI已執行（[Tests #308](https://github.com/tt-chin/yakyujinsei/actions/runs/46101274962) Full、#309、#310，其後Full #312／#314亦含此入口），測試失敗即令CI失敗。未曾在CI實際注入不合法摘要。2.1.0依code owner決定合併為3條，未放寬規則。
- 2.0.0開發已告一段落，目前已交付功能的實機驗收已由使用者確認完成。未來依AGENTS第9章正常採番，不再固定2.0.0。
- 受驗提交 `875a8af62189e7ddcc2eac27afd3c80783d45210` 的 [Quick #280](https://github.com/tt-chin/yakyujinsei/actions/runs/45510842813) 與 [Full #281](https://github.com/tt-chin/yakyujinsei/actions/runs/45512251900) 均成功；Full 146 PASS、0 FAIL／SKIP／BLOCKED。此結果只對應該提交，不代表後續提交已執行Full。
- 第2節仍有 **12項未結案工作**。已完成功能不重列待驗收；研究、全量稽核及CI證據封存仍各自保留。本次整理不構成新實作或正式發布授權。

## 2. 未完成工作

### 2.1 規格、架構與文案稽核（3項）

- [ ] **COPY-01** — `IMPLEMENTED_UNVERIFIED`。
  - 剩餘：第二、三批的Preview確認；全量清查已移至COPY-02。COPY-001～005已完成，不重做；023／024已移除。第二批（2.2.1，2026-11-28使用者核准）已實作006～012、014、015、027（採「（能力名は潜在能力以上のため、ポイントを変換）」）、028、030～033；011／012／031採報告08:57建議，015不加「端末によって」。`fix/copy-01-batch2` `1b94de747614c194a34e62f4735d88c5d0689d53` 經[Tests #302](https://github.com/tt-chin/yakyujinsei/actions/runs/46040174220) Full 149 PASS／0 FAIL，本機Quick 117 PASS；dev Preview與390px「Nシーズン」換行尚未確認。第三批（2.3.1，code owner決定見[待決事項](tasks/CODE_OWNER_DECISIONS_2026-11-28.md) §2、§3）：029採A案，共有画像通算行改「主要4リーグ一軍通算」並只合計statsByLevel的NPB1／MLB／KBO1／CPBL1，無可確認一軍紀錄時不顯示；013改「年俸（万円）」，於`fix/copy-01-029-013`實作（PR #141），`1cf78248f159095ae54852deb4179f0a8b3b8327`經[Tests #314](https://github.com/tt-chin/yakyujinsei/actions/runs/46116069889) Full 151 PASS／0 FAIL，本機Quick 119 PASS；已併入dev（`3885d83`），第三批Preview驗收結果尚未記錄。
  - 完成條件：013須在Preview以iPhone Safari確認390px，並確認320px＋投手四欄＋大字級＋巨額年俸時標籤與數值完整顯示（無截斷、換行、重疊、橫向捲動），任一不通過則改回「年俸（万）」；029 Preview確認共有画像通算行；第二批Preview確認。以上確認後COPY-01結案，全量清查移至COPY-02。文案方向決定不等於全面實作授權。
  - 依據：[文案稽核與決定](docs/reviews/COPY_01_JAPANESE_TEXT_AUDIT.md)、[已完成五項](docs/reviews/COPY_01_P1_IMPLEMENTATION_ACCEPTANCE.md)；[開發端決定](tasks/DEV_DECISIONS_2026-11-28.md) §6。

- [ ] **COPY-02** — `SCOPE_PENDING / NOT_IMPLEMENTED`（2026-11-28，自COPY-01分出）。
  - 剩餘：全量可到達日文文案、術語及畫面位置清查。盤點TSV（基準`54aa2ce`，早於第三批）扣除事件卡與人名、隊名、主資料後剩1,724行；另併入018（原「維持」判斷已失效，現行選項見`career-movement.js:253-254`）及25個未編號待審候選。020／021經查投手個人賞D2已於1.13.0實作，原「等待D2」前提不成立。殿堂評價理由文字N1：沢村賞也顯示「最優秀投手賞受賞による評価」（讀碼推論未實跑）。code owner決定（2026-11-28，PR #147留言，[提案](tasks/COPY_02_SCOPE_PROPOSAL.md) §8）：020／021以「維持」結案；N1依實際獎項顯示理由（沢村賞「沢村賞受賞による評価」），以固定案例驗證兩種獎項及引退畫面；先進行第0批（最新dev重新掃描、更新TSV與候選位置、分開純顯示文案與判定／相容字串），1,724行為舊基準；第1批對象須另行確認；母語審查人選未定。第0批已完成（2026-11-28，基準`a56ea9c`）：[重新盤點](docs/reviews/COPY_02_INVENTORY_2026-11-28.md)以`tools/copy-inventory/scan.mjs`（納入版控）重掃3,380筆並新增usage分類；對應舊1,724行的範圍為1,716筆（DISPLAY 1,283／JUDGMENT 210／UNKNOWN 206／COMPAT 17）；25候選的現行位置與第1批實際對象已列出。第1批範圍已由code owner決定（PR #148留言，[提案](tasks/COPY_02_SCOPE_PROPOSAL.md) §8-5）：N1、018、#1～#5、#22敘事文案；#5只改本文、保留卡片標題；#22的`career-retirement.js:195`、`:345`保留。第1批改寫提案（[提案](tasks/COPY_02_BATCH1_PROPOSAL.md)，PR #152）經code owner修訂#4、#22 `:187`文案與N1驗證項後併入dev（`0dab473`）。第1批已於`fix/copy-02-batch1-impl`實作為2.3.2：N1依授獎identity選理由（沢村賞優先於最優秀投手賞、MVP優先不變；沢村賞只在有完成的受賞Decision時計入，與既往相同），文案依提案§1；歷史比對以`tests/support/copy-02-comparison.mjs`將新文案對回舊文案。本機驗證（2026-11-29，macOS＋Brave，非CI）：Quick 120 PASS；Full專用的`game-view-dom-e2e`、`display-preferences-e2e`（基準`origin/main`）、`hof-retirement-policy-e2e`、`trait-display-e2e`、`hof-first-ballot-e2e`個別執行PASS；N1以P08實際產生的沢村賞Decision確認政策結果，並以真實`endGame`在390px顯示「NPB スター選手（沢村賞受賞による評価）」（僅沢村賞、兩者皆有兩例）。GitHub手動Full：Tests #331（run 46218726111，`29765d6`）PASS 152/152，全8 batch與aggregate成功，無failure-tmp artifact。PR #154併入dev（`1febff1`），使用者已確認Preview（2026-11-29），第1批完成；本項其餘範圍仍未完成。
  - 第2批（表記統一，[提案](tasks/COPY_02_BATCH2_PROPOSAL.md) §7決定、§8實作記錄）：於`fix/copy-02-batch2-impl`實作為2.4.1（R2／PATCH，基準dev `8f4f187`）。5個engine檔11處顯示文字（サイコロ、潜在能力上限、来季、全形括號、引退年表標題「キャリア年表（プロ成績）」）；#24 `:95`依使用者決定（2026-12-05）保留`dn`標示。`S.log`寫入字串、#8全明星舊字串、收入分類名不改。歷史比對以`tests/support/copy-02-comparison.mjs`第2批對照（第2批marker判定、依檔案每組恰好一次）對回舊文案。本機驗證（2026-12-05，macOS＋Brave，非CI）：相關單元PASS；`ui-redesign-review-e2e`、`ui-redesign-allocation-e2e`、`trait-display-e2e`、`full-power-pitching-e2e`（`--part=fixtures`）、`hof-retirement-policy-e2e`、`kbo-renewal-e2e`、`season-summary-e2e`、`bug-report-e2e`、`game-view-dom-e2e`（8 careers vs `4f39a73`）、`display-preferences-e2e`（基準`origin/main` `489430d`）個別PASS；7個負向控制（刪除單組對照）均exit 1／`ERR_ASSERTION`；5檔現行原始碼經第2批還原後與`8f4f187`逐位元組一致；320／390／1440px引退年表標題與共有画像副標題的前後截圖無截斷、重疊。Quick 128 PASS／2 FAIL：`award-identity-policy.test`（`main.js`的2.4.0不具合報告接線）與`design-tokens-06.test`（字級使用處82≠81），在未修改的`8f4f187`上同樣FAIL，屬2.4.0既有問題、不在本批範圍。已由PR #163併入dev（`d1982c6`），GitHub手動Full [Tests #356](https://github.com/tt-chin/yakyujinsei/actions/runs/47451951802) 162/162 PASS；Preview未確認。
  - 第3批（待確認候選#11、#12、#17、#18、#20、#21、#23、#25，[提案](tasks/COPY_02_BATCH3_PROPOSAL.md)，基準dev `1e7d62d`，2026-12-05提出，只改文件）：讀碼判定7項建議維持（#11舊獎項別名、#12專名、#17、#20已核准標籤、#21、#23只在CPBL顯示、#25不顯示）；code owner決定（PR #166留言，2026-12-05，[提案](tasks/COPY_02_BATCH3_PROPOSAL.md) §6）：#18採(b)，年俸明細欄名改「ポスティング譲渡金」，說明移到金額後為「（球団への支払い・生涯収入には含まれません）」，另案實作、只改年俸明細顯示，驗收320／390px與大字級；#17「残当」保留。#18已於PR #168實作（2.7.1，數值獨佔一列、維持靠右；320／390／1280px×標準／大字級驗收），已併入dev（`a3c6138`）。
  - 第4批（依畫面分群，[提案](tasks/COPY_02_BATCH4_PROPOSAL.md)，基準dev `a3c6138`，2026-12-05，只改文件，PR #169併入dev `dd460e6`）：重掃後範圍內DISPLAY 1,351筆，分為A戀愛事件99／B業餘期69／C球季進行266／D移籍・契約282／E引退・共有画像239／F紀錄173／G外殼・系統223；`stat-columns.js`（G1校對對象）建議排除。code owner決定（2026-12-05，對話中）：第一群為A群（`player-romance.js`，列入94筆，姓名、隠し称号標題、效果標記與COPY-027文案不列入），母語審查人為code owner；其餘群的順序與對象於各批提出時確認。A群改寫前後對照（11筆改寫、83筆維持，390px截圖，提案§8、§9）經code owner同意，於`fix/copy-02-batch4-romance`實作（R2／PATCH 2.7.2），已由PR #170併入dev（`9a10c64`），Preview未確認。E群（引退・共有画像）：對象與子群E1～E3提案已由PR #171併入dev（`00b5a5e`，只改文件）；code owner決定依E1→E2→E3進行、`:87`／`:100`列入E1、「KBOフューチャース」另立項目（2026-12-12，對話中，提案§10.7）。E1改寫前後對照（70筆中改寫21筆，390px截圖，提案§11、§12，[PR #182](https://github.com/tt-chin/yakyujinsei/pull/182)）經code owner同意（PR #182留言，2026-12-12，提案§10.7-4～6）：`:173`保留台灣早餐店情境只潤飾日文；實作時`farewell()`以CPBL、MLB各投手、野手共四例驗證（投手版無「最後の打席」），並以新版便條紙卡片與實際觸發的事件驗收320／390px與大字級。E1實作（R2／PATCH）未開始。
  - 完成條件：先另定範圍、分批方式與優先度並經核准，再依批實作，每批屬R2／PATCH；範圍決定不等於全面實作授權。
  - 依據：[盤點](docs/reviews/COPY_01_INVENTORY_2026-11-28.md)、[文案稽核](docs/reviews/COPY_01_JAPANESE_TEXT_AUDIT.md)、[開發端決定](tasks/DEV_DECISIONS_2026-11-28.md) §6、[COPY-02範圍提案](tasks/COPY_02_SCOPE_PROPOSAL.md)。

- [ ] **COPY-KBO-FUTURES-01** — `NOT_IMPLEMENTED`（2026-12-12，自COPY-02第4批E群分出）。
  - 剩餘：KBO二軍聯盟名「KBOフューチャース」疑為「フューチャーズ」（Futures League的日文通稱）的誤植。正本在`engine/league-catalog.js:23`（主資料，COPY-02範圍外）；`ui/career-record.js:11`、`CURRENT_SPEC.md`（dev `5a86e27`時4處）及3個測試（`information-architecture.test`、`stat-summary.test`、`ui-redesign-review-e2e`）使用同一字串。
  - 完成條件：先決定是否更正及影響範圍（聯盟名的顯示與比對），經核准後實作，屬R2／PATCH。
  - 依據：[COPY-02第4批提案](tasks/COPY_02_BATCH4_PROPOSAL.md) §10.5、§10.7。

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

### 2.5 測試環境與證據保存（0項）

- D2-CI-ARTIFACT-01已依使用者決定A結案（2026-12-12），見§3。

### 2.6 版面改版（3項）

- [ ] **UI-STAT-LAYOUT-01** — 第一批`MERGED_TO_DEV / PREVIEW_PENDING`（2.6.0，PR #164於2026-12-05由code owner合併，合併commit `ead4b75`；PR上沒有G1校對回覆的紀錄，結果待確認）；第二批`MERGED_TO_DEV / PREVIEW_PENDING`（2.7.0；E1～E9依建議核准，F1～F5實作中追加核准，使用者，2026-12-05；見[第二批計畫](tasks/STAT_LAYOUT_BATCH2_PLAN.md)；PR #165合併，合併commit `14ca04b`；分支最終SHA `c4b8379a7e90d4dbf39ffd0424f60a7ea4807e99`經[Tests #367](https://github.com/tt-chin/yakyujinsei/actions/runs/47510692440)手動Full 169 PASS／0 FAIL（`expected`／`acceptedPass` 169），合併commit本身未另跑Full；待Preview確認）。
  - 第一批（2.6.0）：桌機左欄與手機「能力・コンディション」的成績摘要、キャリア→年度別（≥1100px表格／以下C2卡片）已實作。本機（Brave）：相關單元／E2E與Quick（134 PASS，合併dev並升2.6.0後）通過；Full專用入口`game-view-dom-e2e`於合併後、`jersey`／`design-tokens-09`／`championship-intl --ui-only`／`hof-first-ballot`／`income-display`／`trait-display`／`contract-salary`於`e793fbe`前個別執行通過（第一批不需GitHub手動Full）。待辦：日文欄名母語校對（G1，審查人為code owner（使用者，2026-12-05），校對表貼於PR #164留言，合併前完成）、PR審查、Preview以iPhone Safari確認390／320px。
  - 現況：成績表版面改版的提案與 POC 截圖（[提案](tasks/STAT_LAYOUT_PROPOSAL.md)，PR #159）。參考 MLB.com、CPBL 官網的欄位排列，以及愛爾達、緯來轉播字卡的排列方式，不使用其配色與標誌。code owner 決定（PR #159 留言，提案 §8）：採B＋C混用。桌機左欄與手機摘要用C1；手機的年度別與引退年表用C2（打序卡式，點開看完整成績）；桌機年表與共有画像用B（表格、不分頁）。C3暫緩，C2′不採用；不新增`lv`等存檔欄位；配色採(a)，保留主題機制；引退年表標題沿用COPY-02第2批（#158）的「キャリア年表（プロ成績）」。
  - 追加決定（PR #159留言，提案§8）：桌機左欄採C1，只在現有側欄加入成績摘要；C1′（整欄字卡化）超出成績表範圍，留作後續提案。本批不加故障リスク燈號，保留現有百分比。
  - 第一批實作計畫草案（2026-11-30，`tasks/STAT_LAYOUT_BATCH1_PLAN.md`，已隨第一批分支進版控；D1～D8與G1(b)已由使用者核准，2026-12-05）：讀碼確認職業年度列`S.log[].st`有每季數值（年度別現只顯示`row.line`字串）、現所屬層級通算＝`statsByLevel[S.lv]`、與COPY-02第2批（只改`docs/src/engine/`）無檔案重疊；列出待決細節D1～D8的建議（摘要6欄、不加識別帶、1100px切換、C2每年單層展開含イベント、C2固定3個關鍵數字、推估註記、特殊列）、網頁與共有画像共用欄名表（母語校對對象）及受影響測試。開工前關卡（已解除）：日文欄名母語校對採G1(b)，先以共用欄名表實作、合併前校對（審查人為code owner（使用者，2026-12-05），校對表貼於PR #164留言）。
  - 完成條件：分兩批實作，每批屬R2、版本為MINOR（依合併順序採番）。第一批為桌機左欄、手機摘要、キャリア→年度別；第二批為引退畫面、共有画像，並含通算表補打数／四球及390px打者「通算成績」數字斷行的修正（決定8）。引退畫面的表格改由UI模組唯讀產生，`endGame`的RNG呼叫順序不變，以S／RNG前後比對證明。合併前完成日文欄名母語校對（G1(b)，使用者決定2026-12-05），網頁與共有画像共用欄名表。各批完成本機相關E2E與Quick；第二批須GitHub手動Full PASS；各批Preview確認。
  - 依據：[提案](tasks/STAT_LAYOUT_PROPOSAL.md) §2（現行資料限制）、§5（影響測試）、§8（決定）。

- [ ] **UI-THEME-STYLE-01** — `DECIDED / NOT_IMPLEMENTED`（2026-12-05）。
  - 現況：參考外部設計風格的配色主題 POC（[提案](tasks/THEME_STYLE_POC.md)）。基準dev `9a10c64`（2.7.2），本機注入主題CSS截圖、未改程式；候選`neon`、`blackgold`、`whiteboard`、`magical`，以現行`standard`／`night`對照。37組對比度規則：`neon`有4組未達，其餘三者（`whiteboard`、`magical`調整色值後）全數通過。
  - code owner決定（2026-12-05，PR #172留言，提案§7）：四套全部採用，保留現有主題，預設維持`standard`，玩家於「表示設定」切換。正式名稱與實作順序：①ホワイトボード（`whiteboard`）→②マジカル（`magical`，同意§6 A1～A3：主要按鈕漸層、Zen Maru Gothic、星形背景）→③黒金（`blackgold`，同意§6 A1：主要按鈕黑字）→④ネオン（`neon`）。
  - 完成條件：每套各一支實作PR，屬R2／MINOR（依合併順序採番）。各套：表示設定可切換、對比度規則全數通過、共有画像輸出確認、本機相關測試與Quick、Preview確認。`magical`另記錄字型載入方式，確認iPhone Safari、大字級、停用按鈕的可讀性及分享圖片輸出，並更新`CURRENT_SPEC.md`的主題token與字體規定；`neon`先修正POC中4組未達標的對比色值再加入。
  - 順序：依PR #175決定6（[版面組合提案](tasks/LAYOUT_COMBO_POC.md) §7、§10.7），等UI-LAYOUT-COMBO-01版面定案後再接入四套配色並驗收。
  - 依據：[提案](tasks/THEME_STYLE_POC.md) §3（一覽）、§6（共通事項）、§7（決定）。

- [ ] **UI-LAYOUT-COMBO-01** — `MERGED_TO_DEV / PREVIEW_PENDING`（2026-12-12：第一批[PR #177](https://github.com/tt-chin/yakyujinsei/pull/177)（2.8.0，`5a86e27`）、第二批[PR #179](https://github.com/tt-chin/yakyujinsei/pull/179)（2.9.0，[第二批計畫](tasks/LAYOUT_COMBO_BATCH2_PLAN.md)，`136a3d2`）、第三批[PR #180](https://github.com/tt-chin/yakyujinsei/pull/180)（2.10.0，共有画像改版，[第三批計畫](tasks/LAYOUT_COMBO_BATCH3_PLAN.md)，`3dca985`）與2.10.1修正[PR #187](https://github.com/tt-chin/yakyujinsei/pull/187)（`fbabc0e`）皆已併入dev（#179、#180、#187為stack #181）。各批GitHub手動Full PASS（見下方各批）。2026-12-12 確認 dev Preview 為 2.11.0，可驗收 2.8.0～2.10.1 的各批改動。剩餘：Preview實機驗收（[驗收清單](tasks/PREVIEW_ACCEPTANCE_CHECKLIST.md) A6、B區）與窄螢幕段階燈的code owner決定）。
  - 第一批進度（[實作計畫](tasks/LAYOUT_COMBO_IMPL_PLAN.md) §5.1，2.8.0，分支`feat/layout-combo-batch1`）：記分板頂部（Dela Gothic One／DotGothic16、降低展開高度）、手機捲動收合（可聚焦按鈕）、填色分頁、深色主題V1分隔線、球場照片只留標題畫面已實作；本機Quick 138 PASS／0 FAIL，`board-collapse-e2e` 30情境PASS，9支Full專用入口個別執行PASS，負向控制如預期FAIL；4主題×320／375／390×一般／大字級、PC 1280×800、字型讀取失敗截圖逐張檢視無新問題（`.claude/reports/layout-combo-batch1/`，不commit）。已commit（`069be6b`）並開PR #177。Full #1（run 48348998723）3項FAIL：`information-dialog-e2e`（測試點擊方式）、`ui-redesign-allocation-e2e`（回首頁時記分板狀態造成位置偏移，遊戲修正：還原位置時一併還原記分板狀態，在首頁再按ホーム不還原位置）、`share-image-intl-e2e`（既有版本號比對，dev `6aef9b6`已修正並合併）；修正後本機Quick 138 PASS／0 FAIL、`board-collapse-e2e` 32情境PASS，詳見計畫§5.1。Full #2（run 48361446793，`d5a5fae`）PASS 172/172。已併入dev（PR #177，合併commit `5a86e27`，2026-12-11）。未完成：Preview（☰選單、表示設定、確認對話框、iPhone Safari／Android Chrome觸控收合與捲動位置）。★標籤、便條紙卡片、共有画像canvas字型等屬第二、三批。
  - 第二批進度（[第二批計畫](tasks/LAYOUT_COMBO_BATCH2_PLAN.md)，2.9.0，分支`feat/layout-combo-batch2`）：便條紙事件卡（交替傾斜、表格卡不傾斜、膠帶）、金色卡★「重要イベント」標籤（新卡、特性歸檔、展開過年度時付加）、年度標題、能力列、膠囊主按鈕、面板與引退標題字體已實作；本機Quick 140 PASS／0 FAIL，Full專用入口個別執行PASS，負向控制如預期FAIL。reviewer指出引退回顧以標題比對`通算評価`卡會因★失效，已改為忽略標籤比對並加E2E。與計畫差異：`board-collapse-e2e`拆為兩條生涯（320×568大字級查NPBドラフトへ、375×667大字級查換季選擇；可捲動收合次數門檻只要求前者）。GitHub手動Full [Tests #48803551120](https://github.com/tt-chin/yakyujinsei/actions/runs/48803551120)（`b541ddf`）：attempt 1 為173／174（`player-random-name-e2e`按Space後名字未更新，2.96s FAIL；本分支未改該按鈕與模組，本機Brave 3次PASS，原因未確認），Re-run all jobs後attempt 2 為`{"status":"PASS","expected":174,"acceptedPass":174}`。已併入dev（PR #179，合併commit `136a3d2`，2026-12-12）。未完成：Preview實機驗收（4主題截圖重拍已於2026-12-12完成，見下方收尾驗證）。
  - 第三批進度（[第三批計畫](tasks/LAYOUT_COMBO_BATCH3_PLAN.md)，2.10.0，分支`feat/layout-combo-batch3`）：共有画像頂部改為`--band-*`色帶（選手名Dela Gothic One、在籍年與引退年齡DotGothic16）、區隔改雙線、通算評価★改膠囊、收入金額DotGothic16，以下內容下移34px。與計畫的差異：特性標籤沿用原配色、色帶下緣未加`--band-rule`線。比對測試改為逐區段（`tests/support/share-batch3.mjs`）：頂部帶、通算評価、收入不再逐像素比對，改比對文字、標籤座標與色票。reviewer 7項已修正（含`income-display-e2e`、`trait-display-e2e`兩支Full-only測試）；本機Quick 140 PASS，分享圖相關Full-only測試13支本機單獨PASS，負向控制7項FAIL如預期。GitHub手動Full：第1次（[run 48910450062](https://github.com/tt-chin/yakyujinsei/actions/runs/48910450062)，`361ccec`）173/174，`board-collapse-e2e`的375x667 season段失敗，原因為Playwright點擊前的自動捲動在慢速CPU上收回記分板（第二批放寬的同一檢查；本機CPU 4倍降速重現）；修正（`35cde60`，只改測試：改為直接觸發點擊，新增點擊時記分板須展開的斷言，負向控制拿掉`onHeightChange()`後FAIL）後第2次（[run 48914435746](https://github.com/tt-chin/yakyujinsei/actions/runs/48914435746)，`35cde60`）`{"status":"PASS","expected":174,"acceptedPass":174}`。同時修正CURRENT_SPEC 2.9.0的傾斜描述（只數可見卡片）。已併入dev（PR #180，合併commit `3dca985`，2026-12-12）。未完成：Preview實機驗收。
  - 收尾驗證（2026-12-12，`feat/layout-combo-batch3` `7ba3861`，本機、未改程式）：4主題對比度——`display-preferences.test` 162組、`note-layout.test` 36組PASS，涵蓋POC §10.5各組與第三批色帶各組。4主題截圖重拍——以`probe33-1`生涯跑30組（4主題×320／375／390×一般／大字級、PC 1280×800×4主題、字型讀取失敗2組），每組皆退休並產生共有画像、console錯誤0、無水平溢出；事件卡與★、年度標題、能力列、膠囊按鈕、引退標題、共有画像逐張檢視，無截字或重疊（`.claude/reports/layout-combo-batch3/`，不commit）。同主題各尺寸的共有画像PNG相同；字型讀取失敗時以備援字型繪製。觀察（非本批造成）：浮動「↓」（`decision-jump`，2.0.0起）會遮住部分按鈕；320px時「キャリア画像を作成しました」膠囊按鈕折成3行。`CURRENT_SPEC.md`已補齊2.8～2.10的版面規定：收合按鈕內容與讀屏名、判定暫停條件、<360px不顯示現在段階、色彩token表（`--band-*`、`--note-*`與被上書的token）、對比度基準、共有画像舊版比較句、各畫面章節的參照。
  - 上述兩項觀察的修正（2.10.1，R2／PATCH，分支`fix/layout-jump-share-wrap`，[PR #187](https://github.com/tt-chin/yakyujinsei/pull/187)，疊在`feat/layout-combo-batch3`之上，屬stack #181（#179 → #180 → #187，#187為3/3），已併入dev（合併commit `fbabc0e`，2026-12-12））：①浮動「↓」原本只避開選擇欄按鈕的中心，`#log`的按鈕（引退共有／保存）不在避開範圍，8組手機尺寸都蓋到保存與下載按鈕；改為也避開畫面內`#log`按鈕的整個範圍（候選位置在按鈕正上方／正下方），選擇欄的中心規則不變（`docs/src/ui/decision-presentation.js`）。②共有按鈕2組改為基準寬10em、放不下時改為上下排列（`docs/styles/note-layout.css`；不改`base.css`，以免影響`design-tokens-06`的規則形狀與`design-tokens-09-e2e`的computed style比對）；320px與大字級改為上下，375／390px一般字級維持並排，作成按鈕最多2行。本機（macOS＋Brave，非CI）：前後比較probe（standard／night×320／375／390×一般／大字級＋1280，共28組）修正後蓋到0組、無水平溢出、console錯誤0；`ui-redesign-decision-e2e`新增情境（390並排且箭頭位在兩按鈕中心之間、320上下排列）PASS，負向控制3項（還原JS、`#log`改為只避中心、拿掉CSS）皆以`ERR_ASSERTION` FAIL；reviewer 1項（測試按鈕未帶`#sh-save`／`#sh-dl`、未測到並排情況）已修正；Quick 140 PASS／0 FAIL；相關Full專用入口12支個別執行PASS（`design-tokens-07`／`-09`、`event-fix`、`event-system`、`hof-first-ballot`、`hof-retirement-policy`、`income-display`、`replay-share-theme --ui-only`、`share-image-intl`、`display-preferences`（基準`origin/main`）、`game-view-dom`、`smallschool-c`）。GitHub手動Full [run 48951644356](https://github.com/tt-chin/yakyujinsei/actions/runs/48951644356)（`7b655b3`，使用者指示由開發端觸發）：`{"status":"PASS","expected":174,"acceptedPass":174}`。Preview未確認。
  - 待code owner決定：寬度未滿360px時，收合列不顯示現在段階（第一批`069be6b`起，`docs/styles/board-layout.css`的`@media(max-width:359px)`；已依現況寫入CURRENT_SPEC 2.8.0節）。A：維持現狀。B：改為顯示，需縮短或拿掉選手名，或改兩行（違反「收合成一行」），屬R2／PATCH。已於[PR #180留言](https://github.com/tt-chin/yakyujinsei/pull/180#issuecomment-7642703642)詢問（2026-12-12，附320／375px收合截圖）；#180合併時尚未回覆，已於[PR #187留言](https://github.com/tt-chin/yakyujinsei/pull/187#issuecomment-7648983800)再次提醒，待回覆。
  - 現況：版面組合POC（[提案](tasks/LAYOUT_COMBO_POC.md)，PR #175，合併commit `aa2dd1a`）。基準dev `8c20a63`（2.7.2），本機注入CSS／JS截圖、未改程式；第二輪在4主題、320／375／390px、PC、大字級與字型載入失敗下驗證（提案§10）。
  - code owner決定（PR #175留言，提案§7）：主軸採組合A（記分板式頂部、填色分頁、現行圓角點數骰子、便條紙事件卡）；Dela Gothic One（Logo、選手名、引退標題）與DotGothic16（記分板數值）；球場照片只留標題畫面；ジャンル只取スローライフ的便條紙、能力列、膠囊按鈕，顏色隨主題；漫畫風、RPG風不加版面選項。
  - 第二輪追加決定（2026-12-08，PR #175留言，提案§10.7）：深色主題採V1（2px強調色分隔線）；金色事件保留★膠囊標籤，以HTML元素呈現，讀屏讀「重要イベント」不讀星號；降低展開時記分板高度並保留捲動收合，390×844配點畫面展開時內容區至少回到現行54%。
  - 完成條件：先提出實作計畫（分批與檔案範圍）經使用者核准；屬R2、MINOR（依合併順序採番）。收合改為可聚焦按鈕（`aria-expanded`、鍵盤、讀屏、reduced motion），320px與大字級不截字；★標籤與類別徽章並排驗收；記錄新字型載入方式與失敗備援；共有画像改canvas繪製並在繪製前確保字型已載入；4主題對比度規則全數通過；本機相關測試與Quick、PC／320／390px與大字級；Preview補驗☰選單、表示設定、確認對話框及iPhone Safari／Android Chrome觸控；更新`CURRENT_SPEC.md`的版面與字體規定。
  - 依據：[提案](tasks/LAYOUT_COMBO_POC.md) §7（決定）、§10.4（收合實測）、§10.6（已知問題）、§10.7（追加決定）。

### 2.7 品質工程（3項）

依[品質工程提案](tasks/GAME_QUALITY_PROPOSAL.md)（PR #176，合併commit `5247468`）的code owner留言（2026-12-08）登記。C～H未決定，不登記。

- [ ] **QA-REPLAY-01** — `DIRECTION_DECIDED / NOT_IMPLEMENTED`（提案A：選擇序列重現）。
  - code owner決定：先驗證重播，再接I-2。從開局重播需要完整選擇序列；若只保留當年序列，需搭配對應的年初存檔。確認重播後的遊戲狀態與RNG一致，再規劃中斷續玩。不具合報告預設不附玩家輸入的選手名，送出前讓玩家確認將附上的資料，維持不自動送出。
  - 完成條件（第一階段）：提出計畫經使用者核准；只在測試端記錄選擇序列並以正式引擎重播，固定seed的投手／野手生涯重播後`S`逐欄一致（含`rngState`），抽籤次數與順序不變；序列缺漏時明確回報無法重現。序列是否寫入存檔（R3）與錯誤擷取、回報附帶資料，依第一階段結果另案決定。
  - 第一階段計畫草案：[QA_REPLAY_PLAN](tasks/QA_REPLAY_PLAN.md)（2026-12-12，使用者核准，Q1～Q3採建議：只放手動Audit、第一階段只驗從開局重播、投手／野手各1條）。
  - 依據：[提案](tasks/GAME_QUALITY_PROPOSAL.md) §3 A、§5。

- [ ] **QA-FUZZ-01** — `DIRECTION_DECIDED / NOT_IMPLEMENTED`（提案B：隨機策略測試＋明示invariants）。
  - code owner決定：先放在手動Audit，不加入Quick。
  - 待決：案例數與執行時間上限；invariants逐條以`CURRENT_SPEC.md`確認。失敗輸出沿用QA-REPLAY-01的序列格式，排在其後。
  - 依據：[提案](tasks/GAME_QUALITY_PROPOSAL.md) §3 B。

- [ ] **UX-MOBILE-01** — `PARTIAL`（提案I：手機適配）。
  - I-1 #4頂部收合已由UI-LAYOUT-COMBO-01第一批實作（2.8.0，PR #177），驗收依該項。
  - 範圍：I-1其餘#1～#3、#5～#8（縮放限制、最小12px／特大字級、44px觸控目標、返回手勢、`theme-color`、manifest、`#log`讀屏）全部納入（使用者，2026-12-12）。完成條件：先提出實作計畫（分批、檔案範圍、順序）經核准；#8先以VoiceOver／TalkBack實測再決定做法；各批R2、PC／320／390px與大字級驗收、Preview與實機確認。I-2中斷續玩屬R3，接在QA-REPLAY-01之後。
  - 實作計畫草案：[UX_MOBILE_I1_PLAN](tasks/UX_MOBILE_I1_PLAN.md)（2026-12-12，4批，使用者核准，Q1～Q4採建議：最小12px只在≤1099px、新增「特大」×1.3、返回手勢只處理對話框、依第1→4批順序）。
  - 第1批（#1縮放限制、#6 `theme-color`、#7 manifest；2.11.0，R2／MINOR，分支`feat/ux-mobile-i1-batch1`，[PR #189](https://github.com/tt-chin/yakyujinsei/pull/189)，已加入stack #181）已實作：新增`docs/src/ui/theme-color.js`（`theme-color`取目前主題的`--bg`，遊戲畫面於啟動時與`yakyujinsei:displaychange`時更新，遊び方頁於載入時更新）、`docs/manifest.webmanifest`（short_name「野球人生」）與192／512px圖示；凍結檔`main.js`的核准置換鏈追加2組（`award-identity-policy.test`，使用者核准）；新增`mobile-head.test`、`theme-color-e2e`（Quick／Full／Audit）。本機（macOS＋Brave，非CI）Quick 142 PASS／0 FAIL，負向控制6項皆以`ERR_ASSERTION` FAIL。GitHub手動Full [Tests #398](https://github.com/tt-chin/yakyujinsei/actions/runs/48959043724)（`1fb1a14`，使用者指示由開發端觸發）：`{"status":"PASS","expected":176,"acceptedPass":176}`。其後stack rebase到dev（`a0baedb`）：`docs/`與受測SHA相同，增加的只有dev的文件、`ci-full-batches.test`與audit專用入口`qa-replay-e2e`，Full入口數不變（175）；新SHA未另跑Full。PR #189已併入dev（`3743286`）。未完成：Preview、實機（Android狀態列顏色、加入主畫面與standalone開啟）。
  - 第2批（#2最小12px／特大、#3 44px；2.12.0，R2／MINOR，分支`feat/ux-mobile-i1-batch2`，疊在第1批上）已實作：手機版面（`(max-width:1099px),(max-height:699px)`）以`--font-min` 12px為13個`--fs-*`與無自身字級的`<small>`、`.menu-external`設下限（含「小さめ」）；新增「特大」×1.3；「タイトルへ」、事件卡summary（負margin＋`position:relative`）、`#seed-show`、`#seed-re`、`.home-credit a`、共有輸入欄、選擇型決定按鈕補到44px（不限手機）；320px＋特大的年度別列▸換行修正。使用者決定（2026-12-12）：投手4欄記分板的年俸／TJ維持`clamp(10px,…)`列為例外、`board-collapse-e2e`展開內容佔比門檻54%→53%、12px保證範圍為320px以上、`.event-important`的★視為圖示排除；凍結檔`preferences.js`的核准置換鏈追加2組（`award-identity-policy.test`）。新增`mobile-readability-e2e`（Quick／Full／Audit）。本機（macOS＋Brave，非CI）Quick 143 PASS／0 FAIL；負向控制14項皆以`ERR_ASSERTION` FAIL。[PR #191](https://github.com/tt-chin/yakyujinsei/pull/191)（→dev）。GitHub手動Full [Tests #407](https://github.com/tt-chin/yakyujinsei/actions/runs/48974436980)（`6388820`）：`{"status":"FAIL_OR_INCOMPLETE","expected":177,"acceptedPass":176}`，唯一FAIL為Full專用的`design-tokens-09-e2e`（間距遷移oracle，以目前共用CSS與`f8afd8e`逐元素比對；第2批的核准變更造成41,592處差異，非產品缺陷）。測試側修正：新版一側將第2批核准的宣告以完全一致字串還原為變更前（各斷言恰1次），新行為由`mobile-readability-e2e`驗證；本機0差異，保留1條未還原的負向控制以`ERR_ASSERTION` FAIL。修正後的GitHub手動Full [Tests #408](https://github.com/tt-chin/yakyujinsei/actions/runs/48977200582)（`7efa1e53fdedfa03043286c18ff7ba0cf55789b7`，使用者指示由開發端觸發）：`{"status":"PASS","expected":177,"acceptedPass":177}`。其後只追加本BACKLOG記錄（R0，測試與程式不變，未另跑Full）。未完成：PR #191併dev、Preview、實機。第3～4批未開始。[計畫§5](tasks/UX_MOBILE_I1_PLAN.md#5-第2批細部使用者核准2026-12-12)
  - 第3批（#5返回手勢；R2／MINOR，分支`feat/ux-mobile-i1-batch3`，疊在第2批上）細部方案經使用者核准（2026-12-12，Q1～Q4採建議：確認對話框等history退回完成才resolve、不分寬度、1秒安全上限、重新整理後殘留history列為已知限制）：新增`docs/src/ui/dialog-history.js`集中處理7個`<dialog>`，`confirmation-dialog.js`延後resolve，凍結檔`main.js`的核准置換鏈追加2組（使用者核准）。未實作。[計畫§6](tasks/UX_MOBILE_I1_PLAN.md#6-第3批細部使用者核准2026-12-12)
  - 依據：[提案](tasks/GAME_QUALITY_PROPOSAL.md) §3 I、附錄A。

## 3. 文件與歷史索引

- 2026-12-12結案：**D2-CI-ARTIFACT-01**（證據保存）。bounded collector已接入Full（PR #167）：成功路徑經[Tests #368](https://github.com/tt-chin/yakyujinsei/actions/runs/47510709251)下載、`--verify`、`--restore`通過；失敗路徑以自然發生的失敗（Full run 48348998723 batch 2／4／8、run 48910450062 batch 8）實測，collector皆執行、`NARROWED`有效，但4個bundle皆為`EVIDENCE_BLOCKED`（PNG 132檔未審查、超過64 MiB的生涯JSON 14檔）。使用者決定A：失敗時原件以`failure-tmp-N`與`batch-N` artifact為準，collector不改；已確認4個bundle共331個必須檔全部可由原件artifact取得且SHA-256一致。剩餘限制：artifact保留14天、Re-run過的run其API只列出最後一次attempt的artifact、非一般檔案時不產生bundle未在CI發生。詳見[原件清單](tasks/D2_CI_MUST_PRESERVE_LIST.md) §5-6、§5-7。

- 2026-12-04結案：**UI-DICE-ALLOC-01**。配點視覺、讀屏及鍵盤／滑鼠預覽補正經 [PR #160](https://github.com/tt-chin/yakyujinsei/pull/160)（`bb1eabb`）及 [PR #161](https://github.com/tt-chin/yakyujinsei/pull/161)（`d2645a2`）併入dev；2.3.6統合版通過手動Full #348，使用者回報實機驗收完成。原始驗證與完成條件見[結案前記錄](https://github.com/tt-chin/yakyujinsei/blob/3a8ddac370bdc92ab8f362123e6127ec36bd59b0/BACKLOG.md#26-配點畫面視覺改善1項)。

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
