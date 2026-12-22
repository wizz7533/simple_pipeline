<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Règles du projet

- Lire `INTENT.md` avant toute fonctionnalité.
- Travailler uniquement sur la branche `dev`, jamais directement sur `main`.
- Trois couches : présentation, service, données. Seule la couche données parle à la base.
- Les règles métier ont des tests unitaires.
- Gestionnaire de paquets : pnpm.
- Repo public : aucun secret ni vrai contact versionné. Les clés vont dans `.env.local`.
