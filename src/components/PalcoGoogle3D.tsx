import { useEffect, useRef, useState, useImperativeHandle, forwardRef } from "react";
import { Loader2, AlertTriangle, RefreshCw, ExternalLink } from "lucide-react";
import type { PredioSimulado } from "@/utils/prediosSimulados";
import { criarMaquete, type AlvoMaquete, type ControleMaquete } from "@/utils/maqueteCesium";
import type { EntornoMaquete, LonLat } from "@/utils/entornoMaquete";

const CESIUM_VERSION = "1.124";
const CESIUM_BASE = `https://cesium.com/downloads/cesiumjs/releases/${CESIUM_VERSION}/Build/Cesium/`;

let cesiumLoadPromise: Promise<any> | null = null;

function carregarCesium(): Promise<any> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Cesium requer ambiente de navegador."));
  }
  if ((window as any).Cesium) {
    return Promise.resolve((window as any).Cesium);
  }
  if (!cesiumLoadPromise) {
    cesiumLoadPromise = new Promise((resolve, reject) => {
      (window as any).CESIUM_BASE_URL = CESIUM_BASE;

      if (!document.querySelector(`link[data-cesium-css="${CESIUM_VERSION}"]`)) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = `${CESIUM_BASE}Widgets/widgets.css`;
        link.dataset.cesiumCss = CESIUM_VERSION;
        document.head.appendChild(link);
      }

      const existing = document.querySelector(
        `script[data-cesium-js="${CESIUM_VERSION}"]`,
      ) as HTMLScriptElement | null;
      if (existing) {
        existing.addEventListener("load", () => resolve((window as any).Cesium));
        existing.addEventListener("error", () =>
          reject(new Error("Falha ao carregar CesiumJS.")),
        );
        return;
      }

      const script = document.createElement("script");
      script.src = `${CESIUM_BASE}Cesium.js`;
      script.async = true;
      script.dataset.cesiumJs = CESIUM_VERSION;
      script.onload = () => {
        if ((window as any).Cesium) resolve((window as any).Cesium);
        else reject(new Error("CesiumJS não inicializou corretamente."));
      };
      script.onerror = () =>
        reject(new Error("Não foi possível baixar o motor 3D CesiumJS."));
      document.head.appendChild(script);
    });
  }
  return cesiumLoadPromise;
}

/** Pré-carrega o motor CesiumJS em segundo plano enquanto a análise roda no backend */
export function precarregarCesium(): void {
  if (typeof window === "undefined") return;
  carregarCesium().catch(() => {
    // falha silenciosa; o componente tratará se precisar montar o 3D
  });
}

export type VistaGoogle3D = "perspectiva" | "fachada" | "topo" | "vizinhanca";

/**
 * No 3D Real a malha vem de fotos aéreas: mais perto que isto ela perde a forma ("derrete").
 * Distâncias em metros até o imóvel e, na altura, acima dele.
 */
const DIST_MIN_3D_REAL_M = 80;
const ALTURA_MIN_3D_REAL_M = 20;
/** Na maquete, as formas são desenhadas e continuam nítidas de perto. */
const DIST_MIN_MAQUETE_M = 12;
const DIST_DE_PERTO_MAQUETE_M = 62;

export type PalcoGoogle3DHandle = {
  irParaVista: (vista: VistaGoogle3D) => void;
  girar: (deltaGraus: number) => void;
  zoomar: (fator: number) => void;
  capturarDataUrl: () => string | null;
};

type AmostraArco = {
  hora: number;
  azimute: number;
  elevacao: number;
};

/** Situação da busca dos prédios vizinhos no mapa público (OpenStreetMap). */
export type EstadoMapaPredios = "buscando" | "completo" | "poucos" | "falhou";

type Props = {
  apiKey: string;
  latitude: number;
  longitude: number;
  uf?: string;
  azimuteFachada: number;
  cotaBaseMetros?: number | null;
  alturaPredioMetros?: number;
  alturaJanelaMetros?: number;
  estacao: "Verao" | "Outono" | "Inverno" | "Primavera";
  horaSlider: number;
  solInterpolado: { hora: number; azimute: number; elevacao: number } | null;
  amostrasEstacao: AmostraArco[];
  estadoHorario: "sol" | "bloqueado" | "sem";
  corEstacao: string;
  mostrarSombras: boolean;
  mostrarArcos: boolean;
  prediosSimulados?: PredioSimulado[];
  modoMaquete: boolean;
  entornoMaquete: EntornoMaquete | null;
  /** Posição da janela em metros locais (x = Leste, y = Norte), quando o satélite informou. */
  observador?: { x: number; y: number } | null;
  /** Contornos (metros locais) do que foi retirado do entorno. */
  retirados?: [number, number][][];
  /** Vizinho selecionado na maquete, para destacar. */
  vizinhoSelecionado?: AlvoMaquete | null;
  /** Chamado ao clicar na maquete: o vizinho clicado, ou null fora dele. */
  onSelecionarVizinho?: (alvo: AlvoMaquete | null) => void;
  estadoEntornoMaquete: "inativo" | "carregando" | "pronto" | "erro";
  mapaPredios: EstadoMapaPredios;
  onTentarEntorno: () => void;
  poligonoImovel: LonLat[];
  onFallbackSatelite?: () => void;
  /** Troca para a maquete, mantendo o ângulo, quando o 3D Real chega ao limite de aproximação. */
  onVerNaMaquete?: () => void;
};

const DATA_ESTACAO: Record<Props["estacao"], [number, number, number]> = {
  Verao: [2026, 12, 21],
  Outono: [2026, 3, 20],
  Inverno: [2026, 6, 21],
  Primavera: [2026, 9, 22],
};

const ETAPAS_CARREGAMENTO_3D = [
  "Inicializando motor 3D CesiumJS...",
  "Baixando malha fotorealística da cidade (Google 3D Tiles)...",
  "Posicionando sol real e calibrando sombras na fachada...",
];

const DICAS_3D = [
  "Arraste na cena para orbitar 360° e inspecionar os prédios vizinhos.",
  "Deslize o relógio solar para ver a sombra real caminhar na fachada ao longo do dia.",
  "Alterne entre Verão e Inverno para comparar a altura do sol nas estações.",
];

const ROTULO_CARDINAL_3D = [
  "Norte",
  "Nordeste",
  "Leste",
  "Sudeste",
  "Sul",
  "Sudoeste",
  "Oeste",
  "Noroeste",
];

function azimuteParaCardinal(az: number): string {
  const idx = Math.round((((az % 360) + 360) % 360) / 45) % 8;
  return ROTULO_CARDINAL_3D[idx];
}

const norm360 = (g: number) => ((g % 360) + 360) % 360;
const rad = (g: number) => (g * Math.PI) / 180;

const FUSO_POR_UF: Record<string, number> = {
  AC: -5,
  AM: -4,
  RR: -4,
  RO: -4,
  MT: -4,
  MS: -4,
};

function obterFusoHorarioCivil(longitude: number, uf?: string): number {
  const sigla = String(uf || "").trim().toUpperCase();
  if (sigla && sigla in FUSO_POR_UF) return FUSO_POR_UF[sigla];
  // Brasil (horário de Brasília UTC-3 cobre todo o Sul, Sudeste, Nordeste, DF, GO, TO, PA, AP)
  if (longitude >= -60 && longitude <= -32) return -3;
  return Math.round(longitude / 15);
}

function criarDataJuliana(
  Cesium: any,
  estacao: Props["estacao"],
  horaLocal: number,
  longitude: number,
  uf?: string,
) {
  const [ano, mes, dia] = DATA_ESTACAO[estacao];
  const fusoHoras = obterFusoHorarioCivil(longitude, uf);
  const horaUtcDecimal = horaLocal - fusoHoras;
  const totalMin = Math.round(horaUtcDecimal * 60);
  const dt = new Date(Date.UTC(ano, mes - 1, dia, 0, totalMin, 0));
  return Cesium.JulianDate.fromDate(dt);
}

const PalcoGoogle3D = forwardRef<PalcoGoogle3DHandle, Props>(
  function PalcoGoogle3D(
    {
      apiKey,
      latitude,
      longitude,
      uf,
      azimuteFachada,
      cotaBaseMetros,
      alturaPredioMetros = 10,
      alturaJanelaMetros = 3,
      estacao,
      horaSlider,
      solInterpolado,
      amostrasEstacao,
      estadoHorario,
      corEstacao,
      mostrarSombras,
      mostrarArcos,
      prediosSimulados = [],
      modoMaquete,
      entornoMaquete,
      observador,
      retirados,
      vizinhoSelecionado = null,
      onSelecionarVizinho,
      estadoEntornoMaquete,
      mapaPredios,
      onTentarEntorno,
      poligonoImovel,
      onFallbackSatelite,
      onVerNaMaquete,
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const viewerRef = useRef<any>(null);
    const tilesetRef = useRef<any>(null);
    const cesiumRef = useRef<any>(null);
    const alturaAlvoRef = useRef<number>(
      Number.isFinite(Number(cotaBaseMetros)) ? Number(cotaBaseMetros) + 8 : 35,
    );
    const cameraStateRef = useRef({
      headingDeg: norm360(azimuteFachada + 180 + 18),
      pitchDeg: -33,
      range: 112,
    });
    const vistaAtualRef = useRef<VistaGoogle3D>("fachada");
    const staticEntitiesRef = useRef<any[]>([]);
    const simEntitiesRef = useRef<any[]>([]);
    const sunEntitiesRef = useRef<any[]>([]);
    const pinoEntityRef = useRef<any>(null);
    const arcosRef = useRef<any[]>([]);
    const maqueteRef = useRef<ControleMaquete | null>(null);
    const alturaJanelaRef = useRef(alturaJanelaMetros);
    alturaJanelaRef.current = alturaJanelaMetros;
    const obsX = Number(observador?.x);
    const obsY = Number(observador?.y);
    const temObservador = observador != null && Number.isFinite(obsX) && Number.isFinite(obsY);
    const [imovelComContorno, setImovelComContorno] = useState(false);
    const mostrarSombrasRef = useRef<boolean>(mostrarSombras);
    mostrarSombrasRef.current = mostrarSombras;
    const modoMaqueteRef = useRef<boolean>(modoMaquete);
    modoMaqueteRef.current = modoMaquete;
    const estacaoRef = useRef<Props["estacao"]>(estacao);
    estacaoRef.current = estacao;
    const tilesetIniciadoRef = useRef<boolean>(false);
    const tilesetCleanupRef = useRef<(() => void) | null>(null);
    const agendarRefinoTilesetRef = useRef<(() => void) | null>(null);
    const ultimoModoCameraRef = useRef<boolean | null>(null);
    const manterAnguloRef = useRef(false);
    const [noLimite3dReal, setNoLimite3dReal] = useState(false);

    const [status, setStatus] = useState<"carregando" | "pronto" | "erro">(
      "carregando",
    );
    const [erroInfo, setErroInfo] = useState<{
      titulo: string;
      detalhe: string;
      ehPermissao?: boolean;
      origemAtual?: string;
      erroTecnico?: string;
    } | null>(null);
    const [tentativa, setTentativa] = useState(0);
    const [alturaVersion, setAlturaVersion] = useState(0);
    const [etapaLoad3d, setEtapaLoad3d] = useState(0);
    const [carregandoTileset3D, setCarregandoTileset3D] = useState(false);

    useEffect(() => {
      if (status !== "carregando") return;
      setEtapaLoad3d(0);
      const id = window.setInterval(() => {
        setEtapaLoad3d((v) => (v + 1) % ETAPAS_CARREGAMENTO_3D.length);
      }, 2200);
      return () => window.clearInterval(id);
    }, [status]);

    const solicitarRender = (viewer: any) => {
      if (!viewer || viewer.isDestroyed()) return;
      viewer.scene.requestRender();
      window.requestAnimationFrame(() => {
        if (!viewer.isDestroyed()) {
          viewer.scene.requestRender();
        }
      });
    };

    const posicionarCamera = (vista: VistaGoogle3D, animado = true) => {
      const viewer = viewerRef.current;
      const Cesium = cesiumRef.current;
      if (!viewer || viewer.isDestroyed() || !Cesium) return;

      vistaAtualRef.current = vista;

      // Mira ligeiramente abaixo do topo do telhado para centralizar o corpo da fachada na tela
      const hAlvo =
        alturaAlvoRef.current -
        Math.min(3.5, Math.max(0, alturaPredioMetros) * 0.25);
      const alvo = Cesium.Cartesian3.fromDegrees(longitude, latitude, hAlvo);
      const ehMobile = (containerRef.current?.clientWidth ?? 800) < 520;

      let headingDeg = norm360(azimuteFachada + 180 + 32);
      let pitchDeg = -36;
      let range = ehMobile ? 128 : 148;

      if (vista === "fachada") {
        // Distância confortável para evitar o efeito "derretido" da fotogrametria e já enquadrar o arco solar
        headingDeg = norm360(azimuteFachada + 180 + 18);
        pitchDeg = -33;
        range = ehMobile ? 96 : 112;
      } else if (vista === "topo") {
        headingDeg = 0;
        pitchDeg = -85;
        range = ehMobile ? 125 : 145;
      } else if (vista === "vizinhanca") {
        headingDeg = norm360(azimuteFachada + 180 - 38);
        pitchDeg = -36;
        range = ehMobile ? 175 : 200;
      }

      cameraStateRef.current = { headingDeg, pitchDeg, range };

      const offset = new Cesium.HeadingPitchRange(
        Cesium.Math.toRadians(headingDeg),
        Cesium.Math.toRadians(pitchDeg),
        range,
      );

      if (animado) {
        const bs = new Cesium.BoundingSphere(alvo, 8);
        viewer.camera.flyToBoundingSphere(bs, {
          offset,
          duration: 0.75,
        });
      } else {
        viewer.camera.lookAt(alvo, offset);
        viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
      }
      solicitarRender(viewer);
    };

    useImperativeHandle(ref, () => ({
      irParaVista: (vista: VistaGoogle3D) => posicionarCamera(vista, true),
      girar: (deltaGraus: number) => {
        const viewer = viewerRef.current;
        const Cesium = cesiumRef.current;
        if (!viewer || viewer.isDestroyed() || !Cesium) return;
        const nextHeading = norm360(cameraStateRef.current.headingDeg + deltaGraus);
        cameraStateRef.current.headingDeg = nextHeading;
        const alvo = Cesium.Cartesian3.fromDegrees(
          longitude,
          latitude,
          alturaAlvoRef.current,
        );
        const offset = new Cesium.HeadingPitchRange(
          Cesium.Math.toRadians(nextHeading),
          Cesium.Math.toRadians(cameraStateRef.current.pitchDeg),
          cameraStateRef.current.range,
        );
        viewer.camera.flyToBoundingSphere(new Cesium.BoundingSphere(alvo, 12), {
          offset,
          duration: 0.45,
        });
        solicitarRender(viewer);
      },
      zoomar: (fator: number) => {
        const viewer = viewerRef.current;
        if (!viewer || viewer.isDestroyed()) return;
        const dist = viewer.camera.positionCartographic?.height || 100;
        const passo = Math.max(8, Math.min(80, dist * 0.24));
        if (fator > 1) viewer.camera.zoomIn(passo);
        else viewer.camera.zoomOut(passo);
        solicitarRender(viewer);
      },
      capturarDataUrl: () => {
        const viewer = viewerRef.current;
        if (!viewer || viewer.isDestroyed()) return null;
        try {
          viewer.render();
          return viewer.canvas.toDataURL("image/png");
        } catch {
          return null;
        }
      },
    }));

    // 1. Inicialização do Viewer Cesium + Google Photorealistic 3D Tiles
    useEffect(() => {
      let cancelado = false;
      const el = containerRef.current;
      if (!el) return;

      setStatus("carregando");
      setErroInfo(null);

      let t1: number | undefined;
      let t2: number | undefined;
      let tileRenderTimer: number | undefined;
      let removerAllLoaded: (() => void) | undefined;
      let removerTileLoad: (() => void) | undefined;
      let removerLoadProgress: (() => void) | undefined;
      let removerRenderError: (() => void) | undefined;
      let resizeObserver: ResizeObserver | undefined;

      (async () => {
        try {
          const Cesium = await carregarCesium();
          if (cancelado) return;
          cesiumRef.current = Cesium;
          if (apiKey) {
            Cesium.GoogleMaps.defaultApiKey = apiKey;
          }

          const viewer = new Cesium.Viewer(el, {
            globe: false,
            skyBox: false,
            geocoder: false,
            homeButton: false,
            sceneModePicker: false,
            baseLayerPicker: false,
            navigationHelpButton: false,
            animation: false,
            timeline: false,
            fullscreenButton: false,
            infoBox: false,
            selectionIndicator: false,
            shadows: mostrarSombras,
            terrainShadows: Cesium.ShadowMode.ENABLED,
            requestRenderMode: true,
            maximumRenderTimeChange: Infinity,
            useBrowserRecommendedResolution: false,
            contextOptions: {
              webgl: {
                alpha: false,
                antialias: true,
                powerPreference: "high-performance",
                preserveDrawingBuffer: true,
              },
            },
          });

          if (cancelado) {
            viewer.destroy();
            return;
          }

          viewerRef.current = viewer;

          // 1.0 entrega nitidez limpa e economiza ~56% de pixels vs 1.25 sem quebrar o drag da câmera
          viewer.resolutionScale = 1.0;

          // Suavização de bordas (FXAA) sempre ativa; SSAO apenas na Maquete (no 3D Real fotogramétrico o SSAO escurece rugosidades e dá aspecto "derretido")
          try {
            if (viewer.scene?.postProcessStages?.fxaa) {
              viewer.scene.postProcessStages.fxaa.enabled = true;
            }
            const ao = viewer.scene?.postProcessStages?.ambientOcclusion;
            if (ao && Cesium.PostProcessStageLibrary?.isAmbientOcclusionSupported?.(viewer.scene)) {
              ao.enabled = modoMaqueteRef.current;
              ao.uniforms.intensity = 1.65;
              ao.uniforms.bias = 0.08;
              ao.uniforms.lengthCap = 0.25;
              ao.uniforms.stepSize = 1.2;
              ao.uniforms.frustumLength = 350.0;
            }
          } catch {
            // fallback silencioso em GPUs sem suporte a pós-processamento
          }

          // Garante controles de órbita/rotação/zoom sempre livres (botão direito + Ctrl+arraste giram 360°)
          const ctrl = viewer.scene.screenSpaceCameraController;
          if (ctrl) {
            ctrl.enableRotate = true;
            ctrl.enableTranslate = true;
            ctrl.enableZoom = true;
            ctrl.enableTilt = true;
            ctrl.enableLook = true;
            ctrl.enableCollisionDetection = false;
            ctrl.minimumZoomDistance = 12;
            ctrl.maximumZoomDistance = 1500;
            ctrl.tiltEventTypes = [
              Cesium.CameraEventType.MIDDLE_DRAG,
              Cesium.CameraEventType.PINCH,
              Cesium.CameraEventType.RIGHT_DRAG,
              {
                eventType: Cesium.CameraEventType.LEFT_DRAG,
                modifier: Cesium.KeyboardEventModifier.CTRL,
              },
              {
                eventType: Cesium.CameraEventType.LEFT_DRAG,
                modifier: Cesium.KeyboardEventModifier.SHIFT,
              },
            ];
            ctrl.zoomEventTypes = [
              Cesium.CameraEventType.WHEEL,
              Cesium.CameraEventType.PINCH,
            ];
          }

          // Proteção contra erro de renderização WebGL (evita congelar em tela preta)
          removerRenderError = viewer.scene.renderError.addEventListener(
            (_scene: any, renderErr: any) => {
              console.warn("[PalcoGoogle3D] Erro de renderização Cesium:", renderErr);
              if (!viewer.isDestroyed() && viewer.shadows) {
                viewer.shadows = false;
                if (viewer.shadowMap) viewer.shadowMap.enabled = false;
                if (tilesetRef.current) {
                  tilesetRef.current.shadows = Cesium.ShadowMode.DISABLED;
                }
                viewer.useDefaultRenderLoop = true;
                solicitarRender(viewer);
              }
            },
          );

          // Atmosfera diurna luminosa + sombras solares nativas sem CustomShader PBR
          viewer.scene.backgroundColor = Cesium.Color.fromCssColorString("#DCEAF5");
          viewer.scene.skyAtmosphere = new Cesium.SkyAtmosphere();
          viewer.scene.skyAtmosphere.show = true;
          viewer.scene.skyAtmosphere.brightnessShift = 0.16;
          viewer.scene.sun = new Cesium.Sun();
          viewer.scene.sun.show = true;
          viewer.scene.moon = new Cesium.Moon();
          viewer.scene.moon.show = false;
          viewer.scene.highDynamicRange = false;

          const ehMobileInit = (el.clientWidth || 800) < 520;
          viewer.shadows = mostrarSombras;
          viewer.shadowMap.enabled = mostrarSombras;
          viewer.shadowMap.softShadows = !ehMobileInit;
          viewer.shadowMap.size = ehMobileInit ? 1024 : 2048;
          viewer.shadowMap.darkness = 0.55;
          viewer.shadowMap.maximumDistance = 260;

          viewer.clock.currentTime = criarDataJuliana(
            Cesium,
            estacao,
            horaSlider,
            longitude,
            uf,
          );
          viewer.clock.shouldAnimate = false;

          // Redimensiona automaticamente ao alternar abas, tela cheia ou Lado a Lado
          if (typeof ResizeObserver !== "undefined") {
            resizeObserver = new ResizeObserver(() => {
              const v = viewerRef.current;
              if (!v || v.isDestroyed()) return;
              if (el.clientWidth > 0 && el.clientHeight > 0) {
                v.resize();
                solicitarRender(v);
              }
            });
            resizeObserver.observe(el);
          }

          // Abre diretamente enquadrado na fachada selecionada do imóvel
          posicionarCamera("fachada", false);

          // Libera a cena imediatamente (Maquete abre sem esperar Google 3D Tiles!)
          solicitarRender(viewer);
          setStatus("pronto");
        } catch (err: any) {
          if (cancelado) return;
          const msg = String(err?.message || err || "");
          setStatus("erro");
          setErroInfo({
            titulo: "Motor 3D indisponível neste navegador",
            detalhe:
              "Não foi possível inicializar o motor 3D CesiumJS agora. Você pode usar a aba Satélite + Sombras ou Fluxo Solar normalmente.",
            erroTecnico: msg || undefined,
          });
        }
      })();

      return () => {
        cancelado = true;
        if (t1 !== undefined) window.clearTimeout(t1);
        if (t2 !== undefined) window.clearTimeout(t2);
        if (tileRenderTimer !== undefined) window.clearTimeout(tileRenderTimer);
        try {
          removerAllLoaded?.();
          removerTileLoad?.();
          removerLoadProgress?.();
          removerRenderError?.();
        } catch {
          // ignore
        }
        try {
          resizeObserver?.disconnect();
        } catch {
          // ignore
        }
        try {
          tilesetCleanupRef.current?.();
        } catch {
          // ignore
        }
        tilesetCleanupRef.current = null;
        agendarRefinoTilesetRef.current = null;
        tilesetIniciadoRef.current = false;
        ultimoModoCameraRef.current = null;
        staticEntitiesRef.current = [];
        simEntitiesRef.current = [];
        sunEntitiesRef.current = [];
        pinoEntityRef.current = null;
        tilesetRef.current = null;
        if (viewerRef.current) {
          try {
            viewerRef.current.destroy();
          } catch {
            // ignore
          }
          viewerRef.current = null;
        }
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [latitude, longitude, tentativa]);

    // 1b. Carrega Google Photorealistic 3D Tiles SOB DEMANDA e mantém em memória ao alternar abas (Maquete / Satélite / 3D Real)
    useEffect(() => {
      const viewer = viewerRef.current;
      const Cesium = cesiumRef.current;
      if (
        status !== "pronto" ||
        modoMaquete ||
        !viewer ||
        viewer.isDestroyed() ||
        !Cesium ||
        tilesetRef.current ||
        tilesetIniciadoRef.current
      ) {
        return;
      }

      if (!apiKey) {
        setStatus("erro");
        setErroInfo({
          titulo: "Chave Google 3D Tiles ausente",
          detalhe:
            "Para visualizar o modo 3D Real fotorealístico, configure a chave da Map Tiles API. O modo Maquete continua disponível normalmente.",
          ehPermissao: true,
          origemAtual:
            typeof window !== "undefined" ? window.location.origin : "",
        });
        return;
      }

      tilesetIniciadoRef.current = true;
      let destruido = false;
      let t1: number | undefined;
      let t2: number | undefined;
      let tileRenderTimer: number | undefined;
      let refinoFocalTimer: number | undefined;
      let removerTileLoad: (() => void) | undefined;
      let removerLoadProgress: (() => void) | undefined;
      let removerAllLoaded: (() => void) | undefined;
      let removerMoveStart: (() => void) | undefined;
      let removerMoveEnd: (() => void) | undefined;

      tilesetCleanupRef.current = () => {
        destruido = true;
        agendarRefinoTilesetRef.current = null;
        setCarregandoTileset3D(false);
        if (t1 !== undefined) window.clearTimeout(t1);
        if (t2 !== undefined) window.clearTimeout(t2);
        if (tileRenderTimer !== undefined) window.clearTimeout(tileRenderTimer);
        if (refinoFocalTimer !== undefined) window.clearTimeout(refinoFocalTimer);
        try {
          removerAllLoaded?.();
          removerTileLoad?.();
          removerLoadProgress?.();
          removerMoveStart?.();
          removerMoveEnd?.();
        } catch {
          // ignore
        }
      };

      setCarregandoTileset3D(true);

      (async () => {
        try {
          Cesium.GoogleMaps.defaultApiKey = apiKey;
          // Estágio 1: abertura leve (SSE 14 + cone foveado central) para não atrasar o carregamento inicial
          const tileset = await Cesium.createGooglePhotorealistic3DTileset(
            { key: apiKey },
            {
              showCreditsOnScreen: true,
              maximumScreenSpaceError: 14,
              skipLevelOfDetail: true,
              baseScreenSpaceError: 1024,
              skipScreenSpaceErrorFactor: 8,
              skipLevels: 1,
              immediatelyLoadDesiredScreenSpaceError: false,
              progressiveResolutionHeightFraction: 0.5,
              loadSiblings: false,
              dynamicScreenSpaceError: true,
              dynamicScreenSpaceErrorDensity: 0.002,
              dynamicScreenSpaceErrorFactor: 2.5,
              dynamicScreenSpaceErrorHeightFalloff: 0.25,
              foveatedScreenSpaceError: true,
              foveatedConeSize: 0.35,
              foveatedMinimumScreenSpaceErrorRelaxation: 0.0,
              foveatedTimeDelay: 0.15,
              cullRequestsWhileMoving: true,
              cullRequestsWhileMovingMultiplier: 60,
              cacheBytes: 384 * 1024 * 1024,
              maximumCacheOverflowBytes: 192 * 1024 * 1024,
            },
          );

          if (destruido || viewerRef.current !== viewer || viewer.isDestroyed()) {
            try {
              tileset?.destroy?.();
            } catch {
              // ignore
            }
            return;
          }

          const visivelAgora = !modoMaqueteRef.current;
          tileset.shadows = mostrarSombrasRef.current
            ? Cesium.ShadowMode.ENABLED
            : Cesium.ShadowMode.DISABLED;
          tileset.show = visivelAgora;

          viewer.scene.primitives.add(tileset);
          tilesetRef.current = tileset;

          let amostrasValidas = 0;
          const tentarAmostrarAltura = (ehFinal = false) => {
            const v = viewerRef.current;
            const ts = tilesetRef.current;
            if (destruido || !v || v.isDestroyed() || !ts || !ts.show) return;
            try {
              const carto = Cesium.Cartographic.fromDegrees(longitude, latitude);
              // Exclui pino, seta, arcos e prédios simulados para medir EXCLUSIVAMENTE a malha 3D do telhado!
              const excluir = [
                ...staticEntitiesRef.current,
                ...sunEntitiesRef.current,
                ...simEntitiesRef.current,
              ];
              const h = v.scene.sampleHeight(carto, excluir);
              if (typeof h === "number" && Number.isFinite(h) && h > -100 && h < 4500) {
                const diff = Math.abs(h - alturaAlvoRef.current);
                if (amostrasValidas === 0 || diff > 0.8) {
                  amostrasValidas += 1;
                  alturaAlvoRef.current = h;
                  setAlturaVersion((n) => n + 1);
                  if (!modoMaqueteRef.current) {
                    posicionarCamera(vistaAtualRef.current, amostrasValidas > 1 || ehFinal);
                  }
                }
              }
            } catch {
              // aguarda próximo carregamento de tile
            }
          };

          // Estágio 2: quando a câmera estabiliza, refina apenas o cone central (prédio em foco) para SSE 6/8 (reduz efeito "derretido")
          const agendarRefinoFocal = () => {
            if (destruido) return;
            if (refinoFocalTimer !== undefined) {
              window.clearTimeout(refinoFocalTimer);
            }
            refinoFocalTimer = window.setTimeout(() => {
              refinoFocalTimer = undefined;
              const v = viewerRef.current;
              const ts = tilesetRef.current;
              if (destruido || !v || v.isDestroyed() || !ts || !ts.show || modoMaqueteRef.current) {
                return;
              }
              const ehMobile = (containerRef.current?.clientWidth ?? 800) < 520;
              const sseFoco = ehMobile ? 8 : 6;
              if (ts.maximumScreenSpaceError !== sseFoco) {
                ts.maximumScreenSpaceError = sseFoco;
                solicitarRender(v);
              }
              if (amostrasValidas === 0) {
                tentarAmostrarAltura(false);
              }
            }, 450);
          };
          agendarRefinoTilesetRef.current = agendarRefinoFocal;

          const aoIniciarMovimentoCamera = () => {
            if (refinoFocalTimer !== undefined) {
              window.clearTimeout(refinoFocalTimer);
              refinoFocalTimer = undefined;
            }
            const ts = tilesetRef.current;
            if (ts && ts.show && !modoMaqueteRef.current && ts.maximumScreenSpaceError < 14) {
              ts.maximumScreenSpaceError = 14;
            }
          };

          const agendarRenderTile = () => {
            if (destruido || tileRenderTimer !== undefined) return;
            tileRenderTimer = window.setTimeout(() => {
              tileRenderTimer = undefined;
              if (!destruido && viewerRef.current && !viewerRef.current.isDestroyed()) {
                if (amostrasValidas === 0 && !modoMaqueteRef.current) {
                  tentarAmostrarAltura(false);
                }
                viewerRef.current.scene.requestRender();
              }
            }, 180);
          };

          if (typeof tileset.tileLoad?.addEventListener === "function") {
            removerTileLoad = tileset.tileLoad.addEventListener(agendarRenderTile);
          }
          if (typeof tileset.loadProgress?.addEventListener === "function") {
            removerLoadProgress = tileset.loadProgress.addEventListener(agendarRenderTile);
          }
          if (typeof tileset.allTilesLoaded?.addEventListener === "function") {
            removerAllLoaded = tileset.allTilesLoaded.addEventListener(() => {
              if (!modoMaqueteRef.current) {
                tentarAmostrarAltura(true);
                agendarRefinoFocal();
              }
              solicitarRender(viewerRef.current);
            });
          }
          if (typeof viewer.camera?.moveStart?.addEventListener === "function") {
            removerMoveStart = viewer.camera.moveStart.addEventListener(aoIniciarMovimentoCamera);
          }
          if (typeof viewer.camera?.moveEnd?.addEventListener === "function") {
            removerMoveEnd = viewer.camera.moveEnd.addEventListener(agendarRefinoFocal);
          }

          if (visivelAgora) {
            t1 = window.setTimeout(() => tentarAmostrarAltura(false), 1200);
            t2 = window.setTimeout(() => {
              tentarAmostrarAltura(true);
              agendarRefinoFocal();
            }, 2600);
          }

          solicitarRender(viewer);
          setCarregandoTileset3D(false);
        } catch (err: any) {
          if (destruido) return;
          tilesetIniciadoRef.current = false;
          setCarregandoTileset3D(false);
          if (modoMaqueteRef.current) {
            // Se o usuário já voltou para a Maquete, não bloqueia a tela da Maquete com erro do Google 3D
            console.warn("[PalcoGoogle3D] Falha em segundo plano no 3D Tiles:", err);
            return;
          }
          const statusCode = Number(err?.statusCode);
          const msg = String(err?.message || err || "");
          const eh403 =
            statusCode === 403 ||
            msg.includes("403") ||
            msg.toLowerCase().includes("permission") ||
            msg.toLowerCase().includes("denied") ||
            msg.toLowerCase().includes("forbidden") ||
            msg.toLowerCase().includes("key");
          const origemAtual =
            typeof window !== "undefined" ? window.location.origin : "";
          const erroTecnico = statusCode
            ? `HTTP ${statusCode}${msg ? ` · ${msg}` : ""}`
            : msg || undefined;

          setStatus("erro");
          setErroInfo({
            titulo: eh403
              ? "Acesso negado (403) na Map Tiles API"
              : "3D fotorealístico indisponível neste ponto",
            detalhe: eh403
              ? "A Google recusou o carregamento de Photorealistic 3D Tiles. Verifique se a 'Map Tiles API' está ativa na chave e se o domínio atual está liberado nas restrições de site (HTTP Referrer)."
              : "Não foi possível carregar a malha 3D fotorealística do Google para este endereço agora. Você pode usar a aba Maquete, Satélite + Sombras ou Fluxo Solar normalmente.",
            ehPermissao: eh403,
            origemAtual,
            erroTecnico,
          });
        }
      })();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [status, modoMaquete, apiKey, latitude, longitude]);

    // 2. Atualiza relógio solar (estação + hora) e modo de sombras em tempo real
    useEffect(() => {
      const viewer = viewerRef.current;
      const tileset = tilesetRef.current;
      const Cesium = cesiumRef.current;
      if (!viewer || viewer.isDestroyed() || !Cesium) return;

      viewer.clock.currentTime = criarDataJuliana(
        Cesium,
        estacao,
        horaSlider,
        longitude,
        uf,
      );

      viewer.shadows = mostrarSombras;
      if (viewer.shadowMap) {
        viewer.shadowMap.enabled = mostrarSombras;
      }
      if (tileset) {
        tileset.shadows = mostrarSombras
          ? Cesium.ShadowMode.ENABLED
          : Cesium.ShadowMode.DISABLED;
      }
      solicitarRender(viewer);
    }, [estacao, horaSlider, longitude, uf, mostrarSombras]);

    // 2b. Constrói geometria da Maquete apenas quando os dados do imóvel/entorno mudam (não destrói ao alternar abas, estações ou sombras)
    useEffect(() => {
      const viewer = viewerRef.current;
      const Cesium = cesiumRef.current;
      if (!viewer || viewer.isDestroyed() || !Cesium || status !== "pronto") return;

      maqueteRef.current?.destruir();
      maqueteRef.current = null;
      setImovelComContorno(false);
      if (!entornoMaquete) return;

      try {
        maqueteRef.current = criarMaquete(Cesium, viewer, {
          longitude,
          latitude,
          alturaSoloM: alturaAlvoRef.current - Math.max(0, alturaPredioMetros),
          raioM: entornoMaquete.raioM,
          imovel: { anel: poligonoImovel, alturaM: alturaPredioMetros },
          alturaJanelaM: alturaJanelaRef.current,
          azimuteFachada,
          observador: temObservador ? { x: obsX, y: obsY } : null,
          entorno: entornoMaquete,
          retirados,
          sombras: mostrarSombrasRef.current,
          estacao: estacaoRef.current,
        });
        setImovelComContorno(maqueteRef.current.imovelComContorno);
        maqueteRef.current.mostrar(modoMaqueteRef.current);
        solicitarRender(viewer);
      } catch (err) {
        console.warn("[PalcoGoogle3D] Erro ao renderizar maquete:", err);
        maqueteRef.current?.destruir();
        maqueteRef.current = null;
        setImovelComContorno(false);
      }

      return () => {
        maqueteRef.current?.destruir();
        maqueteRef.current = null;
        setImovelComContorno(false);
      };
    }, [
      status,
      alturaVersion,
      entornoMaquete,
      latitude,
      longitude,
      alturaPredioMetros,
      azimuteFachada,
      poligonoImovel,
      temObservador,
      obsX,
      obsY,
      retirados,
    ]);

    // Só a faixa do andar acompanha o controle de altura; prédios e árvores ficam como estão
    useEffect(() => {
      const viewer = viewerRef.current;
      if (!viewer || viewer.isDestroyed() || !maqueteRef.current) return;
      maqueteRef.current.definirAlturaJanela(alturaJanelaMetros);
      solicitarRender(viewer);
    }, [alturaJanelaMetros]);

    // Destaque do vizinho selecionado
    useEffect(() => {
      const viewer = viewerRef.current;
      if (!viewer || viewer.isDestroyed() || !maqueteRef.current) return;
      maqueteRef.current.destacar(vizinhoSelecionado);
      solicitarRender(viewer);
    }, [vizinhoSelecionado, entornoMaquete]);

    // Clique ou toque em um vizinho da maquete
    const onSelecionarRef = useRef(onSelecionarVizinho);
    onSelecionarRef.current = onSelecionarVizinho;
    useEffect(() => {
      const viewer = viewerRef.current;
      const Cesium = cesiumRef.current;
      if (!modoMaquete || !viewer || viewer.isDestroyed() || !Cesium || status !== "pronto") return;
      const cliques = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
      cliques.setInputAction((ev: any) => {
        const alvo = maqueteRef.current?.alvoDoClique(viewer.scene.pick(ev.position)) ?? null;
        onSelecionarRef.current?.(alvo);
      }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
      return () => {
        if (!cliques.isDestroyed()) cliques.destroy();
      };
    }, [modoMaquete, status, latitude, longitude]);

    useEffect(() => {
      const viewer = viewerRef.current;
      if (!viewer || viewer.isDestroyed() || !maqueteRef.current) return;
      maqueteRef.current.definirSombras(mostrarSombras);
      solicitarRender(viewer);
    }, [mostrarSombras]);

    useEffect(() => {
      const viewer = viewerRef.current;
      if (!viewer || viewer.isDestroyed() || !maqueteRef.current) return;
      maqueteRef.current.definirEstacao(estacao);
      solicitarRender(viewer);
    }, [estacao]);

    // No 3D Real, segura a câmera antes do ponto em que a malha do Google perde a forma
    useEffect(() => {
      const viewer = viewerRef.current;
      const Cesium = cesiumRef.current;
      setNoLimite3dReal(false);
      if (!viewer || viewer.isDestroyed() || !Cesium || status !== "pronto") return;
      const ctrl = viewer.scene.screenSpaceCameraController;
      ctrl.minimumZoomDistance = modoMaquete ? DIST_MIN_MAQUETE_M : DIST_MIN_3D_REAL_M;
      if (modoMaquete) return;

      const remover = viewer.scene.preRender.addEventListener(() => {
        const camera = viewer.camera;
        const alvo = Cesium.Cartesian3.fromDegrees(longitude, latitude, alturaAlvoRef.current);
        const paraCamera = Cesium.Cartesian3.subtract(
          camera.positionWC,
          alvo,
          new Cesium.Cartesian3(),
        );
        const distancia = Cesium.Cartesian3.magnitude(paraCamera);
        if (distancia > 0 && distancia < DIST_MIN_3D_REAL_M) {
          Cesium.Cartesian3.multiplyByScalar(
            paraCamera,
            DIST_MIN_3D_REAL_M / distancia,
            paraCamera,
          );
          camera.position = Cesium.Cartesian3.add(alvo, paraCamera, new Cesium.Cartesian3());
        }
        const carto = Cesium.Cartographic.fromCartesian(camera.positionWC);
        const acima = carto.height - alturaAlvoRef.current;
        if (acima < ALTURA_MIN_3D_REAL_M) {
          camera.position = Cesium.Cartesian3.fromRadians(
            carto.longitude,
            carto.latitude,
            alturaAlvoRef.current + ALTURA_MIN_3D_REAL_M,
          );
        }
        // A altura cobre quem se aproximou de um vizinho, e não do próprio imóvel
        setNoLimite3dReal(distancia < DIST_MIN_3D_REAL_M * 1.12 || acima < 46);
      });
      return () => remover();
    }, [status, modoMaquete, latitude, longitude]);

    // 2c. Alternância instantânea entre Maquete e 3D Real mantendo ambos carregados na memória
    useEffect(() => {
      const viewer = viewerRef.current;
      const Cesium = cesiumRef.current;
      if (!viewer || viewer.isDestroyed() || !Cesium || status !== "pronto") return;

      const tileset = tilesetRef.current;
      if (tileset) {
        // Apenas oculta/mostra (tileset.show = false zera draw calls preservando todos os tiles refinados no cache!)
        tileset.show = !modoMaquete;
        if (!modoMaquete) {
          agendarRefinoTilesetRef.current?.();
        }
      }
      maqueteRef.current?.mostrar(modoMaquete);

      if (viewer.scene) {
        viewer.scene.backgroundColor = Cesium.Color.fromCssColorString(
          modoMaquete ? "#EEF1EC" : "#DCEAF5",
        );
        if (viewer.scene.skyAtmosphere) {
          viewer.scene.skyAtmosphere.show = !modoMaquete;
        }
        try {
          const ao = viewer.scene.postProcessStages?.ambientOcclusion;
          if (ao && Cesium.PostProcessStageLibrary?.isAmbientOcclusionSupported?.(viewer.scene)) {
            ao.enabled = modoMaquete;
          }
        } catch {
          // ignore
        }
      }

      for (const ent of staticEntitiesRef.current) {
        ent.show = modoMaquete
          ? arcosRef.current.includes(ent) && mostrarArcos
          : true;
      }
      const mudouModo = ultimoModoCameraRef.current !== modoMaquete;
      if (modoMaquete && entornoMaquete && mudouModo) {
        ultimoModoCameraRef.current = modoMaquete;
        const alvo = Cesium.Cartesian3.fromDegrees(
          longitude,
          latitude,
          alturaAlvoRef.current - Math.min(3.5, Math.max(0, alturaPredioMetros) * 0.25),
        );
        const manterAngulo = manterAnguloRef.current;
        manterAnguloRef.current = false;
        const headingDeg = manterAngulo
          ? Cesium.Math.toDegrees(viewer.camera.heading)
          : norm360(azimuteFachada + 180 - 38);
        const pitchDeg = manterAngulo
          ? Math.max(-85, Math.min(-12, Cesium.Math.toDegrees(viewer.camera.pitch)))
          : -42;
        const range = manterAngulo
          ? DIST_DE_PERTO_MAQUETE_M
          : Math.max(145, entornoMaquete.raioM * 1.35);
        cameraStateRef.current = { headingDeg, pitchDeg, range };
        viewer.camera.flyToBoundingSphere(new Cesium.BoundingSphere(alvo, 12), {
          offset: new Cesium.HeadingPitchRange(
            Cesium.Math.toRadians(headingDeg),
            Cesium.Math.toRadians(pitchDeg),
            range,
          ),
          duration: 0.75,
        });
      } else if (!modoMaquete && mudouModo) {
        ultimoModoCameraRef.current = modoMaquete;
        posicionarCamera("fachada", true);
      }
      solicitarRender(viewer);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [modoMaquete, Boolean(entornoMaquete), status, alturaVersion, latitude, longitude, alturaPredioMetros, azimuteFachada, mostrarArcos]);

    // 3a. Marcadores estáticos 3D (pino do imóvel, seta da fachada e arco solar da estação)
    useEffect(() => {
      const viewer = viewerRef.current;
      const Cesium = cesiumRef.current;
      if (!viewer || viewer.isDestroyed() || !Cesium || status !== "pronto") return;

      for (const ent of staticEntitiesRef.current) {
        viewer.entities.remove(ent);
      }
      staticEntitiesRef.current = [];
      arcosRef.current = [];
      pinoEntityRef.current = null;

      const hTopo = alturaAlvoRef.current;
      const hMarcador = hTopo + 2.5;
      const origem = Cesium.Cartesian3.fromDegrees(longitude, latitude, hMarcador);
      const enu = Cesium.Transforms.eastNorthUpToFixedFrame(origem);

      const enuParaMundo = (e: number, n: number, u: number) =>
        Cesium.Matrix4.multiplyByPoint(
          enu,
          new Cesium.Cartesian3(e, n, u),
          new Cesium.Cartesian3(),
        );

      const pino = viewer.entities.add({
        position: origem,
        point: {
          pixelSize: 11,
          color: Cesium.Color.fromCssColorString("#F59E0B"),
          outlineColor: Cesium.Color.WHITE,
          outlineWidth: 2.5,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
      });
      pinoEntityRef.current = pino;
      staticEntitiesRef.current.push(pino);

      const azF = rad(azimuteFachada);
      const pFachadaFim = enuParaMundo(Math.sin(azF) * 18, Math.cos(azF) * 18, 0);
      const setaFachada = viewer.entities.add({
        polyline: {
          positions: [origem, pFachadaFim],
          width: 4,
          material: new Cesium.PolylineArrowMaterialProperty(
            Cesium.Color.fromCssColorString("#10B981"),
          ),
          depthFailMaterial: new Cesium.PolylineArrowMaterialProperty(
            Cesium.Color.fromCssColorString("#10B981").withAlpha(0.45),
          ),
        },
      });
      staticEntitiesRef.current.push(setaFachada);

      const amostrasArco = amostrasEstacao.filter(
        (am) => Number(am.elevacao) > 0,
      );
      if (mostrarArcos && amostrasArco.length >= 2) {
        const R = 52;
        const ptsArco = amostrasArco.map((am) => {
          const az = rad(Number(am.azimute) || 0);
          const el = rad(Number(am.elevacao));
          return enuParaMundo(
            R * Math.cos(el) * Math.sin(az),
            R * Math.cos(el) * Math.cos(az),
            R * Math.sin(el),
          );
        });
        const arco = viewer.entities.add({
          polyline: {
            positions: ptsArco,
            width: modoMaquete ? 4 : 3,
            material: Cesium.Color.fromCssColorString(corEstacao).withAlpha(0.88),
            depthFailMaterial: Cesium.Color.fromCssColorString(corEstacao).withAlpha(0.42),
          },
        });
        staticEntitiesRef.current.push(arco);
        arcosRef.current.push(arco);
      }

      if (modoMaquete) {
        for (const ent of staticEntitiesRef.current) {
          ent.show = arcosRef.current.includes(ent) && mostrarArcos;
        }
      }

      viewer.scene.requestRender();
    }, [
      status,
      latitude,
      longitude,
      azimuteFachada,
      amostrasEstacao,
      corEstacao,
      mostrarArcos,
      alturaVersion,
      modoMaquete,
    ]);

    // 3c. Prédios simulados em 3D (caixas arquitetônicas que projetam sombra real no Cesium)
    useEffect(() => {
      const viewer = viewerRef.current;
      const Cesium = cesiumRef.current;
      if (!viewer || viewer.isDestroyed() || !Cesium || status !== "pronto") return;

      for (const ent of simEntitiesRef.current) {
        viewer.entities.remove(ent);
      }
      simEntitiesRef.current = [];

      const ativos = (prediosSimulados || []).filter((p) => p.ativo);
      if (ativos.length === 0) {
        viewer.scene.requestRender();
        return;
      }

      const hTopo = alturaAlvoRef.current;
      const hSoloEstimado = hTopo - Math.max(0, alturaPredioMetros);
      const origemSolo = Cesium.Cartesian3.fromDegrees(longitude, latitude, hSoloEstimado);
      const enu = Cesium.Transforms.eastNorthUpToFixedFrame(origemSolo);

      const enuParaMundo = (e: number, n: number, u: number) =>
        Cesium.Matrix4.multiplyByPoint(
          enu,
          new Cesium.Cartesian3(e, n, u),
          new Cesium.Cartesian3(),
        );

      try {
        for (const p of ativos) {
          const azRad = rad(p.azimuteGraus);
          const distCentro = p.distanciaMetros + p.profundidadeMetros / 2;
          // A distância do cálculo conta a partir da janela, não do pino
          const cx = (temObservador ? obsX : 0) + Math.sin(azRad) * distCentro;
          const cy = (temObservador ? obsY : 0) + Math.cos(azRad) * distCentro;
          const sombraDoVolume = mostrarSombrasRef.current
            ? Cesium.ShadowMode.CAST_ONLY
            : Cesium.ShadowMode.DISABLED;
          const posTopo = enuParaMundo(cx, cy, p.alturaMetros + 2.5);

          if (p.tipo === "arvore") {
            const hTronco = p.alturaMetros * 0.36;
            const copa = Cesium.Color.fromCssColorString("#4F9A5B");
            const tronco = viewer.entities.add({
              position: enuParaMundo(cx, cy, hTronco / 2),
              cylinder: {
                length: hTronco,
                topRadius: 0.25,
                bottomRadius: 0.35,
                material: Cesium.Color.fromCssColorString("#8A6A4E"),
                shadows: sombraDoVolume,
              },
            });
            const folhas = viewer.entities.add({
              position: enuParaMundo(cx, cy, hTronco + (p.alturaMetros - hTronco) / 2),
              ellipsoid: {
                radii: new Cesium.Cartesian3(
                  p.larguraMetros / 2,
                  p.larguraMetros / 2,
                  (p.alturaMetros - hTronco) / 2,
                ),
                material: copa,
                shadows: sombraDoVolume,
              },
            });
            simEntitiesRef.current.push(tronco, folhas);
          }
          const posCentro = enuParaMundo(cx, cy, p.alturaMetros / 2);
          const orientation = Cesium.Transforms.headingPitchRollQuaternion(
            posCentro,
            new Cesium.HeadingPitchRoll(rad(p.azimuteGraus), 0, 0),
          );

          // Material opaco (alpha=1) com CAST_ONLY evita erro de shader WebGL de sombra translúcida no Cesium
          const caixa = p.tipo === "arvore" ? null : viewer.entities.add({
            position: posCentro,
            orientation,
            box: {
              dimensions: new Cesium.Cartesian3(
                p.larguraMetros,
                p.profundidadeMetros,
                p.alturaMetros,
              ),
              material: Cesium.Color.fromCssColorString("#B83B50"),
              outline: true,
              outlineColor: Cesium.Color.WHITE,
              outlineWidth: 2,
              shadows: sombraDoVolume,
            },
          });

          const rotulo = viewer.entities.add({
            position: posTopo,
            label: {
              text: `${p.tipo === "arvore" ? "ÁRVORE NOVA" : "PRÉDIO NOVO"} · ${p.nome} (${p.alturaMetros} m)`,
              font: "700 12px sans-serif",
              fillColor: Cesium.Color.WHITE,
              showBackground: true,
              backgroundColor: Cesium.Color.fromCssColorString(
                p.tipo === "arvore" ? "#2F6B3C" : "#882236",
              ).withAlpha(0.92),
              backgroundPadding: new Cesium.Cartesian2(7, 4),
              disableDepthTestDistance: Number.POSITIVE_INFINITY,
            },
          });

          simEntitiesRef.current.push(...(caixa ? [caixa] : []), rotulo);
        }
      } catch (err) {
        console.warn("[PalcoGoogle3D] Erro ao renderizar prédio simulado:", err);
      }

      solicitarRender(viewer);
    }, [
      status,
      latitude,
      longitude,
      alturaPredioMetros,
      prediosSimulados,
      alturaVersion,
      temObservador,
      obsX,
      obsY,
    ]);

    // 3b. Vetor solar dinâmico (disco do sol + raio + cor do pino sem recriar o restante)
    useEffect(() => {
      const viewer = viewerRef.current;
      const Cesium = cesiumRef.current;
      if (!viewer || viewer.isDestroyed() || !Cesium || status !== "pronto") return;

      for (const ent of sunEntitiesRef.current) {
        viewer.entities.remove(ent);
      }
      sunEntitiesRef.current = [];

      const corStatus =
        estadoHorario === "sol"
          ? Cesium.Color.fromCssColorString("#F59E0B")
          : estadoHorario === "bloqueado"
            ? Cesium.Color.fromCssColorString("#E11D48")
            : Cesium.Color.fromCssColorString("#255841");

      if (pinoEntityRef.current?.point) {
        pinoEntityRef.current.point.color = corStatus;
      }

      if (solInterpolado && solInterpolado.elevacao > 0) {
        const hTopo = alturaAlvoRef.current;
        const deltaJanela = Math.max(0, alturaPredioMetros - alturaJanelaMetros);
        const hMarcador = hTopo + 2.5;
        const origem = Cesium.Cartesian3.fromDegrees(longitude, latitude, hMarcador);
        const enu = Cesium.Transforms.eastNorthUpToFixedFrame(origem);
        const enuParaMundo = (e: number, n: number, u: number) =>
          Cesium.Matrix4.multiplyByPoint(
            enu,
            new Cesium.Cartesian3(e, n, u),
            new Cesium.Cartesian3(),
          );

        const R = 52;
        const az = rad(solInterpolado.azimute);
        const el = rad(solInterpolado.elevacao);
        const pSol = enuParaMundo(
          R * Math.cos(el) * Math.sin(az),
          R * Math.cos(el) * Math.cos(az),
          R * Math.sin(el),
        );

        // Na maquete o raio chega na janela analisada; na foto 3D ele segue apontando para o telhado
        const naJanela = modoMaquete && temObservador;
        const chegada = naJanela
          ? enuParaMundo(obsX, obsY, alturaJanelaMetros - alturaPredioMetros - 2.5)
          : enuParaMundo(0, 0, -Math.min(deltaJanela, 4));
        if (naJanela) {
          sunEntitiesRef.current.push(
            viewer.entities.add({
              position: chegada,
              point: {
                pixelSize: 13,
                color: corStatus,
                outlineColor: Cesium.Color.WHITE,
                outlineWidth: 3,
                disableDepthTestDistance: Number.POSITIVE_INFINITY,
              },
            }),
          );
        }

        const solEnt = viewer.entities.add({
          position: pSol,
          point: {
            pixelSize: 16,
            color: Cesium.Color.fromCssColorString("#FDE047"),
            outlineColor: Cesium.Color.fromCssColorString("#F59E0B"),
            outlineWidth: 3,
          },
        });
        const raioEnt = viewer.entities.add({
          polyline: {
            positions: [pSol, chegada],
            width: estadoHorario === "sol" ? 3.5 : 2.5,
            material:
              estadoHorario === "sol"
                ? new Cesium.PolylineArrowMaterialProperty(
                    Cesium.Color.fromCssColorString("#F59E0B"),
                  )
                : new Cesium.PolylineDashMaterialProperty({
                    color: corStatus.withAlpha(0.8),
                    dashLength: 12,
                  }),
          },
        });
        sunEntitiesRef.current.push(solEnt, raioEnt);
      }

      viewer.scene.requestRender();
    }, [
      status,
      latitude,
      longitude,
      alturaPredioMetros,
      alturaJanelaMetros,
      solInterpolado,
      estadoHorario,
      alturaVersion,
      modoMaquete,
      temObservador,
      obsX,
      obsY,
    ]);

    return (
      <div className="relative w-full h-full bg-[#DCEAF5] overflow-hidden">
        <div
          ref={containerRef}
          className="absolute inset-0 w-full h-full [&_.cesium-viewer-bottom]:!left-1.5 [&_.cesium-viewer-bottom]:!right-auto [&_.cesium-viewer-bottom]:!bottom-1.5 sm:[&_.cesium-viewer-bottom]:!left-auto sm:[&_.cesium-viewer-bottom]:!right-2 sm:[&_.cesium-viewer-bottom]:!bottom-12 [&_.cesium-viewer-bottom]:!max-w-[260px] sm:[&_.cesium-viewer-bottom]:!max-w-[340px] [&_.cesium-widget-credits]:!m-0 [&_.cesium-widget-credits]:!opacity-75 [&_.cesium-widget-credits]:!scale-[0.62] sm:[&_.cesium-widget-credits]:!scale-75 [&_.cesium-widget-credits]:!origin-bottom-left sm:[&_.cesium-widget-credits]:!origin-bottom-right"
        />

        {modoMaquete && status === "pronto" && estadoEntornoMaquete === "carregando" && (
          <div className="absolute inset-0 z-20 grid place-items-center bg-[#F2F5EF]/90 p-5 text-center backdrop-blur-[2px]">
            <div className="max-w-sm rounded-xl border border-[#D5DED2] bg-white px-5 py-4 shadow-md">
              <Loader2 className="mx-auto mb-2 size-5 animate-spin text-[#255841]" />
              <p className="text-sm font-semibold text-[#18221F]">Preparando a maquete do entorno</p>
              <p className="mt-1 text-xs leading-relaxed text-[#52605B]">
                Buscando prédios, ruas e vegetação deste endereço. Pode levar até 1 minuto.
              </p>
            </div>
          </div>
        )}

        {modoMaquete && status === "pronto" && estadoEntornoMaquete === "erro" && (
          <div className="absolute inset-0 z-20 grid place-items-center bg-[#F2F5EF]/92 p-5 text-center">
            <div className="max-w-sm rounded-xl border border-[#D5DED2] bg-white px-5 py-4 shadow-md">
              <AlertTriangle className="mx-auto mb-2 size-5 text-amber-700" />
              <p className="text-sm font-semibold text-[#18221F]">Entorno indisponível</p>
              <p className="mt-1 text-xs leading-relaxed text-[#52605B]">
                O mapa de prédios não respondeu agora. Tente de novo ou use o modo “3D Real”.
              </p>
              <button
                type="button"
                onClick={onTentarEntorno}
                className="mt-3 min-h-10 cursor-pointer rounded-lg bg-[#255841] px-4 text-xs font-semibold text-white hover:bg-[#1D4633]"
              >
                Tentar de novo
              </button>
            </div>
          </div>
        )}

        {modoMaquete &&
          status === "pronto" &&
          estadoEntornoMaquete === "pronto" &&
          mapaPredios !== "completo" && (
            <div
              role="status"
              className="absolute left-1/2 top-14 z-10 flex w-[calc(100%-24px)] max-w-sm -translate-x-1/2 items-center gap-2.5 rounded-lg border border-[#D5DED2] bg-white/95 px-3 py-2 text-xs leading-snug text-[#18221F] shadow-sm"
            >
              {mapaPredios === "buscando" ? (
                <>
                  <Loader2 className="size-4 shrink-0 animate-spin text-[#255841]" />
                  <span>Completando os prédios vizinhos…</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="size-4 shrink-0 text-amber-700" />
                  <span className="flex-1">
                    {mapaPredios === "falhou"
                      ? "Entorno parcial: o mapa de prédios não respondeu."
                      : "Entorno parcial: há poucos prédios mapeados neste endereço."}
                  </span>
                  {mapaPredios === "falhou" && (
                    <button
                      type="button"
                      onClick={onTentarEntorno}
                      className="min-h-9 shrink-0 cursor-pointer rounded-lg px-2 font-semibold text-[#255841] underline underline-offset-2"
                    >
                      Tentar de novo
                    </button>
                  )}
                </>
              )}
            </div>
          )}

        {modoMaquete && status === "pronto" && estadoEntornoMaquete === "pronto" && entornoMaquete && (
          <div className="hidden sm:block pointer-events-auto absolute bottom-[58px] left-3 z-10 max-w-[min(92%,290px)]">
            <details className="group flex flex-col-reverse items-start">
              <summary className="flex max-w-full cursor-pointer list-none items-center gap-1.5 whitespace-nowrap rounded-full border border-white/80 bg-white/85 px-2.5 py-1 text-[10px] text-[#34423B] shadow-sm backdrop-blur-sm hover:bg-white [&::-webkit-details-marker]:hidden">
                <span className="font-semibold text-[#18221F]">Maquete</span>
                <span className="text-[#75817B]">·</span>
                <span>{entornoMaquete.predios.length} prédios</span>
                <span className="text-[#75817B]">·</span>
                <span>{entornoMaquete.arvores.length} árvores</span>
                <span className="ml-1 font-semibold text-[#255841] underline decoration-dotted underline-offset-2">ⓘ Detalhes</span>
                <span aria-hidden="true" className="text-[#75817B] transition-transform group-open:rotate-180">⌄</span>
              </summary>
              <div className="mb-1 max-w-[min(92vw,280px)] rounded-lg border border-[#D5DED2]/90 bg-white/90 px-2.5 py-2 text-[10px] leading-snug text-[#52605B] shadow-sm backdrop-blur-sm">
                <p>
                  {imovelComContorno
                    ? "Imóvel em laranja · pavimento analisado em amarelo"
                    : "Ponto laranja indica o local; contorno do imóvel indisponível"}
                  {" · "}
                  {entornoMaquete.fonte === "OpenStreetMap" ? "© OpenStreetMap contributors" : "posições do perfil DSM"}
                </p>
                <p className="mt-1">O estado de sol por andar segue o cálculo atual do DSM.</p>
                {entornoMaquete.arvores.some((a) => a.leve) && (
                  <p className="mt-1">Árvores em parques e matas são uma representação aproximada.</p>
                )}
                {entornoMaquete.predios.some((b) => b.estimada) && (
                  <p className="mt-1 text-[#8A5B11]">
                    Algumas alturas são estimadas; o DSM calibra quando há amostras correspondentes.
                  </p>
                )}
                {entornoMaquete.predios.some((b) => b.geometriaAproximada) && (
                  <p className="mt-1 text-[#8A5B11]">
                    Volumes aproximados nas posições de obstáculos do DSM.
                  </p>
                )}
              </div>
            </details>
          </div>
        )}

        {status === "carregando" && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#EAF4FB]/92 backdrop-blur-sm text-[#18221F] p-5 text-center">
            <div className="w-full max-w-md rounded-2xl border border-[#DCE4DF] bg-white/95 p-5 shadow-lg space-y-3.5 text-left">
              <div className="flex items-center gap-3">
                <div className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#EBF3EE]">
                  <Loader2 className="size-5 text-[#255841] animate-spin" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#18221F] leading-tight">
                    {modoMaquete ? "Preparando a maquete do entorno" : "Preparando cidade 3D fotorealista"}
                  </p>
                  <p className="text-[11px] text-[#52605B] mt-0.5 truncate">
                    {modoMaquete
                      ? "Conectando ao viewer solar e mantendo o modo 3D Real disponível."
                      : ETAPAS_CARREGAMENTO_3D[etapaLoad3d]}
                  </p>
                </div>
              </div>

              {/* Barra de progresso visual */}
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2EAE3]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#255841] to-amber-500 transition-all duration-700"
                  style={{ width: `${32 + etapaLoad3d * 28}%` }}
                />
              </div>

              {/* Telemetria já calculada da fachada enquanto a malha 3D baixa */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-[#E2EAE3] bg-[#F7FAF8] px-2.5 py-2">
                  <span className="block font-mono text-[9px] uppercase text-[#6B7570]">
                    Fachada
                  </span>
                  <strong className="mt-0.5 block text-[11.5px] font-extrabold text-[#18221F]">
                    {azimuteParaCardinal(azimuteFachada)} ({Math.round(azimuteFachada)}°)
                  </strong>
                </div>
                <div className="rounded-xl border border-[#E2EAE3] bg-[#F7FAF8] px-2.5 py-2">
                  <span className="block font-mono text-[9px] uppercase text-[#6B7570]">
                    Estação
                  </span>
                  <strong className="mt-0.5 block text-[11.5px] font-extrabold text-[#18221F]">
                    {estacao === "Verao" ? "Verão" : estacao} · {Math.floor(horaSlider)}h
                  </strong>
                </div>
                <div className="rounded-xl border border-[#E2EAE3] bg-[#F7FAF8] px-2.5 py-2">
                  <span className="block font-mono text-[9px] uppercase text-[#6B7570]">
                    Sol agora
                  </span>
                  <strong className="mt-0.5 block text-[11.5px] font-extrabold text-[#255841]">
                    {solInterpolado && solInterpolado.elevacao > 0
                      ? `${Math.round(solInterpolado.elevacao)}° elev.`
                      : "Sem sol"}
                  </strong>
                </div>
              </div>

              {/* Dica rápida de navegação enquanto carrega */}
              <div className="rounded-xl border border-[#3A7D5E]/20 bg-[#F4F7F3] px-3 py-2 text-[11px] leading-snug text-[#2E3532]">
                <span className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#255841] mr-1.5">
                  Dica 3D:
                </span>
                {DICAS_3D[etapaLoad3d]}
              </div>
            </div>
          </div>
        )}

        {status === "pronto" && noLimite3dReal && !modoMaquete && onVerNaMaquete && (
          <div
            role="status"
            className="absolute left-1/2 top-16 z-10 flex w-max max-w-[calc(100%-24px)] -translate-x-1/2 flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-xl border border-[#D5DED2] bg-white px-3 py-2 text-xs text-[#18221F] shadow-md"
          >
            <span>Daqui para perto, a foto aérea perde a forma.</span>
            <button
              type="button"
              onClick={() => {
                manterAnguloRef.current = true;
                onVerNaMaquete();
              }}
              className="min-h-10 cursor-pointer rounded-lg bg-[#255841] px-3.5 text-sm font-semibold text-white hover:bg-[#1D4633]"
            >
              Ver de perto na maquete
            </button>
          </div>
        )}

        {status === "pronto" && carregandoTileset3D && !modoMaquete && (
          <div className="pointer-events-none absolute top-3 right-3 z-20 inline-flex items-center gap-2 rounded-full border border-[#DCE4DF] bg-white/92 backdrop-blur-sm px-3 py-1.5 text-[11px] font-bold text-[#18221F] shadow-sm">
            <Loader2 className="size-3.5 animate-spin text-[#255841]" />
            Carregando malha 3D Real...
          </div>
        )}

        {status === "erro" && erroInfo && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#F4F7F3]/95 backdrop-blur-sm p-6">
            <div className="max-w-md rounded-2xl border border-[#DCE4DF] bg-white p-5 shadow-md text-left space-y-3">
              <div className="flex items-start gap-3">
                <div className="size-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <AlertTriangle className="size-5" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-[#18221F]">
                    {erroInfo.titulo}
                  </h4>
                  <p className="text-xs text-[#52605B] mt-1 leading-relaxed">
                    {erroInfo.detalhe}
                  </p>
                </div>
              </div>

              {erroInfo.ehPermissao && (
                <div className="rounded-xl bg-[#F7FAF8] border border-[#DCE4DF] p-3 text-[11px] text-[#52605B] space-y-1">
                  <p className="font-bold text-[#255841]">Como liberar no Google Cloud Console:</p>
                  <p>1. Em <strong>APIs e serviços → Biblioteca</strong>, confirme que a <strong>Map Tiles API</strong> está ativa.</p>
                  <p>2. Em <strong>Credenciais</strong>, inclua <strong>Map Tiles API</strong> nas restrições de API da chave.</p>
                  <p>
                    3. Em <strong>Restrições de aplicativo → Sites</strong>, libere esta origem:{" "}
                    <code className="rounded bg-white px-1 py-0.5 font-mono text-[10px] text-[#18221F] border border-[#DCE4DF]">
                      {erroInfo.origemAtual ? `${erroInfo.origemAtual}/*` : "https://ecomindsx.com.br/*"}
                    </code>
                  </p>
                </div>
              )}

              {erroInfo.erroTecnico && (
                <p className="text-[10px] font-mono text-[#64748B] break-all">
                  Detalhe técnico: {erroInfo.erroTecnico}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {erroInfo.ehPermissao && (
                  <a
                    href="https://console.cloud.google.com/apis/library/tile.googleapis.com"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#255841] hover:bg-[#1D4633] px-3 py-1.5 text-xs font-bold text-white transition-colors"
                  >
                    Abrir Map Tiles API <ExternalLink className="size-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setTentativa((n) => n + 1)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE4DF] bg-[#F7FAF8] hover:bg-[#EBF3EE] px-3 py-1.5 text-xs font-bold text-[#18221F] cursor-pointer"
                >
                  <RefreshCw className="size-3.5" /> Tentar novamente
                </button>
                {onFallbackSatelite && (
                  <button
                    type="button"
                    onClick={onFallbackSatelite}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE4DF] bg-white hover:bg-[#F7FAF8] px-3 py-1.5 text-xs font-semibold text-[#52605B] cursor-pointer"
                  >
                    Usar Satélite + Sombras
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  },
);

export default PalcoGoogle3D;
