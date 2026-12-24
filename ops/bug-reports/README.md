# 不具合報告の設定と運用（2.4.0）

管理者の固定受信先と送信ドメイン、Preview と本番の不具合報告 API は設定済み（ユーザー報告）。2.19.0 の追加列も両方の D1 に適用済み（2026-12-24、ユーザー報告）。新機能の実送信は別途確認する。

## 配信と環境分離

D1 の `notification_error` で送信障害を切り分ける。`MAIL_TIMEOUT`／`MAIL_REQUEST_FAILED` は HTTP 応答前、`MAIL_RESPONSE_TIMEOUT_<HTTP>`／`MAIL_RESPONSE_INVALID_<HTTP>` は応答本文処理中。その他の API 診断は `MAIL_HTTP_ERROR`、`MAIL_REJECTED`、`MAIL_ACK_MISSING`、`MAIL_OUTCOME_MISSING` などに HTTP 状態と最大3件の数値エラーコードを付ける。応答本文・例外文言・設定値は記録しない。`unknown` は従来どおり自動再送の対象外。

既存の dev → Pages Preview、承認後の main → publish-site → `tt-chin/yakyujinsei-site` → 本番の順序を維持する。公開 workflow、Production branch、ビルド設定は変更しない。Preview は Pages Functions の advanced mode として `docs/_worker.js` と `docs/_routes.json` を配信する。本番の静的サイトは GitHub Pages、API は独立した Cloudflare Worker `yakyujinsei-bug-reports-production` が担当する。GitHub Pages 用の同期だけでは本番 Worker は更新されない。対象は `yakyujinsei.com/api/bug-reports` と `yakyujinsei.com/api/bug-reports/*` のルート（実際の公開 origin に合わせる）。他のページは GitHub Pages で提供する。

**正式公開は実機受入と明示承認の後。** 先に dev の固定 Preview `https://dev.yakyujinsei.pages.dev` だけを設定・確認する。本番 Worker にも、公開前に独立した本番用 binding/secrets が必要。Preview と Production の D1、認証 secret、From/To、Email API token を共有しない。Pages と独立 Worker の設定・コードは自動同期されない。

Cloudflare Dashboard の対象 Pages（Preview）または Workers & Pages の本番 Worker → Settings → Bindings / Variables and Secrets で環境ごとに設定し、変更後は再デプロイする。API は正確な origin の許可リストを使う。未設定なら config は `{available:false}`、送信は 503。報告本文や seed を config へ送らない。

必要なリソースと値：

- `BUG_REPORT_DB`：非公開 D1 binding。Preview `yakyujinsei-bug-reports-preview` と本番 `yakyujinsei-bug-reports-production` を別々に使う。各 DB に [001-init.sql](001-init.sql)、[002-choice-sequence.sql](002-choice-sequence.sql) の順に一度ずつ適用する。既存ゲームの保存先・セーブ schema は変更しない。
- `BUG_REPORT_ENABLED`：設定・Preview テストが整った環境で文字列 `true`。
- `BUG_REPORT_ENV`：`preview` または `production`。
- `BUG_REPORT_ORIGINS`：JSON 配列。Preview は `["https://dev.yakyujinsei.pages.dev"]`。本番は実際に運用する origin のみを明示する。ワイルドカード、ローカルテスト origin を本番に追加しない。
- `BUG_REPORT_HASH_SECRET`：32 文字以上の独立したランダム secret。署名付きフォーム challenge と、短期 rate limit 用の IP HMAC に使う。生 IP は保存しない。
- `BUG_REPORT_ADMIN_TOKEN`：32～128 文字の英数字・`_`・`-` からなるランダム secret。下記保守 API 用。クライアントに渡さず、管理端末・Secrets にだけ保存する。
- `BUG_REPORT_EMAIL_MODE`：Preview の模擬運用は `mock`（D1 は `simulated` と記録し、実送信しない）。実送信の Preview と本番は `cloudflare`。Production の `mock` は受付自体を拒否する。
- `BUG_REPORT_EMAIL_ACCOUNT_ID`：Email Sending を有効にした Cloudflare account ID（32 桁 hex）。
- `BUG_REPORT_EMAIL_TOKEN`：`Email Sending Write` 権限を持つ token を Secret として設定する。D1 の管理権限を含める必要はない。
- `BUG_REPORT_EMAIL_FROM`：検証済み寄件ドメインの固定アドレス。プレイヤーのアドレスは指定しない。
- `BUG_REPORT_EMAIL_TO`：管理者の固定アドレス。Preview は指定テスト信箱。プレイヤーのアドレスは指定しない。

Cloudflare Email Sending の REST API を Preview の Pages Functions または独立した本番 Worker から呼ぶ。Pages の対応 binding 一覧にない Email binding を前提にしない。寄件ドメインを Cloudflare DNS に追加して Email Service で検証し、案内された SPF/DKIM/DMARC と bounce 関連 DNS を設定する。Free プランでは固定受信者の検証も必要。実際のプラン、送信権限、検証状態を Dashboard で確認する。From/To/token 未設定・拒否でも、保存済み報告は成功として受付番号を返し、通知だけを `failed` にする。

参照した公式仕様（設定時にも現行仕様を再確認）：[Pages advanced mode](https://developers.cloudflare.com/pages/functions/advanced-mode/)、[Pages bindings](https://developers.cloudflare.com/pages/functions/bindings/)、[Email REST](https://developers.cloudflare.com/email-service/api/send-emails/rest-api/)、[送信 API と reply_to](https://developers.cloudflare.com/api/resources/email_sending/methods/send/)、[送信元・受信者の検証](https://developers.cloudflare.com/email-service/get-started/send-emails/)、[D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/)。

## 保存と受理の仕組み

ブラウザが送出内容ごとに UUID を発行し、応答不明時は同じキー・内容で再送する。キーはブラウザの開いているタブのメモリだけに置く。閉じる／再表示では保持するが、**再読込・タブ終了をまたぐ重複排除は保証しない**。送信結果が不明の間は内容を固定し、受付結果を確認する。通信前の準備失敗や保存未完了が確定した失敗では編集が可能。失敗後に内容を変更した場合は別の送信キーになる。成功した報告を変更して再保存しない。

受理番号はD1の整数idから生成する。statusがreadyのときだけ受理済み。同じ送信キーと内容の再試行は同じ番号を返す。


本文・再現手順は各4,000文字、任意メールは254文字、リクエストは64 KiBまで。ファイルと未定義の項目は拒否する。

同一 origin、2 時間有効 HMAC challenge、honeypot、IP の HMAC 別に新規送信 10 分間 5 件／日 20 件を使用する。同じキーの再試行は加算しない。大量攻撃に対する万能な防御ではない。必要なら運用上の追加制限を別途検討する。本文・Emailは console/public logs に出さず、保存・API のアクセス権を管理者に限定する。

## 操作記録の列の追加（2.19.0）

2.19.0 以降は報告の保存時に `choice_sequence` 列へ書き込む。**列がない DB では、操作記録の有無にかかわらずすべての報告が保存できない。** 001 だけを適用した DB には、2.19.0 を配信する前に 002 を一度だけ適用する（Preview は dev へのマージ前、本番は main へのマージ前）。

1. `PRAGMA table_info(bug_reports);` を実行し、`choice_sequence` がないことを確認する。既にあれば適用しない（再実行は列の重複エラーになる）。
2. [002-choice-sequence.sql](002-choice-sequence.sql) を適用し、もう一度 `PRAGMA table_info(bug_reports);` で列を確認する。
3. 2.18.x 以前の版は列を指定して保存するため、先に列を追加しても影響しない。版を戻す場合も列は残してよい。

### 本番 Worker の更新

Preview で添付あり／なしの実保存と通知を確認し、Full と公開承認が揃った後、本番公開時に承認済み版の `docs/_worker.js` を独立 Worker に反映する。既存の D1 binding、Secrets、正確な API ルート、DNS のプロキシ設定を保持する。新しいフロントエンドが公開される前に新 Worker を配信する（旧フロントエンドの添付なしの報告にも対応する）。GitHub Pages 側の同期と Worker のデプロイを別々に確認し、公開後に添付あり／なしのテスト報告の受付番号・D1・通知を確認する。

操作記録から再現するには、`SELECT choice_sequence FROM bug_reports WHERE id=42;` の値だけをリポジトリ外のファイルに保存し、`node tests/qa-replay-e2e.mjs --sequence=<ファイル>` を実行する（Playwright とブラウザの指定は [TESTING](../../scripts/TESTING.md) と同じ）。選手名は固定の仮名で、キャリア開始から記録の最後まで進めて到達した年を表示する。途中で画面のエラーが起きても止めず、手順の番号・年・内容を`pageErrors`に並べる。同じバージョンでの再現だけを対象とし、記録開始時と異なる場合は注意を表示する。画面サイズや通信による不具合は再現しない。

## 報告の参照

D1 Dashboard のコンソールで、たとえば BUG-0042 は id 42 として照会する。結果を公開ログ／Issue に無断コピーしない。

```sql
SELECT id,status,datetime(created_at/1000,'unixepoch') AS submitted_utc,
       description,reproduction,contact_email,game_version,seed,choice_sequence,
       notification_state,notification_error,
       notification_provider_id
FROM bug_reports WHERE id=42;
```


```sql
SELECT id,notification_state,notification_error,notification_provider_id
FROM bug_reports WHERE status='ready' AND notification_state!='sent';
```

## 通知の補送と保守

以下は **管理者専用** POST `/api/bug-reports/admin`。HTTPS、`Authorization: Bearer <BUG_REPORT_ADMIN_TOKEN>`、JSON body を使い、認証 token を履歴・画面・ログに出さない。固定 From/To 以外へ送る機能はない。運用端末から、Secret を環境変数で読み込んだ HTTP クライアントで実行する。認証なしの検索／保守は 404。

- `{"action":"retry-notification","receipt":"BUG-0042"}`：未送信 `pending` または明確な失敗 `failed` を送信。`sent`／`sending`／`unknown`／`simulated` を再送しない。
- `{"action":"cleanup"}`：期限切れの送信制限を削除し、古い `sending` 通知を `unknown` に移す。
- `{"action":"resolve-notification","receipt":"BUG-0042","outcome":"sent","providerId":"確認済みのメールID"}`：Email Sending のログで受理済みを確認した `unknown`／古い `sending` を `sent` に整理。
- `{"action":"resolve-notification","receipt":"BUG-0042","outcome":"not_sent"}`：プロバイダーのログ等で**送られていないと確認できた場合だけ** `failed` に戻し、上記 retry を実行する。

メールは送信前に D1 で `pending→sending` を一度だけ取得する。API が受理した `sent` は配達完了の保証ではなく、プロバイダーが delivered／queued と回答した状態。明確な拒否は failed、ネットワーク・5xx・受理応答不明は unknown。API に確認できる冪等キーがないため、**不明状態を自動補送すると重複通知の恐れがある**。通常の利用者再試行では不明メールを再送せず、上記確認後に管理者が解決する。`X-Case-ID` は識別用で重複防止の保証ではない。送信設定が未完了の間に simulated になった Preview 報告は実通知の証拠にしない。実送信試験には新しいテスト報告を使う。

報告本文の保存期間と個人情報の削除は管理者が管理する。

## Preview 受入チェック

1. D1／Secrets を Preview にだけ設定し再配信。最初は mock で、実送信試験時は指定テスト信箱と cloudflare に変更。別 Preview hash の origin を使う場合も明示許可が必要。
2. PCと実機iPhone Safariで入力、キーボード表示中のスクロール、送信、フォーカス復元、X別タブを確認する。
3. Email・seedの有無、必須空欄、無効Email、受理番号、通知本文、Reply-Toを確認する。
4. 故障注入は本番で行わない。ローカル模擬試験で連打・応答紛失・D1障害・メール拒否／不明を確認し、Preview は管理されたテストデータで保存と送信の実接続を確認する。
5. GitHub 手動 Full はユーザーが実施。実機受入・Full・明示本番承認が揃うまで main に反映しない。ブラウザのモバイル幅／短い高さの試験を iPhone Safari 合格と記載しない。
