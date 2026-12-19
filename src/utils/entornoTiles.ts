/**
 * Prédios, ruas e áreas verdes do OpenStreetMap a partir de mapas prontos (vector tiles)
 * do OpenFreeMap. São arquivos estáticos em CDN, então não sofrem com as filas e quedas
 * dos servidores de consulta (Overpass). O serviço recebe só o número do quadro de ~2 km,
 * nunca a coordenada do imóvel.
 */
import { M_LAT, metrosPorGrauLon, parseOverpass, type EntornoMaquete } from "./entornoMaquete";

const URL_VERSAO_ATUAL = "https://tiles.openfreemap.org/planet";
const ZOOM = 14;
const N = 2 ** ZOOM;
/** O padrão OpenMapTiles grava 5 m quando o prédio não tem altura mapeada. */
const ALTURA_NAO_INFORMADA_M = 5;

type Ponto = { lat: number; lon: number };
type Anel = Array<{ x: number; y: number }>;

const tileX = (lng: number) => ((lng + 180) / 360) * N;
const tileY = (lat: number) => {
  const s = Math.sin((lat * Math.PI) / 180);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * N;
};

function menorDistanciaM(pontos: Ponto[], lat: number, lng: number): number {
  const mLon = metrosPorGrauLon(lat);
  let menor = Infinity;
  for (let i = 1; i < pontos.length; i++) {
    const ax = (pontos[i - 1].lon - lng) * mLon;
    const ay = (pontos[i - 1].lat - lat) * M_LAT;
    const dx = (pontos[i].lon - lng) * mLon - ax;
    const dy = (pontos[i].lat - lat) * M_LAT - ay;
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
    menor = Math.min(menor, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return menor;
}

export async function buscarEntornoTiles(
  lat: number,
  lng: number,
  raioM: number,
  signal: AbortSignal,
): Promise<EntornoMaquete> {
  const [{ PbfReader }, { VectorTile, classifyRings }, versao] = await Promise.all([
    import("pbf"),
    import("@mapbox/vector-tile"),
    fetch(URL_VERSAO_ATUAL, { signal }).then((r) => {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json() as Promise<{ tiles?: string[] }>;
    }),
  ]);
  const modelo = versao.tiles?.[0];
  if (!modelo) throw new Error("mapa sem endereço de quadros");

  // Até 4 quadros, quando o raio cruza a borda
  const dLat = raioM / M_LAT;
  const dLng = raioM / metrosPorGrauLon(lat);
  const quadros: Array<[number, number]> = [];
  for (let x = Math.floor(tileX(lng - dLng)); x <= Math.floor(tileX(lng + dLng)); x++) {
    for (let y = Math.floor(tileY(lat + dLat)); y <= Math.floor(tileY(lat - dLat)); y++) {
      quadros.push([x, y]);
    }
  }

  const elements: any[] = [];
  await Promise.all(
    quadros.map(async ([tx, ty]) => {
      const url = modelo
        .replace("{z}", String(ZOOM))
        .replace("{x}", String(tx))
        .replace("{y}", String(ty));
      const r = await fetch(url, { signal });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const tile = new VectorTile(new PbfReader(new Uint8Array(await r.arrayBuffer())));

      const paraPontos = (anel: Anel, extent: number): Ponto[] =>
        anel.map((p) => ({
          lon: ((tx + p.x / extent) / N) * 360 - 180,
          lat:
            (Math.atan(Math.sinh(Math.PI * (1 - (2 * (ty + p.y / extent)) / N))) * 180) / Math.PI,
        }));

      const poligonos = (
        camada: string,
        tags: (props: Record<string, unknown>) => Record<string, string> | null,
        semRepetir: boolean,
      ) => {
        const layer = tile.layers[camada];
        for (let i = 0; i < (layer?.length ?? 0); i++) {
          const f = layer.feature(i);
          const t = f.type === 3 ? tags(f.properties) : null;
          if (!t) continue;
          for (const [externo, ...internos] of classifyRings(f.loadGeometry())) {
            if (!externo || externo.length < 4) continue;
            if (semRepetir) {
              // A borda de cada quadro repete prédios do vizinho: fica só o dono do centro
              const cx = externo.reduce((s, p) => s + p.x, 0) / externo.length;
              const cy = externo.reduce((s, p) => s + p.y, 0) / externo.length;
              if (cx < 0 || cy < 0 || cx >= layer.extent || cy >= layer.extent) continue;
            }
            const geometry = paraPontos(externo, layer.extent);
            // Áreas verdes podem envolver o ponto sem nenhuma borda por perto
            if (semRepetir && menorDistanciaM(geometry, lat, lng) > raioM) continue;
            elements.push({
              type: "relation",
              tags: t,
              members: [
                { role: "outer", geometry },
                ...internos.map((a) => ({
                  role: "inner",
                  geometry: paraPontos(a, layer.extent),
                })),
              ],
            });
          }
        }
      };

      poligonos(
        "building",
        (p) => {
          const altura = Number(p.render_height);
          if (Number(p.render_min_height) >= altura) return null;
          return {
            building: "yes",
            ...(altura > 0 && altura !== ALTURA_NAO_INFORMADA_M ? { height: String(altura) } : {}),
          };
        },
        true,
      );
      poligonos("landcover", (p) => (p.class === "wood" ? { natural: "wood" } : null), false);
      poligonos("park", () => ({ leisure: "park" }), false);

      const vias = tile.layers.transportation;
      for (let i = 0; i < (vias?.length ?? 0); i++) {
        const f = vias.feature(i);
        const tipo = String(f.properties.subclass || f.properties.class || "");
        if (f.type !== 2 || /rail|transit|ferry|aerialway|pier/.test(String(f.properties.class))) {
          continue;
        }
        for (const linha of f.loadGeometry()) {
          const geometry = paraPontos(linha, vias.extent);
          if (geometry.length >= 2 && menorDistanciaM(geometry, lat, lng) <= raioM) {
            elements.push({ type: "way", tags: { highway: tipo }, geometry });
          }
        }
      }
    }),
  );

  return parseOverpass({ elements }, lat, lng, raioM);
}
