import { spacing } from "../../config/eslint-spacing.mjs";

export default [{ ignores: ["node_modules/**"] }, ...spacing({ files: ["**/*.ts"], tests: [] })];
