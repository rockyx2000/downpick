# Downpick で作業するときの決まり

- 技術、仕様、デザインの判断をしたら、`docs/adr/` に1件ずつ日本語で残す。書き方は [0001](docs/adr/0001-record-decisions-as-adr.md)
- 投稿を読むクエリは、必ず `src/server/services/access.ts` の `visiblePost` を通す。[0026](docs/adr/0026-visibility.md)
- ページの中身は、先頭で `requireViewer()` を呼んでから DB を読む。[0022](docs/adr/0022-cache-components-and-activity.md)
- 色、文字の大きさ、角丸は `src/app/globals.css` にある値だけを使う。[0017](docs/adr/0017-design-direction.md)
- 終わる前に `npm run lint`、`npm run typecheck`、`npm test`、`npm run test:e2e` を通す

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
