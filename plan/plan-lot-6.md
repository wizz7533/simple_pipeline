# Lot 6 : séparer Aujourd'hui, Contacts et Pipeline

Statut : **validé**, avec les trois choix ci-dessous.

## Modèle de données
Aucune migration, aucune nouvelle requête : `listContacts` et `listContactsToFollowUp` suffisent. Colonnes de la table `contacts` utilisées :

| Colonne | Type SQL | Migration | Rôle |
|---|---|---|---|
| `id` | `integer primary key autoincrement` | 1 | Ordre dans une colonne, le plus récent en premier |
| `stage` | `text not null default 'to_contact'` | 3 | Colonne du contact dans Pipeline |
| `lost` | `integer not null default 0` | 3 | Si 1, contact rangé à part |
| `follow_up` | `text` | 4 | Relances d'Aujourd'hui, date sur la carte |

Forme rendue par le service : `Pipeline = { columns: { key, label, contacts }[], lost, unknown }`.

## Tâches par couche
- **Données** : aucun changement.
- **Service** (`src/services/contacts.ts`) : `getPipeline()`.
- **Présentation** : `src/components/main-nav.tsx`, `src/app/contact-actions.tsx` (boutons partagés), `src/app/page.tsx` (Aujourd'hui), `src/app/contacts/page.tsx`, `src/app/pipeline/page.tsx`. La fiche ramène à `/contacts`.

## Critères et tests
Fichiers : **S** `unit/services/contacts.test.ts`, **A** `unit/app/actions.test.ts`, **E** `integration/lot-6.test.ts` (Chrome), **H** `integration/routes.test.ts`. Côté données, les tests existants de `listContacts` et `listContactsToFollowUp` s'appliquent.

1. **Navigation** : E « la barre mène aux trois écrans et marque celui qui est ouvert » ; H « %s affiche son titre » ; A « une fiche valide est enregistrée, rafraîchit la liste et ramène aux contacts ».
2. **Aujourd'hui, relances dues seulement** : E « Aujourd'hui ne montre que les relances dues » ; S, existant, « les retards et les relances du jour sont listés, la plus ancienne en premier ».
3. **Ajout dans Contacts** : E « un contact ajouté dans Contacts apparaît en tête de liste » ; S, existant, « le dernier contact ajouté est en tête de liste ».
4. **Colonnes et nombres** : S « le pipeline range chaque contact dans la colonne de son étape » et « dans le pipeline, une étape inconnue est signalée à part, sauf si le contact est perdu » ; E « Pipeline range chaque contact dans sa colonne, avec le bon nombre ».
5. **« Étape suivante »** : E « « Étape suivante » change le contact de colonne, et Contacts suit ».
6. **Rouvrir** : S « dans le pipeline, un contact perdu est à part, puis revient à son étape » ; E « un contact perdu, rouvert dans Pipeline, revient dans sa colonne ».

## Effet sur les lots 1 à 5
- La liste des contacts et le formulaire passent de `/` à `/contacts` : les tests changent d'adresse, pas de contrôle.
- Critère 1 du lot 1 : sans aucun contact, l'accueil invite toujours à en ajouter un, avec un lien vers Contacts.

## Décisions validées
- Boutons pour changer d'étape, pas de glisser-déposer dans ce lot.
- Aujourd'hui est l'accueil.
- Après la fiche, retour à Contacts.
