# Lot 4 : planifier une relance

Statut : exécuté en autonomie, à la demande de l'utilisateur. Issue GitHub n° 5.

Le lot est déjà livré (`893cfa3`) et fusionné dans `main`. Je n'ai pas trouvé de défaut : il manque des tests à l'écran, côté présentation et côté données.

## Modèle de données
Aucune migration. Colonnes de la table `contacts` utilisées par ce lot :

| Colonne | Type SQL | Migration | Rôle |
|---|---|---|---|
| `follow_up` | `text` | 4 | Date de relance `AAAA-MM-JJ`, `null` sans relance |
| `stage` | `text not null default 'to_contact'` | 3 | Pas de relance à `signed` |
| `lost` | `integer not null default 0` | 3 | Pas de relance si 1 |
| `version` | `integer not null default 1` | 5 | Augmente à chaque changement |

- Une date sans heure se compare comme du texte. Les règles sur la date sont dans le service.

## Tâches par couche
- **Données, service, présentation** : aucun changement de code prévu.
- **Tests** : à ajouter dans les fichiers ci-dessous.

## Critères et tests
Fichiers : **D** `unit/data/contacts.test.ts`, **S** `unit/services/contacts.test.ts`, **A** `unit/app/actions.test.ts`, **E** `integration/lot-4.test.ts` (Chrome).

1. **Date future choisie, affichée sur la carte**
   - S, existant : « une relance du jour ou à venir est enregistrée ».
   - D, nouveau : « une relance enregistrée est relue, puis effacée ».
   - A, nouveau : « une relance choisie dans la fiche est enregistrée ».
   - E, nouveau : « une date future choisie dans la fiche s'affiche sur la carte ».
2. **Date passée refusée, rien ne change**
   - S, existant : « la relance %s est refusée et rien ne change ».
   - A, nouveau : « une relance passée renvoie l'erreur, garde la saisie et ne rafraîchit pas ».
   - E, nouveau : « une date passée affiche l'erreur sous le champ et ne change rien ».
3. **Date effacée, plus de relance sur la carte**
   - S, existant : « une date vide efface la relance, une date absente la garde ».
   - A, nouveau : « une fiche envoyée sans champ de relance garde la relance ».
   - E, nouveau : « effacer la date retire la relance de la carte ».
4. **« Signé » ou « Perdu » : relance impossible**
   - S, existant : « un contact « Signé » ou « Perdu » refuse une relance ».
   - E, nouveau : « la fiche d'un contact %s ne propose pas de relance ».
5. **Passer à « Signé » ou « Perdu » efface la relance**
   - S, existants : « avancer garde la relance, sauf en arrivant à « Signé » », « choisir « Signé » dans la fiche efface la relance », « perdre un contact efface sa relance, le rouvrir ne la rétablit pas ».
   - D, nouveau : « %s efface sa relance en base », pour « Perdu » et pour l'arrivée à « Signé ».
   - E, nouveau : « %s efface la relance de la carte », pour « Marquer perdu » et pour l'arrivée à « Signé ».

## Points flous
- **Date du jour** : le critère parle de date « future » ou « passée ». Aujourd'hui est accepté (comportement actuel, testé).
- **Relance en retard** : inchangée, elle ne bloque pas l'enregistrement du reste de la fiche (comportement actuel, testé).

## Rouge, puis vert
- Le code existe déjà : ces tests passent du premier coup. Chacun est vu en échec sur un code cassé un instant, puis rétabli. La PR le dit.

## Simple, robuste, maintenable, évolutif ?
- Oui : la règle est à un seul endroit, dans le service, et l'effacement se fait dans la même requête que le changement d'étape.
