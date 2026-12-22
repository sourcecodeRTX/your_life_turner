import { defineConfig } from "vite";
export default defineConfig({
  build: {
    rollupOptions: {
      input: [
        "src/home.ts",
        "src/base.ts",
        "src/admin.ts",
        "src/blog.ts",
        "src/theme.css",
      ],
      output: {
        entryFileNames: "[name].js",
        assetFileNames: "[name][extname]",
      },
    },
  },
});
