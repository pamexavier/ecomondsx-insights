import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Proteções do navegador, aplicadas a todas as páginas e arquivos.
const cabecalhosSeguranca = {
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Content-Security-Policy":
    "frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
  // As chaves do Google Maps são restritas por domínio e dependem do referenciador.
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), payment=()",
};

const nitro = {
  preset: "cloudflare-module",
  serverDir: "server",
  experimental: { tasks: true },
  routeRules: { "/**": { headers: cabecalhosSeguranca } },
  scheduledTasks: {
    "* * * * *": ["inmet:sync"],
    "*/5 * * * *": ["nowcast:trigger"],
  },
};

export default defineConfig({
  nitro,
});
