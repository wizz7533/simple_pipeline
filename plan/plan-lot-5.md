# Lot 5 : relancer les contacts du jour

Statut : exécuté en autonomie, à la demande de l'utilisateur. Issue GitHub n° 6.

Le lot est déjà livré (`63910c1`) et fusionné dans `main`. Je n'ai pas trouvé de défaut : il manque des tests à l'écran, côté présentation et côté données, et le critère « 0 h 30 à Paris » n'est pas prouvé sur un vrai serveur en UTC.

## Modèle de données
Aucune migration. Colonnes de la table `contacts` utilisées par ce lot :

| Colonne | Type SQL | Migration | Rôle |
|---|---|---|---|
| `id` | `integer primary key autoincrement` | 1 | Départage deux relances du même jour |
| `follow_up` | `text` | 4 | Date `AAAA-MM-JJ` ; due si `follow_up <= aujourd'hui` |
| `version` | `integer not null default 1` | 5 | Augmente à chaque changement |

- « Aujourd'hui » n'est pas en base : le service calcule la date de Paris.

## Tâches par couche
- **Données, service, présentation** : aucun changement de code prévu.
- **Outil de test** : `integration/fixed-clock.mjs`, chargé par le serveur testé, fixe l'heure de départ de son horloge.

## Critères et tests
Fichiers : **D** `unit/data/contacts.test.ts`, **S** `unit/services/contacts.test.ts`, **F** `unit/services/follow-ups.test.ts`, **A** `unit/app/actions.test.ts`, **E** `integration/lot-5.test.ts` (Chrome), **H** `integration/contacts.test.ts`.

1. **Retards et relances du jour seulement, la plus ancienne en premier**
   - S, existant : « les retards et les relances du jour sont listés, la plus ancienne en premier ».
   - D, nouveau : « seules les relances prévues au plus tard à la date donnée sont lues, dans l'ordre ».
   - E, nouveau : « l'accueil liste les retards et les relances du jour, la plus ancienne en premier ».
2. **Faite sans nouvelle date : quitte la liste, reste dans les contacts**
   - S, existant : « une relance faite sans nouvelle date quitte la liste, le contact reste ».
   - D, nouveau : « une relance n'est remplacée que si elle n'a pas changé ».
   - A, nouveau : « une relance faite vide le champ et rafraîchit la liste ».
   - E, nouveau : « une relance faite sans nouvelle date quitte la liste, le contact reste ».
3. **Faite avec une nouvelle date : la carte l'affiche**
   - S, existant : « une relance faite avec une nouvelle date est reprogrammée ».
   - A, nouveau : « une prochaine date refusée renvoie l'erreur, garde la saisie et ne rafraîchit pas ».
   - E, nouveau : « une relance faite avec une nouvelle date l'affiche sur la carte ».
4. **Aucune relance due : message « à jour »**
   - H, existant : « l'accueil invite à ajouter un premier contact », qui contrôle aussi « Tu es à jour ».
   - E, nouveau : « sans relance due, l'accueil dit que je suis à jour », avec une relance à venir.
5. **0 h 30 à Paris, serveur en UTC**
   - F, existant : « aujourd'hui est la date de Paris : %s ».
   - S, existant : « à 0 h 30 à Paris, la relance du nouveau jour est listée ».
   - E, nouveau : « serveur en UTC, %s à Paris (%s) : la relance du 24 est due : %s », à 23 h 59 puis à 0 h 30.

## Points flous
- **Prochaine date** : aujourd'hui est refusé en marquant une relance comme faite, sinon le contact resterait dans la liste (comportement actuel, testé).

## Rouge, puis vert
- Le code existe déjà : ces tests passent du premier coup. Chacun est vu en échec sur un code cassé un instant, puis rétabli. La PR le dit.

## Simple, robuste, maintenable, évolutif ?
- Oui : une seule requête triée, et la relance affichée est revérifiée à l'écriture, donc un double clic n'efface pas la suivante.
