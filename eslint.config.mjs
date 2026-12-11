import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Nouvelles règles React Compiler (react-hooks v7) : le code existant
    // les enfreint sans bug connu. En avertissement jusqu'à la refonte des
    // écrans concernés (DEVBOOK phases 14 et 16), puis à repasser en erreur.
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/immutability": "warn",
    },
  },
  globalIgnores([".next/**", "node_modules/**", "server.js", "next-env.d.ts"]),
]);
