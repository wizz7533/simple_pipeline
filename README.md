# simple_pipeline

Mini CRM de prospection pour une seule personne. Voir [INTENT.md](INTENT.md).

## Démarrer

Prérequis : Node 24 et pnpm.

```bash
pnpm install
pnpm dev
```

L'app est servie sur http://localhost:3000.

## Vérifier

```bash
pnpm lint
pnpm build
```

## Règles

- Le travail se fait sur la branche `dev`.
- Aucun secret versionné : les clés vont dans `.env.local`.
