# 0011. データベースは SQLite、操作は Drizzle ORM 0.45

- 状態: 採用
- 日付: 2026-12-24
- 分類: 技術

## 背景

「一旦ローカル動作前提」なので、`npm run setup` だけで使えることを優先する。開発機に Docker は入っていない。

## 検討した選択肢

1. PostgreSQL: 公開後の本命だが、別に入れて起動しておく必要がある
2. Node.js 標準の `node:sqlite`: 依存を減らせるが、Drizzle の安定版(0.45)に専用の接続部品がない
3. better-sqlite3: 導入が簡単で速く、同期で読める

ORM は Prisma と Drizzle を比べた。Prisma は専用の記法とコード生成が挟まる。Drizzle はSQLに近く、
並べ替えや相関サブクエリをそのまま書ける。Drizzle の1.0はまだリリース候補(rc.6)なので、安定版の0.45を使う。

## 決定

better-sqlite3 と Drizzle ORM 0.45 を採る。

- WAL、外部キー有効、ロック待ち5秒で開く。接続はプロセスに1つ
- 守るべき決まりはDBにも書く。ジャンルの外部キー、メロイックの範囲、自分自身へのフォロー禁止、通報の重複など
- 合計や件数は保存せず、読むときに数える。ずれる余地をなくすため
- スキーマの変更は `npm run db:generate` でSQLを作り、`npm run setup` で当てる
- 置き場所は `data/downpick.db`。`DATABASE_PATH` で変えられる

## 影響

- 書き込みは1つずつ順番になる。1台で動かすぶんには困らない
- PostgreSQL へ移るときは、スキーマの型定義と、部分一致検索やUPSERTのSQLを直す
- 同期で読むため、Next.js のキャッシュと組み合わせるときに注意が要る([0022](0022-cache-components-and-activity.md))
- drizzle-kit が、使っていない古い esbuild を連れてくる。脆弱性の警告が出るので、`package.json` の `overrides` で新しい版に差し替えた。
  drizzle-kit がこの依存を外したら、差し替えも消す
