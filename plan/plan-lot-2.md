# Lot 2 : compléter la fiche d'un contact

Statut : **validé**, avec les trois choix ci-dessous. Issue GitHub n° 3.

Le lot 2 est déjà livré (`1d902f6`) et fusionné dans `main`. Je ne propose pas de le recoder. Il reste deux choses :
- **un défaut dans le critère 2** : des emails mal formés sont acceptés, comme `camille@example..com` ou `camille@example.com,` ;
- **des tests manquants** : aucun test ne complète la fiche au navigateur, ni ne couvre l'enregistrement côté présentation.

## Modèle de données
Aucune migration. Colonnes de la table `contacts` utilisées par ce lot, définies dans `src/data/schema.ts` :

| Colonne | Type SQL | Migration | Rôle |
|---|---|---|---|
| `id` | `integer primary key autoincrement` | 1 | Identifiant, dans l'adresse `/contacts/<id>` |
| `name` | `text not null` | 1 | Nom, sans espaces autour |
| `company` | `text` | 1 | Entreprise, `null` si vide |
| `email` | `text` | 2 | Email, `null` si vide |
| `phone` | `text` | 2 | Téléphone, texte libre, `null` si vide |
| `version` | `integer not null default 1` | 5 | Augmente à chaque changement, refuse une fiche périmée |

- La base ne contrôle ni le nom vide ni la forme de l'email : ces règles sont dans le service.
- Colonnes hors de ce lot : `created_at`, `stage`, `lost`, `follow_up`.

## Tâches par couche
- **Données** (`src/data/contacts.ts`) : aucun changement de code. `findContact` et `saveContact` suffisent. Tests à ajouter.
- **Service** (`src/services/contacts.ts`) : durcir la règle `EMAIL`. Sont refusés en plus un point au début, à la fin ou doublé, de chaque côté du `@`, et les caractères `,` `;` `<` `>`.
- **Présentation** (`src/app/contacts/[id]`, `src/app/actions.ts`) : aucun changement de code prévu. Tests à ajouter.

## Critères et tests
Fichiers : **D** `unit/data/contacts.test.ts`, **S** `unit/services/contacts.test.ts`, **A** `unit/app/actions.test.ts`, **E** `integration/lot-2.test.ts` (nouveau, dans Chrome), **H** `integration/contacts.test.ts`.

1. **Email et téléphone enregistrés, la carte les affiche**
   - S, existant : « la fiche complétée est enregistrée, sans espaces superflus ».
   - D, nouveau : « l'email et le téléphone enregistrés sont relus, sans toucher aux autres contacts ».
   - A, nouveau : « une fiche valide est enregistrée, rafraîchit la liste et ramène à l'accueil ».
   - E, nouveau : « depuis la liste, la fiche complétée met la carte à jour », avec aussi le nom et l'entreprise corrigés.
2. **Email mal formé : erreur, ancienne fiche conservée**
   - S, existant, **étendu** : « l'email %j est refusé et l'ancienne fiche est conservée », avec 6 cas de plus : `camille@example..com`, `camille@.example.com`, `camille@example.com.`, `camille@example.com,`, `camille..a@example.com`, `.camille@example.com`.
   - S, nouveau : « l'email %j est accepté », pour `camille+pro@example.co.uk` et `camille@sous.example.com`, afin de ne pas trop durcir.
   - A, nouveau : « un email mal formé renvoie l'erreur, garde la saisie et ne rafraîchit pas ».
   - E, nouveau : « un email mal formé affiche l'erreur sous le champ et ne change pas la carte ».
3. **Téléphone vidé, il disparaît de la carte**
   - S, existant : « un champ facultatif vidé est enregistré comme absent ».
   - D, nouveau : « un téléphone effacé est relu comme absent ».
   - E, nouveau : « vider le téléphone le retire de la carte ».
4. **Contact inexistant : message, créer ou revenir**
   - S, existant : « l'identifiant %j ne correspond à aucun contact ».
   - H, existant : « la fiche %s propose de créer le contact ou de revenir à l'accueil ».
   - D, nouveau : « un contact absent est renvoyé comme `null` ».
   - E, nouveau : « depuis une fiche inexistante, on peut créer un contact ou revenir à l'accueil », qui suit les deux liens.

## Rouge, puis vert
- **Vrai rouge** : les 6 emails ajoutés au critère 2 échoueront dans `pnpm test` avant la correction. C'est la sortie que je garde pour la PR.
- **Pas de rouge naturel** pour les autres nouveaux tests : le code existe déjà, ils passeront du premier coup. Je les verrai échouer en cassant le code un instant, puis en le rétablissant, comme au lot 1. La PR le dira clairement.
- Les tests d'écran (E, H) tournent avec `pnpm test:integration`, pas avec `pnpm test`.

## Décisions validées
- **« Mal formé »** (critère 2) : LOTS.md ne le définit pas. Contrôle de forme : un seul `@`, un domaine avec un point, et les refus ci-dessus. L'existence de l'adresse n'est pas vérifiée.
  - Conséquence : si un contact a déjà un email que la nouvelle règle refuse, sa fiche demandera de le corriger au prochain enregistrement.
- **« Me propose de le créer »** (critère 4) : le bouton mène au formulaire vide de l'accueil. L'ancien nom n'est pas connu, donc pas prérempli.
- **Téléphone** : aucun critère ne demande de contrôle. Il reste en texte libre.

## Simple, robuste, maintenable, évolutif ?
- **Simple** : une seule règle modifiée, aucune dépendance ni migration.
- **Robuste** : une fiche périmée ou un contact supprimé entre-temps sont déjà signalés, sans rien écraser.
- **Maintenable** : la règle d'email reste à un seul endroit, dans le service.
- **Évolutif** : passer à Turso ne touche que `src/data`.
- **Réserve** : `updateContact` valide aussi l'étape et la relance, et s'allonge. Je n'y touche pas dans ce lot.

## Vérification et livraison
- `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm test:integration` et les commandes de contrôle de `.claude/rules/`. `data/pipeline.db` ne doit pas être touchée.
- Un seul commit : `feat(lot-2): Compléter la fiche d'un contact`, avec ce plan et les cases du lot 2 cochées dans `LOTS.md`.
- Push de `dev`, puis PR vers `main` avec critères, tests, sortie rouge et sortie verte. La PR contiendra aussi `74cbfba` (skill `lot`), déjà sur `dev`. Je ne fusionne pas.
