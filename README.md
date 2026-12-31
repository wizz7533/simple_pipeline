# simple_pipeline

Mini CRM de prospection pour une seule personne. Voir [INTENT.md](INTENT.md).

## Démarrer

Prérequis : Node 24 et pnpm.

```bash
pnpm install
pnpm dev
```

L'app est servie sur http://localhost:3000. La page `/exemple` teste les routes et l'accès à la base,
`/design-system` montre les composants en clair et en sombre.

La base SQLite est créée dans `data/pipeline.db` (non versionné) à la première requête.
Pour changer de base, copier `.env.example` vers `.env.local`.

## Écrans

- `/` : Aujourd'hui, les relances en retard et du jour, à marquer faites ou à reporter en un clic, puis les prochaines.
- `/contacts` : rechercher, filtrer par étape. `/contacts/<id>` ouvre la fiche, en panneau depuis un écran ou en pleine page par un lien direct.
- « Nouveau contact », dans le menu de tous les écrans.
- `/pipeline` : les contacts rangés par étape, à glisser d'une étape à l'autre (souris, doigt, ou Alt + flèches).

## Vérifier

```bash
pnpm lint
pnpm test
pnpm build
pnpm test:integration
```

`pnpm test:integration` refait le build, puis teste les routes sur le vrai serveur avec une base temporaire.

## Architecture

- `src/app` : présentation.
- `src/services` : règles métier.
- `src/data` : seule couche qui parle à la base, en SQL natif. ESLint bloque les imports qui contournent cette règle.

## Règles

- Le travail se fait sur la branche `dev`.
- Aucun secret versionné : les clés vont dans `.env.local`.
