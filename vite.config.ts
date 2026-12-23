import { defineConfig } from "vite";

export default defineConfig({
  // Relative paths let the same build run at a domain root or under /astro-getka/ on GitHub Pages.
  base: "./",
  build: {
    rollupOptions: {
      output: {
        entryFileNames: "assets/app.js",
        assetFileNames: "assets/[name][extname]",
      },
    },
  },
});
