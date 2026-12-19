import { defineConfig } from "@lovable.dev/vite-tanstack-config";

const nitro = {
  preset: "cloudflare-module",
  serverDir: "server",
  experimental: { tasks: true },
  scheduledTasks: {
    "* * * * *": ["inmet:sync"],
    "*/5 * * * *": ["nowcast:trigger"],
  },
};

// Só no servidor local: o serviço de horizonte aceita chamadas do navegador
// apenas de endereços liberados (CORS). O proxy faz a chamada pelo servidor,
// então funciona em qualquer porta. Não entra na versão publicada.
const proxyHorizonteLocal = {
  "/horizonte-local": {
    target: "https://horizonte.ecomindsx.com.br",
    changeOrigin: true,
    rewrite: (caminho: string) => caminho.replace(/^\/horizonte-local/, ""),
  },
};

export default defineConfig({
  nitro,
  vite: { server: { proxy: proxyHorizonteLocal } },
});
