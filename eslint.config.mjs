import { spacing } from "./config/eslint-spacing.mjs";

export default [
  {
    ignores: [
      "node_modules/**",
      "dist/**",
      "tmp/**",
      "docs-site/**",
      "examples/scripts/**",
      ".claude/**",
      ".codex/**",
      ".agents/**",
    ],
  },
  ...spacing({ files: ["index.ts", "src/**/*.ts"], tests: ["src/**/*.test.ts"] }),
];
