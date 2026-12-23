import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import { defineConfig, globalIgnores } from "eslint/config";

/** What each part of src may know about, besides itself. Everything may use shared; app may use everything. */
const KNOWS = {
  shared: [],
  sim: [],
  story: [],
  bot: ["sim"],
  render: ["sim"],
  audio: ["sim", "story"],
  save: ["sim", "audio"],
  ui: ["sim", "story", "audio", "save"]
};
const layers = Object.entries(KNOWS).map(([layer, known]) => {
  const others = [...Object.keys(KNOWS), "app"].filter((l) => l !== layer && l !== "shared" && !known.includes(l));
  return {
    files: [`src/${layer}/**/*.ts`],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ regex: `^(\\.\\./)+(${others.join("|")})/`, message: `${layer} should not know about this. See docs/ARCHITECTURE.txt.` }]
      }]
    }
  };
});

export default defineConfig([
  globalIgnores(["dist", "qa-captures", ".claude", "kits/design-kit"]),
  {
    files: ["**/*.ts"],
    extends: [js.configs.recommended, tseslint.configs.strict],
    languageOptions: { globals: globals.browser }
  },
  {
    files: ["scripts/**/*.js"],
    extends: [js.configs.recommended],
    languageOptions: { globals: { ...globals.node, ...globals.browser } }
  },
  ...layers
]);
