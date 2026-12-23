---
paths:
  - "src/data/**"
  - "__test__/unit/data/**"
---

# Couche données

- Seule couche qui parle à la base : client, SQL, schéma et variables `DATABASE_*` restent dans `src/data`.
- SQL natif, sans ORM. Passer les valeurs en paramètres liés, jamais par concaténation.
- Aucune règle métier : lire, écrire et convertir les lignes en objets typés.
- Recevoir le client en paramètre, avec `getDatabase()` par défaut. Ne jamais ouvrir la base à l'import.
- Ne rien importer de `src/services`, `src/app` ou `src/components`.

## Comment vérifier

- `pnpm lint` passe : il bloque le client de base hors de `src/data`, et les imports de `src/services`, `src/app` et `src/components` dans `src/data`.
- Aucun accès à la base ailleurs. Cette commande ne renvoie rien :

  ```bash
  grep -rnE '@libsql/|\.execute\(|\.batch\(|DATABASE_(URL|AUTH_TOKEN)' src --include='*.ts' --include='*.tsx' | grep -v '^src/data/'
  ```

- `pnpm test` passe, avec des tests sur une base temporaire et jamais sur `data/pipeline.db`.
- `pnpm build` ne crée pas de fichier de base.
