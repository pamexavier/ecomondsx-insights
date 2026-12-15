import { createFileRoute } from "@tanstack/react-router";
import {
  montarConsultaOverpass,
  parseOverpass,
  type EntornoMaquete,
} from "@/utils/entornoMaquete";

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];

async function buscarOverpassServidor(
  endpoint: string,
  consulta: string,
): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        "User-Agent": "VectorX-EcomindsX/1.0 (https://vector.ecomindsx.com.br)",
      },
      body: "data=" + encodeURIComponent(consulta),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const txt = await res.text();
    if (!txt || txt.trim()[0] !== "{") {
      throw new Error("Resposta Overpass não-JSON");
    }
    return JSON.parse(txt);
  } finally {
    clearTimeout(timer);
  }
}

async function consultarOverpassComFallback(consulta: string): Promise<any> {
  // Tenta os 2 mirrors mais rápidos em paralelo primeiro
  try {
    return await Promise.any([
      buscarOverpassServidor(OVERPASS_ENDPOINTS[0], consulta),
      buscarOverpassServidor(OVERPASS_ENDPOINTS[1], consulta),
    ]);
  } catch {
    // Fallback paralelo nos 2 mirrors restantes
    return await Promise.any([
      buscarOverpassServidor(OVERPASS_ENDPOINTS[2], consulta),
      buscarOverpassServidor(OVERPASS_ENDPOINTS[3], consulta),
    ]);
  }
}

export const Route = createFileRoute("/api/entorno-osm")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const lat = Number(url.searchParams.get("lat"));
        const lng = Number(url.searchParams.get("lng"));
        const raioBruto = Number(url.searchParams.get("raioM"));
        const raioM = Number.isFinite(raioBruto)
          ? Math.max(60, Math.min(220, Math.round(raioBruto)))
          : 120;

        if (
          !Number.isFinite(lat) ||
          !Number.isFinite(lng) ||
          lat < -90 ||
          lat > 90 ||
          lng < -180 ||
          lng > 180
        ) {
          return new Response(
            JSON.stringify({ erro: "Coordenadas inválidas" }),
            {
              status: 400,
              headers: {
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": "no-store",
              },
            },
          );
        }

        // Arredonda para ~11 m para maximizar acerto no cache de borda Cloudflare
        const latKey = lat.toFixed(4);
        const lngKey = lng.toFixed(4);
        const cacheKeyUrl = new URL(
          `/api/entorno-osm?lat=${latKey}&lng=${lngKey}&raioM=${raioM}`,
          url.origin,
        ).toString();

        const edgeCache =
          typeof caches !== "undefined" ? (caches as any).default : null;

        if (edgeCache) {
          try {
            const cached = await edgeCache.match(cacheKeyUrl);
            if (cached) return cached;
          } catch {
            // ignora erro de cache local
          }
        }

        try {
          const consulta = montarConsultaOverpass(lat, lng, raioM);
          const bruto = await consultarOverpassComFallback(consulta);
          const entorno: EntornoMaquete = parseOverpass(bruto, lat, lng, raioM);
          const temPredios = entorno.predios.length > 0;

          const response = new Response(JSON.stringify(entorno), {
            status: 200,
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              "Cache-Control": temPredios
                ? "public, max-age=604800, s-maxage=604800"
                : "no-store",
            },
          });

          if (edgeCache && temPredios) {
            try {
              await edgeCache.put(cacheKeyUrl, response.clone());
            } catch {
              // ignora se não suportar put
            }
          }

          return response;
        } catch (err: any) {
          return new Response(
            JSON.stringify({
              erro: "Overpass temporariamente indisponível",
              detalhe: String(err?.message || err),
            }),
            {
              status: 502,
              headers: {
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": "no-store",
              },
            },
          );
        }
      },
    },
  },
});
