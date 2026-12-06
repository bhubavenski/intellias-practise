import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter()],
  resolve: {
    tsconfigPaths: true,
  },
  // Vite would otherwise find a page's dependencies on the first visit to that page, bundle them
  // then, and reload the page, which swallows a click or breaks a test. Scanning every route at
  // startup finds them all at once.
  optimizeDeps: {
    entries: ["app/root.tsx", "app/routes/**/*.tsx"],
  },
  // When the browser opens the dev server itself instead of the gateway, as the e2e tests do,
  // GATEWAY_URL names the gateway that the dev server sends the API's paths to.
  server: process.env.GATEWAY_URL ? { proxy: { "/api": process.env.GATEWAY_URL } } : {},
});
