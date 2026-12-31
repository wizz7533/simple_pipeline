---
name: lot
description: "Traiter un lot de LOTS.md selon le process du projet : plan validé, TDD, preuves, puis proposition de PR. Utiliser quand l'utilisateur tape « /lot N » ou demande de traiter un lot."
---

## lot - Notre façon de développer un lot.

Ce skill défini le process du projet.
Il s'applique à chaque lot, sans le redire.
Argument: le numéro du lot ($ARGUMENTS).

## 1. Préparer
- Travaille sur la branche dev, à jour : `git checkout dev && git pull`
- Lis le lot $ARGUMENTS dans LOTS.md, puis INTENT.md et les règles de .claude/rules/.

## 2- Planifier, puis attendre ma validation
Propose ton plan : 
- Les tâches, couche par couche : présentation, service, données.
- Pour chaque critère d'acceptation : le ou les tests qui le prouvent, et la couche testée.
- Si un critère est flou ou impossible à tester, signale-le.
- Ecris un fichier plan.md avec le numéro du lot. et range le dans le dossier plan.
- Décris le modèle de données avec un schéma précis et nommé.
- Est-ce que le code est simple, robuste, maintenable et évolutif
- STOP: attends ma validation du plan et des critères avant d'écrire

## 3- Executer en TDD
Exécute le plan en TDD, sur dev.
- Ecris d'abord les tests. Ils couvrent les trois couches : service, présentation, données.
- Lance `pnpm test`: ils échouent. Garde cette sortie rouge.
- Ecrit le code, couche par couche, jusqu'à que `pnpm test` passe.

## Vérifier, puis commiter
Avant le commit, montre moi tes preuves:
- `pnpm lint`, `pnpm test`, `pnpm build` et `pnpm test:integration` passent en entier.
- Chaque critère a son test.
- La sortie rouge a été vue avant le code.
- Les règles de .claude/rules/ sont respectées.

Ensuite, un seul commit pour le lot : `feat(lot-$ARGUMENTS): <titre du lot>`.

## Ouvrir la PR
- Une fois tous les tests verts, ouvre la PR de dev vers main ( `gh pr create`) et donne moi le lien.
- Dans le corps, les critères cochés, le test de chaque critère, la sortie rouge puis la sortie verte de `pnpm test`.

## Clore l'issue
- Vérifier MERGED.
- cocher chaque case seulement si mon test est passé.
- commenter la preuve puis fermer à la main.

## Nomenclature des commits
- `feat(lot-N): <tire du lot>` : un lot.
- `fix(lot-N): <ce qui est corrigé>` : une correction.
- `core: <quoi>` : mise en place, outillage.
- `docs: <quoi>` : documentation.

## Règles
- Ne sors pas du lot. Une idée hors lot: signale-la, ne la code pas.
- Ne fusionne jamais : la fusion est à moi.