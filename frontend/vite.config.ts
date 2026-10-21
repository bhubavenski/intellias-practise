import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter()],
  resolve: {
    tsconfigPaths: true,
  },
  // Only the post editor page imports Tiptap, so without this Vite finds it on the first visit to
  // that page, bundles it then, and reloads the page, which swallows the first click on the link.
  optimizeDeps: {
    include: [
      "@tiptap/core",
      "@tiptap/extensions",
      "@tiptap/markdown",
      "@tiptap/pm/model",
      "@tiptap/pm/state",
      "@tiptap/pm/view",
      "@tiptap/react",
      "@tiptap/react/menus",
      "@tiptap/starter-kit",
      "@tiptap/suggestion",
    ],
  },
});
