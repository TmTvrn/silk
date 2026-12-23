import { defineConfig } from "vite";

export default defineConfig({
  // Relative paths, so the same build runs on GitHub Pages and inside itch.io's iframe.
  base: "./",
  server: {
    port: 5114,
    strictPort: true,
    // Refreshing the kit is no reason to reload the game.
    watch: { ignored: ["**/kits/design-kit/**"] },
    // QA_NO_HMR=1 keeps headless capture runs stable while files change underneath them.
    hmr: process.env.QA_NO_HMR ? false : undefined
  }
});
