/**
 * Maquete 3D dentro do viewer Cesium: chão claro, prédios brancos extrudados,
 * imóvel em laranja e árvores, tudo projetando e recebendo as sombras do sol do Cesium.
 *
 * Usa um CustomDataSource, então liga e desliga com um único `show` e some inteiro
 * com `destruir()`. Não depende de React.
 */
import type { EntornoMaquete, LonLat } from "./entornoMaquete";
import { M_LAT, metrosPorGrauLon } from "./entornoMaquete";

export type ModoArvores = "perene" | "caduca" | "nenhuma";

export type ParamsMaquete = {
  longitude: number;
  latitude: number;
  /** Altura elipsoidal do chão (m). Todos os volumes nascem daqui. */
  alturaSoloM: number;
  raioM: number;
  imovel: { anel: LonLat[] | null; alturaM: number };
  alturaJanelaM?: number;
  azimuteFachada?: number;
  entorno: EntornoMaquete;
  /** Imagem de mapa limpo colocada no chão (opcional). */
  base?: {
    url: string;
    meioAlcanceM?: number;
    west?: number;
    south?: number;
    east?: number;
    north?: number;
  } | null;
  sombras: boolean;
  modoArvores: ModoArvores;
  estacao: string;
};

export type ControleMaquete = {
  mostrar(v: boolean): void;
  definirSombras(v: boolean): void;
  definirArvores(modo: ModoArvores, estacao: string): void;
  destruir(): void;
  resumo: {
    predios: number;
    estimados: number;
    arvores: number;
    imovelComContorno: boolean;
  };
};

/**
 * Monta um mapa de ruas monocromático minimalista (CartoDB Positron sem rótulos)
 * com CORS liberado para WebGL, garantindo ruas e quadras reais em 100% do Brasil.
 */
export async function carregarBaseRuasCarto(
  lat: number,
  lng: number,
  zoom = 17,
): Promise<{ url: string; west: number; south: number; east: number; north: number } | null> {
  if (typeof window === "undefined" || typeof document === "undefined") return null;
  const n = 2 ** zoom;
  const latRad = (lat * Math.PI) / 180;
  const cx = Math.floor(((lng + 180) / 360) * n);
  const cy = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
  );

  const tileToLon = (x: number) => (x / n) * 360 - 180;
  const tileToLat = (y: number) =>
    (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;

  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size * 3;
  canvas.height = size * 3;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#E7EBE4";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const carregarTile = (dx: number, dy: number) =>
    new Promise<boolean>((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      const sub = ["a", "b", "c"][Math.abs(cx + dx + cy + dy) % 3];
      img.onload = () => {
        try {
          ctx.drawImage(img, (dx + 1) * size, (dy + 1) * size, size, size);
          resolve(true);
        } catch {
          resolve(false);
        }
      };
      img.onerror = () => resolve(false);
      img.src = `https://${sub}.basemaps.cartocdn.com/light_nolabels/${zoom}/${cx + dx}/${cy + dy}@2x.png`;
    });

  const tarefas: Array<Promise<boolean>> = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      tarefas.push(carregarTile(dx, dy));
    }
  }
  const resultados = await Promise.all(tarefas);
  if (!resultados.some(Boolean)) return null;

  try {
    return {
      url: canvas.toDataURL("image/png"),
      west: tileToLon(cx - 1),
      east: tileToLon(cx + 2),
      north: tileToLat(cy - 1),
      south: tileToLat(cy + 2),
    };
  } catch {
    return null;
  }
}

/** Mapa de ruas monocromático minimalista (estilo maquete de arquitetura), alinhado ao ponto. */
export function montarBaseMaquete(lat: number, lng: number, apiKey: string) {
  const zoom = 17;
  const metrosPorPx = (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;
  const meioAlcanceM = (640 * metrosPorPx) / 2;
  const estilos = [
    "feature:poi|visibility:off",
    "feature:transit|visibility:off",
    "feature:administrative|visibility:off",
    "element:labels|visibility:off",
    "feature:landscape|color:0xf3f2ed",
    "feature:road|color:0xe2e4de",
    "feature:road|element:geometry.stroke|color:0xd1d5ce",
    "feature:landscape.natural|color:0xe3ece2",
    "feature:water|color:0xd4e4ec",
  ];
  const url =
    `https://maps.googleapis.com/maps/api/staticmap?center=${lat.toFixed(6)},${lng.toFixed(6)}` +
    `&zoom=${zoom}&size=640x640&scale=2&maptype=roadmap&` +
    estilos.map((s) => "style=" + encodeURIComponent(s)).join("&") +
    `&key=${encodeURIComponent(apiKey)}`;
  return { url, meioAlcanceM };
}

function pontoNoAnelLL(lon: number, lat: number, anel: LonLat[]): boolean {
  let dentro = false;
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
    const [xi, yi] = anel[i];
    const [xj, yj] = anel[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      dentro = !dentro;
    }
  }
  return dentro;
}

function centroide(anel: LonLat[]): LonLat {
  let sx = 0;
  let sy = 0;
  for (const [x, y] of anel) {
    sx += x;
    sy += y;
  }
  return [sx / anel.length, sy / anel.length];
}

export function criarMaquete(Cesium: any, viewer: any, p: ParamsMaquete): ControleMaquete {
  const ds = new Cesium.CustomDataSource("maquete-vectorx");
  viewer.dataSources.add(ds);

  const h0 = p.alturaSoloM;
  let sombras = p.sombras;
  let modoArv: ModoArvores = p.modoArvores;
  let estArv = p.estacao;

  const SM = Cesium.ShadowMode;
  type Tipo = "ENABLED" | "RECEIVE_ONLY";
  const graficos: Array<{ g: any; modo: Tipo }> = [];
  const aplicaSombra = (g: any, modo: Tipo) => {
    g.shadows = sombras ? SM[modo] : SM.DISABLED;
  };
  const registrar = (g: any, modo: Tipo) => {
    graficos.push({ g, modo });
    aplicaSombra(g, modo);
  };

  const COR = (hex: string) => Cesium.Color.fromCssColorString(hex);
  const CONTORNO_PREDIO = COR("#8B968F").withAlpha(0.82);
  const TERRACOTA = COR("#C86D51");
  const CONTORNO_IMOVEL = COR("#7F3B26");
  const LINHA_LAJE = COR("#F6E7DC").withAlpha(0.7);
  const COPAS_PERENES = ["#457355", "#528260", "#5F8F69"].map(COR);
  const COPAS_CADUCAS = ["#7E9752", "#8EA45B", "#9AB067"].map(COR);
  const COPA_NUA = COR("#B9A98A").withAlpha(0.25);
  const TRONCO = COR("#6B4A2F");
  const VERDE_PARQUE = COR("#DCEBDD");
  const VERDE_MATA = COR("#CBDCCB");
  const PAVIMENTO = COR("#F4B942");

  const mLon = metrosPorGrauLon(p.latitude);
  const ll = (anel: LonLat[]) => Cesium.Cartesian3.fromDegreesArray(anel.flat());

  ds.entities.suspendEvents();
  try {
    /* Chão amplo (evita bordas vazias no horizonte) + grade arquitetônica sutil + ruas em largura real */
    const R = Math.max(p.raioM + 380, 650);
    const dLat = R / M_LAT;
    const dLon = R / mLon;
    const placa = ds.entities.add({
      rectangle: {
        coordinates: Cesium.Rectangle.fromDegrees(
          p.longitude - dLon, p.latitude - dLat, p.longitude + dLon, p.latitude + dLat,
        ),
        height: h0 - 0.3,
        material: COR("#E7EBE4"),
      },
    });
    registrar(placa.rectangle, "RECEIVE_ONLY");

    // Malha arquitetônica discreta no piso para dar sensação de escala mesmo com poucos prédios
    const RGrid = Math.max(p.raioM + 80, 220);
    const dLatG = RGrid / M_LAT;
    const dLonG = RGrid / mLon;
    const grade = ds.entities.add({
      rectangle: {
        coordinates: Cesium.Rectangle.fromDegrees(
          p.longitude - dLonG, p.latitude - dLatG, p.longitude + dLonG, p.latitude + dLatG,
        ),
        height: h0 - 0.15,
        material: new Cesium.GridMaterialProperty({
          color: COR("#B9C4BA").withAlpha(0.32),
          cellAlpha: 0.0,
          lineCount: new Cesium.Cartesian2(18, 18),
          lineThickness: new Cesium.Cartesian2(1.0, 1.0),
        }),
      },
    });
    registrar(grade.rectangle, "RECEIVE_ONLY");

    for (const via of p.entorno.vias ?? []) {
      if (via.anel.length < 2) continue;
      const larguraVia =
        via.tipo === "motorway" || via.tipo === "trunk"
          ? 12
          : via.tipo === "primary" || via.tipo === "secondary"
            ? 9.5
            : via.tipo === "footway" || via.tipo === "path" || via.tipo === "cycleway"
              ? 2.5
              : 7;
      try {
        const rua = ds.entities.add({
          corridor: {
            positions: via.anel.map(([lon, lat]) =>
              Cesium.Cartesian3.fromDegrees(lon, lat, h0 + 0.04),
            ),
            height: h0 + 0.04,
            width: larguraVia,
            material: COR("#D3D8D1"),
            outline: true,
            outlineColor: COR("#BCC3BA").withAlpha(0.75),
          },
        });
        registrar(rua.corridor, "RECEIVE_ONLY");
      } catch {
        // fallback simples caso alguma via tenha geometria degenerada
      }
    }

    for (const area of p.entorno.areasVerdes ?? []) {
      if (area.anel.length < 3) continue;
      try {
        const areaEnt = ds.entities.add({
          polygon: {
            hierarchy: new Cesium.PolygonHierarchy(ll(area.anel)),
            height: h0 + 0.02,
            material: area.tipo === "mata" ? VERDE_MATA : VERDE_PARQUE,
            outline: true,
            outlineColor: COR(area.tipo === "mata" ? "#A2BBA3" : "#B1C9AE").withAlpha(0.85),
          },
        });
        registrar(areaEnt.polygon, "RECEIVE_ONLY");
      } catch {
        // ignora contornos de área inválidos
      }
    }

    if (p.base) {
      const rect =
        typeof p.base.west === "number" &&
        typeof p.base.south === "number" &&
        typeof p.base.east === "number" &&
        typeof p.base.north === "number"
          ? Cesium.Rectangle.fromDegrees(p.base.west, p.base.south, p.base.east, p.base.north)
          : Cesium.Rectangle.fromDegrees(
              p.longitude - (p.base.meioAlcanceM ?? 200) / mLon,
              p.latitude - (p.base.meioAlcanceM ?? 200) / M_LAT,
              p.longitude + (p.base.meioAlcanceM ?? 200) / mLon,
              p.latitude + (p.base.meioAlcanceM ?? 200) / M_LAT,
            );
      const mapa = ds.entities.add({
        rectangle: {
          coordinates: rect,
          height: h0 - 0.08,
          material: new Cesium.ImageMaterialProperty({
            image: p.base.url,
            color: Cesium.Color.WHITE.withAlpha(0.92),
          }),
        },
      });
      registrar(mapa.rectangle, "RECEIVE_ONLY");
    }

    /* Usa o contorno vindo do DSM; se faltar, tenta o footprint OSM que contém o pino. */
    const predioOSMNoPino = p.entorno.predios.find((b) =>
      pontoNoAnelLL(p.longitude, p.latitude, b.anel),
    );
    const anelImovel: LonLat[] =
      p.imovel.anel && p.imovel.anel.length >= 3
        ? p.imovel.anel
        : predioOSMNoPino?.anel ?? [];
    const imovelComContorno = anelImovel.length >= 3;
    const centroImovel = imovelComContorno
      ? centroide(anelImovel)
      : ([p.longitude, p.latitude] as LonLat);

    if (imovelComContorno) {
      const imovel = ds.entities.add({
        name: "Imóvel (maquete)",
        polygon: {
          hierarchy: new Cesium.PolygonHierarchy(ll(anelImovel)),
          height: h0 - 0.5,
          extrudedHeight: h0 + p.imovel.alturaM,
          material: TERRACOTA,
          outline: true,
          outlineColor: CONTORNO_IMOVEL,
        },
      });
      registrar(imovel.polygon, "ENABLED");

      // Linhas arquitetônicas sutis marcando os pavimentos a cada 3 m no imóvel analisado
      for (let hPav = 3; hPav < p.imovel.alturaM - 0.8; hPav += 3) {
        const anelPav = anelImovel.map(([lon, lat]) =>
          Cesium.Cartesian3.fromDegrees(lon, lat, h0 + hPav),
        );
        anelPav.push(anelPav[0]);
        ds.entities.add({
          polyline: {
            positions: anelPav,
            width: 1.5,
            material: LINHA_LAJE,
            clampToGround: false,
          },
        });
      }

      ds.entities.add({
        position: Cesium.Cartesian3.fromDegrees(
          centroImovel[0],
          centroImovel[1],
          h0 + p.imovel.alturaM + 4,
        ),
        label: {
          text: "IMÓVEL ANALISADO",
          font: "700 11px sans-serif",
          fillColor: COR("#5B3213"),
          showBackground: true,
          backgroundColor: Cesium.Color.WHITE.withAlpha(0.94),
          backgroundPadding: new Cesium.Cartesian2(8, 5),
          pixelOffset: new Cesium.Cartesian2(0, -18),
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
      });
    } else {
      ds.entities.add({
        name: "Local do imóvel (sem contorno disponível)",
        position: Cesium.Cartesian3.fromDegrees(p.longitude, p.latitude, h0 + 1.5),
        point: {
          pixelSize: 13,
          color: TERRACOTA,
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 3,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        label: {
          text: "IMÓVEL ANALISADO",
          font: "700 11px sans-serif",
          fillColor: COR("#5B3213"),
          showBackground: true,
          backgroundColor: Cesium.Color.WHITE.withAlpha(0.94),
          backgroundPadding: new Cesium.Cartesian2(8, 5),
          pixelOffset: new Cesium.Cartesian2(0, -20),
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
      });
    }

    // A linha na altura da janela mantém visível o pavimento que está sendo analisado.
    const hJanela = Math.max(0, Math.min(p.alturaJanelaM ?? 1.5, p.imovel.alturaM));
    if (imovelComContorno && hJanela > 0.5) {
      const anelBanda = anelImovel.map(([lon, lat]) =>
        Cesium.Cartesian3.fromDegrees(lon, lat, h0 + hJanela),
      );
      anelBanda.push(anelBanda[0]);
      const bandaAndar = ds.entities.add({
        name: "Altura da janela analisada",
        polyline: {
          positions: anelBanda,
          width: 5,
          material: PAVIMENTO,
          clampToGround: false,
        },
      });
      registrar(bandaAndar.polyline, "ENABLED");
    }

    if (typeof p.azimuteFachada === "number") {
      const azimute = (p.azimuteFachada * Math.PI) / 180;
      const alcanceSetaM = 14;
      const hSeta = h0 + (imovelComContorno ? hJanela : 2);
      const fimLon = centroImovel[0] + (alcanceSetaM * Math.sin(azimute)) / mLon;
      const fimLat = centroImovel[1] + (alcanceSetaM * Math.cos(azimute)) / M_LAT;
      ds.entities.add({
        name: "Orientação da fachada analisada",
        polyline: {
          positions: [
            Cesium.Cartesian3.fromDegrees(centroImovel[0], centroImovel[1], hSeta),
            Cesium.Cartesian3.fromDegrees(fimLon, fimLat, hSeta),
          ],
          width: 7,
          material: new Cesium.PolylineArrowMaterialProperty(COR("#0F766E")),
          clampToGround: false,
        },
      });
    }

    /* Vizinhos */
    let nPredios = 0;
    let nEstimados = 0;
    for (const b of p.entorno.predios) {
      if (b.anel.length < 3) continue;
      // evita duplicar o próprio imóvel
      const [cx, cy] = centroide(b.anel);
      if (
        pontoNoAnelLL(cx, cy, anelImovel) ||
        pontoNoAnelLL(centroImovel[0], centroImovel[1], b.anel)
      ) continue;
      const tipo = b.tipo.toLowerCase();
      const corPredio = b.geometriaAproximada
        ? COR("#E8E4DC")
        : b.estimada
          ? COR("#EFECE6")
          : /industrial|warehouse|garage|shed/.test(tipo)
            ? COR("#E3E8E5")
            : /commercial|retail|office|hotel/.test(tipo)
              ? COR("#E7ECE9")
              : /church|school|hospital/.test(tipo)
                ? COR("#F2EDE4")
                : COR("#F6F4EF");
      try {
        const ent = ds.entities.add({
          polygon: {
            hierarchy: new Cesium.PolygonHierarchy(
              ll(b.anel),
              b.furos.map((f) => new Cesium.PolygonHierarchy(ll(f))),
            ),
            height: h0 - 0.5,
            extrudedHeight: h0 + b.alturaM,
            material: corPredio,
            outline: true,
            outlineColor: CONTORNO_PREDIO,
          },
        });
        registrar(ent.polygon, "ENABLED");
        nPredios++;
        if (b.estimada) nEstimados++;
      } catch {
        // polígono inválido: ignora este prédio
      }
    }

    /* Árvores orgânicas (copa principal + volume secundário para quebrar o aspecto de bolinha) */
    const arv: Array<{ copas: any[]; tronco: any | null; ciclo: ArvoreCiclo; tom: number }> = [];
    type ArvoreCiclo = "evergreen" | "deciduous" | null;
    for (const a of p.entorno.arvores) {
      const r = a.copaM / 2;
      const tH = a.leve ? a.alturaM * 0.3 : a.alturaM * 0.42;
      const ry = Math.max(r * 0.85, (a.alturaM - tH) / 2);
      const tom = Math.floor(Math.abs(a.lon * 10000 + a.lat * 1000)) % COPAS_PERENES.length;
      const escalaX = [0.96, 1.05, 1][tom];
      const escalaY = [1.05, 0.96, 1][tom];
      const posCopa = Cesium.Cartesian3.fromDegrees(a.lon, a.lat, h0 + tH + ry);
      const orientacaoLocal = Cesium.Transforms.headingPitchRollQuaternion(
        posCopa,
        new Cesium.HeadingPitchRoll((tom * 28 * Math.PI) / 180, 0, 0),
      );
      const copaPrincipal = ds.entities.add({
        position: posCopa,
        orientation: orientacaoLocal,
        ellipsoid: {
          radii: new Cesium.Cartesian3(r * escalaX, r * escalaY, ry),
          material: COPAS_PERENES[tom],
          slicePartitions: a.leve ? 9 : 14,
          stackPartitions: a.leve ? 6 : 9,
        },
      });
      const copas = [copaPrincipal];
      if (!a.leve) {
        const ang = tom * 2.1;
        const offLon = ((Math.cos(ang) * r * 0.38) / mLon);
        const offLat = ((Math.sin(ang) * r * 0.38) / M_LAT);
        const posSec = Cesium.Cartesian3.fromDegrees(a.lon + offLon, a.lat + offLat, h0 + tH + ry * 0.82);
        const copaSec = ds.entities.add({
          position: posSec,
          ellipsoid: {
            radii: new Cesium.Cartesian3(r * 0.68, r * 0.64, ry * 0.72),
            material: COPAS_PERENES[(tom + 1) % COPAS_PERENES.length],
            slicePartitions: 10,
            stackPartitions: 7,
          },
        });
        copas.push(copaSec);
      }
      let tronco: any = null;
      if (!a.leve) {
        const rt = Math.max(0.22, a.copaM / 18);
        const posTronco = Cesium.Cartesian3.fromDegrees(a.lon, a.lat, h0 + tH / 2);
        tronco = ds.entities.add({
          position: posTronco,
          orientation: Cesium.Transforms.headingPitchRollQuaternion(
            posTronco,
            new Cesium.HeadingPitchRoll(0, 0, 0),
          ),
          cylinder: { length: tH, topRadius: rt * 0.75, bottomRadius: rt, material: TRONCO },
        });
        registrar(tronco.cylinder, "ENABLED");
      }
      arv.push({ copas, tronco, ciclo: a.ciclo, tom });
    }

    const aplicarArvores = () => {
      const inverno = estArv === "Inverno";
      for (const a of arv) {
        const visivel = modoArv !== "nenhuma";
        if (a.tronco) a.tronco.show = visivel;
        const perene = a.ciclo === "evergreen" || (a.ciclo === null && modoArv === "perene");
        const caduca = !perene && (modoArv === "caduca" || a.ciclo === "deciduous");
        const nua = caduca && inverno;
        a.copas.forEach((copa, idx) => {
          copa.show = visivel;
          const tomIdx = (a.tom + idx) % COPAS_PERENES.length;
          copa.ellipsoid.material = nua
            ? COPA_NUA
            : caduca
              ? COPAS_CADUCAS[tomIdx]
              : COPAS_PERENES[tomIdx];
          copa.ellipsoid.shadows =
            visivel && sombras && !nua ? SM.ENABLED : SM.DISABLED;
          copa.ellipsoid.outline = nua;
          copa.ellipsoid.outlineColor = TRONCO.withAlpha(0.45);
        });
      }
    };
    aplicarArvores();

    ds.entities.resumeEvents();
    return {
      mostrar(v: boolean) {
        ds.show = v;
      },
      definirSombras(v: boolean) {
        sombras = v;
        for (const x of graficos) aplicaSombra(x.g, x.modo);
        aplicarArvores();
      },
      definirArvores(modo: ModoArvores, estacao: string) {
        modoArv = modo;
        estArv = estacao;
        aplicarArvores();
      },
      destruir() {
        try {
          viewer.dataSources.remove(ds, true);
        } catch {
          // viewer já destruído
        }
      },
      resumo: {
        predios: nPredios,
        estimados: nEstimados,
        arvores: arv.length,
        imovelComContorno,
      },
    };
  } catch (err) {
    ds.entities.resumeEvents();
    try {
      viewer.dataSources.remove(ds, true);
    } catch {
      // ignora
    }
    throw err;
  }
}
