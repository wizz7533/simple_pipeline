# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commandes

```bash
pnpm dev
pnpm lint
pnpm test                # projet Vitest « unit » : __test__/unit
pnpm build
pnpm test:integration    # refait le build, puis projet « integration » : __test__/integration

pnpm test __test__/unit/data/status.test.ts                      # un seul fichier
pnpm test -t "fumée"                                             # un seul test, par son nom
pnpm exec vitest run --project integration -t "route inconnue"   # sans refaire le build
```

`pnpm lint`, `pnpm test` et `pnpm build` doivent passer avant chaque commit.

## Architecture

Le sens des dépendances est `src/app` et `src/components` → `src/services` → `src/data`. `eslint.config.mjs` le fait respecter : le client de base n'est importable que dans `src/data`, et la présentation ne peut pas importer `src/data`. `/exemple` traverse les trois couches et sert de modèle.

- **SQL natif, sans ORM** (décision du projet), via `@libsql/client`, qui parle aussi bien à un fichier SQLite qu'à Turso. La migration vers une base managée ne doit toucher que `src/data`.
- **Base ouverte à la première requête** (`getDatabase()` dans `src/data/client.ts`), jamais à l'import : le build ne doit pas toucher à la base. Les fonctions de données reçoivent le client en paramètre, avec `getDatabase()` par défaut, pour être testées sur une base temporaire.
- **`cacheComponents` est actif** : un composant qui lit la base appelle `await connection()` et se place sous un `<Suspense>`. Sinon, la valeur lue est figée au build.
- **Configuration** : `DATABASE_URL`, `DATABASE_AUTH_TOKEN`, `APP_PASSWORD` et `SESSION_SECRET` (voir `.env.example`). Par défaut, `file:data/pipeline.db`, non versionné.
- **Accès** : `src/proxy.ts` ferme tout sans session, sauf `/connexion`. Toute nouvelle action commence par `await requireSession()` et s'ajoute au test de refus de `actions.test.ts` : une action peut être appelée depuis `/connexion`. Les règles sont dans `src/services/session.ts`. Session expirée : le proxy répond 401 à une action, et l'appel se termine par `.catch(refuseIfExpired)` pour garder l'écran et la saisie.
- **Tests d'intégration** : `__test__/integration/server.ts` lance le vrai `next start` sur un port libre, avec une base temporaire. Ils testent le dernier build, pas le code source.

## shadcn

- Ajouter un composant : `pnpm dlx shadcn@latest add <nom>`. Style `base-nova`, fondé sur Base UI et non Radix.
- Thème « Régie adoucie », d'après `maquette.html` (à ouvrir dans un navigateur) : Figtree, dates et numéros en `tabular-nums`, relances en `text-due`, une couleur par étape (`stage-1` à `stage-5`, voir `stage-dot.tsx`). `design-options.html` garde les premières propositions.
- Ne pas relancer `shadcn init` : il écraserait ce thème dans `globals.css`, et le mode sombre, qui suit le système sauf choix contraire avec `ThemeToggle` (`localStorage`, appliqué par un script avant l'affichage). Chaque couleur est un `light-dark(clair, sombre)`, et les classes `.light` / `.dark` forcent un mode sur une partie de page.
- `button`, `input`, `select` et `skeleton` sont adaptés au thème : `shadcn add --overwrite` perdrait ces réglages.
- Listes déroulantes : utiliser `select`, pas un `<select>` natif, dont la liste ouverte prend les couleurs du navigateur.
- `/design-system` montre les vrais composants en clair et en sombre : y ajouter tout nouveau composant partagé.

## Glisser-déposer

Code maison, sans dépendance (décision du projet) : `src/app/pipeline/use-card-drag.ts`. Les règles de déplacement sont dans `src/services/pipeline.ts`, partagées par le navigateur, qui déplace la carte tout de suite, et par le serveur, qui vérifie la `version` du contact.

## Fiche et messages

- La fiche est une route interceptée : `src/app/@panel/(.)contacts/[id]` l'ouvre en panneau, `src/app/contacts/[id]` en pleine page. Les deux affichent `contact-details.tsx`. Depuis le panneau, revenir avec `usePanel().close()` : un lien vers une autre page le laisserait ouvert.
- Tout changement s'annule avec `useNotices().notify({ text, undo })`. Le service renvoie de quoi annuler, et refuse si la `version` a changé.
- Next.js garde les écrans quittés, cachés : une fenêtre ouverte doit se refermer dans le nettoyage d'un `useLayoutEffect`.

## Git

`main` est protégée : passer par une PR de `dev`, fusionnée avec un merge commit (pas de squash, `dev` est permanente).
