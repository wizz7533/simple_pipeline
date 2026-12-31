# Lot 7 : glisser les contacts d'étape en étape, avec un nouveau design

Statut : **validé**, avec les trois choix ci-dessous. Issue n° 13. Référence visuelle : `maquette.html`.

## Modèle de données
Aucune migration. Une nouvelle écriture, `placeContact`, sur la table `contacts` :

| Colonne | Type SQL | Migration | Rôle |
|---|---|---|---|
| `stage` | `text not null default 'to_contact'` | 3 | Étape d'arrivée |
| `lost` | `integer not null default 0` | 3 | 1 si déposé sur « Perdu » |
| `follow_up` | `text` | 4 | Effacée à « Signé » ou « Perdu », rendue par « Annuler » |
| `version` | `integer` | 5 | Refuse d'écraser un autre changement |

Types du service : `Place = StageKey | "lost"`, `MoveUndo = { version, stage, lost, followUp }`.

## Tâches par couche
- **Données** : `placeContact`, qui n'écrit que si la version est la bonne.
- **Service** : `src/services/pipeline.ts`, règles sans accès à la base, partagées avec le navigateur (`arrangePipeline`, `canMove`, `moved`) ; `moveContactTo` et `undoMove`.
- **Présentation** : thème, menu, cartes, message avec « Annuler », choix du thème ; `use-card-drag.ts` pour le geste.

## Critères et tests
Fichiers : **D** `unit/data/contacts.test.ts`, **S** `unit/services/contacts.test.ts`, **P** `unit/services/pipeline.test.ts`, **A** `unit/app/actions.test.ts`, **E** `integration/lot-7.test.ts` (Chrome).

1. **Glisser, même en arrière** : E « une carte glissée en arrière change de colonne et y reste après rechargement » et « une carte relâchée hors d'une colonne, ou annulée par Échap, ne bouge pas » ; S « un contact se déplace vers toute étape, même en arrière, et garde sa relance » ; D « un contact placé change d'étape, d'état et de relance, sauf si sa version a changé ».
2. **Déposer sur « Perdu »** : E « déposée sur « Perdu », la carte rejoint les perdus sans relance » ; S « déplacer vers %s efface la relance » et « un contact signé ne peut pas être perdu ».
3. **Rouvrir en glissant** : E « un contact perdu glissé vers une étape y est rouvert » ; S « un contact perdu déplacé vers une étape est rouvert à cette étape ».
4. **Annuler** : E « « Annuler » rend l'étape et la relance d'avant » ; S « annuler un déplacement rend l'étape et la relance, même en retard » ; A « déplacer puis annuler rafraîchissent le pipeline ».
5. **Doigt et clavier** : E « au doigt, un appui long puis un glisser déplacent la carte » et « au clavier, Alt et les flèches déplacent la carte, qui garde le focus ».
6. **Modifié ailleurs** : E « un contact modifié ailleurs n'est pas écrasé, et un message le dit » ; S « déplacer un contact modifié ou supprimé entre-temps n'écrit rien » ; A « un déplacement refusé renvoie l'erreur et rafraîchit, pour montrer l'état réel ».
7. **Tri par relance** : E « une colonne montre les relances les plus urgentes en haut » ; P « une colonne est triée par relance, puis du plus récent au plus ancien ».
8. **Thème** : E « le thème choisi s'applique à toute l'app et reste après rechargement ».

## Décisions validées
- Glisser-déposer maison, sans dépendance. Remplace la décision du lot 6 de s'en tenir aux boutons.
- Cartes triées par date de relance dans une colonne, sans ordre manuel.
- Bouton de thème : système, clair ou sombre.

## Suite prévue
- Lot 8 : Aujourd'hui en un clic. Lot 9 : fiche en panneau, recherche et filtres.
