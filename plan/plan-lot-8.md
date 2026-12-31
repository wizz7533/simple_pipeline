# Lot 8 : traiter les relances du jour en un clic

Statut : **validé**, avec les trois choix ci-dessous. Issue n° 15. Référence visuelle : `maquette.html`.

## Modèle de données
Aucune migration. `placeContact` (lot 7) écrit aussi les relances et remplace `replaceFollowUp` :

| Colonne | Type SQL | Migration | Rôle |
|---|---|---|---|
| `follow_up` | `text` | 4 | Prochaine date, `null` pour « Plus de relance » |
| `version` | `integer` | 5 | Un double clic ou « Annuler » n'écrase pas un autre changement |

Types du service : `ChangeUndo` (ex-`MoveUndo`), `QuickDate = { label, date }`, `Today = { late, due, upcoming, unplanned }`.

## Tâches par couche
- **Données** : une seule écriture pour l'étape et la relance, contrôlée par la version.
- **Service** : `completeFollowUp` renvoie de quoi annuler ; `quickDates`, `addDays`, `addMonth` ; `src/services/today.ts` range les contacts de l'écran.
- **Présentation** : `today-list.tsx`, `undo-notice.tsx` (partagé avec Pipeline), `app-nav.tsx` et `count-badge.tsx` pour le nombre dans le menu.

## Critères et tests
Fichiers : **D** `unit/data/contacts.test.ts`, **S** `unit/services/contacts.test.ts`, **F** `unit/services/follow-ups.test.ts`, **T** `unit/services/today.test.ts`, **A** `unit/app/actions.test.ts`, **E** `integration/lot-8.test.ts` (Chrome).

1. **C'est fait, puis une date** : E « « C'est fait » puis « %s » programme la relance » et « une date au choix est acceptée, une date passée est refusée » ; F « les dates rapides partent d'aujourd'hui » et « un mois après le %s, c'est le %s » ; S « une relance faite avec une nouvelle date est reprogrammée ».
2. **Plus de relance** : E « « Plus de relance » retire la relance » ; S « une relance faite sans nouvelle date quitte la liste, le contact reste ».
3. **Reporter à demain** : E « « Reporter à demain », puis « Annuler » qui rend la date en retard » ; F « %s plus %i jours donne %s ».
4. **Annuler** : même test E ; S « annuler une relance faite la rend à sa date, même en retard » ; A « une relance faite puis annulée rafraîchit la liste » ; D « un contact placé change d'étape, d'état et de relance, sauf si sa version a changé ».
5. **Appeler, écrire** : E « appeler et écrire n'apparaissent qu'avec des coordonnées ».
6. **Deux groupes et le nombre** : E « les retards et le jour sont séparés, et le titre donne le nombre » ; T « les retards et les relances du jour sont séparés, la plus ancienne en premier ».
7. **À venir et sans relance** : E « les 5 prochaines relances et les contacts sans relance sont visibles » ; T « seules les 5 prochaines relances sont à venir, dans l'ordre » et « un contact signé ou perdu n'est pas « sans relance prévue » ».
8. **Nombre dans le menu** : E « le menu affiche partout le nombre de relances dues ».

## Décisions validées
- « Dans 1 mois » : la même date le mois suivant, ou son dernier jour (31 janvier, 28 février).
- Les week-ends ne sont pas évités.
- Le nombre de relances dues est dans le menu, sur tous les écrans.

## Suite prévue
- Lot 9 : fiche en panneau, recherche et filtres.
