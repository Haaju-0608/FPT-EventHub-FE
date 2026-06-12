import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    // Proxy API calls sang .NET BE để tránh CORS khi dev
    proxy: {
      "/api": {
        target: "https://localhost:64795",
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
