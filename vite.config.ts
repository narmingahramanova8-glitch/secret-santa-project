/// <reference types="vitest/config" />
import { defineConfig, loadEnv, runnerImport, type Connect, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

/**
 * Serves /api/rpc in `npm run dev` and `npm run preview` with the same handler as the Vercel Function
 * (research R10). The server code is loaded at run time, so the config itself imports none of it.
 */
function rpcDevServer(env: Record<string, string | undefined>): Plugin {
  let middleware: Promise<Connect.NextHandleFunction> | null = null;
  const load = () =>
    (middleware ??= runnerImport<typeof import("./server/devPlugin")>("/server/devPlugin.ts", { configFile: false }).then(({ module }) => module.rpcMiddleware(env)));
  const use: Connect.NextHandleFunction = (req, res, next) => {
    if (!(req.url ?? "").split("?")[0]!.endsWith("/api/rpc")) return next();
    load().then((m) => m(req, res, next), next);
  };
  return {
    name: "secret-santa-rpc",
    configureServer: (server) => void server.middlewares.use(use),
    configurePreviewServer: (server) => void server.middlewares.use(use),
  };
}

export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [react(), tailwindcss(), rpcDevServer({ ...process.env, ...loadEnv(mode, process.cwd(), "") })],
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
}));
