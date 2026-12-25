import { defineConfig } from "vite";
export default defineConfig({
  build: {
    manifest: true,
    rollupOptions: {
      input: [
        "src/home.ts",
        "src/base.ts",
        "src/admin.ts",
        "src/blog.ts",
        "src/theme.css",
      ],
    },
  },
});
