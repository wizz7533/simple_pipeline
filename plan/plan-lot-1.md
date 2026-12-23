# Lot 1 : prouver « Ajouter un contact » de l'écran à la base

Le lot 1 est déjà livré (`04a120f`) et fusionné dans `main`. Je ne propose pas de le recoder : il manque des tests automatiques à l'écran, que je n'avais vérifiés qu'à la main dans Chrome.
Ce plan est dans `plan/plan-lot-1.md`. Un fichier par lot : `plan/plan-lot-N.md`.

## Modèle de données
Aucune migration. Table `contacts`, telle que créée par la migration 1 dans `src/data/schema.ts` :
```sql
create table contacts (
  id         integer primary key autoincrement,          -- jamais réattribué, donne l'ordre de la liste
  name       text not null,                              -- nom, sans espaces autour
  company    text,                                       -- entreprise, null si vide
  created_at text not null default current_timestamp     -- date d'ajout, en UTC
);
```
- Table `migrations` : `version integer primary key`, une ligne par migration appliquée.
- Ajoutées ensuite à `contacts` : `email`, `phone` (lot 2), `stage`, `lost` (lot 3), `follow_up` (lot 4).
- « Nom obligatoire » est vérifié par le service : la base refuse `null`, mais pas un texte vide.

## Tâches par couche
- **Données, déjà fait :** `insertContact`, `listContacts` (`id` décroissant) et `deleteContact` dans `src/data/contacts.ts`.
- **Service, déjà fait :** `addContact` (espaces retirés, nom vide refusé), `getContacts` et `removeContact` dans `src/services/contacts.ts`.
- **Présentation, déjà fait :** `src/app/page.tsx`, `contact-form.tsx`, `remove-contact-button.tsx` et `actions.ts`.
- **Tests d'écran :** `__test__/integration/lot-1.test.ts`, avec `playwright-core` en dépendance de développement. Il pilote le Chrome installé, avec `server.ts` et une base temporaire.
- **Tests de la présentation dans `pnpm test` :** `__test__/unit/app/actions.test.ts` : « un ajout réussi vide le formulaire et rafraîchit la liste », « un nom vide renvoie l'erreur, garde la saisie et ne rafraîchit pas », « supprimer un contact rafraîchit la liste ».
- **Tests des données :** `__test__/unit/data/contacts.test.ts` : « la liste va du plus récent au plus ancien », « supprimer un contact ne touche pas aux autres ».
- **Contrôle :** le code existait avant ces tests. Chacun a été vu en échec sur un code cassé un instant, puis rétabli.

## Un test par critère
1. **Liste vide, message d'invitation :** existant, « l'accueil invite à ajouter un premier contact » (`integration/contacts.test.ts`).
2. **Nom rempli, contact en tête :** existant côté service, « le dernier contact ajouté est en tête de liste ». Nouveau à l'écran : « deux contacts saisis s'affichent, le dernier en tête ».
3. **Nom vide ou fait d'espaces :** existant côté service, pour `""`, `"   "` et `"\t\n"`. Nouveau à l'écran : « un nom vide affiche l'erreur sous le champ et n'ajoute rien ».
4. **Toujours là après redémarrage :** existant, « un contact et son étape restent après un redémarrage » (`integration/contacts.test.ts`).
5. **Suppression confirmée ou annulée :** existant côté service, « seul le contact supprimé disparaît ». Nouveaux à l'écran : « annuler garde le contact » et « confirmer le supprime, même après rechargement ».

## Vérification finale
- `pnpm lint`, `pnpm test`, `pnpm build` et `pnpm test:integration` passent, et `data/pipeline.db` n'est pas touchée.
- Ni commit ni push sans ta demande.

## Décisions validées
- **Dépendance `playwright-core` :** acceptée. Chrome doit être installé sur toute machine qui lance `pnpm test:integration`.
- **Nom du fichier :** `plan-lot-1.md`, dans le dossier `plan/`.
