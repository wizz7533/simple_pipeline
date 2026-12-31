# Lot 9 : ouvrir la fiche en panneau et retrouver un contact

Statut : **validé**, avec les trois choix ci-dessous. Issue n° 17. Référence visuelle : `maquette.html`.

## Modèle de données
Aucune migration. Une seule écriture, `saveContact`, enregistre toute la ligne si sa `version` est la bonne :

| Opération | Fonction de `src/data` | Colonnes |
|---|---|---|
| Ajouter | `insertContact` | `name`, `company`, `email`, `phone`, `stage`, `follow_up` |
| Modifier, déplacer, relancer, annuler | `saveContact` | toutes, sauf `id` et `created_at` |
| Supprimer | `deleteContact` | renvoie la ligne, `created_at` compris |
| Annuler une suppression | `restoreContact` | toutes, avec le même `id` |

Types du service : `ContactInput`, `ContactErrors`, `ChangeUndo` (le contact d'avant), `RemovedContact`, `PlaceFilter`.

## Tâches par couche
- **Données** : `saveContact` remplace `placeContact`, `moveContact` et `setContactLost`.
- **Service** : `updateContact` accepte un seul champ ; `restoreContact` ; `src/services/contact-search.ts` pour la recherche et les filtres. `advanceContact`, `loseContact` et `reopenContact` disparaissent : `moveContactTo` fait tout.
- **Présentation** : route interceptée `src/app/@panel`, `panel-sheet.tsx`, `contact-file.tsx`, `new-contact-button.tsx`, `contact-list.tsx`, et `notice-provider.tsx` pour un message commun à tous les écrans.

## Critères et tests
Fichiers : **D** `unit/data/contacts.test.ts`, **S** `unit/services/contacts.test.ts`, **R** `unit/services/contact-search.test.ts`, **A** `unit/app/actions.test.ts`, **E** `integration/lot-9.test.ts` (Chrome), **B** `integration/robustness.test.ts` (Chrome).

1. **Fiche en panneau** : E « depuis %s, la fiche s'ouvre en panneau et se ferme de trois façons » et « un lien direct ou un rechargement montre la même fiche en pleine page ».
2. **Enregistrement seul** : E « quitter un champ l'enregistre, et la liste derrière suit », « fermer avec %s enregistre le champ en cours » et « %s refusé : l'erreur s'affiche dessous, même en fermant » ; B « deux champs remplis à la suite s'enregistrent tous les deux » ; S « un seul champ se modifie sans toucher aux autres » ; A « un champ refusé renvoie l'erreur et n'écrit rien ».
3. **Étape, relance, perdu** : E « l'étape, « perdu » et la relance changent en un clic, puis s'annulent » ; D « l'étape, l'état et la relance s'enregistrent ensemble, sauf si la version a changé ».
4. **Annuler** : E « « Annuler » rend la valeur d'avant dans le champ » et « un contact modifié ailleurs n'est pas écrasé, même par « Annuler » » ; S « annuler un champ modifié rend la valeur d'avant, même à une étape inconnue » ; A « un champ enregistré puis annulé rafraîchit la fiche ».
5. **Nouveau contact** : E « depuis %s, « Nouveau contact » saisit tout en une fois » ; S « un contact s'ajoute avec ses coordonnées et sa première relance » et « un ajout signale toutes ses erreurs et n'enregistre rien » ; D « un contact complet s'ajoute en une fois ».
6. **Recherche** : E « la recherche réduit la liste aussitôt, sans accents ni majuscules » ; R « la recherche %j trouve %j ».
7. **Filtres** : E « chaque filtre affiche son nombre et ne montre que ses contacts » ; R « chaque filtre a son nombre, même zéro » et « un contact perdu n'est que dans « Perdu », pas à son étape ».
8. **Suppression annulée** : E « un contact supprimé revient avec toutes ses données » ; S « un contact supprimé revient avec toutes ses données, une seule fois » ; D « un contact supprimé est rendu tel quel, avec sa date de création » ; A « supprimer puis annuler rafraîchissent la liste ».

## Décisions validées
- La fiche garde l'adresse `/contacts/<id>` : pleine page par un lien direct, panneau depuis un écran.
- « Annuler » pendant 10 secondes remplace la confirmation de suppression.
- La recherche est seulement sur Contacts.
