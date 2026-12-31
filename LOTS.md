# Pipeline en 9 lots, du contact à la relance

Chaque lot va de l'écran à la base et se livre seul, dans l'ordre. Les tests du service sont écrits avant le code.

## Lot 1 : Ajouter un contact
Livré : `04a120f`.

Sur l'accueil, je saisis un nom et, si je veux, une entreprise. Je valide et le contact apparaît en tête de liste. Un bouton « Supprimer le contact » permet de le retirer.
- [ ] Étant donné une liste vide, quand j'ouvre l'accueil, alors un message m'invite à ajouter un premier contact.
- [ ] Étant donné un nom rempli, quand je valide, alors le contact apparaît en tête de liste.
- [ ] Étant donné un nom vide ou fait d'espaces, quand je valide, alors une erreur s'affiche sous le champ et rien n'est enregistré.
- [ ] Étant donné un contact enregistré, quand l'app redémarre, alors il est toujours dans la liste.
- [ ] Étant donné un contact dans la liste, quand je clique sur « Supprimer le contact » et que je confirme, alors il disparaît définitivement ; si j'annule, rien ne change.

## Lot 2 : Compléter la fiche d'un contact
Livré : `1d902f6`.

Depuis la liste, j'ouvre un contact. J'ajoute son email et son téléphone, ou je corrige son nom et son entreprise. J'enregistre et la carte est à jour.
- [x] Étant donné un contact sans coordonnées, quand j'enregistre un email et un téléphone, alors sa carte les affiche.
- [x] Étant donné un email mal formé, quand j'enregistre, alors une erreur s'affiche et l'ancienne fiche est conservée.
- [x] Étant donné un téléphone déjà rempli, quand je le vide et j'enregistre, alors il disparaît de la carte.
- [x] Étant donné un contact qui n'existe pas, quand j'ouvre son adresse, alors un message m'indique qu'il n'existe pas et me propose de le créer ou de revenir à l'accueil.

## Lot 3 : Faire avancer un contact d'étape en étape
Livré : `1f36583`.

Chaque carte montre l'étape du contact : À contacter, Contacté, Rendez-vous, Proposition, Signé. Un bouton le passe à la suivante, et je peux corriger l'étape dans la fiche. À toute étape ouverte (avant « Signé »), je peux le marquer « Perdu », puis le rouvrir.
- [x] Étant donné un contact nouveau ou créé avant ce lot, quand j'ouvre la liste, alors il est à « À contacter ».
- [x] Étant donné un contact à une étape ouverte, quand je clique sur « Étape suivante », alors il passe à la suivante ; à « Signé », le bouton n'est plus proposé.
- [x] Étant donné un contact à n'importe quelle étape ouverte, quand je le marque « Perdu », alors il passe à « Perdu » et ne peut plus avancer.
- [x] Étant donné un contact « Perdu », quand je le rouvre, alors il revient à l'étape où il était avant d'être perdu.
- [x] Étant donné un changement d'étape, quand je redémarre l'app, alors l'étape est conservée.

## Lot 4 : Planifier une relance
Livré : `893cfa3`.

Dans la fiche d'un contact, je choisis une date de relance. Elle s'affiche sur sa carte, et je peux la changer ou l'effacer. Un contact « Signé » ou « Perdu » ne se relance pas.
- [x] Étant donné un contact sans relance, quand je choisis une date future, alors elle s'affiche sur sa carte.
- [x] Étant donné une date passée, quand j'enregistre, alors une erreur s'affiche et rien ne change.
- [x] Étant donné une relance prévue, quand j'efface la date, alors la carte n'affiche plus de relance.
- [x] Étant donné un contact « Signé » ou « Perdu », quand j'ouvre sa fiche, alors je ne peux pas programmer de relance.
- [x] Étant donné une relance prévue, quand le contact passe à « Signé » ou « Perdu », alors sa relance est effacée.

## Lot 5 : Relancer les contacts du jour
Livré : `63910c1`.

En haut de l'accueil, je vois qui relancer aujourd'hui, retards compris. Je contacte la personne, puis je marque la relance comme faite, avec une prochaine date si besoin.
- [x] Étant donné des relances en retard, du jour et à venir, quand j'ouvre l'accueil, alors seuls les retards et celles du jour sont listés, la plus ancienne en premier.
- [x] Étant donné une relance du jour, quand je la marque comme faite sans nouvelle date, alors le contact quitte cette liste et reste dans mes contacts.
- [x] Étant donné une relance du jour, quand je la marque comme faite avec une nouvelle date, alors la carte affiche cette date.
- [x] Étant donné aucune relance due, quand j'ouvre l'accueil, alors un message me dit que je suis à jour.
- [x] Étant donné qu'il est 0 h 30 à Paris, quand j'ouvre l'accueil, alors « aujourd'hui » est la date de Paris, même si le serveur est en UTC.

## Lot 6 : Séparer Aujourd'hui, Contacts et Pipeline
Une barre en haut mène à trois écrans. Aujourd'hui, l'accueil, liste les relances dues. Contacts porte le formulaire d'ajout et la liste complète, qui quittent l'accueil. Pipeline range les contacts par étape, les perdus à part. Après « Enregistrer », la fiche ramène à Contacts.
- [x] Étant donné un des trois écrans, quand je clique sur un autre dans la barre, alors il s'affiche et son lien est marqué actif.
- [x] Étant donné des relances dues et d'autres contacts, quand j'ouvre Aujourd'hui, alors je ne vois que les relances dues.
- [x] Étant donné l'écran Contacts, quand j'ajoute un contact, alors il apparaît en tête de liste.
- [x] Étant donné des contacts à plusieurs étapes, quand j'ouvre Pipeline, alors chacun est dans sa colonne et le nombre est juste.
- [x] Étant donné un contact ouvert, quand je clique sur « Étape suivante » dans Pipeline, alors il change de colonne.
- [x] Étant donné un contact perdu, quand je le rouvre dans Pipeline, alors il revient dans la colonne de son étape.

## Lot 7 : Glisser les contacts d'étape en étape, avec un nouveau design
Le nouveau design de `maquette.html` arrive dans l'app : menu latéral, cartes allégées, une couleur par étape, thème clair ou sombre au choix. Dans Pipeline, je glisse une carte vers n'importe quelle étape ou vers « Perdu », et je peux annuler.
- [x] Étant donné un contact, quand je glisse sa carte vers une autre étape, même en arrière, alors il y reste après rechargement.
- [x] Étant donné un contact ouvert, quand je le dépose sur « Perdu », alors il rejoint les perdus sans relance.
- [x] Étant donné un contact perdu, quand je le glisse vers une étape, alors il est rouvert à cette étape.
- [x] Étant donné un déplacement, quand je clique sur « Annuler », alors l'étape et la relance d'avant reviennent.
- [x] Étant donné un écran tactile ou un clavier, quand je déplace une carte, alors le résultat est le même.
- [x] Étant donné un contact modifié ailleurs, quand je le déplace, alors rien n'est écrasé et un message me le dit.
- [x] Étant donné des contacts dans une même étape, quand j'ouvre Pipeline, alors ils sont triés par date de relance, les plus urgents en haut.
- [x] Étant donné le bouton de thème, quand je choisis clair ou sombre, alors toute l'app change et garde ce choix après rechargement.

## Lot 8 : Traiter les relances du jour en un clic
L'écran Aujourd'hui reprend celui de `maquette.html` : je marque une relance faite et je choisis la prochaine en un clic, je la reporte, j'appelle ou j'écris. Le menu montre partout combien de personnes sont à relancer.
- [x] Étant donné une relance due, quand je clique sur « C'est fait » puis « Dans 1 semaine », alors le contact quitte la liste et sa relance est à J+7. De même pour demain, 3 jours, 1 mois ou une date au choix.
- [x] Étant donné une relance due, quand je clique sur « C'est fait » puis « Plus de relance », alors le contact quitte la liste et n'a plus de relance.
- [x] Étant donné une relance due, quand je clique sur « Reporter à demain », alors sa relance passe à demain.
- [x] Étant donné une relance faite ou reportée, quand je clique sur « Annuler », alors elle revient à sa date d'avant, même en retard.
- [x] Étant donné un contact avec téléphone et email, quand j'ouvre Aujourd'hui, alors je peux l'appeler ou lui écrire en un clic. Sans coordonnées, ces boutons n'apparaissent pas.
- [x] Étant donné des retards et des relances du jour, quand j'ouvre Aujourd'hui, alors ils sont dans deux groupes, et le titre donne le nombre de personnes à relancer.
- [x] Étant donné des relances futures et des contacts ouverts sans relance, quand j'ouvre Aujourd'hui, alors je vois les 5 prochaines et ceux qui n'ont rien de prévu.
- [x] Étant donné des relances dues, quand j'ouvre n'importe quel écran, alors le menu en affiche le nombre.

## Lot 9 : Ouvrir la fiche en panneau et retrouver un contact
La fiche s'ouvre en panneau, sans quitter l'écran, et chaque champ s'enregistre seul. J'ajoute un contact complet depuis n'importe où, et je retrouve les autres par la recherche ou par étape.
- [x] Étant donné un contact affiché sur Aujourd'hui, Pipeline ou Contacts, quand je clique sur son nom, alors sa fiche s'ouvre en panneau sans quitter l'écran. Échap, « Fermer » ou le bouton retour la ferment.
- [x] Étant donné une fiche ouverte, quand je modifie un champ puis que j'en sors, alors il est enregistré sans bouton « Enregistrer ». Un nom vide ou un email mal formé affiche une erreur sous le champ, et rien n'est enregistré.
- [x] Étant donné une fiche ouverte, quand je change l'étape, la relance ou l'état « perdu », alors c'est fait en un clic, avec les dates rapides du lot 8.
- [x] Étant donné un changement fait dans la fiche, quand je clique sur « Annuler », alors la valeur d'avant revient. Si le contact a été modifié ailleurs, rien n'est écrasé et un message le dit.
- [x] Étant donné n'importe quel écran, quand je clique sur « Nouveau contact », alors je saisis nom, entreprise, email, téléphone et première relance en une fois.
- [x] Étant donné des contacts, quand je tape dans la recherche, alors la liste se réduit aussitôt, sans tenir compte des accents ni des majuscules (nom, entreprise, email, téléphone).
- [x] Étant donné des contacts, quand je choisis une étape ou « Perdu », alors je ne vois que ceux-là, et chaque filtre affiche son nombre.
- [x] Étant donné un contact supprimé, quand je clique sur « Annuler », alors il revient avec toutes ses données.

## Hors de ces lots
- Exclus par `INTENT.md` : authentification, droits, multi-utilisateur.
- Non demandé par `INTENT.md` : historique des appels. La recherche, non demandée non plus, a été validée au lot 9.
- Mise en ligne : à traiter à part. Sans authentification dans l'app, pas de vrais contacts en ligne tant que l'accès n'est pas protégé autrement.

## Décisions validées
- **Email et téléphone au lot 2 :** le lot 1 garde seulement le nom et l'entreprise, pour rester le plus petit.
- **Relance effacée à « Signé » ou « Perdu » :** pour qu'aucun de ces contacts n'apparaisse dans les relances du jour. Rouvrir un contact « Perdu » ne rétablit pas l'ancienne date.
