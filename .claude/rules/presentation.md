---
paths:
  - "src/app/**"
  - "src/components/**"
---

# Couche présentation

- N'appeler que la couche service (`src/services`), jamais `src/data` ni la base. Cela vaut aussi pour les Server Actions.
- Ne pas y mettre de règle métier : la présentation affiche et transmet.
- N'utiliser que les composants du design system, visibles sur `/design-system`. S'il en manque un, l'ajouter d'abord en suivant la section ci-dessous.
- Aucune couleur en dur : ni `#hex`, ni `rgb()`, ni `bg-red-500`. Utiliser les jetons du thème (`bg-card`, `text-due`…). Les couleurs se définissent uniquement dans `src/app/globals.css`.

## Ajouter un composant au design system

Où :

- Composant de base (bouton, champ, dialogue…) : `src/components/ui/<nom>.tsx`.
- Composant métier partagé, assemblé à partir des précédents : `src/components/<nom>.tsx`, comme `contact-card.tsx`.
- Démonstration des deux : `src/app/design-system/page.tsx`.

Comment :

1. Vérifier sur `/design-system` qu'aucun composant existant, ou une de ses variantes, ne convient.
2. Composant de base : `pnpm dlx shadcn@latest add <nom>`, sans `--overwrite`, qui écraserait `button`, `input` et `select` adaptés au thème. Ne l'écrire à la main que si shadcn ne le propose pas.
3. Relire le fichier généré : remplacer toute couleur en dur par un jeton du thème. S'il manque un jeton, le définir dans `src/app/globals.css` avec `light-dark(clair, sombre)` et l'ajouter au tableau `colors` de la page.
4. Dans `Showcase`, ajouter un `<Block title="…">` qui montre le vrai composant, ses variantes et ses états (désactivé, erreur…), avec des données fictives. `Showcase` l'affiche en clair et en sombre.
5. Préfixer les identifiants avec `id("…")`, car la page affiche chaque composant deux fois.
6. Si le composant s'ouvre hors de la section (liste, dialogue, infobulle), passer `className={mode}` à son contenu, comme `SelectContent`.
7. Seulement ensuite, l'utiliser dans les autres pages.

## Comment vérifier

- `pnpm lint` passe : il bloque les imports de `src/data` et du client de base.
- Aucune couleur en dur. Cette commande ne renvoie rien :

  ```bash
  grep -rnE '#[0-9a-fA-F]{3,8}\b|\b(rgba?|hsla?|oklch|oklab)\(|-(black|white|(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-[0-9]+)\b' src/app src/components --include='*.tsx'
  ```

- Aucun élément natif à la place d'un composant. Cette commande ne renvoie rien :

  ```bash
  grep -rnE '<(button|input|select|textarea|label)\b' src/app src/components --include='*.tsx' | grep -v '^src/components/ui/'
  ```

- Chaque composant est montré sur `/design-system`. Cette commande ne renvoie rien :

  ```bash
  find src/components -name '*.tsx' | while read -r f; do n="${f#src/}"; grep -q "@/${n%.tsx}\"" src/app/design-system/page.tsx || echo "$f"; done
  ```

- Relire l'écran en clair et en sombre.
