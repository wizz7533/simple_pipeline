---
name: backlog
description: Gérer le backlog dans GitHub Issues avec gh. Utiliser quand l'utilisateur dit « crée une issue », « ajoute au backlog », « envoie les lots sur GitHub », ou quand un bug ou une correction hors du travail en cours apparaît.
---

# Backlog dans GitHub Issues

## Quand créer

- Demande explicite (« crée une issue », « envoie les lots ») : créer directement.
- Bug ou correction découvert pendant le travail : proposer le titre et le corps, puis attendre l'accord. Ne pas interrompre la tâche en cours.

## Avant de créer

1. Chercher un doublon, issues fermées comprises : `gh issue list --state all --search "<mots clés>"`. S'il existe, donner son lien au lieu d'en créer un autre.
2. Vérifier le label avec `gh label list`. S'il manque : `gh label create <nom>`.
3. Le repo est public : aucun secret, aucun vrai contact, aucun extrait de `data/pipeline.db` ou de `.env.local`.

## Format

| Type | Titre | Label | Corps |
|---|---|---|---|
| Lot | `LOT N - <titre du lot>` | `lot` | Parcours, puis critères de `LOTS.md` |
| Bug | `BUG - <ce qui ne va pas>` | `bug` | Étapes, résultat attendu, résultat obtenu |
| Correction ou idée | `<verbe> <objet>` | `enhancement` | Besoin, puis critères |

- Critères en cases à cocher : `- [ ] Étant donné… quand… alors…`
- Pour les lots, `LOTS.md` est la source : reprendre son texte mot pour mot, une issue par lot, dans l'ordre.

## Créer

Passer le corps par l'entrée standard, sans fichier temporaire :

```bash
gh issue create --title "<titre>" --label <label> --body-file - <<'EOF'
<corps>
EOF
```

Créer les issues une par une. S'arrêter à la première erreur et dire lesquelles existent déjà.

## Suivre

- Ne cocher un critère, ne modifier ou ne fermer une issue que sur demande, ou à l'étape « Clore l'issue » du skill `lot`.
- Dans une PR vers `main`, écrire `Closes #N` pour chaque issue terminée : GitHub la ferme à la fusion. Sauf pour un lot : écrire seulement `Issue #N`, car le skill `lot` la ferme à la main après la fusion, avec la preuve.

## Comment vérifier

- `gh issue view <N>` pour chaque issue : titre, label et nombre de critères. Ne pas se fier à `gh issue list` juste après la création, elle peut être en retard.
- Finir par la liste des liens.
