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
