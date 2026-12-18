import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    // Vendored third-party components (React Bits) keep their upstream ref patterns.
    files: ["src/components/BlurText.tsx", "src/components/SpotlightCard.tsx"],
    rules: { "react-hooks/refs": "off" },
  },
]);

export default eslintConfig;
