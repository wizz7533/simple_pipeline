# Lot 3 : faire avancer un contact d'étape en étape

Statut : exécuté en autonomie, à la demande de l'utilisateur. Issue GitHub n° 4.

Le lot est déjà livré (`1f36583`) et fusionné dans `main`. Il reste un défaut à corriger et des tests à ajouter.
- **Défaut** : « Rouvrir » sur un contact déjà ouvert (double clic, onglet ancien) efface sa relance et rend périmée une fiche ouverte.

## Modèle de données
Aucune migration. Colonnes de la table `contacts` utilisées par ce lot :

| Colonne | Type SQL | Migration | Rôle |
|---|---|---|---|
| `stage` | `text not null default 'to_contact'` | 3 | Étape : `to_contact`, `contacted`, `meeting`, `proposal`, `signed` |
| `lost` | `integer not null default 0` | 3 | 1 si perdu ; `stage` garde l'étape d'avant |
| `follow_up` | `text` | 4 | Relance, effacée à « Signé » ou « Perdu » |
| `version` | `integer not null default 1` | 5 | Augmente à chaque changement |

## Tâches par couche
- **Données** (`src/data/contacts.ts`) : `setContactLost` n'écrit que si l'état change.
- **Service** (`src/services/contacts.ts`, `stages.ts`) : aucun changement de code.
- **Présentation** (`src/app/page.tsx`, `actions.ts`) : aucun changement de code.

## Critères et tests
Fichiers : **D** `unit/data/contacts.test.ts`, **S** `unit/services/contacts.test.ts`, **A** `unit/app/actions.test.ts`, **E** `integration/lot-3.test.ts` (Chrome), **H** `integration/contacts.test.ts`.

1. **Nouveau ou ancien contact à « À contacter »**
   - D, existant : « une base du lot 1 est migrée : ses contacts sont à la première étape ».
   - E, nouveau : « un contact ajouté est à « À contacter » ».
2. **« Étape suivante » avance, et disparaît à « Signé »**
   - S, existant : « « Étape suivante » avance d'une étape, jusqu'à « Signé » ».
   - D, nouveau : « un contact n'avance que depuis l'étape attendue ».
   - A, nouveau : « avancer, perdre et rouvrir un contact rafraîchissent la liste ».
   - E, nouveau : « « Étape suivante » mène jusqu'à « Signé », où le bouton disparaît ».
3. **« Perdu » à toute étape ouverte, n'avance plus**
   - S, existant : « à l'étape %s, un contact peut être perdu, n'avance plus, puis est rouvert à la même étape ».
   - E, nouveau : « à l'étape %s, un contact perdu n'avance plus, puis revient à son étape », aux quatre étapes ouvertes.
4. **Rouvert, il revient à son étape**
   - Mêmes tests que le critère 3.
   - D et S, nouveaux : « rouvrir un contact déjà ouvert ne change rien ».
5. **Étape conservée au redémarrage**
   - H, existant : « un contact et son étape restent après un redémarrage ».
   - D, nouveau : « un contact perdu et son étape sont conservés après réouverture de la base ».

## Points flous
- Aucun critère impossible à tester. « Créé avant ce lot » se teste avec une base au format du lot 1.

## Simple, robuste, maintenable, évolutif ?
- La garde est dans la requête SQL, comme pour `moveContact` : pas de lecture préalable, donc pas de course.
