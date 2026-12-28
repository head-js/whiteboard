import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";
import config from "./.mcp.json";

export default defineConfig({
  root: "src",
  plugins: [
    react(),
    viteSingleFile(),
    {
      name: "whiteboard-dev-endpoint",
      apply: "serve",
      // In Desktop, server.py supplies the endpoint when it serves the built page.
      transformIndexHtml(html) {
        return html.replace("__WHITEBOARD_MCP_URL__", config.mcpServers.backstage_whiteboard.url);
      },
    },
  ],
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
  build: { outDir: "../dist", emptyOutDir: true },
});
