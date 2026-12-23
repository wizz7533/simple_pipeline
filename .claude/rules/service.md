---
paths:
  - "src/services/**"
  - "__test__/unit/services/**"
---

# Couche service

- Porter ici toutes les règles métier : validation, valeurs par défaut, étapes, relances.
- Passer par `src/data` pour lire et écrire. Pas de SQL ni de client de base.
- Ne dépendre ni de React, ni de Next.js, ni de la présentation.
- Écrire les tests avant le code, dans `__test__/unit/services` :
  1. écrire le test de la règle ;
  2. le lancer et le voir échouer pour la bonne raison ;
  3. écrire le code minimal qui le fait passer.

## Comment vérifier

- Avant le code, `pnpm test __test__/unit/services/<nom>.test.ts` échoue. Montrer cette sortie.
- Après le code, `pnpm test` et `pnpm lint` passent.
- Chaque règle métier a au moins un test du cas accepté et un du cas refusé.
- `pnpm lint` bloque les dépendances interdites : React, Next.js, `src/app`, `src/components` et le client de base.
