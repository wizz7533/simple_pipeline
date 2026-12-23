import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const databasePackages = {
  regex: "^(@libsql/|libsql$|better-sqlite3$|node:sqlite$)",
  message: "Seule la couche données (src/data) parle à la base.",
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Trois couches : présentation -> service -> données.
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["src/data/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [databasePackages] }],
    },
  },
  {
    files: ["src/{app,components}/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            databasePackages,
            {
              regex: "^(@|\\.\\.?(/.*)?)/data(/|$)",
              message: "La présentation passe par le service (src/services).",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/services/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            // Répété ici : ce bloc remplace la règle générale au lieu de s'y ajouter.
            databasePackages,
            {
              regex: "^(react|react-dom|next)(/|$)",
              message: "Le service ne dépend ni de React ni de Next.js.",
            },
            {
              regex: "^(@|\\.\\.?(/.*)?)/(app|components)(/|$)",
              message: "Le service ne dépend pas de la présentation.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/data/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(@|\\.\\.?(/.*)?)/(services|app|components)(/|$)",
              message: "La couche données ne dépend pas des couches du dessus.",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
