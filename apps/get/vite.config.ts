import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// get.elmapt.com: a static SPA. Every path serves index.html (see
// public/_redirects); the app reads the delivery out of the path.
export default defineConfig({
  plugins: [react()],
});
