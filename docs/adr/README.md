# 決定の記録(ADR)

このプロジェクトの判断を、理由と一緒に1件ずつ残しています。書き方は [template.md](template.md)、
残し方の決まりは [0001](0001-record-decisions-as-adr.md) にあります。

はじめて読むなら、[0002 メタルであることを構造で守る](0002-metal-only-by-structure.md)、
[0025 「上位互換」の定義](0025-superset-of-instagram.md)、[0024 今回は作らないもの](0024-out-of-scope.md) の順がおすすめです。

複数の分類にまたがるものは、主な分類に入れています。

## プロダクト

- [0002](0002-metal-only-by-structure.md) 「メタルであること」を運用ではなく構造で守る
- [0003](0003-name-and-logo.md) 名称は「Downpick」、ロゴはダウンピッキングの記号(仮) — 採用(名称は仮。ユーザーの決定待ち)
- [0004](0004-genre-taxonomy.md) ジャンルは11系統88個。編集部が決め、親子関係と音の5軸を持たせる
- [0005](0005-horns.md) いいねの代わりに、1〜11の「メロイック」を返す
- [0006](0006-feed-eq-and-ranking.md) おすすめは「フィードEQ」で利用者が動かし、並べる式を公開する
- [0007](0007-riffs.md) 60秒までの「リフ」を投稿し、ほかの人がその上に重ねられる
- [0008](0008-vest-and-gigs.md) プロフィールに「パッチGジャン」、予定に「ライブ」を持たせる
- [0021](0021-moderation-and-safety.md) 通報は6つの理由から選ぶ。「ジャンルが嫌い」は理由にならない
- [0023](0023-japanese-only.md) 画面は日本語だけ、日時は日本時間だけにする
- [0024](0024-out-of-scope.md) 今回は作らないもの
- [0025](0025-superset-of-instagram.md) 「Instagramの上位互換」を、毎日使う機能を揃えたうえでメタラーにしかない機能を足すこと、と定める
- [0026](0026-visibility.md) 見える範囲は1か所で決め、見えないものは「存在しない」と答える
- [0028](0028-profile.md) プロフィールは、好きなジャンルをフェスの出演順のように組み、「音の近さ」を出す
- [0029](0029-composer.md) 投稿画面は、選んだそばから送り始め、足りないものは送るときにだけ伝える
- [0030](0030-explore-and-search.md) 「探す」の入力欄は1つ。日本語でも英語でもバンド名でも当たる
- [0031](0031-stories.md) ストーリーにもジャンルをつけ、24時間で消す
- [0032](0032-messages-and-notifications.md) メッセージは会話ごとに未読を数え、通知は開いたら読んだことにする
- [0038](0038-visibility-of-notifications-and-reports.md) 通知、通報、参戦記録にも、見える範囲の決まりを通す

## デザイン

- [0017](0017-design-direction.md) 画面は無彩色の金属、色は「焼き色」の目盛りだけ。メタルの記号には頼らない
- [0018](0018-typefaces.md) 書体は Anybody と LINE Seed JP。ジャンル名は音の速さと重さで字の形が変わる
- [0027](0027-genre-atlas.md) ジャンルの全体像は、横が年、縦が速さの「系統図」で見せる
- [0033](0033-navigation.md) スマホは下のタブ5つ、投稿の詳細は独立したページにする
- [0034](0034-settings-and-theme.md) 設定は1ページにまとめ、配色は端末に合わせるのを初期値にする
- [0035](0035-accessibility.md) 見やすさと操作のしやすさに、下回ってはいけない線を引く

## 技術

- [0009](0009-nextjs-16.md) 画面は Next.js 16 の App Router で作り、1つのプロセスで動かす
- [0010](0010-hono-api.md) 書き込みと追加の読み込みは Hono のAPIを通し、業務の決まりはサービス層に置く
- [0011](0011-sqlite-drizzle.md) データベースは SQLite、操作は Drizzle ORM 0.45
- [0012](0012-better-auth.md) 認証は Better Auth。ユーザー名とパスワードで入り、手元では一押しのデモログインも用意する
- [0013](0013-tanstack-query-zustand.md) サーバーのデータは TanStack Query、画面をまたぐ状態だけ Zustand で持つ
- [0014](0014-tailwind-base-ui.md) 見た目は Tailwind CSS v4、難しい部品のふるまいは Base UI に任せる
- [0015](0015-sse.md) 通知とメッセージの到着は Server-Sent Events で知らせる
- [0016](0016-media-storage.md) 写真、動画、音声は手元のディスクに置き、写真は必ず作り直して保存する
- [0019](0019-tooling.md) 型は TypeScript 7、整形と検査は Biome、テストは Vitest と Playwright
- [0022](0022-cache-components-and-activity.md) 個人のデータはリクエスト時に読み、離れた画面は自分で片づける
- [0037](0037-auth-surface.md) 登録で受け取るのは4項目だけにし、Better Auth の使わない口は閉じる
- [0039](0039-sse-session.md) ログアウトしたら、つないだままの接続にも何も届けない

## 運用

- [0001](0001-record-decisions-as-adr.md) すべての判断をADRとして残す
- [0020](0020-demo-data.md) デモの写真、音、バンドはすべて自作か架空にする
- [0036](0036-repository-and-setup.md) リポジトリは project/ の1つ下に置き、準備は `npm run setup` の1回で終わらせる
- [0040](0040-loopback-only.md) サーバーは、動かしているパソコンの中からだけつながるようにする
