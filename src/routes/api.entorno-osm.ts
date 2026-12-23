import { createFileRoute } from "@tanstack/react-router";
import {
  consultarServidorOverpass,
  montarConsultaOverpass,
  parseOverpass,
  primeiraRespostaValida,
  type EntornoMaquete,
} from "@/utils/entornoMaquete";

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];

const CABECALHOS_OVERPASS = {
  "User-Agent": "VectorX-EcomindsX/1.0 (https://vector.ecomindsx.com.br)",
};
const TRINTA_DIAS_S = 30 * 24 * 3600;

const consultarOverpassComFallback = (consulta: string): Promise<any> =>
  primeiraRespostaValida<any>(
    OVERPASS_ENDPOINTS.map(
      (endpoint) => (sinal: AbortSignal) =>
        consultarServidorOverpass(endpoint, consulta, sinal, CABECALHOS_OVERPASS),
    ),
    { intervaloMs: 1500, limiteMs: 25000 },
  );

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
                ? `public, max-age=604800, s-maxage=${TRINTA_DIAS_S}`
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
        } catch (err) {
          console.error("[api/entorno-osm] Falha no Overpass:", err);
          return new Response(
            JSON.stringify({
              erro: "Dados do entorno temporariamente indisponíveis",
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
