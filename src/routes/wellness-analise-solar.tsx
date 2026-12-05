import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { LIBERAR_ANALISES } from "@/lib/flags";
import { useState, useRef, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import {
  MapPin,
  CloudRain,
  Thermometer,
  ShieldCheck,
  Cpu,
  Download,
  Target,
  Compass,
  Sun,
  Layers,
  Satellite,
  Ruler,
  Building2,
  ArrowLeft,
  Sparkles,
  X,
  Zap,
} from "lucide-react";

import { supabase } from "@/lib/supabase";
import {
  formatarNumero,
  calcularEconomiaAgua,
  calcularEconomiaSolar,
  normalizarPotencialFotovoltaico,
  obterAreaTelhadoComOrigem,
} from "@/utils/calculosBioclimaticos";
import { gerarPDFPaginado } from "@/utils/geradorPDF";

import SimuladorSombreamento3D, {
  type CapturaSimulador3D,
} from "@/components/SimuladorSombreamento3D";
import { SolarAnalysisDemo } from "@/components/SolarAnalysisDemo";
import CapaLaudo from "./CapaLaudo";
import { ResumoEntorno } from "./ResumoEntorno";

export const Route = createFileRoute("/wellness-analise-solar")({
  beforeLoad: () => {
    if (!LIBERAR_ANALISES) throw redirect({ to: "/" });
  },
  validateSearch: (search: Record<string, unknown>) => ({
    obraId:
      typeof search.obraId === "string" && search.obraId.trim()
        ? search.obraId.trim()
        : undefined,
  }),
  head: () => ({
    meta: [{ title: "Vector-X · Inteligência de Zoneamento Bioclimático" }],
  }),
  component: VectorZoneamento,
});

const N8N_WEBHOOK_URL =
  import.meta.env.VITE_N8N_WEBHOOK_URL ||
  "http://localhost:5678/webhook-test/analise-solar";
const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
const TABELA_PROPRIA = "analises_vectorx";
const HORIZONTE_API_URL =
  import.meta.env.VITE_HORIZONTE_API_URL || "https://horizonte.ecomindsx.com.br";
const HORIZONTE_API_KEY = import.meta.env.VITE_HORIZONTE_API_KEY || "";

type ParedeDetectada = {
  azimute: number;
  rotulo: string;
  comprimentoMetros: number;
};

let googleMapsLoadPromise: Promise<any> | null = null;

function carregarGoogleMaps(apiKey: string) {
  if (!apiKey)
    return Promise.reject(
      new Error(
        "Chave do Google Maps ausente. Configure VITE_GOOGLE_MAPS_API_KEY.",
      ),
    );
  const googleMaps = (window as any).google?.maps;
  if (googleMaps?.importLibrary) return Promise.resolve(googleMaps);
  if (!googleMapsLoadPromise) {
    googleMapsLoadPromise = new Promise((resolve, reject) => {
      const callbackName = `__vectorMapsReady${Date.now()}`;
      const script = document.createElement("script");
      (window as any)[callbackName] = () => {
        resolve((window as any).google.maps);
        delete (window as any)[callbackName];
      };
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
        apiKey,
      )}&v=weekly&loading=async&libraries=maps,marker,places&callback=${callbackName}`;
      script.async = true;
      script.onerror = () =>
        reject(new Error("Não foi possível carregar o Google Maps."));
      document.head.appendChild(script);
    });
  }
  return googleMapsLoadPromise;
}

type PontoMapa = { lat: number; lng: number };

const ROSA_NOME = [
  "Norte", "Norte-nordeste", "Nordeste", "Leste-nordeste",
  "Leste", "Leste-sudeste", "Sudeste", "Sul-sudeste",
  "Sul", "Sul-sudoeste", "Sudoeste", "Oeste-sudoeste",
  "Oeste", "Oeste-noroeste", "Noroeste", "Norte-noroeste",
];
const ROSA_SIGLA = [
  "N", "NNE", "NE", "ENE", "L", "ESE", "SE", "SSE",
  "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO",
];

const norm360 = (g: number) => ((g % 360) + 360) % 360;
const diffAngular = (a: number, b: number) =>
  Math.abs(((a - b + 540) % 360) - 180);

function azimuteParaFachadaCardinal(
  az: number,
): "Norte" | "Sul" | "Leste" | "Oeste" {
  const n = norm360(az);
  if (n >= 315 || n < 45) return "Norte";
  if (n >= 45 && n < 135) return "Leste";
  if (n >= 135 && n < 225) return "Sul";
  return "Oeste";
}

const semAcento = (s: string) =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

function nomeOrientacao(az: number) {
  const i = Math.round(norm360(az) / 22.5) % 16;
  return { nome: ROSA_NOME[i], sigla: ROSA_SIGLA[i] };
}

const AZ_NOMINAL: Record<string, number> = {
  norte: 0, nordeste: 45, leste: 90, sudeste: 135,
  sul: 180, sudoeste: 225, oeste: 270, noroeste: 315,
};
const azimuteNominal = (fachada: string) => AZ_NOMINAL[semAcento(fachada)] ?? 180;

const ROTULO_ESTACAO: Record<string, string> = {
  Verao: "Verão",
  Outono: "Outono",
  Inverno: "Inverno",
  Primavera: "Primavera",
};
const NO_ESTACAO: Record<string, string> = {
  Verao: "no verão",
  Outono: "no outono",
  Inverno: "no inverno",
  Primavera: "na primavera",
};

const anguloParaXY = (cx: number, cy: number, r: number, azimuteDeg: number) => {
  const rad = (azimuteDeg * Math.PI) / 180;
  return { x: cx + r * Math.sin(rad), y: cy - r * Math.cos(rad) };
};
const elevacaoParaRaio = (elevacao: number, raioMax: number) =>
  (raioMax * (90 - Math.max(elevacao, 0))) / 90;

function gerarPathSetorFachadaAz(az: number, cx: number, cy: number, raio: number) {
  const p = (g: number) => {
    const r = (g * Math.PI) / 180;
    return { x: cx + raio * Math.sin(r), y: cy - raio * Math.cos(r) };
  };
  const a = p(az - 90);
  const b = p(az + 90);
  return `M ${cx} ${cy} L ${a.x} ${a.y} A ${raio} ${raio} 0 0 1 ${b.x} ${b.y} Z`;
}

function gerarPathMascara(
  perfil: any[],
  azReal: number,
  cx: number,
  cy: number,
  raio: number,
) {
  const pts = (perfil || [])
    .filter((p) => !p?.referenciaNaoEncontrada && typeof p?.azimute === "number")
    .map((p) => ({
      az: p.azimute as number,
      off: ((p.azimute - azReal + 540) % 360) - 180,
      ang: Math.max(0, Number(p.anguloObstrucaoGraus) || 0),
    }))
    .filter((p) => Math.abs(p.off) <= 91)
    .sort((a, b) => a.off - b.off);
  if (pts.length < 2 || pts.every((p) => p.ang <= 0)) return "";

  const interno = pts.map((p) =>
    anguloParaXY(cx, cy, elevacaoParaRaio(p.ang, raio), p.az),
  );
  const externo = pts.map((p) => anguloParaXY(cx, cy, raio, p.az)).reverse();
  const f = (q: { x: number; y: number }) =>
    `${q.x.toFixed(1)} ${q.y.toFixed(1)}`;

  const pathInterno = interno
    .slice(1)
    .map((q) => "L " + f(q))
    .join(" ");
  const pathExterno = externo.map((q) => "L " + f(q)).join(" ");
  return `M ${f(interno[0])} ${pathInterno} ${pathExterno} Z`;
}

type EstadoPonto = "sol" | "bloqueado" | "sem";
function estadoDoPonto(status?: string): EstadoPonto {
  if (status === "Pleno Sol" || status === "Meia Sombra") return "sol";
  const s = (status || "").toLowerCase();
  if (s.includes("obstru") || s.includes("vegeta")) return "bloqueado";
  return "sem";
}

function horasComSol(horarios: any): number[] {
  return Object.entries(horarios || {})
    .filter(([, d]: [string, any]) => estadoDoPonto(d?.status) === "sol")
    .map(([h]) => parseFloat(h.replace("h", "")))
    .filter((h) => !Number.isNaN(h))
    .sort((a, b) => a - b);
}

function resumoSolarGerado(
  calculo: any,
  rotulo: string,
  percentual: number | null,
): string {
  const ordem = ["Verao", "Outono", "Inverno", "Primavera"];
  const dados = ordem.map((e) => ({ e, horas: horasComSol(calculo?.[e]) }));
  const total = dados.reduce((s, d) => s + d.horas.length, 0);
  if (!total)
    return `Fachada voltada para ${rotulo}: nenhum dos horários avaliados recebe sol direto.`;

  const principal = [...dados].sort(
    (a, b) => b.horas.length - a.horas.length,
  )[0];
  const sem = dados
    .filter((d) => d.horas.length === 0)
    .map((d) => NO_ESTACAO[d.e]);
  const hs = principal.horas;
  const manha = hs.some((h) => h <= 9);
  const tarde = hs.some((h) => h >= 15);
  const meio = hs.some((h) => h > 9 && h < 15);
  const periodo = meio
    ? "incluindo o meio do dia"
    : manha && tarde
      ? "nas primeiras e últimas horas do dia"
      : manha
        ? "pela manhã"
        : "à tarde";

  return (
    `Fachada voltada para ${rotulo}: o sol direto chega sobretudo ${NO_ESTACAO[principal.e]} ` +
    `(${hs.length} ${hs.length === 1 ? "horário" : "horários"}, ${periodo})` +
    (sem.length ? ` e não aparece ${sem.join(" nem ")}` : "") +
    "." +
    (percentual != null
      ? ` No conjunto, ${percentual}% dos horários de luz solar têm sol direto.`
      : "")
  );
}

function SeletorLocalizacao({
  apiKey,
  logradouro,
  numero,
  cidade,
  uf,
  ponto,
  onEnderecoChange,
  onPontoChange,
  onLocalSelecionado,
}: {
  apiKey: string;
  logradouro: string;
  numero: string;
  cidade: string;
  uf: string;
  ponto: PontoMapa | null;
  onEnderecoChange: (value: string) => void;
  onPontoChange: (point: PontoMapa) => void;
  onLocalSelecionado: (local: {
    ponto: PontoMapa;
    placeId: string;
    componentes: any[];
    endereco: string;
  }) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const mapaRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const centroMapaRef = useRef<PontoMapa | null>(null);
  const pontoRef = useRef(ponto);
  const moverPinoRef = useRef<
    ((position: PontoMapa, notificar?: boolean) => void) | null
  >(null);
  const callbacksRef = useRef({ onPontoChange, onLocalSelecionado });
  const [mapaAberto, setMapaAberto] = useState(false);
  const [erroMapa, setErroMapa] = useState("");

  pontoRef.current = ponto;

  useEffect(() => {
    callbacksRef.current = { onPontoChange, onLocalSelecionado };
  }, [onPontoChange, onLocalSelecionado]);

  useEffect(() => {
    let cancelado = false;
    let listenerPlace: any;

    async function inicializarAutocomplete() {
      try {
        const googleMaps = await carregarGoogleMaps(apiKey);
        const placesLibrary = await googleMaps.importLibrary("places");
        if (cancelado || !inputRef.current) return;
        const autocomplete = new placesLibrary.Autocomplete(inputRef.current, {
          fields: [
            "geometry",
            "place_id",
            "address_components",
            "formatted_address",
          ],
          componentRestrictions: { country: "br" },
        });
        listenerPlace = autocomplete.addListener("place_changed", () => {
          const place = autocomplete.getPlace();
          const location = place.geometry?.location;
          if (!location) {
            setErroMapa(
              "Esse resultado não tem um ponto no mapa. Escolha outra sugestão ou marque o prédio manualmente.",
            );
            return;
          }
          setErroMapa("");
          const coordenadas = { lat: location.lat(), lng: location.lng() };
          centroMapaRef.current = coordenadas;
          callbacksRef.current.onLocalSelecionado({
            ponto: coordenadas,
            placeId: place.place_id || "",
            componentes: place.address_components || [],
            endereco: place.formatted_address || inputRef.current?.value || "",
          });
          setMapaAberto(true);
        });
      } catch (error) {
        if (!cancelado)
          setErroMapa(
            error instanceof Error
              ? error.message
              : "Falha ao carregar o Google Maps.",
          );
      }
    }

    void inicializarAutocomplete();
    return () => {
      cancelado = true;
      listenerPlace?.remove();
    };
  }, [apiKey]);

  useEffect(() => {
    if (!mapaAberto) return;
    let cancelado = false;
    let listenerClique: any;
    let listenerArraste: any;

    async function inicializarMapa() {
      try {
        const googleMaps = await carregarGoogleMaps(apiKey);
        const [mapsLibrary, markerLibrary] = await Promise.all([
          googleMaps.importLibrary("maps"),
          googleMaps.importLibrary("marker"),
        ]);
        if (cancelado || !mapaRef.current) return;

        const mapa = new mapsLibrary.Map(mapaRef.current, {
          center: pontoRef.current ||
            centroMapaRef.current || { lat: -30.0079461, lng: -51.1853043 },
          zoom: 19,
          mapTypeId: "hybrid",
          mapId: "DEMO_MAP_ID",
          streetViewControl: false,
          mapTypeControl: true,
          fullscreenControl: true,
        });
        mapInstanceRef.current = mapa;

        const moverPino = (position: PontoMapa, notificar = true) => {
          const coordenadas = {
            lat: Number(position.lat.toFixed(7)),
            lng: Number(position.lng.toFixed(7)),
          };
          centroMapaRef.current = coordenadas;
          if (!markerRef.current) {
            markerRef.current = new markerLibrary.AdvancedMarkerElement({
              map: mapa,
              position: coordenadas,
              gmpDraggable: true,
              title: "Local do imóvel; arraste para ajustar",
            });
            listenerArraste = markerRef.current.addListener("dragend", () => {
              const posicao = markerRef.current.position;
              if (posicao)
                moverPino({
                  lat:
                    typeof posicao.lat === "function"
                      ? posicao.lat()
                      : Number(posicao.lat),
                  lng:
                    typeof posicao.lng === "function"
                      ? posicao.lng()
                      : Number(posicao.lng),
                });
            });
          } else {
            markerRef.current.position = coordenadas;
            markerRef.current.map = mapa;
          }
          mapa.panTo(coordenadas);
          if (notificar) callbacksRef.current.onPontoChange(coordenadas);
        };
        moverPinoRef.current = moverPino;

        if (!pontoRef.current && logradouro) {
          const textoBusca = `${logradouro}${numero ? ", " + numero : ""}${
            cidade ? " - " + cidade : ""
          }${uf ? " - " + uf : ""}`;
          new googleMaps.Geocoder().geocode(
            { address: textoBusca, componentRestrictions: { country: "BR" } },
            (resultados: any[], status: string) => {
              if (status === "OK" && resultados?.[0]?.geometry?.location) {
                const location = resultados[0].geometry.location;
                const coordenadas = {
                  lat: location.lat(),
                  lng: location.lng(),
                };
                centroMapaRef.current = coordenadas;
                mapa.panTo(location);
                mapa.setZoom(19);
                moverPino(coordenadas, true);
              }
            },
          );
        } else if (pontoRef.current) {
          moverPino(pontoRef.current, false);
        }

        listenerClique = mapa.addListener("click", (evento: any) => {
          if (evento.latLng)
            moverPino({
              lat: evento.latLng.lat(),
              lng: evento.latLng.lng(),
            });
        });
      } catch (error) {
        if (!cancelado)
          setErroMapa(
            error instanceof Error
              ? error.message
              : "Falha ao carregar o Google Maps.",
          );
      }
    }

    void inicializarMapa();
    return () => {
      cancelado = true;
      listenerClique?.remove();
      listenerArraste?.remove();
      if (markerRef.current) markerRef.current.map = null;
      markerRef.current = null;
      mapInstanceRef.current = null;
      moverPinoRef.current = null;
    };
  }, [apiKey, mapaAberto]);

  useEffect(() => {
    const mapa = mapInstanceRef.current;
    if (!mapa) return;
    if (ponto) {
      centroMapaRef.current = { lat: ponto.lat, lng: ponto.lng };
      moverPinoRef.current?.(ponto, false);
    } else {
      if (markerRef.current) markerRef.current.map = null;
      markerRef.current = null;
    }
  }, [ponto?.lat, ponto?.lng, mapaAberto]);

  useEffect(() => {
    if (!ponto) centroMapaRef.current = null;
  }, [logradouro, ponto?.lat, ponto?.lng]);

  const centralizarEnderecoDigitado = () => {
    const texto = `${logradouro}${numero ? ", " + numero : ""}${
      cidade ? " - " + cidade : ""
    }${uf ? " - " + uf : ""}`.trim();
    const googleMaps = (window as any).google?.maps;
    if (!texto || ponto || !googleMaps) return;
    new googleMaps.Geocoder().geocode(
      { address: texto, componentRestrictions: { country: "BR" } },
      (resultados: any[], status: string) => {
        if (status === "OK" && resultados?.[0]?.geometry?.location) {
          const location = resultados[0].geometry.location;
          centroMapaRef.current = { lat: location.lat(), lng: location.lng() };
          mapInstanceRef.current?.panTo(location);
          mapInstanceRef.current?.setZoom(19);
        }
      },
    );
  };

  return (
    <div className="space-y-2">
      <Label
        htmlFor="logradouro-maps"
        className="text-xs font-medium text-ink-soft"
      >
        Logradouro
      </Label>
      <input
        id="logradouro-maps"
        ref={inputRef}
        value={logradouro}
        onChange={(event) => onEnderecoChange(event.target.value)}
        onBlur={centralizarEnderecoDigitado}
        autoComplete="off"
        className="flex h-11 w-full rounded-xl border border-line bg-surface-soft px-3 py-2 text-sm text-ink placeholder:text-ink-faint focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-brand/40"
        aria-describedby="instrucao-localizacao"
      />
      <p
        id="instrucao-localizacao"
        className="text-[10px] leading-relaxed text-zinc-400"
      >
        Confirme se o pino está sobre o prédio. Arraste se necessário.
      </p>
      <Button
        type="button"
        variant="outline"
        onClick={() => setMapaAberto(true)}
        className="h-11 w-full justify-start gap-2 rounded-xl border border-brand/30 bg-brand-soft/60 text-brand-strong hover:bg-brand-soft"
      >
        <MapPin className="size-4 text-brand" aria-hidden="true" />
        {ponto
          ? "Abrir mapa para reposicionar o pino"
          : "Abrir mapa e marcar o prédio"}
      </Button>
      {ponto && (
        <p className="text-[10px] text-zinc-500">
          Ponto selecionado: {ponto.lat.toFixed(6)}, {ponto.lng.toFixed(6)}
        </p>
      )}
      {erroMapa && (
        <p role="alert" className="text-xs text-rose-500">
          {erroMapa}
        </p>
      )}
      {mapaAberto && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-ink/40 p-3 backdrop-blur-sm sm:p-6">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-modal-mapa"
            className="flex max-h-full w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-[0_24px_80px_rgba(46,53,50,0.18)]"
          >
            <header className="flex items-center justify-between gap-4 border-b border-line px-4 py-3 sm:px-6 sm:py-4">
              <div>
                <h2
                  id="titulo-modal-mapa"
                  className="flex items-center gap-2 text-base font-semibold text-ink sm:text-lg"
                >
                  <MapPin className="size-4 text-brand" aria-hidden="true" />{" "}
                  Ajustar localização do imóvel
                </h2>
                <p className="mt-1 text-xs text-ink-soft">
                  Clique no prédio ou arraste o pino até a posição correta.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => setMapaAberto(false)}
                className="shrink-0 rounded-full border-line text-ink-soft hover:bg-surface-soft"
              >
                Fechar mapa
              </Button>
            </header>
            <div
              ref={mapaRef}
              className="h-[60vh] min-h-[320px] w-full bg-surface-soft sm:h-[68vh] sm:min-h-[420px]"
              role="region"
              aria-label="Mapa para marcar o prédio"
            />
            <footer className="flex flex-col gap-3 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p
                className="text-xs tabular-nums text-ink-soft"
                aria-live="polite"
              >
                {ponto
                  ? `Pino: ${ponto.lat.toFixed(6)}, ${ponto.lng.toFixed(6)}`
                  : "Nenhum ponto marcado; clique no prédio para posicionar o pino."}
              </p>
              <Button
                type="button"
                onClick={() => setMapaAberto(false)}
                className="rounded-full bg-brand-strong text-white hover:bg-brand"
              >
                Usar este ponto
              </Button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}

async function persistirAnaliseVectorX(obraId: string, analiseNormalizada: any) {
  const colunas = [
    "zona", "subzona", "codigo_zona", "municipio", "uf", "caracteristica", "fachada", "endereco",
    "nome_estacao", "temp_bulbo_seco_min", "temp_bulbo_seco_max", "temp_media",
    "umidade_media", "radiacao_media", "distancia_km", "resumo", "classificacao",
    "clima", "potencial_hidrico", "score_bioclimatico", "estrategias_conforto",
    "estrategias_resiliencia", "recomendacoes_conforto", "recomendacoes_resiliencia",
    "resumo_executivo", "leitura_ia", "calculo_solar",
    "sombreamento_real", "potencial_fotovoltaico", "cards_materiais", "material_recomendado",
    "intervalo_nbr15575", "cidade_representativa", "estado_representativo",
    "umidade_relativa_limiar", "umidade_relativa_condicao",
    "resumo_climatico", "criterio_classificacao", "desafio_inverno", "desafio_verao",
    "amplitude_termica", "temp_projeto_inverno_c", "temp_projeto_verao_c",
    "diretrizes_conforto_detalhadas", "diretrizes_resiliencia_detalhadas",
  ];
  const campos = Object.fromEntries(
    colunas
      .filter((coluna) =>
        Object.prototype.hasOwnProperty.call(analiseNormalizada, coluna),
      )
      .map((coluna) => [coluna, analiseNormalizada[coluna]]),
  );
  const payload = { ...campos, obra_id: obraId };

  const { data: existente, error: buscaError } = await supabase
    .from(TABELA_PROPRIA)
    .select("id")
    .eq("obra_id", obraId)
    .order("criado_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (buscaError) throw buscaError;

  if (existente?.id) {
    const { error } = await supabase
      .from(TABELA_PROPRIA)
      .update(payload)
      .eq("id", existente.id);
    if (error) throw error;
    return;
  }

  const { error } = await supabase.from(TABELA_PROPRIA).insert(payload);
  if (error) throw error;
}

const normalizarAnalise = (raw: any) => {
  if (!raw) return raw;
  const resposta = Array.isArray(raw) ? raw[0] : raw.data || raw.body || raw;
  const camposJson = [
    "resumo", "classificacao", "clima", "potencial_hidrico",
    "score_bioclimatico", "estrategias_conforto", "estrategias_resiliencia",
    "recomendacoes_conforto", "recomendacoes_resiliencia", "calculo_solar",
    "sombreamento_real", "potencial_fotovoltaico", "cards_materiais", "material_recomendado",
    "diretrizes_conforto_detalhadas", "diretrizes_resiliencia_detalhadas",
  ];
  const normalizado = { ...resposta };
  camposJson.forEach((campo) => {
    if (typeof normalizado[campo] === "string") {
      try {
        normalizado[campo] = JSON.parse(normalizado[campo]);
      } catch {}
    }
  });
  if (normalizado.horizonteMapa || normalizado.horizonteModelo3D) {
    const sombreamento =
      normalizado.sombreamento_real &&
      typeof normalizado.sombreamento_real === "object"
        ? { ...normalizado.sombreamento_real }
        : {};
    if (!sombreamento.mapa && normalizado.horizonteMapa) {
      sombreamento.mapa = normalizado.horizonteMapa;
    }
    if (!sombreamento.modelo3D && normalizado.horizonteModelo3D) {
      sombreamento.modelo3D = normalizado.horizonteModelo3D;
    }
    normalizado.sombreamento_real = sombreamento;
  }
  return normalizado;
};

const ANALISE_LOADING_STEPS = [
  "Mapeando terreno",
  "Calculando azimute",
  "Detectando sombras",
  "Gerando relatório",
];

function AnaliseLoadingState() {
  const [etapa, setEtapa] = useState(0);

  useEffect(() => {
    const intervalo = setInterval(() => {
      setEtapa(
        (valorAtual) => (valorAtual + 1) % ANALISE_LOADING_STEPS.length,
      );
    }, 1400);
    return () => clearInterval(intervalo);
  }, []);

  return (
    <div className="max-w-5xl mx-auto min-h-[60vh] flex items-center justify-center py-12">
      <div className="relative w-full max-w-2xl">
        <div className="relative h-72 overflow-hidden rounded-[28px] border border-line bg-surface-soft flex flex-col items-center justify-center p-6">
          <div className="size-14 rounded-full bg-gradient-to-br from-amber-300 via-yellow-400 to-orange-500 shadow-[0_0_24px_rgba(251,191,36,0.5)] animate-pulse mb-4" />
          <p className="text-sm font-bold text-ink">
            Processando Diagnóstico Bioclimático
          </p>
          <span className="mt-2 rounded-full bg-brand-soft px-3.5 py-1 text-xs font-semibold text-brand-strong">
            {ANALISE_LOADING_STEPS[etapa]}...
          </span>
        </div>
      </div>
    </div>
  );
}

const CORES_ESTACAO: Record<string, string> = {
  Verao: "#F59E0B",
  Outono: "#DC2626",
  Inverno: "#3B82F6",
  Primavera: "#10B981",
};

const ESTACOES_RELATORIO = ["Verao", "Outono", "Inverno", "Primavera"];
const DIRECOES_ENTORNO = [
  "Norte", "Nordeste", "Leste", "Sudeste",
  "Sul", "Sudoeste", "Oeste", "Noroeste",
];
const AZIMUTE_POR_FACHADA: Record<string, number> = {
  norte: 0, nordeste: 45, leste: 90, sudeste: 135,
  sul: 180, sudoeste: 225, oeste: 270, noroeste: 315,
};

type HorizontePonto = {
  ponto?: { x: number; y: number; mascara: number } | null;
  referenciaNaoEncontrada?: boolean;
  azimute: number;
  anguloObstrucaoGraus: number | null;
  distanciaObstaculoMetros?: number | null;
  alturaObstaculoMetros?: number | null;
  alturaObstaculoAcimaDoSoloMetros?: number | null;
  aviso?: string | null;
};

function obstaculoGeraSombraReal(
  ponto: HorizontePonto,
  calculoSolar: any,
  margemAzimute = 15,
  toleranciaElevacao = 3,
): boolean {
  const anguloObs = Number(ponto?.anguloObstrucaoGraus);
  if (!Number.isFinite(anguloObs) || anguloObs < 3) return false;
  if (!calculoSolar) return true;

  for (const estacao of ESTACOES_RELATORIO) {
    const horarios = calculoSolar[estacao];
    if (!horarios) continue;
    for (const d of Object.values(horarios) as any[]) {
      const azSol = Number(d?.azimute);
      const elevSol = Number(d?.elevacao);
      if (!Number.isFinite(azSol) || elevSol <= 0) continue;

      if (diffAngular(ponto.azimute, azSol) <= margemAzimute) {
        if (
          d?.obstruidoReal === true ||
          d?.status === "Sombra (obstruída)"
        ) {
          return true;
        }
        if (anguloObs + toleranciaElevacao >= elevSol) {
          return true;
        }
      }
    }
  }
  return false;
}

function filtrarRuidoPontual(pontos: HorizontePonto[]): HorizontePonto[] {
  if (pontos.length <= 2) return pontos;

  const consistentes = pontos.filter((p) => {
    const ang = Number(p.anguloObstrucaoGraus) || 0;
    if (ang < 8) return true;

    const proximoEAlto =
      (p.distanciaObstaculoMetros ?? Infinity) <= 45 &&
      (p.alturaObstaculoAcimaDoSoloMetros ?? 0) >= 6;
    if (proximoEAlto) return true;

    const vizinhos = pontos.filter(
      (outro) => outro !== p && diffAngular(p.azimute, outro.azimute) <= 15,
    );
    if (vizinhos.length === 0) return true;
    const maiorVizinho = Math.max(
      ...vizinhos.map((v) => Number(v.anguloObstrucaoGraus) || 0),
    );
    return maiorVizinho >= ang * 0.25;
  });

  return consistentes.length > 0 ? consistentes : pontos;
}

function escolherObstaculoPrincipal(
  perfil: HorizontePonto[] | null | undefined,
  azimuteFachada: number | null,
  calculoSolar: any,
): HorizontePonto | null {
  const brutos = (perfil || []).filter(
    (p) =>
      p?.ponto &&
      !p.referenciaNaoEncontrada &&
      Number.isFinite(p.azimute) &&
      typeof p.anguloObstrucaoGraus === "number",
  );
  const limpos = filtrarRuidoPontual(brutos);

  return limpos
    .filter(
      (p) =>
        (azimuteFachada === null ||
          diffAngular(p.azimute, azimuteFachada) <= 90) &&
        obstaculoGeraSombraReal(p, calculoSolar),
    )
    .reduce<HorizontePonto | null>(
      (m, p) =>
        !m ||
        (p.anguloObstrucaoGraus as number) > (m.anguloObstrucaoGraus as number)
          ? p
          : m,
      null,
    );
}

function calcularBloqueios(calculoSolar: any, _perfilHorizonte: HorizontePonto[]) {
  const mapa = new Map<number, { azimute: number; horas: string[] }>();
  if (!calculoSolar) return mapa;

  for (const estacao of ESTACOES_RELATORIO) {
    const horarios = calculoSolar[estacao];
    if (!horarios) continue;
    for (const [hora, d] of Object.entries(horarios) as [string, any][]) {
      if (d?.status === "Sombra (obstruída)" || d?.obstruidoReal === true) {
        const az = Math.round(Number(d.azimute));
        if (Number.isFinite(az)) {
          const item = mapa.get(az) || { azimute: az, horas: [] };
          item.horas.push(`${hora} (${ROTULO_ESTACAO[estacao] || estacao})`);
          mapa.set(az, item);
        }
      }
    }
  }
  return mapa;
}

function resumirEntornoPorSetor(
  perfil: HorizontePonto[] | null | undefined,
  azimuteFachada: number | null,
  calculoSolar: any,
  bloqueios: Map<number, { azimute: number; horas: string[] }>,
) {
  const todos = perfil || [];
  const validosBrutos = todos.filter(
    (p) =>
      !p.referenciaNaoEncontrada &&
      Number.isFinite(p.azimute) &&
      typeof p.anguloObstrucaoGraus === "number",
  );
  const validos = filtrarRuidoPontual(validosBrutos);

  return DIRECOES_ENTORNO.map((direcao, i) => {
    const centro = i * 45;
    const doSetor = validos.filter((p) => diffAngular(p.azimute, centro) <= 22.5);
    const doSetorBruto = validosBrutos.filter(
      (p) => diffAngular(p.azimute, centro) <= 22.5,
    );
    const baseSetor = doSetor.length > 0 ? doSetor : doSetorBruto;

    const candidatosSombraReal = baseSetor.filter(
      (p) =>
        (azimuteFachada === null ||
          diffAngular(p.azimute, azimuteFachada) <= 90) &&
        obstaculoGeraSombraReal(p, calculoSolar),
    );
    const listaParaPico =
      candidatosSombraReal.length > 0 ? candidatosSombraReal : baseSetor;

    const pico = listaParaPico.reduce<HorizontePonto | null>(
      (m, p) =>
        !m ||
        (p.anguloObstrucaoGraus as number) > (m.anguloObstrucaoGraus as number)
          ? p
          : m,
      null,
    );

    const todosDoSetor = todos.filter(
      (p) => diffAngular(p.azimute, centro) <= 22.5,
    );
    const avisoSetor = !pico
      ? todosDoSetor.find((p) => p.aviso)?.aviso || undefined
      : undefined;
    const atrasDaFachada =
      !pico &&
      (todosDoSetor.length === 0 ||
        !!avisoSetor?.toLowerCase().includes("dentro do prédio"));

    const naFrente =
      azimuteFachada !== null &&
      pico !== null &&
      diffAngular(pico.azimute, azimuteFachada) <= 90;
    const geraSombra =
      pico !== null && obstaculoGeraSombraReal(pico, calculoSolar);
    const afetaFachada = naFrente && geraSombra;

    const horas: string[] = [];
    if (pico) {
      for (const [az, b] of bloqueios.entries()) {
        if (diffAngular(az, centro) <= 22.5) horas.push(...b.horas);
      }
    }
    const bloqueio = horas.length > 0 ? { horas } : null;

    return {
      direcao,
      pico,
      afetaFachada,
      avisoSetor,
      atrasDaFachada,
      bloqueio,
    };
  });
}

function resumirExposicaoSolar(calculoSolar: any, perfilHorizonte: any[]) {
  const porEstacao = ESTACOES_RELATORIO.map((estacao) => {
    const horarios = calculoSolar?.[estacao] ?? {};
    const amostras = Object.entries(horarios)
      .map(([hora, dado]: [string, any]) => ({
        hora: Number.parseFloat(hora),
        ...dado,
      }))
      .filter((dado) => Number.isFinite(dado.hora))
      .sort((a, b) => a.hora - b.hora);
    const amostrasDiurnas = amostras.filter(
      (dado) => Number(dado.elevacao) > 0,
    );
    const solDireto = amostrasDiurnas.filter(
      (dado) => dado.status === "Pleno Sol" || dado.status === "Meia Sombra",
    );
    const obstruidos = amostrasDiurnas.filter(
      (dado) =>
        dado.iluminado === true &&
        (dado.obstruidoReal === true || dado.status === "Sombra (obstruída)"),
    );

    return {
      estacao,
      total: amostrasDiurnas.length,
      solDireto: solDireto.length,
      plenoSol: amostrasDiurnas.filter((dado) => dado.status === "Pleno Sol")
        .length,
      meiaSombra: amostrasDiurnas.filter(
        (dado) => dado.status === "Meia Sombra",
      ).length,
      sombra: amostrasDiurnas.filter((dado) => dado.status === "Sombra").length,
      obstruidos: obstruidos.length,
      inicioSol: solDireto[0]?.hora,
      fimSol: solDireto.at(-1)?.hora,
      percentualSol: amostrasDiurnas.length
        ? Math.round((solDireto.length / amostrasDiurnas.length) * 100)
        : null,
    };
  });

  const pontosPerfil = Array.isArray(perfilHorizonte) ? perfilHorizonte : [];
  const pontosComDado = pontosPerfil.filter(
    (ponto) =>
      ponto &&
      ponto.referenciaNaoEncontrada !== true &&
      typeof ponto.anguloObstrucaoGraus === "number",
  );
  const picos = pontosComDado
    .filter((ponto) => Number(ponto.anguloObstrucaoGraus) >= 2)
    .sort(
      (a, b) =>
        Number(b.anguloObstrucaoGraus) - Number(a.anguloObstrucaoGraus),
    );

  return {
    porEstacao,
    pontosComDado: pontosComDado.length,
    pontosTotais: pontosPerfil.length,
    picos,
    coberturaHorizonte: pontosPerfil.length
      ? Math.round((pontosComDado.length / pontosPerfil.length) * 100)
      : 0,
  };
}

function MapaEntorno({
  mapa,
  perfil,
  azimuteFachada,
  calculoSolar,
  modoMapa = "rgb",
}: {
  mapa: any;
  perfil: any[];
  azimuteFachada: number | null;
  calculoSolar?: any;
  modoMapa?: "rgb" | "fluxo";
}) {
  if (!mapa?.imagem || !mapa?.observador) return null;
  const R: number = mapa.raioMetros ?? 60;
  const obs = mapa.observador;
  const temFluxo =
    typeof mapa?.imagemFluxoSolar === "string" &&
    mapa.imagemFluxoSolar.startsWith("data:image");
  const mostrarFluxo = modoMapa === "fluxo" && temFluxo;
  const escalaFluxo = mapa?.escalaFluxoSolar ?? { minKwhKw: 450, maxKwhKw: 1750 };
  const ehRgb = !mostrarFluxo && (mapa.tipo === "rgb" || !mapa.tipo);
  const ehHillshade = !mostrarFluxo && mapa.tipo === "hillshade";
  const ehLegadoDsm = false;

  const pontosBrutos = (perfil || []).filter(
    (p) => p?.ponto && typeof p.anguloObstrucaoGraus === "number",
  );
  const principal: any = escolherObstaculoPrincipal(
    perfil,
    azimuteFachada,
    calculoSolar,
  );
  const poli: number[][] = mapa.poligonoXY || [];

  const pontosFoco = pontosBrutos.filter((p) => {
    const naFrente =
      azimuteFachada === null || diffAngular(p.azimute, azimuteFachada) <= 90;
    return (
      p === principal ||
      (naFrente &&
        obstaculoGeraSombraReal(p, calculoSolar) &&
        (p.distanciaObstaculoMetros ?? 999) <= 52)
    );
  });

  const xsFoco = [
    obs.x - 20,
    obs.x + 20,
    ...poli.map((q) => q[0]),
    ...pontosFoco.map((p) => p.ponto.x),
  ];
  const ysSvgFoco = [
    -obs.y - 16,
    -obs.y + 16,
    ...poli.map((q) => -q[1]),
    ...pontosFoco.map((p) => -p.ponto.y),
  ];

  if (azimuteFachada !== null) {
    const radAz = (azimuteFachada * Math.PI) / 180;
    xsFoco.push(obs.x + Math.sin(radAz) * 28);
    ysSvgFoco.push(-obs.y - Math.cos(radAz) * 28);
  }

  const padding = 8;
  const minX = Math.min(...xsFoco) - padding;
  const maxX = Math.max(...xsFoco) + padding;
  const minY = Math.min(...ysSvgFoco) - padding;
  const maxY = Math.max(...ysSvgFoco) + padding;

  const TARGET_RATIO = 16 / 9;
  let w = Math.max(52, maxX - minX);
  let h = Math.max(52 / TARGET_RATIO, maxY - minY);

  if (w / h < TARGET_RATIO) w = h * TARGET_RATIO;
  else h = w / TARGET_RATIO;

  if (w > 2 * R) {
    w = 2 * R;
    h = w / TARGET_RATIO;
  }
  if (h > 2 * R) {
    h = 2 * R;
    w = h * TARGET_RATIO;
  }

  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const svgX = Math.max(-R, Math.min(R - w, cx - w / 2));
  const svgY = Math.max(-R, Math.min(R - h, cy - h / 2));

  const u = w / 100;
  const raioCone = Math.min(R, Math.max(36, w * 0.48));
  const aneis = [20, 40].filter((d) => d < raioCone + 4);
  const escalaM = w >= 75 ? 20 : 10;

  const conePath = () => {
    if (azimuteFachada === null) return "";
    const a1 = ((azimuteFachada - 90) * Math.PI) / 180;
    const a2 = ((azimuteFachada + 90) * Math.PI) / 180;
    return `M${obs.x},${-obs.y} L${obs.x + raioCone * Math.sin(a1)},${
      -obs.y - raioCone * Math.cos(a1)
    } A${raioCone},${raioCone} 0 0,1 ${obs.x + raioCone * Math.sin(a2)},${
      -obs.y - raioCone * Math.cos(a2)
    } Z`;
  };

  const callout = (() => {
    if (!principal?.ponto) return null;
    const px = principal.ponto.x;
    const py = -principal.ponto.y;
    const boxW = u * 25.5;
    const boxH = u * 6.4;

    // Centro do prédio para evitar que o card cubra o polígono laranja
    const centroPredioX = poli.length
      ? poli.reduce((s, q) => s + q[0], 0) / poli.length
      : obs.x;
    const centroPredioY = poli.length
      ? poli.reduce((s, q) => s + -q[1], 0) / poli.length
      : -obs.y;

    const obstaculoADireitaDoPredio = px >= centroPredioX;
    const cabeADireita = px + u * 3.2 + boxW <= svgX + w - u * 2;
    const cabeAEsquerda = px - u * 3.2 - boxW >= svgX + u * 2;

    // Prefere o lado oposto ao prédio; só inverte se não couber na borda
    const paraEsquerda = obstaculoADireitaDoPredio
      ? !cabeADireita && cabeAEsquerda
      : cabeAEsquerda;

    // Evita também cobrir o selo "ORTOFOTO" no topo direito
    const pertoDoTopo = py < svgY + h * 0.34;
    const paraBaixo = pertoDoTopo || py > centroPredioY + u * 2;

    const bx = Math.max(
      svgX + u * 2,
      Math.min(
        svgX + w - boxW - u * 2,
        paraEsquerda ? px - boxW - u * 3.2 : px + u * 3.2,
      ),
    );
    const by = Math.max(
      svgY + u * 7, // folga abaixo da bússola e do selo ORTOFOTO
      Math.min(
        svgY + h - boxH - u * 2.5,
        paraBaixo ? py + u * 2.4 : py - boxH - u * 2.2,
      ),
    );
    const anchorX = paraEsquerda ? bx + boxW : bx;
    const anchorY = by + boxH / 2;
    return { px, py, bx, by, boxW, boxH, anchorX, anchorY };
  })();

  const gradId = `cone-grad-${Math.round(Math.abs(obs.x * 10 + obs.y * 10))}`;
  const clipId = `map-clip-${Math.round(Math.abs(obs.x * 10 + obs.y * 10))}`;

  return (
    <div className="mt-2">
      <div className="overflow-hidden rounded-xl border border-[#DCE4DF] bg-[#0F172A] shadow-xs">
        <svg
          viewBox={`${svgX} ${svgY} ${w} ${h}`}
          preserveAspectRatio="xMidYMid slice"
          className="block w-full aspect-[16/9]"
          role="img"
          aria-label="Mapa aéreo do entorno com obstáculos solares"
        >
          <defs>
            <clipPath id={clipId}>
              <rect x={svgX} y={svgY} width={w} height={h} />
            </clipPath>
            <radialGradient
              id={gradId}
              gradientUnits="userSpaceOnUse"
              cx={obs.x}
              cy={-obs.y}
              r={raioCone}
            >
              <stop offset="0%" stopColor="#10B981" stopOpacity="0.20" />
              <stop offset="65%" stopColor="#10B981" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#10B981" stopOpacity="0.02" />
            </radialGradient>
          </defs>

          <g clipPath={`url(#${clipId})`}>
            <image
              href={mostrarFluxo ? mapa.imagemFluxoSolar : mapa.imagem}
              x={-R}
              y={-R}
              width={2 * R}
              height={2 * R}
              style={
                ehLegadoDsm
                  ? { filter: "grayscale(65%) brightness(1.06) contrast(0.92)" }
                  : undefined
              }
            />

            {ehLegadoDsm && (
              <rect
                x={-R}
                y={-R}
                width={2 * R}
                height={2 * R}
                fill="#F8FAF9"
                fillOpacity="0.32"
              />
            )}

            {azimuteFachada !== null && (
              <path
                d={conePath()}
                fill={`url(#${gradId})`}
                stroke="#10B981"
                strokeOpacity="0.85"
                strokeWidth={u * 0.24}
                strokeDasharray={`${u * 1.1} ${u * 0.7}`}
              />
            )}

            {aneis.map((d) => (
              <g key={d}>
                <circle
                  cx={obs.x}
                  cy={-obs.y}
                  r={d}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeOpacity="0.65"
                  strokeWidth={u * 0.22}
                  strokeDasharray={`${u * 0.75} ${u * 0.75}`}
                />
                <circle
                  cx={obs.x}
                  cy={-obs.y}
                  r={d}
                  fill="none"
                  stroke="#0F172A"
                  strokeOpacity="0.45"
                  strokeWidth={u * 0.11}
                  strokeDasharray={`${u * 0.75} ${u * 0.75}`}
                />
                <g transform={`translate(${obs.x}, ${-obs.y - d})`}>
                  <rect
                    x={-u * 3.1}
                    y={-u * 1.4}
                    width={u * 6.2}
                    height={u * 2.5}
                    rx={u * 1.2}
                    fill="#0F172A"
                    fillOpacity="0.72"
                  />
                  <text
                    x={0}
                    y={u * 0.45}
                    textAnchor="middle"
                    fontSize={u * 1.65}
                    fontWeight="700"
                    fill="#FFFFFF"
                  >
                    {d} m
                  </text>
                </g>
              </g>
            ))}

            {poli.length > 2 && (
              <g>
                <polygon
                  points={poli.map((q) => `${q[0]},${-q[1]}`).join(" ")}
                  fill="#F59E0B"
                  fillOpacity="0.24"
                  stroke="#FFFFFF"
                  strokeWidth={u * 0.65}
                  strokeLinejoin="round"
                />
                <polygon
                  points={poli.map((q) => `${q[0]},${-q[1]}`).join(" ")}
                  fill="none"
                  stroke="#D97706"
                  strokeWidth={u * 0.34}
                  strokeLinejoin="round"
                />
              </g>
            )}

            {pontosBrutos.map((p) => {
              const naFrente =
                azimuteFachada === null ||
                diffAngular(p.azimute, azimuteFachada) <= 90;
              if (!naFrente) return null;
              const geraSombra = obstaculoGeraSombraReal(p, calculoSolar);
              const ehPrincipal = p === principal;
              if (!geraSombra && !ehPrincipal) return null;

              return (
                <g key={p.azimute}>
                  <line
                    x1={obs.x}
                    y1={-obs.y}
                    x2={p.ponto.x}
                    y2={-p.ponto.y}
                    stroke="#FFFFFF"
                    strokeOpacity={ehPrincipal ? 0.9 : 0.6}
                    strokeWidth={u * (ehPrincipal ? 0.78 : 0.48)}
                    strokeLinecap="round"
                  />
                  <line
                    x1={obs.x}
                    y1={-obs.y}
                    x2={p.ponto.x}
                    y2={-p.ponto.y}
                    stroke={ehPrincipal ? "#E11D48" : "#06B6D4"}
                    strokeWidth={u * (ehPrincipal ? 0.44 : 0.26)}
                    strokeLinecap="round"
                  />
                  <circle
                    cx={p.ponto.x}
                    cy={-p.ponto.y}
                    r={u * (ehPrincipal ? 1.15 : 0.72)}
                    fill={ehPrincipal ? "#E11D48" : "#06B6D4"}
                    stroke="#FFFFFF"
                    strokeWidth={u * 0.32}
                  />
                </g>
              );
            })}

            <g
              transform={`translate(${obs.x}, ${-obs.y}) rotate(${
                azimuteFachada ?? 0
              })`}
            >
              <circle
                cx={0}
                cy={0}
                r={u * 1.95}
                fill="#FFFFFF"
                fillOpacity="0.95"
              />
              <circle cx={0} cy={0} r={u * 1.5} fill="#255841" />
              <polygon
                points={`0,${-u * 1.05} ${u * 0.78},${u * 0.65} 0,${u * 0.25} ${
                  -u * 0.78
                },${u * 0.65}`}
                fill="#FFFFFF"
              />
            </g>

            {callout && principal && (
              <g>
                <line
                  x1={callout.px}
                  y1={callout.py}
                  x2={callout.anchorX}
                  y2={callout.anchorY}
                  stroke="#FFFFFF"
                  strokeWidth={u * 0.4}
                />
                <line
                  x1={callout.px}
                  y1={callout.py}
                  x2={callout.anchorX}
                  y2={callout.anchorY}
                  stroke="#E11D48"
                  strokeWidth={u * 0.2}
                />
                <rect
                  x={callout.bx}
                  y={callout.by}
                  width={callout.boxW}
                  height={callout.boxH}
                  rx={u * 1.1}
                  fill="#0F172A"
                  fillOpacity="0.9"
                  stroke="#FB7185"
                  strokeWidth={u * 0.22}
                />
                <text
                  x={callout.bx + u * 1.4}
                  y={callout.by + u * 2.55}
                  fontSize={u * 1.55}
                  fontWeight="800"
                  fill="#FDA4AF"
                  letterSpacing={u * 0.12}
                >
                  PRINCIPAL OBSTÁCULO
                </text>
                <text
                  x={callout.bx + u * 1.4}
                  y={callout.by + u * 4.9}
                  fontSize={u * 2.0}
                  fontWeight="800"
                  fill="#FFFFFF"
                >
                  {`${formatarNumero(
                    principal.anguloObstrucaoGraus,
                    1,
                  )}° · a ${formatarNumero(
                    principal.distanciaObstaculoMetros,
                    0,
                  )} m`}
                </text>
              </g>
            )}

            <g transform={`translate(${svgX + u * 4.2}, ${svgY + u * 4.5})`}>
              <circle
                cx={0}
                cy={0}
                r={u * 2.8}
                fill="#0F172A"
                fillOpacity="0.78"
                stroke="#FFFFFF"
                strokeOpacity="0.35"
                strokeWidth={u * 0.16}
              />
              <polygon
                points={`0,${-u * 1.75} ${u * 0.65},${u * 0.25} 0,${-u * 0.1} ${
                  -u * 0.65
                },${u * 0.25}`}
                fill="#FFFFFF"
              />
              <text
                x={0}
                y={u * 1.85}
                textAnchor="middle"
                fontSize={u * 1.45}
                fontWeight="800"
                fill="#FFFFFF"
              >
                N
              </text>
            </g>

            <g
              transform={`translate(${svgX + w - u * 19.5}, ${
                svgY + u * 2.1
              })`}
            >
              <rect
                x={0}
                y={0}
                width={u * 17.6}
                height={u * 3.4}
                rx={u * 1.7}
                fill="#0F172A"
                fillOpacity="0.74"
              />
              <text
                x={u * 8.8}
                y={u * 2.25}
                textAnchor="middle"
                fontSize={u * 1.5}
                fontWeight="700"
                fill={mostrarFluxo ? "#FDE68A" : "#E2E8F0"}
              >
                {mostrarFluxo
                  ? "FLUXO SOLAR ANUAL"
                  : ehRgb
                    ? `ORTOFOTO ${mapa.imagemAno || "DSM"}`
                    : ehHillshade
                      ? `RELEVO DSM ${mapa.imagemAno || ""}`
                      : `DSM ${mapa.imagemAno || "SATÉLITE"}`}
              </text>
            </g>

            <g
              transform={`translate(${svgX + u * 2.2}, ${
                svgY + h - u * 4.8
              })`}
            >
              <rect
                x={0}
                y={0}
                width={escalaM + u * 3.6}
                height={u * 3.2}
                rx={u * 0.8}
                fill="#0F172A"
                fillOpacity="0.76"
              />
              <line
                x1={u * 1.8}
                y1={u * 2.2}
                x2={u * 1.8 + escalaM}
                y2={u * 2.2}
                stroke="#FFFFFF"
                strokeWidth={u * 0.28}
              />
              <line
                x1={u * 1.8}
                y1={u * 1.4}
                x2={u * 1.8}
                y2={u * 2.35}
                stroke="#FFFFFF"
                strokeWidth={u * 0.22}
              />
              <line
                x1={u * 1.8 + escalaM}
                y1={u * 1.4}
                x2={u * 1.8 + escalaM}
                y2={u * 2.35}
                stroke="#FFFFFF"
                strokeWidth={u * 0.22}
              />
              <text
                x={u * 1.8 + escalaM / 2}
                y={u * 1.5}
                textAnchor="middle"
                fontSize={u * 1.4}
                fontWeight="700"
                fill="#FFFFFF"
              >
                {escalaM} m
              </text>
            </g>
          </g>
        </svg>
      </div>

      <ul className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border border-[#DCE4DF] bg-[#F7FAF8] px-3 py-1.5 text-[8.5px] font-medium text-[#52605B]">
        <li className="flex items-center gap-1.5">
          <i className="inline-block h-2.5 w-3 rounded-[2px] border border-amber-600 bg-amber-400/35" />
          Imóvel analisado
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-full bg-[#255841] ring-1 ring-[#255841]/30" />
          Fachada e direção
        </li>
        <li className="flex items-center gap-1.5">
          <i className="inline-block h-2.5 w-3 rounded-[2px] border border-dashed border-emerald-600 bg-emerald-500/20" />
          Campo de visão (180°)
        </li>
        <li className="flex items-center gap-1.5">
          <i className="inline-block h-0.5 w-4 rounded-full bg-cyan-500" />
          Intercepta o sol
        </li>
        <li className="flex items-center gap-1.5">
          <i className="inline-block h-0.5 w-4 rounded-full bg-rose-600" />
          Principal obstáculo
        </li>
        {mostrarFluxo && (
          <li className="flex items-center gap-1.5 ml-auto font-mono text-[8px] text-[#18221F]">
            <span>{formatarNumero(escalaFluxo?.minKwhKw ?? 450, 0)}</span>
            <i
              className="inline-block h-2 w-16 rounded-full border border-black/15"
              style={{
                background:
                  "linear-gradient(90deg, #160B39 0%, #65156E 28%, #C73D4C 56%, #F68E23 80%, #FCEB58 100%)",
              }}
            />
            <span>{formatarNumero(escalaFluxo?.maxKwhKw ?? 1750, 0)} kWh/kW·ano</span>
          </li>
        )}
      </ul>
    </div>
  );
}
function PaginaCartaSolar({
  fachadaAtual,
  sombreamentoReal,
  calculoSolarAtual,
  percentualReal,
  fonteSombreamentoResumo,
  leituraSolar,
  obstrucaoPrincipal,
  totalPaginas,
}: any) {
  const azNominal = azimuteNominal(fachadaAtual);
  const azUsadoBruto =
    sombreamentoReal?.azimuteFachadaUsado ??
    sombreamentoReal?.azimute_fachada_usado;
  const azReal: number =
    typeof azUsadoBruto === "number" ? azUsadoBruto : azNominal;
  const orient = nomeOrientacao(azReal);
  const rotuloFachada = `${orient.nome} (${Math.round(azReal)}°)`;
  const divergeDoInformado = diffAngular(azReal, azNominal) >= 5;
  const perfilHorizonte: any[] =
    sombreamentoReal?.perfil ?? sombreamentoReal?.perfil_horizonte ?? [];
  const resumoSolar = resumoSolarGerado(
    calculoSolarAtual,
    rotuloFachada,
    percentualReal,
  );

  return (
    <div
      id="pdf-page-3"
      className="pdf-page bg-white w-full aspect-[210/297] rounded-md shadow-md border border-[#DCE4DF] overflow-hidden relative text-[#18221F] px-7 pt-7 pb-6 flex flex-col"
    >
      <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#173A2B] via-[#255841] to-[#4C9A74]" />
      <div className="flex-1 flex flex-col justify-start gap-3 py-2">
        <header className="flex items-center justify-between border-b border-[#DCE4DF] pb-2.5 pt-0.5 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="size-6 rounded-md bg-[#255841] flex items-center justify-center text-white font-black text-[10px] shadow-2xs">
              VX
            </div>
            <div>
              <p className="text-[8px] font-bold uppercase tracking-[0.18em] text-[#3A7D5E] leading-none">
                VECTOR-X · GEOMETRIA SOLAR & SOMBREAMENTO
              </p>
              <p className="text-[10.5px] font-semibold text-[#18221F] mt-0.5">
                Carta Solar · Fachada voltada para {rotuloFachada}
              </p>
            </div>
          </div>
          <span className="rounded-md bg-[#EBF3EE] border border-[#3A7D5E]/25 px-2.5 py-1 text-[9px] font-mono font-bold text-[#255841]">
            PÁG. 03 / 0{totalPaginas}
          </span>
        </header>

        {divergeDoInformado && (
          <p className="text-[9.5px] text-[#52605B] mb-2">
            Orientação nominal informada: {fachadaAtual}; o contorno predial indica{" "}
            <strong>{Math.round(azReal)}°</strong>.
          </p>
        )}

        <div className="flex-1 flex flex-col bg-[#F7FAF8] border border-[#DCE4DF] rounded-xl p-4">
          <p className="text-xs text-[#18221F] leading-relaxed mb-3 font-medium">
            {resumoSolar}
          </p>

          {calculoSolarAtual?.Verao ? (
            (() => {
              const cx = 190,
                cy = 150,
                raio = 108;
              const estacoes = ["Verao", "Outono", "Inverno", "Primavera"];
              const ordemDesenho = ["Verao", "Inverno", "Primavera", "Outono"];
              const pathMascara = gerarPathMascara(
                perfilHorizonte,
                azReal,
                cx,
                cy,
                raio,
              );
              const ini = nomeOrientacao(azReal - 90).nome;
              const fim = nomeOrientacao(azReal + 90).nome;
              const pa = anguloParaXY(cx, cy, raio, azReal - 90);
              const pb = anguloParaXY(cx, cy, raio, azReal + 90);
              const pRotulo = anguloParaXY(cx, cy, raio * 0.86, azReal);

              return (
                <div className="flex-1 grid grid-cols-[1.15fr_0.85fr] gap-4 items-stretch">
                  <div className="flex flex-col justify-center bg-white border border-[#DCE4DF] rounded-xl p-2">
                    <svg
                      viewBox="0 0 380 320"
                      className="w-full h-auto max-h-[360px]"
                    >
                      <circle
                        cx={cx}
                        cy={cy}
                        r={raio}
                        fill="#EEF5EF"
                        stroke="#E5E7EB"
                      />
                      <circle
                        cx={cx}
                        cy={cy}
                        r={raio * 0.66}
                        fill="none"
                        stroke="#D2DDD6"
                        strokeDasharray="4 4"
                      />
                      <text
                        x={cx + 3}
                        y={cy - raio * 0.66 + 9}
                        className="fill-[#7A8883] text-[7.5px] font-mono font-bold"
                      >
                        30°
                      </text>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={raio * 0.33}
                        fill="none"
                        stroke="#D2DDD6"
                        strokeDasharray="4 4"
                      />
                      <text
                        x={cx + 3}
                        y={cy - raio * 0.33 + 9}
                        className="fill-[#7A8883] text-[7.5px] font-mono font-bold"
                      >
                        60°
                      </text>
                      <line
                        x1={cx}
                        y1={cy - raio}
                        x2={cx}
                        y2={cy + raio}
                        stroke="#E5E7EB"
                      />
                      <line
                        x1={cx - raio}
                        y1={cy}
                        x2={cx + raio}
                        y2={cy}
                        stroke="#E5E7EB"
                      />
                      <text
                        x={cx}
                        y={cy - raio - 10}
                        textAnchor="middle"
                        className="fill-[#52605B] text-[11px] font-black"
                      >
                        N
                      </text>
                      <text
                        x={cx}
                        y={cy + raio + 17}
                        textAnchor="middle"
                        className="fill-[#52605B] text-[11px] font-black"
                      >
                        S
                      </text>
                      <text
                        x={cx + raio + 14}
                        y={cy + 4}
                        textAnchor="middle"
                        className="fill-[#52605B] text-[11px] font-black"
                      >
                        L
                      </text>
                      <text
                        x={cx - raio - 14}
                        y={cy + 4}
                        textAnchor="middle"
                        className="fill-[#52605B] text-[11px] font-black"
                      >
                        O
                      </text>

                      <path
                        d={gerarPathSetorFachadaAz(azReal, cx, cy, raio)}
                        fill="#4C9A74"
                        fillOpacity="0.14"
                        stroke="#3A7D5E"
                        strokeWidth="1.5"
                      />
                      <line
                        x1={pa.x}
                        y1={pa.y}
                        x2={pb.x}
                        y2={pb.y}
                        stroke="#3A7D5E"
                        strokeWidth="2.5"
                      />
                      <text
                        x={pRotulo.x}
                        y={pRotulo.y}
                        textAnchor="middle"
                        className="fill-[#255841] text-[9px] font-black"
                      >
                        {orient.sigla} · {Math.round(azReal)}°
                      </text>

                      {pathMascara && (
                        <path
                          d={pathMascara}
                          fill="#F43F5E"
                          fillOpacity="0.22"
                          stroke="#F43F5E"
                          strokeOpacity="0.55"
                          strokeWidth="1"
                        />
                      )}

                      {ordemDesenho.map((estacao) => {
                        const horarios = calculoSolarAtual[estacao];
                        if (!horarios) return null;
                        const cor = CORES_ESTACAO[estacao];
                        const equinocioSobreposto = estacao === "Outono";
                        const pontos = Object.entries(horarios).map(
                          ([hora, d]: [string, any]) => {
                            const r = elevacaoParaRaio(
                              Number(d.elevacao) || 0,
                              raio,
                            );
                            return {
                              hora,
                              estado: estadoDoPonto(d.status),
                              ...anguloParaXY(
                                cx,
                                cy,
                                r,
                                Number(d.azimute) || 0,
                              ),
                            };
                          },
                        );
                        const rp = equinocioSobreposto ? 2.2 : 3.8;
                        return (
                          <g key={estacao}>
                            <polyline
                              points={pontos
                                .map((p) => `${p.x},${p.y}`)
                                .join(" ")}
                              fill="none"
                              stroke={cor}
                              strokeWidth={equinocioSobreposto ? 1.5 : 2.5}
                              strokeDasharray={
                                equinocioSobreposto ? "5 4" : undefined
                              }
                            />
                            {pontos.map((p) =>
                              p.estado === "bloqueado" ? (
                                <circle
                                  key={p.hora}
                                  cx={p.x}
                                  cy={p.y}
                                  r={rp}
                                  fill="#FFFFFF"
                                  stroke={cor}
                                  strokeWidth="1.6"
                                />
                              ) : (
                                <circle
                                  key={p.hora}
                                  cx={p.x}
                                  cy={p.y}
                                  r={rp}
                                  fill={cor}
                                  fillOpacity={p.estado === "sol" ? 1 : 0.3}
                                />
                              ),
                            )}
                          </g>
                        );
                      })}

                      {calculoSolarAtual.Inverno &&
                        Object.entries(calculoSolarAtual.Inverno).map(
                          ([hora, d]: [string, any]) => {
                            const h = parseFloat(hora.replace("h", ""));
                            if (!Number.isInteger(h) || h % 2 !== 0) return null;
                            const r =
                              elevacaoParaRaio(Number(d.elevacao) || 0, raio) +
                              10;
                            const p = anguloParaXY(
                              cx,
                              cy,
                              r,
                              Number(d.azimute) || 0,
                            );
                            return (
                              <text
                                key={hora}
                                x={p.x}
                                y={p.y + 3}
                                textAnchor="middle"
                                className="fill-[#52605B] text-[8px] font-bold"
                              >
                                {h}h
                              </text>
                            );
                          },
                        )}
                    </svg>

                    <div className="space-y-1.5 pt-1 border-t border-[#EEF3F0]">
                      <div className="flex flex-wrap justify-center gap-3 text-[8.5px] font-bold uppercase tracking-wider text-[#52605B]">
                        {estacoes.map((estacao) => (
                          <span key={estacao} className="flex items-center gap-1">
                            <i
                              className="size-2 rounded-full"
                              style={{ backgroundColor: CORES_ESTACAO[estacao] }}
                            />
                            {ROTULO_ESTACAO[estacao]}
                          </span>
                        ))}
                      </div>
                      <div className="flex flex-wrap justify-center gap-3 text-[8px] text-[#7A8883]">
                        <span className="flex items-center gap-1">
                          <i className="size-2 rounded-full bg-amber-500" />
                          Sol direto
                        </span>
                        <span className="flex items-center gap-1">
                          <i className="size-2 rounded-full bg-white border border-amber-500" />
                          Bloqueado DSM
                        </span>
                        <span className="flex items-center gap-1">
                          <i className="size-2 rounded-full bg-amber-500/30" />
                          Atrás da fachada
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col justify-center gap-2.5">
                    <div className="bg-white rounded-xl border border-[#DCE4DF] border-t-2 border-t-[#255841] p-3">
                      <p className="text-[8.5px] font-black uppercase tracking-widest text-[#255841]">
                        {fonteSombreamentoResumo === "perfil_real_dsm"
                          ? "INSOLAÇÃO REAL MEDIDA (DSM)"
                          : "INSOLAÇÃO ESTIMADA"}
                      </p>
                      {percentualReal != null ? (
                        <>
                          <p className="text-2xl font-black font-mono text-[#255841] mt-1 leading-none tabular-nums">
                            {percentualReal}%
                          </p>
                          <p className="text-[10.5px] text-[#52605B] mt-1 leading-snug">
                            dos horários diurnos avaliados recebem sol direto na fachada.
                          </p>
                        </>
                      ) : (
                        <p className="text-xs text-[#52605B] mt-1">
                          Trajetória solar calculada para a fachada.
                        </p>
                      )}
                    </div>

                    <div className="bg-white rounded-xl border border-[#DCE4DF] p-3">
                      <p className="text-[8.5px] font-black uppercase tracking-widest text-[#52605B]">
                        COMO LER ESTE GRÁFICO
                      </p>
                      <p className="text-[11px] font-medium text-[#18221F] mt-1 leading-snug">
                        A faixa verde mostra o campo de visão da janela: do{" "}
                        <strong>{ini}</strong> ao <strong>{fim}</strong>.{" "}
                        {pathMascara
                          ? "A mancha rosa indica onde prédios ou árvores vizinhas tapam o céu."
                          : ""}
                      </p>
                    </div>

                    {obstrucaoPrincipal && (
                      <div className="bg-rose-50/90 rounded-xl border border-rose-200 border-l-4 border-l-rose-600 p-3">
                        <p className="text-[8.5px] font-black uppercase tracking-widest text-rose-800">
                          OBSTRUÇÃO PRINCIPAL ({obstrucaoPrincipal.direcao})
                        </p>
                        <p className="text-[11px] text-rose-950 mt-1 leading-snug">
                          Obstáculo localizado a{" "}
                          <strong>
                            {formatarNumero(
                              obstrucaoPrincipal.distanciaMetros,
                              0,
                            )}
                            m
                          </strong>
                          . Ângulo de obstrução:{" "}
                          <strong>
                            {formatarNumero(
                              obstrucaoPrincipal.anguloObstrucaoGraus,
                              1,
                            )}
                            °
                          </strong>
                          .
                          {obstrucaoPrincipal.alturaMetros != null && (
                            <>
                              {" "}Altura sobre o terreno:{" "}
                              <strong>
                                {formatarNumero(
                                  obstrucaoPrincipal.alturaMetros,
                                  1,
                                )}
                                m
                              </strong>
                              .
                            </>
                          )}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()
          ) : (
            <p className="text-sm text-[#52605B]">Dados solares indisponíveis.</p>
          )}

          <div className="mt-auto pt-3 grid grid-cols-4 gap-2">
            {["Verao", "Outono", "Inverno", "Primavera"].map((estacao) => {
              const ensolaradas = horasComSol(calculoSolarAtual?.[estacao]).length;
              return (
                <div
                  key={estacao}
                  className="bg-white border border-[#DCE4DF] rounded-lg p-2.5"
                >
                  <p className="text-[8px] font-black uppercase tracking-widest text-[#52605B]">
                    {ROTULO_ESTACAO[estacao]}
                  </p>
                  <p className="text-base font-black text-[#18221F] mt-0.5">
                    {ensolaradas}{" "}
                    <span className="text-[10px] font-semibold text-[#52605B]">
                      horários com sol
                    </span>
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <footer className="pt-2 border-t border-[#DCE4DF] flex items-center justify-between text-[8px] text-[#7A8883] shrink-0">
        <span>Geometria solar estereográfica e máscara de obstrução DSM</span>
        <span className="font-mono font-semibold">
          Vector-X · {new Date().toLocaleDateString("pt-BR")}
        </span>
      </footer>
    </div>
  );
}

export default function VectorZoneamento() {
  const { obraId } = Route.useSearch();
  const [form, setForm] = useState({
    cep: "",
    logradouro: "",
    numero: "",
    bairro: "",
    cidade: "",
    uf: "",
    andar: "",
    modalidade: "obra_nova" as "obra_nova" | "reforma",
    finalidadeAnalise: "imovel_existente" as "imovel_existente" | "projeto",
    tipoImovel: "",
    fachada: "" as string,
    nomeProjeto: "",
    espessuraMaterial: "15",
    lat: null as number | null,
    lng: null as number | null,
    placeId: "",
  });
  const [paredesDetectadas, setParedesDetectadas] = useState<ParedeDetectada[]>(
    [],
  );
  const [buscandoParedes, setBuscandoParedes] = useState(false);
  const [paredeSelecionadaAz, setParedeSelecionadaAz] = useState<number | null>(
    null,
  );
  const [vista3DLaudo, setVista3DLaudo] = useState<CapturaSimulador3D | null>(
    null,
  );
  const [modoMapaEntorno, setModoMapaEntorno] = useState<"rgb" | "fluxo">(
    "rgb",
  );

  useEffect(() => {
    if (form.lat === null || form.lng === null) {
      setParedesDetectadas([]);
      setParedeSelecionadaAz(null);
      setBuscandoParedes(false);
      return;
    }

    let cancelado = false;
    setBuscandoParedes(true);
    setParedeSelecionadaAz(null);

    fetch(`${HORIZONTE_API_URL}/paredes`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": HORIZONTE_API_KEY,
      },
      body: JSON.stringify({ lat: form.lat, lng: form.lng }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelado) return;
        if (data?.disponivel && Array.isArray(data.paredes)) {
          setParedesDetectadas(data.paredes);
        } else {
          setParedesDetectadas([]);
        }
      })
      .catch(() => {
        if (!cancelado) setParedesDetectadas([]);
      })
      .finally(() => {
        if (!cancelado) setBuscandoParedes(false);
      });

    return () => {
      cancelado = true;
    };
  }, [form.lat, form.lng]);

  const router = useRouter();

  const voltar = () => {
    if (window.history.length > 1) router.history.back();
    else router.navigate({ to: "/" });
  };

  const [loading, setLoading] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [localConfirmado, setLocalConfirmado] = useState(false);
  const [erroLocalizacao, setErroLocalizacao] = useState("");
  const [formAberto, setFormAberto] = useState(false);
  const [dadosBioclimaticos, setDadosBioclimaticos] = useState<any>(null);
  const [abaAtiva, setAbaAtiva] = useState<"completo" | "simulador">("completo");

  const relatorioRef = useRef<HTMLDivElement>(null);
  const simuladorSectionRef = useRef<HTMLElement>(null);

  const irParaSecao = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  async function fetchCEP(cep: string) {
    const cleanCEP = cep.replace(/\D/g, "");
    if (cleanCEP.length !== 8) return;
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cleanCEP}/json/`);
      const data = await res.json();
      if (data.erro) {
        toast.error("CEP não encontrado.");
        return;
      }
      setForm((prev) => ({
        ...prev,
        logradouro: data.logradouro || prev.logradouro,
        bairro: data.bairro || prev.bairro,
        cidade: data.localidade || prev.cidade,
        uf: data.uf || prev.uf,
        lat: null,
        lng: null,
        placeId: "",
      }));
      setLocalConfirmado(false);
      setErroLocalizacao("");
      toast.success("Endereço preenchido!");
    } catch {
      toast.error("Erro ao buscar CEP.");
    }
  }

  const handleCEPChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = e.target.value.replace(/\D/g, "");
    if (val.length > 5) val = val.replace(/^(\d{5})(\d)/, "$1-$2");
    setForm({ ...form, cep: val });
    if (val.replace("-", "").length === 8) fetchCEP(val);
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (
      !form.logradouro ||
      !form.cidade ||
      !form.uf ||
      !form.fachada ||
      !form.nomeProjeto
    ) {
      toast.error(
        "Preencha os campos obrigatórios (Rua, Cidade, UF, Fachada e Projeto)",
      );
      return;
    }
    if (
      !localConfirmado ||
      typeof form.lat !== "number" ||
      typeof form.lng !== "number"
    ) {
      toast.error(
        "Marque o prédio no mapa e confirme o local antes de continuar.",
      );
      return;
    }
    setConfirmando(true);
  }

  async function executarAnalise() {
    if (
      !localConfirmado ||
      typeof form.lat !== "number" ||
      typeof form.lng !== "number"
    ) {
      setConfirmando(false);
      toast.error(
        "Marque o prédio no mapa e confirme o local antes de continuar.",
      );
      return;
    }
    setConfirmando(false);
    setFormAberto(false);
    const analiseId = obraId || crypto.randomUUID();
    setLoading(true);
    const enderecoCompleto = `${form.logradouro}, ${form.numero}${
      form.bairro ? " - " + form.bairro : ""
    }, ${form.cidade} - ${form.uf}, Brasil`;

    const payload = {
      obraId: analiseId,
      nome: form.nomeProjeto,
      endereco: enderecoCompleto,
      enderecoCompleto: enderecoCompleto,
      rua: form.logradouro,
      bairro: form.bairro,
      cidade: form.cidade,
      estado: form.uf,
      pais: "Brasil",
      modalidade:
        form.finalidadeAnalise === "imovel_existente"
          ? "reforma"
          : form.modalidade,
      finalidadeAnalise: form.finalidadeAnalise,
      tipoImovel: form.tipoImovel,
      fachada: form.fachada,
      ...(paredeSelecionadaAz !== null
        ? { azimuteFachada: paredeSelecionadaAz }
        : {}),
      andar: form.andar ? Number(form.andar) : 0,
      espessuraMaterial: form.espessuraMaterial
        ? Number(form.espessuraMaterial)
        : 15,
      lat: Number(form.lat.toFixed(7)),
      lng: Number(form.lng.toFixed(7)),
      ...(form.placeId ? { placeId: form.placeId } : {}),
    };
    try {
      const res = await fetch(N8N_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Falha de comunicação com o webhook n8n");

      const data = await res.json();
      const respostaBackend = Array.isArray(data)
        ? data[0]
        : data?.data || data?.body || data;
      if (
        respostaBackend?.disponivel === false &&
        respostaBackend?.status === "fachada_nao_localizada"
      ) {
        const mensagem =
          respostaBackend.mensagem ||
          "Não foi possível localizar a fachada nesse ponto. Reposicione o pino e tente novamente.";
        setErroLocalizacao(mensagem);
        setLocalConfirmado(false);
        setFormAberto(true);
        toast.error(mensagem);
        return;
      }
      const analiseNormalizada = normalizarAnalise(data);

      setDadosBioclimaticos(analiseNormalizada);
      await persistirAnaliseVectorX(analiseId, analiseNormalizada);
      toast.success("Mapeamento concluído!");
    } catch (err) {
      console.error("Erro ao processar IA:", err);
      toast.error("Falha ao processar dados com o motor de IA.");
    } finally {
      setLoading(false);
    }
  }

  const fachadaAtual =
    dadosBioclimaticos?.fachada?.replace(/"/g, "") || form.fachada;
  const sombreamentoReal = dadosBioclimaticos?.sombreamento_real;
  const potencialFotovoltaicoBruto = dadosBioclimaticos?.potencial_fotovoltaico;
  const potencialFotovoltaico = normalizarPotencialFotovoltaico(
    potencialFotovoltaicoBruto &&
      typeof potencialFotovoltaicoBruto === "object"
      ? (potencialFotovoltaicoBruto as Record<
          string,
          number | string | undefined
        >)
      : null,
  );

  const extrairMm = (texto?: unknown): number | null => {
    if (typeof texto === "number")
      return Number.isFinite(texto) && texto > 0 ? texto : null;
    const str = String(texto ?? "").trim();
    if (!str) return null;
    const m = str.match(/(\d[\d.,]*)\s*mm/i) ?? str.match(/^(\d[\d.,]*)$/);
    if (!m) return null;
    let token = m[1];
    if (token.includes(".") && token.includes(",")) {
      token =
        token.lastIndexOf(",") > token.lastIndexOf(".")
          ? token.replace(/\./g, "").replace(",", ".")
          : token.replace(/,/g, "");
    } else if (token.includes(",")) {
      token = token.replace(",", ".");
    } else if (/^\d{1,3}(\.\d{3})+$/.test(token)) {
      token = token.replace(/\./g, "");
    }
    const n = Number(token);
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  const chuvaMilimetros =
    extrairMm(dadosBioclimaticos?.potencial_hidrico?.precipitacao_mm) ??
    extrairMm(dadosBioclimaticos?.potencial_hidrico?.precipitacao_anual_mm) ??
    extrairMm(dadosBioclimaticos?.potencial_hidrico?.indice_chuvas) ??
    extrairMm(dadosBioclimaticos?.clima?.precipitacao_mm) ??
    extrairMm(dadosBioclimaticos?.clima?.indice_chuvas);

  const areaTelhado = obterAreaTelhadoComOrigem(
    dadosBioclimaticos?.potencial_hidrico &&
      typeof dadosBioclimaticos.potencial_hidrico === "object"
      ? (dadosBioclimaticos.potencial_hidrico as Record<string, unknown>)
      : null,
    potencialFotovoltaicoBruto &&
      typeof potencialFotovoltaicoBruto === "object"
      ? (potencialFotovoltaicoBruto as Record<string, unknown>)
      : null,
    sombreamentoReal && typeof sombreamentoReal === "object"
      ? (sombreamentoReal as Record<string, unknown>)
      : null,
  );

  const perfilHorizonteReal =
    dadosBioclimaticos?.horizontePerfil ??
    sombreamentoReal?.perfil_horizonte ??
    sombreamentoReal?.perfil ??
    [];

  const economiaAgua = calcularEconomiaAgua(
    chuvaMilimetros,
    areaTelhado.areaM2,
  );
  const economiaSolar = potencialFotovoltaico
    ? calcularEconomiaSolar(potencialFotovoltaico.geracaoAnualMaximaKwh)
    : null;

  const exportarPDF = async () => {
    if (abaAtiva === "simulador") {
      setAbaAtiva("completo");
      await new Promise((r) => setTimeout(r, 150));
    }
    gerarPDFPaginado(
      relatorioRef,
      `Laudo_Bioclimatico_${(form.nomeProjeto || "VectorX").replace(
        /\s+/g,
        "_",
      )}`,
    );
  };

  const percentualReal = dadosBioclimaticos?.resumo?.percentualIluminacao;
  const fonteSombreamentoResumo =
    dadosBioclimaticos?.resumo?.fonteSombreamento;
  const calculoSolarAtual =
    dadosBioclimaticos?.classificacao || dadosBioclimaticos?.calculo_solar;

  const leituraSolar = useMemo(
    () => resumirExposicaoSolar(calculoSolarAtual, perfilHorizonteReal),
    [calculoSolarAtual, perfilHorizonteReal],
  );

  const azimuteFachadaAtual = useMemo(() => {
    const real = Number(
      sombreamentoReal?.azimute_fachada_usado ??
        sombreamentoReal?.azimuteFachadaUsado,
    );
    if (Number.isFinite(real)) return real;
    const chave = String(fachadaAtual || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    return AZIMUTE_POR_FACHADA[chave] ?? null;
  }, [
    fachadaAtual,
    sombreamentoReal?.azimute_fachada_usado,
    sombreamentoReal?.azimuteFachadaUsado,
  ]);

  const bloqueios = useMemo(
    () => calcularBloqueios(calculoSolarAtual, perfilHorizonteReal),
    [calculoSolarAtual, perfilHorizonteReal],
  );

  const azimutesBloqueantes = useMemo(() => [...bloqueios.keys()], [bloqueios]);

  const setoresEntorno = useMemo(
    () =>
      resumirEntornoPorSetor(
        perfilHorizonteReal,
        azimuteFachadaAtual,
        calculoSolarAtual,
        bloqueios,
      ),
    [perfilHorizonteReal, azimuteFachadaAtual, calculoSolarAtual, bloqueios],
  );

  const pontoPrincipal = useMemo(
    () =>
      escolherObstaculoPrincipal(
        perfilHorizonteReal,
        azimuteFachadaAtual,
        calculoSolarAtual,
      ),
    [perfilHorizonteReal, azimuteFachadaAtual, calculoSolarAtual],
  );

  const direcaoPrincipal = useMemo(() => {
    if (!pontoPrincipal) return undefined;
    return setoresEntorno.find((s) => s.pico?.azimute === pontoPrincipal.azimute)
      ?.direcao;
  }, [setoresEntorno, pontoPrincipal]);

  const obstrucaoPrincipal = useMemo(() => {
    const p = pontoPrincipal;
    if (!p || !direcaoPrincipal) return null;
    return {
      azimute: p.azimute,
      direcao: direcaoPrincipal,
      anguloObstrucaoGraus: p.anguloObstrucaoGraus,
      distanciaMetros: p.distanciaObstaculoMetros,
      alturaMetros: p.alturaObstaculoAcimaDoSoloMetros ?? null,
      mascara: p.ponto?.mascara ?? null,
    };
  }, [pontoPrincipal, direcaoPrincipal]);

  useEffect(() => {
    if (!formAberto) return;
    const onKey = (e: KeyboardEvent) =>
      e.key === "Escape" && setFormAberto(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [formAberto]);

  const temPaginaEntorno = leituraSolar.pontosComDado > 0;
  const totalPaginas =
    4 + (temPaginaEntorno ? 1 : 0) + (vista3DLaudo ? 1 : 0);
  const numPagina3D = totalPaginas;
  const imageryDateResumo =
    sombreamentoReal?.imageryDate ??
    dadosBioclimaticos?.horizonteImageryDate ??
    (sombreamentoReal?.mapa?.imagemAno
      ? { year: sombreamentoReal.mapa.imagemAno }
      : null);
  const coberturaMascaraResumo =
    sombreamentoReal?.identificacaoPredio?.coberturaMascara ?? null;
  const cotaBaseResumo = sombreamentoReal?.cotaBaseMetros ?? null;
  const fluxoSolarReal =
    sombreamentoReal?.fluxoSolar ??
    sombreamentoReal?.mapa?.fluxoSolar ??
    dadosBioclimaticos?.horizonteFluxoSolar ??
    dadosBioclimaticos?.horizonteMapa?.fluxoSolar ??
    null;
  const mapaEntornoAtual =
    sombreamentoReal?.mapa ?? dadosBioclimaticos?.horizonteMapa ?? null;
  const temMapaFluxoSolar = Boolean(
    typeof mapaEntornoAtual?.imagemFluxoSolar === "string" &&
      mapaEntornoAtual.imagemFluxoSolar.startsWith("data:image"),
  );
  const raioEntornoMetros = Number(sombreamentoReal?.mapa?.raioMetros ?? 60);
  const rotuloRaioEntorno =
    Number.isFinite(raioEntornoMetros) && raioEntornoMetros > 0
      ? `raio de ${formatarNumero(raioEntornoMetros, 0)} m`
      : "raio não informado";

  return (
    <div className="min-h-screen bg-canvas text-ink-soft font-sans selection:bg-brand-soft selection:text-ink flex flex-col md:flex-row relative">
      <Toaster theme="light" position="top-center" />

      {loading && !dadosBioclimaticos && (
        <div className="fixed inset-0 z-[100] bg-canvas/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-3xl">
            <AnaliseLoadingState />
          </div>
        </div>
      )}

      {confirmando && (
        <div className="fixed inset-0 z-[70] bg-ink/40 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="bg-surface border border-line rounded-3xl p-8 max-w-md w-full shadow-[0_24px_80px_rgba(46,53,50,0.18)]">
            <h3 className="text-sm font-semibold text-ink mb-4">
              Confirme os dados desta análise
            </h3>
            <p className="text-sm text-ink mb-1">
              {form.logradouro}
              {form.numero ? `, ${form.numero}` : ""}
              {form.bairro ? ` - ${form.bairro}` : ""}
            </p>
            <p className="text-sm text-ink mb-4">
              {form.cidade} - {form.uf}
            </p>
            <p className="text-xs text-ink-soft mb-6">
              Finalidade:{" "}
              <strong className="text-ink">
                {form.finalidadeAnalise === "imovel_existente"
                  ? "Avaliar imóvel existente"
                  : "Projeto ou obra"}
              </strong>
              {form.tipoImovel && (
                <>
                  {" "}
                  · <strong className="text-ink">{form.tipoImovel}</strong>
                </>
              )}
              <br />
              Fachada: <strong className="text-ink">{form.fachada}</strong>
            </p>
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={() => setConfirmando(false)}
                className="flex-1 rounded-full border-line text-ink-soft hover:bg-surface-soft"
              >
                Voltar e corrigir
              </Button>
              <Button
                onClick={executarAnalise}
                className="flex-1 rounded-full bg-brand-strong hover:bg-brand text-white font-semibold"
              >
                Confirmar e gerar leitura
              </Button>
            </div>
          </div>
        </div>
      )}

      {formAberto && (
        <div
          className="fixed inset-0 z-[60] bg-ink/30 backdrop-blur-sm animate-in fade-in duration-300"
          onClick={() => setFormAberto(false)}
        />
      )}

      <aside
        aria-hidden={!formAberto}
        className={`fixed inset-y-0 left-0 z-[65] w-full sm:w-[560px] xl:w-[640px] bg-surface border-r border-line flex flex-col shadow-[8px_0_32px_rgba(46,53,50,0.08)] transition-[transform,opacity,visibility] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          formAberto
            ? "translate-x-0 scale-100 opacity-100 visible"
            : "-translate-x-full scale-[0.98] opacity-0 invisible"
        }`}
      >
        <div className="relative overflow-hidden p-6 pb-5 border-b border-line bg-brand-soft/50">
          <button
            onClick={() => setFormAberto(false)}
            className="flex items-center gap-1.5 text-xs font-medium text-ink-soft hover:text-brand-strong transition-colors mb-4"
          >
            <X className="size-3.5" /> Fechar
          </button>
          <div className="flex items-center gap-3 mb-5">
            <div className="size-8 rounded-xl bg-brand-soft border border-line flex items-center justify-center">
              <Cpu className="size-4 text-brand-strong" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tighter text-ink">
                VECTOR<span className="text-brand">-X</span>
              </h1>
              <p className="text-xs font-medium text-brand-strong">
                Inteligência Bioclimática
              </p>
            </div>
          </div>
          {!dadosBioclimaticos && (
            <>
              <p className="text-xs font-medium text-brand-strong mb-2">
                Leitura solar do endereço
              </p>
              <h2 className="text-2xl font-semibold leading-tight text-ink">
                Descubra como o sol chega a este imóvel.
              </h2>
            </>
          )}
        </div>

        {!dadosBioclimaticos ? (
          <form
            onSubmit={submit}
            className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 custom-scrollbar"
          >
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-ink-soft">
                  O que você quer avaliar?
                </Label>
                <Select
                  value={form.finalidadeAnalise}
                  onValueChange={(v: "imovel_existente" | "projeto") =>
                    setForm({ ...form, finalidadeAnalise: v })
                  }
                >
                  <SelectTrigger className="h-11 rounded-xl border border-brand/30 bg-brand-soft/60 text-ink font-medium">
                    <SelectValue placeholder="Escolha o objetivo" />
                  </SelectTrigger>
                  <SelectContent className="z-[80] rounded-xl bg-surface border-line text-ink">
                    <SelectItem value="imovel_existente">
                      Imóvel existente: moradia ou compra
                    </SelectItem>
                    <SelectItem value="projeto">
                      Projeto, obra nova ou reforma
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-ink-soft">
                    Tipo de imóvel
                  </Label>
                  <Select
                    value={form.tipoImovel}
                    onValueChange={(v) => setForm({ ...form, tipoImovel: v })}
                  >
                    <SelectTrigger className="h-11 rounded-xl border border-line bg-surface-soft text-ink">
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent className="z-[80] rounded-xl bg-surface border-line text-ink">
                      <SelectItem value="Apartamento">Apartamento</SelectItem>
                      <SelectItem value="Casa">Casa</SelectItem>
                      <SelectItem value="Outro imóvel">Outro imóvel</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium text-ink-soft">
                    Nome para identificar
                  </Label>
                  <Input
                    value={form.nomeProjeto}
                    onChange={(e) =>
                      setForm({ ...form, nomeProjeto: e.target.value })
                    }
                    className="h-11 rounded-xl border-line bg-surface-soft text-ink"
                    placeholder="Ex: Apartamento Passo da Areia"
                  />
                </div>
              </div>

              <div className="border-t border-line pt-4 space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_100px]">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-ink-soft">
                      CEP
                    </Label>
                    <Input
                      value={form.cep}
                      onChange={handleCEPChange}
                      placeholder="00000-000"
                      maxLength={9}
                      className="h-11 rounded-xl border-line bg-surface-soft text-ink"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-ink-soft">
                      Número
                    </Label>
                    <Input
                      value={form.numero}
                      onChange={(e) =>
                        setForm({ ...form, numero: e.target.value })
                      }
                      placeholder="123"
                      className="h-11 rounded-xl border-line bg-surface-soft text-ink"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-ink-soft">
                      Andar
                    </Label>
                    <Input
                      value={form.andar}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          andar: e.target.value.replace(/\D/g, ""),
                        })
                      }
                      placeholder="0"
                      className="h-11 rounded-xl border-line bg-surface-soft text-ink"
                    />
                  </div>
                </div>

                <SeletorLocalizacao
                  apiKey={GOOGLE_MAPS_API_KEY}
                  logradouro={form.logradouro}
                  numero={form.numero}
                  cidade={form.cidade}
                  uf={form.uf}
                  ponto={
                    form.lat !== null && form.lng !== null
                      ? { lat: form.lat, lng: form.lng }
                      : null
                  }
                  onEnderecoChange={(logradouro) => {
                    setForm((prev) => ({
                      ...prev,
                      logradouro,
                      lat: null,
                      lng: null,
                      placeId: "",
                    }));
                    setLocalConfirmado(false);
                    setErroLocalizacao("");
                  }}
                  onPontoChange={(ponto) => {
                    setForm((prev) => ({
                      ...prev,
                      lat: ponto.lat,
                      lng: ponto.lng,
                      placeId: "",
                    }));
                    setLocalConfirmado(false);
                    setErroLocalizacao("");
                  }}
                  onLocalSelecionado={(local) => {
                    const encontrarComponente = (tipo: string) =>
                      local.componentes.find((c: any) =>
                        c.types.includes(tipo),
                      );
                    const rua = encontrarComponente("route")?.long_name;
                    const numero =
                      encontrarComponente("street_number")?.long_name;
                    const bairro =
                      encontrarComponente("neighborhood")?.long_name ||
                      encontrarComponente("sublocality_level_1")?.long_name ||
                      encontrarComponente("sublocality")?.long_name;
                    const cidade =
                      encontrarComponente("locality")?.long_name ||
                      encontrarComponente("administrative_area_level_2")
                        ?.long_name;
                    const estado = encontrarComponente(
                      "administrative_area_level_1",
                    )?.short_name;
                    const cep = encontrarComponente("postal_code")?.long_name;
                    setForm((prev) => ({
                      ...prev,
                      logradouro: rua || local.endereco || prev.logradouro,
                      numero: numero || prev.numero,
                      bairro: bairro || prev.bairro,
                      cidade: cidade || prev.cidade,
                      uf: estado || prev.uf,
                      cep: cep || prev.cep,
                      lat: Number(local.ponto.lat.toFixed(7)),
                      lng: Number(local.ponto.lng.toFixed(7)),
                      placeId: local.placeId,
                    }));
                    setLocalConfirmado(false);
                    setErroLocalizacao("");
                  }}
                />

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-soft p-3">
                  <p className="min-w-0 flex-1 text-xs text-ink-soft">
                    {form.lat !== null && form.lng !== null
                      ? `Pino: ${form.lat.toFixed(6)}, ${form.lng.toFixed(6)}${
                          localConfirmado
                            ? " · local confirmado"
                            : " · confirme para continuar"
                        }`
                      : "Escolha um resultado ou clique no mapa para marcar o prédio."}
                  </p>
                  <Button
                    type="button"
                    onClick={() => {
                      setLocalConfirmado(true);
                      setErroLocalizacao("");
                    }}
                    disabled={form.lat === null || form.lng === null}
                    className="shrink-0 rounded-full bg-brand-strong text-white hover:bg-brand disabled:opacity-40"
                  >
                    Confirmar local
                  </Button>
                </div>

                {erroLocalizacao && (
                  <p className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800">
                    {erroLocalizacao}
                  </p>
                )}

                <div className="grid grid-cols-[1fr_60px] gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-ink-soft">
                      Cidade
                    </Label>
                    <Input
                      value={form.cidade}
                      onChange={(e) =>
                        setForm({ ...form, cidade: e.target.value })
                      }
                      className="h-11 rounded-xl border-line bg-surface-soft text-ink"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium text-ink-soft">
                      UF
                    </Label>
                    <Input
                      value={form.uf}
                      onChange={(e) =>
                        setForm({ ...form, uf: e.target.value.toUpperCase() })
                      }
                      maxLength={2}
                      className="h-11 rounded-xl border-line bg-surface-soft text-center text-ink"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <Label className="text-xs font-medium text-ink-soft flex items-center gap-1.5">
                  <Compass className="size-3" /> Qual fachada ou orientação quer
                  analisar?
                </Label>

                {buscandoParedes && (
                  <p className="rounded-xl border border-line bg-surface-soft px-3 py-2 text-[11px] text-ink-soft animate-pulse">
                    Detectando as fachadas reais do telhado pelo satélite...
                  </p>
                )}

                {!buscandoParedes && paredesDetectadas.length > 0 && (
                  <div className="rounded-xl border border-brand/25 bg-brand-soft/40 p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-brand-strong">
                        Fachadas detectadas neste imóvel (clique para escolher)
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {paredesDetectadas.map((p, idx) => {
                        const cardinal = azimuteParaFachadaCardinal(p.azimute);
                        const selecionada =
                          paredeSelecionadaAz === p.azimute;
                        return (
                          <button
                            key={`${p.azimute}-${idx}`}
                            type="button"
                            onClick={() => {
                              setParedeSelecionadaAz(p.azimute);
                              setForm((prev) => ({
                                ...prev,
                                fachada: cardinal,
                              }));
                            }}
                            aria-pressed={selecionada}
                            className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                              selecionada
                                ? "border-brand-strong bg-brand-strong text-white shadow-xs"
                                : "border-line bg-surface text-ink hover:border-brand/50"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold">
                                {cardinal} ({p.rotulo})
                              </span>
                              <span
                                className={`font-mono text-[10px] font-semibold ${
                                  selecionada
                                    ? "text-white/90"
                                    : "text-brand-strong"
                                }`}
                              >
                                {p.azimute}°
                              </span>
                            </div>
                            <span
                              className={`mt-0.5 block font-mono text-[10px] ${
                                selecionada
                                  ? "text-white/80"
                                  : "text-ink-soft"
                              }`}
                            >
                              Parede ~
                              {p.comprimentoMetros
                                .toFixed(1)
                                .replace(".", ",")}{" "}
                              m
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <Select
                  value={form.fachada}
                  onValueChange={(v) => {
                    setParedeSelecionadaAz(null);
                    setForm({ ...form, fachada: v });
                  }}
                >
                  <SelectTrigger className="h-11 rounded-xl border border-brand/30 bg-brand-soft/60 text-ink font-medium">
                    <SelectValue placeholder="Ou selecione a orientação manualmente..." />
                  </SelectTrigger>
                  <SelectContent className="z-[80] rounded-xl bg-surface border-line text-ink">
                    <SelectItem value="Norte">
                      Norte (Maior Insolação)
                    </SelectItem>
                    <SelectItem value="Sul">Sul (Menor Insolação)</SelectItem>
                    <SelectItem value="Leste">Leste (Sol da Manhã)</SelectItem>
                    <SelectItem value="Oeste">Oeste (Sol da Tarde)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </form>
        ) : (
          <div className="flex-1 p-6 space-y-5 overflow-y-auto">
            <div className="flex items-center gap-2 text-xs font-medium text-ink-soft">
              <ShieldCheck className="size-3.5" /> Parâmetros bloqueados
            </div>
            <div className="space-y-2 text-sm text-ink-soft bg-surface-soft border border-line p-4 rounded-2xl">
              <p className="font-semibold text-ink">{form.nomeProjeto}</p>
              <p>
                {form.logradouro}
                {form.numero ? `, ${form.numero}` : ""}
              </p>
              <p>
                {form.cidade} - {form.uf}
              </p>
              <p className="text-brand-strong font-semibold text-xs pt-2 border-t border-line mt-2">
                Fachada: {fachadaAtual}
              </p>
            </div>
            <Button
              variant="outline"
              onClick={() => {
                setDadosBioclimaticos(null);
                setForm({
                  cep: "",
                  logradouro: "",
                  numero: "",
                  bairro: "",
                  cidade: "",
                  uf: "",
                  andar: "",
                  modalidade: "obra_nova",
                  finalidadeAnalise: "imovel_existente",
                  tipoImovel: "",
                  fachada: "",
                  nomeProjeto: "",
                  espessuraMaterial: "15",
                  lat: null,
                  lng: null,
                  placeId: "",
                });
                router.navigate({
                  to: "/wellness-analise-solar",
                  search: { obraId: undefined },
                });
              }}
              className="w-full mt-4 rounded-full border-line bg-surface text-brand-strong hover:bg-brand-soft"
            >
              Iniciar nova análise
            </Button>
          </div>
        )}

        {!dadosBioclimaticos && (
          <div className="p-6 border-t border-line bg-surface">
            <Button
              onClick={submit}
              disabled={loading}
              className="w-full h-12 rounded-full bg-brand-strong text-white font-semibold hover:bg-brand"
            >
              GERAR LEITURA SOLAR
            </Button>
          </div>
        )}
      </aside>

      <main className="flex-1 w-full min-w-0 min-h-screen bg-canvas p-4 md:p-8 custom-scrollbar">
        <div className="mx-auto mb-6 flex w-full max-w-[1440px] items-center justify-between">
          <button
            onClick={voltar}
            className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-ink-soft hover:text-brand-strong transition-colors"
          >
            <ArrowLeft className="size-3.5" /> Voltar
          </button>

          {dadosBioclimaticos && (
            <Button
              onClick={() => setFormAberto(true)}
              variant="outline"
              className="h-9 rounded-full border-line bg-surface text-brand-strong hover:bg-brand-soft text-xs font-bold uppercase tracking-wider"
            >
              <ShieldCheck className="size-3.5 mr-2" /> Parâmetros da análise
            </Button>
          )}
        </div>

        {!dadosBioclimaticos && !loading && (
          <div className="mx-auto grid w-full max-w-[1440px] items-center gap-4 sm:gap-6 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] xl:gap-8">
            <div className="order-2 py-4 xl:order-1 xl:py-8">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-soft text-xs font-medium text-brand-strong mb-4">
                <Sparkles className="size-3" /> Motor de Engenharia
                Bioclimática
              </div>
              <h1 className="max-w-5xl text-3xl md:text-5xl font-semibold text-ink tracking-tight mb-4">
                Incidência Solar <br />
                <span className="text-brand">
                  Descubra como o sol chega ao imóvel.
                </span>
              </h1>
              <p className="text-ink-soft max-w-2xl text-sm md:text-base leading-relaxed">
                Avalie uma casa ou apartamento existente, confira um endereço
                antes de comprar ou use os dados para planejar uma obra.
              </p>
              <Button
                onClick={() => setFormAberto(true)}
                className="mt-6 h-12 px-6 bg-brand-strong text-white rounded-full hover:bg-brand font-semibold"
              >
                <Target className="size-4 mr-2" /> Analisar um endereço
              </Button>
            </div>
            <div className="order-1 min-w-0 xl:order-2 [&>section]:mx-0 [&>section]:my-0 [&>section]:max-w-none">
              <SolarAnalysisDemo
                onStartAnalysis={() => setFormAberto(true)}
              />
            </div>
          </div>
        )}

        {dadosBioclimaticos && !loading && (
          <div className="max-w-[850px] mx-auto space-y-6 pb-20">
            {/* Barra de Navegação Rápida + Exportar PDF */}
            <div className="sticky top-3 z-30 bg-white/95 backdrop-blur-md border border-[#DCE4DF] rounded-2xl p-3 shadow-sm space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 bg-[#F7FAF8] p-1 rounded-xl border border-[#DCE4DF]">
                  <button
                    type="button"
                    onClick={() => setAbaAtiva("completo")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      abaAtiva === "completo"
                        ? "bg-[#255841] text-white"
                        : "text-[#52605B] hover:text-[#18221F]"
                    }`}
                  >
                    Laudo Completo + Simulador 3D
                  </button>
                  <button
                    type="button"
                    onClick={() => setAbaAtiva("simulador")}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      abaAtiva === "simulador"
                        ? "bg-[#255841] text-white"
                        : "text-[#52605B] hover:text-[#18221F]"
                    }`}
                  >
                    Modo Apresentação (Só Simulador 3D)
                  </button>
                </div>

                <Button
                  onClick={exportarPDF}
                  className="bg-[#255841] hover:bg-[#1D4633] text-white rounded-full h-9 text-xs font-bold uppercase tracking-wider"
                >
                  <Download className="size-3.5 mr-2" /> Baixar Laudo PDF (A4)
                </Button>
              </div>

              {abaAtiva === "completo" && (
                <div className="flex items-center gap-1.5 overflow-x-auto pt-1.5 border-t border-[#DCE4DF] text-[11px]">
                  <span className="text-[10px] font-mono uppercase text-[#7A8883] mr-1 shrink-0">
                    Atalhos:
                  </span>
                  {[
                    { id: "pdf-page-1", label: "01. Capa" },
                    { id: "pdf-page-2", label: "02. Clima & Zona" },
                    { id: "pdf-page-3", label: "03. Carta Solar" },
                    { id: "pdf-page-4", label: "04. Cômodos & Materiais" },
                    ...(temPaginaEntorno
                      ? [{ id: "pdf-page-5", label: "05. Entorno" }]
                      : []),
                    ...(vista3DLaudo
                      ? [
                          {
                            id: "pdf-page-3d",
                            label: `0${numPagina3D}. Vista 3D`,
                          },
                        ]
                      : []),
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => irParaSecao(p.id)}
                      className="px-2.5 py-1 rounded-md bg-[#F7FAF8] hover:bg-[#EBF3EE] text-[#18221F] font-semibold border border-[#DCE4DF] shrink-0"
                    >
                      {p.label}
                    </button>
                  ))}
                  {temPaginaEntorno && temMapaFluxoSolar && (
                    <div className="inline-flex items-center rounded-md border border-[#DCE4DF] bg-[#F7FAF8] p-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setModoMapaEntorno("rgb")}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                          modoMapaEntorno === "rgb"
                            ? "bg-[#255841] text-white"
                            : "text-[#52605B] hover:text-[#18221F]"
                        }`}
                        title="Exibir foto aérea RGB na Página 05"
                      >
                        Satélite
                      </button>
                      <button
                        type="button"
                        onClick={() => setModoMapaEntorno("fluxo")}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                          modoMapaEntorno === "fluxo"
                            ? "bg-orange-600 text-white"
                            : "text-[#52605B] hover:text-[#18221F]"
                        }`}
                        title="Exibir Mapa de Fluxo Solar Anual na Página 05 (também sai no PDF)"
                      >
                        Fluxo Solar
                      </button>
                    </div>
                  )}
                  {vista3DLaudo && (
                    <button
                      type="button"
                      onClick={() => setVista3DLaudo(null)}
                      className="px-2 py-1 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-800 font-semibold border border-rose-200 shrink-0"
                      title="Remover página da Vista 3D do laudo"
                    >
                      × Remover 3D
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      simuladorSectionRef.current?.scrollIntoView({
                        behavior: "smooth",
                      })
                    }
                    className="ml-auto px-3 py-1 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold border border-amber-300 shrink-0"
                  >
                    ★ Ir para Simulador 3D ↓
                  </button>
                </div>
              )}
            </div>

            {abaAtiva === "completo" && (
              <div
                ref={relatorioRef}
                className="bg-[#E5ECE7] border border-[#D4DFD7] flex flex-col gap-8 p-4 sm:p-6 rounded-2xl shadow-inner"
              >
                {/* PÁGINA 1: CAPA */}
                <CapaLaudo
                  nomeProjeto={form.nomeProjeto || "Projeto Bioclimático"}
                  endereco={
                    dadosBioclimaticos.endereco ||
                    `${form.logradouro}${
                      form.numero ? ", " + form.numero : ""
                    }${form.bairro ? " - " + form.bairro : ""}, ${
                      form.cidade
                    } - ${form.uf}`
                  }
                  fachada={fachadaAtual}
                  zona={dadosBioclimaticos.zona}
                  subzona={dadosBioclimaticos.subzona}
                  nota={dadosBioclimaticos.score_bioclimatico?.nota}
                  resumoScore={dadosBioclimaticos.score_bioclimatico?.resumo}
                  fonteSolar={
                    fonteSombreamentoResumo === "perfil_real_dsm"
                      ? "Trajetória + DSM"
                      : "Trajetória calculada"
                  }
                  clima={{
                    tempMedia: dadosBioclimaticos.temp_media,
                    tempMin: dadosBioclimaticos.temp_bulbo_seco_min,
                    tempMax: dadosBioclimaticos.temp_bulbo_seco_max,
                    umidade: dadosBioclimaticos.umidade_media,
                    radiacao: dadosBioclimaticos.radiacao_media,
                  }}
                  economiaAgua={economiaAgua}
                  economiaSolar={economiaSolar}
                  potencialFotovoltaico={potencialFotovoltaico}
                  areaTelhado={areaTelhado}
                  chuvaMilimetros={chuvaMilimetros}
                  imageryDate={imageryDateResumo}
                  coberturaMascara={coberturaMascaraResumo}
                  cotaBaseMetros={cotaBaseResumo}
                  fluxoSolar={fluxoSolarReal}
                  totalPaginas={totalPaginas}
                />

                {/* PÁGINA 2: DIAGNÓSTICO DA ZONA BIOCLIMÁTICA */}
                <div
                  id="pdf-page-2"
                  className="pdf-page bg-white w-full aspect-[210/297] rounded-md shadow-md border border-[#DCE4DF] overflow-hidden relative text-[#18221F] px-7 pt-7 pb-6 flex flex-col"
                >
                  <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#173A2B] via-[#255841] to-[#4C9A74]" />
                  <div className="flex-1 flex flex-col justify-start gap-3 py-2">
                    <header className="flex items-center justify-between border-b border-[#DCE4DF] pb-2.5 pt-0.5 shrink-0">
                      <div className="flex items-center gap-2.5">
                        <div className="size-6 rounded-md bg-[#255841] flex items-center justify-center text-white font-black text-[10px] shadow-2xs">
                          VX
                        </div>
                        <div>
                          <p className="text-[8px] font-bold uppercase tracking-[0.18em] text-[#3A7D5E] leading-none">
                            VECTOR-X · ENQUADRAMENTO NORMATIVO ABNT NBR 15220-3
                          </p>
                          <p className="text-[10.5px] font-semibold text-[#18221F] mt-0.5">
                            Zona Bioclimática {dadosBioclimaticos.zona}
                            {dadosBioclimaticos.subzona} ·{" "}
                            {dadosBioclimaticos.municipio || form.cidade}/
                            {dadosBioclimaticos.uf || form.uf}
                          </p>
                        </div>
                      </div>
                      <span className="rounded-md bg-[#EBF3EE] border border-[#3A7D5E]/25 px-2.5 py-1 text-[9px] font-mono font-bold text-[#255841]">
                        PÁG. 02 / 0{totalPaginas}
                      </span>
                    </header>

                    <div className="bg-[#F7FAF8] border border-[#DCE4DF] border-l-4 border-l-[#255841] rounded-xl p-3.5">
                      <p className="text-[9px] font-black uppercase tracking-[0.14em] text-[#255841] flex items-center gap-1.5 mb-1">
                        <Thermometer className="size-3.5" /> Comportamento
                        Climático da Subzona {dadosBioclimaticos.zona}
                        {dadosBioclimaticos.subzona}
                      </p>
                      <p className="text-[10.5px] text-[#18221F] leading-relaxed font-medium">
                        {dadosBioclimaticos.resumo_climatico ||
                          `O município de ${
                            dadosBioclimaticos.municipio || form.cidade
                          } insere-se na Zona Bioclimática ${
                            dadosBioclimaticos.zona
                          }${dadosBioclimaticos.subzona} (${
                            dadosBioclimaticos.caracteristica || "Oficial"
                          }).`}
                      </p>
                    </div>

                    {(dadosBioclimaticos.desafio_inverno ||
                      dadosBioclimaticos.desafio_verao) && (
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="rounded-xl bg-sky-50/70 border border-sky-200 border-l-4 border-l-sky-600 p-3">
                          <p className="text-[8.5px] font-black uppercase tracking-[0.14em] text-sky-900">
                            Solicitação de Inverno
                          </p>
                          <p className="text-[9.5px] leading-snug text-[#18221F] mt-1">
                            {dadosBioclimaticos.desafio_inverno}
                          </p>
                        </div>
                        <div className="rounded-xl bg-amber-50/70 border border-amber-200 border-l-4 border-l-amber-500 p-3">
                          <p className="text-[8.5px] font-black uppercase tracking-[0.14em] text-amber-900">
                            Solicitação de Verão
                          </p>
                          <p className="text-[9.5px] leading-snug text-[#18221F] mt-1">
                            {dadosBioclimaticos.desafio_verao}
                          </p>
                        </div>
                      </div>
                    )}

                    {(() => {
                      const confortoDetalhado: Array<{
                        diretriz: string;
                        detalhamento?: string;
                      }> =
                        Array.isArray(
                          dadosBioclimaticos.diretrizes_conforto_detalhadas,
                        ) &&
                        dadosBioclimaticos.diretrizes_conforto_detalhadas
                          .length > 0
                          ? dadosBioclimaticos.diretrizes_conforto_detalhadas
                          : (Array.isArray(
                              dadosBioclimaticos.estrategias_conforto,
                            )
                              ? dadosBioclimaticos.estrategias_conforto
                              : []
                            ).map((d: string) => ({
                              diretriz: d,
                              detalhamento:
                                "Estratégia passiva recomendada para esta subzona.",
                            }));

                      const resilienciaDetalhada: Array<{
                        diretriz: string;
                        detalhamento?: string;
                      }> =
                        Array.isArray(
                          dadosBioclimaticos.diretrizes_resiliencia_detalhadas,
                        ) &&
                        dadosBioclimaticos.diretrizes_resiliencia_detalhadas
                          .length > 0
                          ? dadosBioclimaticos.diretrizes_resiliencia_detalhadas
                          : (Array.isArray(
                              dadosBioclimaticos.estrategias_resiliencia,
                            )
                              ? dadosBioclimaticos.estrategias_resiliencia
                              : []
                            ).map((d: string) => ({
                              diretriz: d,
                              detalhamento:
                                "Medida de resiliência física para o clima regional.",
                            }));

                      return (
                        <div className="grid flex-1 grid-cols-2 gap-3">
                          <div className="h-full rounded-xl border border-[#DCE4DF] border-t-2 border-t-[#255841] bg-[#F7FAF8] p-3 space-y-2">
                            <p className="text-[8.5px] font-black uppercase tracking-wider text-[#255841]">
                              Conforto Térmico ({confortoDetalhado.length})
                            </p>
                            {confortoDetalhado.slice(0, 4).map((item, idx) => (
                              <div
                                key={idx}
                                className="rounded-lg bg-white border border-[#DCE4DF] p-2 flex items-start gap-2"
                              >
                                <span className="shrink-0 mt-0.5 rounded bg-[#EBF3EE] px-1.5 py-0.5 font-mono text-[8px] font-black text-[#255841]">
                                  {String(idx + 1).padStart(2, "0")}
                                </span>
                                <div className="min-w-0">
                                  <p className="text-[9.5px] font-bold text-[#18221F] leading-snug">
                                    {item.diretriz}
                                  </p>
                                  {item.detalhamento && (
                                    <p className="text-[8.2px] text-[#52605B] mt-0.5 leading-snug">
                                      {item.detalhamento}
                                    </p>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="h-full rounded-xl border border-[#DCE4DF] border-t-2 border-t-[#18221F] bg-[#F7FAF8] p-3 space-y-2">
                            <p className="text-[8.5px] font-black uppercase tracking-wider text-[#18221F]">
                              Resiliência Climática ({resilienciaDetalhada.length})
                            </p>
                            {resilienciaDetalhada
                              .slice(0, 4)
                              .map((item, idx) => (
                                <div
                                  key={idx}
                                  className="rounded-lg bg-white border border-[#DCE4DF] p-2 flex items-start gap-2"
                                >
                                  <span className="shrink-0 mt-0.5 rounded bg-[#EEF2F0] px-1.5 py-0.5 font-mono text-[8px] font-black text-[#18221F]">
                                    {String(idx + 1).padStart(2, "0")}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="text-[9.5px] font-bold text-[#18221F] leading-snug">
                                      {item.diretriz}
                                    </p>
                                    {item.detalhamento && (
                                      <p className="text-[8.2px] text-[#52605B] mt-0.5 leading-snug">
                                        {item.detalhamento}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              ))}
                          </div>
                        </div>
                      );
                    })()}
                    <aside className="mt-auto rounded-lg border border-[#DCE4DF] bg-[#F7FAF8] px-3 py-2.5 text-[9px] leading-relaxed text-[#52605B]">
                      As diretrizes são referências para a subzona climática e
                      devem ser compatibilizadas com implantação, orientação
                      real dos vãos, ventilação, uso e requisitos do projeto.
                    </aside>
                  </div>

                  <footer className="pt-2 border-t border-[#DCE4DF] flex items-center justify-between text-[8px] text-[#7A8883] shrink-0">
                    <span>
                      Diagnóstico de Zoneamento Bioclimático · ABNT NBR
                      15220-3:2024 e INMET
                    </span>
                    <span className="font-mono font-semibold">
                      Vector-X · {new Date().toLocaleDateString("pt-BR")}
                    </span>
                  </footer>
                </div>

                {/* PÁGINA 3: CARTA SOLAR */}
                <PaginaCartaSolar
                  fachadaAtual={fachadaAtual}
                  sombreamentoReal={sombreamentoReal}
                  calculoSolarAtual={calculoSolarAtual}
                  percentualReal={percentualReal}
                  fonteSombreamentoResumo={fonteSombreamentoResumo}
                  leituraSolar={leituraSolar}
                  obstrucaoPrincipal={obstrucaoPrincipal}
                  totalPaginas={totalPaginas}
                />

                {/* PÁGINA 4: GUIA PRÁTICO DA FACHADA (SOL POR TURNO + CÔMODOS + MATERIAIS) */}
                <div
                  id="pdf-page-4"
                  className="pdf-page bg-white w-full aspect-[210/297] rounded-md shadow-md border border-[#DCE4DF] overflow-hidden relative text-[#18221F] px-7 pt-7 pb-6 flex flex-col justify-between"
                >
                  <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#173A2B] via-[#255841] to-[#4C9A74]" />
                  {(() => {
                    const azRef =
                      azimuteFachadaAtual ?? azimuteNominal(fachadaAtual);
                    const orient = nomeOrientacao(azRef);
                    const chaveOrient = semAcento(orient.nome);

                    const resumoTurnos = ESTACOES_RELATORIO.map((est) => {
                      const horariosObj = calculoSolarAtual?.[est] || {};
                      const entradas = Object.entries(horariosObj)
                        .map(([h, d]: [string, any]) => ({
                          hora: parseInt(h.replace("h", ""), 10),
                          estado: estadoDoPonto(d?.status),
                          elevacao: Number(d?.elevacao) || 0,
                        }))
                        .filter((e) => Number.isFinite(e.hora) && e.elevacao > 0)
                        .sort((a, b) => a.hora - b.hora);

                      const statusTurno = (hMin: number, hMax: number) => {
                        const faixa = entradas.filter(
                          (e) => e.hora >= hMin && e.hora <= hMax,
                        );
                        const comSol = faixa
                          .filter((e) => e.estado === "sol")
                          .map((e) => `${e.hora}h`);
                        const bloq = faixa
                          .filter((e) => e.estado === "bloqueado")
                          .map((e) => `${e.hora}h`);
                        if (comSol.length > 0) {
                          return {
                            tipo: "sol" as const,
                            texto: `Sol (${comSol[0]}–${comSol[comSol.length - 1]})`,
                          };
                        }
                        if (bloq.length > 0) {
                          return {
                            tipo: "bloqueado" as const,
                            texto: `Bloqueado (${bloq.join(", ")})`,
                          };
                        }
                        return {
                          tipo: "sombra" as const,
                          texto: "Luz difusa / Sombra",
                        };
                      };

                      const todasComSol = entradas
                        .filter((e) => e.estado === "sol")
                        .map((e) => e.hora);
                      const janelaTexto =
                        todasComSol.length > 0
                          ? `Das ${todasComSol[0]}h às ${
                              todasComSol[todasComSol.length - 1]
                            }h (${todasComSol.length}h de sol)`
                          : "Sem incidência direta (100% luz difusa)";

                      return {
                        estacao: est,
                        rotulo: ROTULO_ESTACAO[est],
                        horasSol: todasComSol.length,
                        janelaTexto,
                        manha: statusTurno(6, 10),
                        meioDia: statusTurno(11, 14),
                        tarde: statusTurno(15, 18),
                      };
                    });

                    const vocacao = (() => {
                      if (chaveOrient.includes("norte")) {
                        return {
                          perfil:
                            "Fachada de insolação privilegiada no inverno e sol alto no verão.",
                          ideais: [
                            "Sala de Estar e Jantar",
                            "Varanda Gourmet / Living",
                            "Dormitórios Principais",
                          ],
                          motivoIdeais:
                            "Recebe sol de inverno que aquece e higieniza os ambientes de longa permanência.",
                          ressalva: [
                            "Home Office / Escritório",
                            "Cozinha Integrada",
                          ],
                          motivoRessalva:
                            "Exige brise horizontal ou cortina tela solar para evitar reflexo em monitores.",
                          evitar: [
                            "Despensa de alimentos",
                            "Adega climatizada na parede externa",
                          ],
                          motivoEvitar:
                            "O ganho térmico contínuo exige maior consumo de refrigeração.",
                        };
                      }
                      if (chaveOrient.includes("leste")) {
                        return {
                          perfil:
                            "Fachada com sol da manhã (ameno e saudável) e tarde fresca à sombra.",
                          ideais: [
                            "Suíte Master e Quartos",
                            "Quartos Infantis",
                            "Copa / Café da Manhã",
                          ],
                          motivoIdeais:
                            "O sol matinal regula o ciclo circadiano, evita mofo e deixa o quarto fresco à noite.",
                          ressalva: ["Home Office", "Sala de TV"],
                          motivoRessalva:
                            "Controlar o ofuscamento direto nas primeiras horas da manhã (06h às 09h).",
                          evitar: [
                            "Ambientes que dependam de calor no fim da tarde no inverno",
                          ],
                          motivoEvitar:
                            "Perde radiação direta após o meio-dia.",
                        };
                      }
                      if (chaveOrient.includes("oeste")) {
                        return {
                          perfil:
                            "Fachada com sol intenso à tarde, acumulando calor no fim do dia.",
                          ideais: [
                            "Lavanderia e Área de Serviço",
                            "Banheiros e Closet",
                            "Escadas e Circulação",
                          ],
                          motivoIdeais:
                            "O calor da tarde seca roupas e áreas úmidas rapidamente e protege os quartos.",
                          ressalva: ["Sala de Estar", "Varanda Social"],
                          motivoRessalva:
                            "Viável desde que protegida por brises verticais móveis, árvores ou vidro de controle solar.",
                          evitar: [
                            "Dormitórios sem ar-condicionado",
                            "Home Office colado à janela",
                          ],
                          motivoEvitar:
                            "Forte carga térmica entre 14h e 18h no verão e ofuscamento baixo.",
                        };
                      }
                      return {
                        perfil:
                          "Iluminação natural difusa constante ao longo do dia, com pouca ou nenhuma radiação direta no inverno.",
                        ideais: [
                          "Home Office / Estúdio de Criação",
                          "Cozinha e Área Técnica",
                          "Closet, Banheiros e Lavabo",
                        ],
                        motivoIdeais:
                          "Luz uniforme o dia inteiro, sem ofuscamento em telas e sem superaquecimento no verão.",
                        ressalva: ["Sala de Estar", "Dormitórios"],
                        motivoRessalva:
                          "Em climas frios (Zona 1 a 3), exige parede com melhor isolamento térmico e ventilação higiênica.",
                        evitar: [
                          "Quartos de bebês/idosos sem calefação ou parede isolada",
                        ],
                        motivoEvitar:
                          "Baixo ganho de calor solar passivo durante os meses de inverno.",
                      };
                    })();

                    const materiaisBackend = Array.isArray(
                      dadosBioclimaticos.cards_materiais,
                    )
                      ? dadosBioclimaticos.cards_materiais.slice(0, 3)
                      : [];

                    const materiaisPadrao = [
                      {
                        categoria: "PAREDE / VEDAÇÃO EXTERNA",
                        nome:
                          dadosBioclimaticos.material_recomendado?.nome ||
                          (chaveOrient.includes("sul") ||
                          chaveOrient.includes("oeste")
                            ? "Alvenaria Dupla ou Bloco Cerâmico com Isolamento (EPS)"
                            : "Bloco Cerâmico Vazado (14 a 19 cm) com Reboco Externo"),
                        especificacao:
                          dadosBioclimaticos.material_recomendado
                            ?.transmitancia ||
                          "Transmitância U ≤ 2,50 W/(m²·K) · Capacidade Térmica CT ≥ 130 kJ/(m²·K)",
                        beneficio: chaveOrient.includes("sul")
                          ? "Reduz a perda de calor interno no inverno e evita condensação superficial."
                          : "Amortece a onda de calor externo e estabiliza a temperatura interna.",
                      },
                      {
                        categoria: "VIDROS E ESQUADRIAS",
                        nome: chaveOrient.includes("oeste")
                          ? "Vidro Laminado de Controle Solar (FS ≤ 0,45)"
                          : chaveOrient.includes("sul")
                            ? "Esquadria com Vedação Dupla + Vidro Laminado/Insulado"
                            : "Vidro Laminado Incolor (Alto Fator Luminoso + Proteção UV)",
                        especificacao:
                          "Estanqueidade ao ar e água conforme ABNT NBR 10821",
                        beneficio: chaveOrient.includes("oeste")
                          ? "Barra até 55% do calor infravermelho da tarde mantendo a transparência."
                          : "Maximiza a entrada de luz natural e garante isolamento termoacústico.",
                      },
                      {
                        categoria: "PROTEÇÃO SOLAR EXTERNA",
                        nome: chaveOrient.includes("norte")
                          ? "Brise Horizontal Fixo ou Beiral Dimensionado"
                          : chaveOrient.includes("oeste") ||
                              chaveOrient.includes("leste")
                            ? "Brise Vertical Móvel / Veneziana Externa Regulável"
                            : "Peitoril Claro Reflexivo + Cortina Translúcida Interna",
                        especificacao: `Ajustado para o azimute ${Math.round(
                          azRef,
                        )}° (${orient.sigla})`,
                        beneficio: chaveOrient.includes("norte")
                          ? "Barra o sol alto de verão e permite a entrada do sol baixo de inverno."
                          : "Permite controlar o ângulo baixo do sol nascente/poente sem escurecer o cômodo.",
                      },
                    ];

                    return (
                      <>
                        <div>
                          <header className="flex items-center justify-between border-b border-[#DCE4DF] pb-2 mb-2.5 pt-0.5">
                            <div className="flex items-center gap-2.5">
                              <div className="size-6 rounded-md bg-[#255841] flex items-center justify-center text-white font-black text-[10px]">
                                VX
                              </div>
                              <div>
                                <p className="text-[8px] font-bold uppercase tracking-[0.18em] text-[#3A7D5E] leading-none">
                                  VECTOR-X · GUIA PRÁTICO DE PROJETO E USO
                                </p>
                                <p className="text-[10px] font-semibold text-[#18221F] mt-0.5">
                                  O que a orientação {orient.nome} (
                                  {Math.round(azRef)}°) significa na prática
                                </p>
                              </div>
                            </div>
                            <span className="rounded-md bg-[#EBF3EE] border border-[#3A7D5E]/25 px-2.5 py-1 text-[9px] font-mono font-bold text-[#255841]">
                              PÁG. 04 / 0{totalPaginas}
                            </span>
                          </header>

                          <p className="mb-2.5 rounded-lg border border-[#DCE4DF] bg-[#F7FAF8] px-3 py-1.5 text-[8.5px] leading-snug text-[#52605B]">
                            Orientações preliminares baseadas na orientação da
                            fachada e nos dados climáticos disponíveis. Confirme
                            dimensões, desempenho e especificações no projeto
                            arquitetônico e em avaliação técnica do imóvel.
                          </p>

                          {/* 1. TABELA DO SOL POR TURNO */}
                          <section className="mb-2.5">
                            <div className="flex items-center justify-between mb-1.5">
                              <h3 className="text-[10px] font-black uppercase tracking-[0.14em] text-[#18221F] flex items-center gap-1.5">
                                <Sun className="size-3.5 text-amber-500" /> 1.
                                Quando o Sol Bate Nesta Fachada (Por Turno do
                                Dia)
                              </h3>
                              <span className="text-[8.5px] font-semibold text-[#52605B]">
                                Fonte:{" "}
                                {fonteSombreamentoResumo === "perfil_real_dsm"
                                  ? "Trajetória + Satélite DSM"
                                  : "Trajetória Solar"}
                              </span>
                            </div>

                            <div className="overflow-hidden rounded-xl border border-[#DCE4DF]">
                              <table className="w-full text-left border-collapse">
                                <thead>
                                  <tr className="bg-[#255841] text-[8px] font-black uppercase tracking-wider text-white">
                                    <th className="py-1.5 px-2.5">Estação</th>
                                    <th className="py-1.5 px-2.5">
                                      Manhã (06h–10h)
                                    </th>
                                    <th className="py-1.5 px-2.5">
                                      Meio-dia (11h–14h)
                                    </th>
                                    <th className="py-1.5 px-2.5">
                                      Tarde (15h–18h)
                                    </th>
                                    <th className="py-1.5 px-2.5">
                                      Resumo Prático
                                    </th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#DCE4DF] text-[9px]">
                                  {resumoTurnos.map((r) => {
                                    const badgeTurno = (t: {
                                      tipo: "sol" | "bloqueado" | "sombra";
                                      texto: string;
                                    }) => {
                                      if (t.tipo === "sol") {
                                        return (
                                          <span className="inline-block rounded bg-amber-100 border border-amber-300 px-1.5 py-0.5 text-[8px] font-bold text-amber-950">
                                            <Sun className="size-2.5 inline mr-1" />
                                            {t.texto}
                                          </span>
                                        );
                                      }
                                      if (t.tipo === "bloqueado") {
                                        return (
                                          <span className="inline-block rounded bg-rose-100 border border-rose-300 px-1.5 py-0.5 text-[8px] font-bold text-rose-900">
                                            <Building2 className="size-2.5 inline mr-1" />
                                            {t.texto}
                                          </span>
                                        );
                                      }
                                      return (
                                        <span className="text-[8px] text-[#7A8883]">
                                          <CloudRain className="size-2.5 inline mr-1" />
                                          {t.texto}
                                        </span>
                                      );
                                    };

                                    return (
                                      <tr key={r.estacao} className="bg-white">
                                        <td className="py-1.5 px-2.5 font-black text-[#18221F]">
                                          {r.rotulo}
                                        </td>
                                        <td className="py-1.5 px-2.5">
                                          {badgeTurno(r.manha)}
                                        </td>
                                        <td className="py-1.5 px-2.5">
                                          {badgeTurno(r.meioDia)}
                                        </td>
                                        <td className="py-1.5 px-2.5">
                                          {badgeTurno(r.tarde)}
                                        </td>
                                        <td className="py-1.5 px-2.5 font-medium text-[#255841]">
                                          {r.janelaTexto}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>

                            {/* Mapa de Calor Solar Anual (Matriz Estação × Hora 06h–18h) */}
                            <div className="mt-2 rounded-xl border border-[#DCE4DF] bg-[#F7FAF8] px-3 py-2">
                              <div className="flex items-center justify-between gap-2 mb-1.5">
                                <span className="text-[8px] font-black uppercase tracking-[0.14em] text-[#255841]">
                                  Mapa de Calor Solar (06h–18h)
                                </span>
                                <div className="flex items-center gap-2.5 text-[7.5px] font-semibold text-[#52605B]">
                                  <span className="inline-flex items-center gap-1">
                                    <i className="size-2 rounded-xs bg-amber-400" /> Sol direto
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <i className="size-2 rounded-xs bg-rose-500" /> Bloqueio DSM
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <i className="size-2 rounded-xs bg-slate-200 border border-slate-300" /> Sombra
                                  </span>
                                </div>
                              </div>
                              <div className="grid grid-cols-[56px_repeat(13,minmax(0,1fr))] gap-1 items-center text-[7.5px] font-mono">
                                <span />
                                {[6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18].map((h) => (
                                  <span key={h} className="text-center text-[#7A8883] font-bold">
                                    {String(h).padStart(2, "0")}
                                  </span>
                                ))}
                                {ESTACOES_RELATORIO.map((est) => {
                                  const horariosObj = calculoSolarAtual?.[est] || {};
                                  return (
                                    <div key={est} className="contents">
                                      <span className="font-sans text-[8px] font-bold text-[#18221F]">
                                        {ROTULO_ESTACAO[est]}
                                      </span>
                                      {[6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18].map((h) => {
                                        const item =
                                          horariosObj[`${h}h`] ??
                                          horariosObj[`${String(h).padStart(2, "0")}h`];
                                        const elev = Number(item?.elevacao) || 0;
                                        const st = elev > 0 ? estadoDoPonto(item?.status) : "sem";
                                        const corCelula =
                                          st === "sol"
                                            ? "bg-amber-400"
                                            : st === "bloqueado"
                                              ? "bg-rose-500"
                                              : elev > 0
                                                ? "bg-slate-200"
                                                : "bg-slate-100 opacity-50";
                                        return (
                                          <span
                                            key={h}
                                            className={`h-2.5 rounded-xs ${corCelula}`}
                                          />
                                        );
                                      })}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </section>

                          {/* 2. CÔMODOS RECOMENDADOS */}
                          <section className="mb-2.5">
                            <div className="mb-1">
                              <h3 className="text-[10px] font-black uppercase tracking-[0.14em] text-[#18221F]">
                                2. Cômodos Potencialmente Adequados à Fachada{" "}
                                {orient.nome}
                              </h3>
                              <p className="text-[8.5px] text-[#52605B]">
                                {vocacao.perfil}
                              </p>
                            </div>

                            <div className="grid grid-cols-3 gap-2">
                              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5">
                                <span className="inline-block rounded bg-[#255841] px-2 py-0.5 text-[7.5px] font-black uppercase tracking-wider text-white">
                                  ✓ Compatíveis com o perfil
                                </span>
                                <ul className="mt-2 space-y-1 text-[9.5px] font-bold text-[#18221F]">
                                  {vocacao.ideais.map((c, i) => (
                                    <li key={i}>• {c}</li>
                                  ))}
                                </ul>
                                <p className="mt-2 pt-1.5 border-t border-emerald-200/80 text-[8.5px] text-[#35473F] leading-snug">
                                  {vocacao.motivoIdeais}
                                </p>
                              </div>

                              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                                <span className="inline-block rounded bg-amber-600 px-2 py-0.5 text-[7.5px] font-black uppercase tracking-wider text-white">
                                  ◐ Com proteção solar
                                </span>
                                <ul className="mt-2 space-y-1 text-[9.5px] font-bold text-[#18221F]">
                                  {vocacao.ressalva.map((c, i) => (
                                    <li key={i}>• {c}</li>
                                  ))}
                                </ul>
                                <p className="mt-2 pt-1.5 border-t border-amber-200/80 text-[8.5px] text-amber-950 leading-snug">
                                  {vocacao.motivoRessalva}
                                </p>
                              </div>

                              <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3">
                                <span className="inline-block rounded bg-rose-700 px-2 py-0.5 text-[7.5px] font-black uppercase tracking-wider text-white">
                                  ✕ Exigem controle térmico
                                </span>
                                <ul className="mt-2 space-y-1 text-[9.5px] font-bold text-[#18221F]">
                                  {vocacao.evitar.map((c, i) => (
                                    <li key={i}>• {c}</li>
                                  ))}
                                </ul>
                                <p className="mt-2 pt-1.5 border-t border-rose-200/80 text-[8.5px] text-rose-950 leading-snug">
                                  {vocacao.motivoEvitar}
                                </p>
                              </div>
                            </div>
                          </section>

                          {/* 3. MATERIAIS E ENVOLTÓRIA */}
                          <section>
                            <div className="flex items-center justify-between mb-1.5">
                              <h3 className="text-[10px] font-black uppercase tracking-[0.14em] text-[#18221F]">
                                3. Materiais e Envoltória Recomendados (Zona{" "}
                                {dadosBioclimaticos.zona}
                                {dadosBioclimaticos.subzona} · Fachada{" "}
                                {orient.nome})
                              </h3>
                              <span className="text-[8px] font-mono text-[#52605B]">
                                NBR 15575 / NBR 15220
                              </span>
                            </div>

                            <div className="space-y-1.5">
                              {(materiaisBackend.length > 0
                                ? materiaisBackend.map(
                                    (m: any, idx: number) => ({
                                      categoria:
                                        m.tipo ||
                                        m.categoria ||
                                        materiaisPadrao[idx]?.categoria ||
                                        "ELEMENTO CONSTRUTIVO",
                                      nome:
                                        m.nome ||
                                        m.titulo ||
                                        materiaisPadrao[idx]?.nome,
                                      especificacao:
                                        m.transmitancia ||
                                        m.especificacao ||
                                        materiaisPadrao[idx]?.especificacao,
                                      beneficio:
                                        m.justificativa ||
                                        m.descricao ||
                                        m.beneficio ||
                                        materiaisPadrao[idx]?.beneficio,
                                    }),
                                  )
                                : materiaisPadrao
                              ).map((mat: { categoria: string; nome: string; especificacao: string; beneficio: string }, idx: number) => (
                                <div
                                  key={idx}
                                  className="rounded-xl border border-[#DCE4DF] border-l-3 border-l-[#255841] bg-[#F7FAF8] p-2 grid grid-cols-[155px_1fr] gap-3 items-center"
                                >
                                  <div className="border-r border-[#DCE4DF] pr-2.5">
                                    <span className="text-[7.5px] font-black uppercase tracking-wider text-[#255841] block">
                                      {mat.categoria}
                                    </span>
                                    <strong className="text-[9.5px] font-black text-[#18221F] leading-tight block mt-0.5">
                                      {mat.nome}
                                    </strong>
                                  </div>
                                  <div>
                                    <p className="text-[8.5px] font-mono font-bold text-[#255841]">
                                      {mat.especificacao}
                                    </p>
                                    <p className="text-[8.5px] text-[#52605B] leading-snug mt-0.5">
                                      {mat.beneficio}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </section>
                        </div>

                        <footer className="pt-2 border-t border-[#DCE4DF] flex items-center justify-between text-[8px] text-[#7A8883]">
                          <span>
                            Recomendações baseadas na trajetória solar da
                            fachada e nos limites normativos da Zona{" "}
                            {dadosBioclimaticos.zona}
                            {dadosBioclimaticos.subzona}
                          </span>
                          <span className="font-mono font-semibold">
                            Vector-X · {new Date().toLocaleDateString("pt-BR")}
                          </span>
                        </footer>
                      </>
                    );
                  })()}
                </div>

                {/* PÁGINA 5: O ENTORNO QUE INTERFERE */}
                {temPaginaEntorno && (
                  <div
                    id="pdf-page-5"
                    className="pdf-page bg-white w-full aspect-[210/297] rounded-md shadow-md border border-[#DCE4DF] overflow-hidden relative text-[#18221F] px-7 pt-7 pb-6 flex flex-col"
                  >
                    <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#173A2B] via-[#255841] to-[#4C9A74]" />
                    <div className="flex-1 flex flex-col justify-start gap-3 py-2">
                      <header className="flex items-center justify-between border-b border-[#DCE4DF] pb-2.5 pt-0.5 shrink-0">
                        <div className="flex items-center gap-2.5">
                          <div className="size-6 rounded-md bg-[#255841] flex items-center justify-center text-white font-black text-[10px]">
                            VX
                          </div>
                          <div>
                            <p className="text-[8px] font-bold uppercase tracking-[0.18em] text-[#3A7D5E] leading-none">
                              VECTOR-X · ANÁLISE DE OBSTRUÇÕES DO ENTORNO (DSM)
                            </p>
                            <p className="text-[10px] font-semibold text-[#18221F] mt-0.5">
                              O que interfere no sol desta fachada · {rotuloRaioEntorno}
                            </p>
                          </div>
                        </div>
                        <span className="rounded-md bg-[#EBF3EE] border border-[#3A7D5E]/25 px-2.5 py-1 text-[9px] font-mono font-bold text-[#255841]">
                          PÁG. 05 / 0{totalPaginas}
                        </span>
                      </header>

                      <ResumoEntorno
                        setores={setoresEntorno}
                        direcaoPrincipal={direcaoPrincipal}
                        azimuteFachada={azimuteFachadaAtual}
                      />

                      <div>
                        <MapaEntorno
                          mapa={mapaEntornoAtual}
                          perfil={perfilHorizonteReal}
                          azimuteFachada={azimuteFachadaAtual}
                          calculoSolar={calculoSolarAtual}
                          modoMapa={modoMapaEntorno}
                        />
                      </div>
                    </div>

                    <footer className="pt-2 border-t border-[#DCE4DF] flex items-center justify-between text-[8px] text-[#7A8883] shrink-0">
                      <span>
                        Mapeamento DSM por satélite · {rotuloRaioEntorno} a partir da
                        fachada
                      </span>
                      <span className="font-mono font-semibold">
                        Vector-X · {new Date().toLocaleDateString("pt-BR")}
                      </span>
                    </footer>
                  </div>
                )}

                {/* PÁGINA ADICIONAL: VISTA 3D CAPTURADA DO SIMULADOR */}
                {vista3DLaudo && (
                  <div
                    id="pdf-page-3d"
                    className="pdf-page bg-white w-full aspect-[210/297] rounded-md shadow-md border border-[#DCE4DF] overflow-hidden relative text-[#18221F] px-7 pt-7 pb-6 flex flex-col justify-between"
                  >
                    <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#173A2B] via-[#255841] to-[#4C9A74]" />
                    <div className="flex-1 flex flex-col justify-start gap-3 py-2">
                      <header className="flex items-center justify-between border-b border-[#DCE4DF] pb-2.5 pt-0.5 shrink-0">
                        <div className="flex items-center gap-2.5">
                          <div className="size-6 rounded-md bg-[#255841] flex items-center justify-center text-white font-black text-[10px] shadow-2xs">
                            VX
                          </div>
                          <div>
                            <p className="text-[8px] font-bold uppercase tracking-[0.18em] text-[#3A7D5E] leading-none">
                              VECTOR-X · REGISTRO DA SIMULAÇÃO ESPACIAL 3D
                            </p>
                            <p className="text-[10.5px] font-semibold text-[#18221F] mt-0.5">
                              {vista3DLaudo.modoVisual === "dsm"
                                ? vista3DLaudo.mapaFluxoSolar
                                  ? "Relevo DSM 3D · Mapa de Fluxo Solar Anual"
                                  : vista3DLaudo.texturaSatelite
                                    ? "Relevo DSM 3D com Foto Aérea Real (Satélite)"
                                    : "Malha Digital de Superfície (DSM 3D)"
                                : "Maquete Arquitetônica 3D · Medidas Reais"}
                            </p>
                          </div>
                        </div>
                        <span className="rounded-md bg-[#EBF3EE] border border-[#3A7D5E]/25 px-2.5 py-1 text-[9px] font-mono font-bold text-[#255841]">
                          PÁG. 0{numPagina3D} / 0{totalPaginas}
                        </span>
                      </header>

                      <div className="rounded-2xl border border-[#DCE4DF] bg-[#0F172A] overflow-hidden shadow-xs">
                        <img
                          src={vista3DLaudo.dataUrl}
                          alt="Vista capturada do Simulador Solar 3D"
                          className="w-full h-auto max-h-[540px] object-contain block mx-auto"
                        />
                      </div>

                      <div className="grid grid-cols-4 gap-2.5">
                        <div className="rounded-xl border border-[#DCE4DF] border-t-2 border-t-[#255841] bg-[#F7FAF8] p-2.5">
                          <p className="text-[7.8px] font-bold uppercase tracking-wider text-[#7A8883]">
                            Estação & Horário
                          </p>
                          <p className="text-sm font-black font-mono text-[#18221F] mt-0.5">
                            {vista3DLaudo.estacao} · {vista3DLaudo.hora}h
                          </p>
                        </div>
                        <div className="rounded-xl border border-[#DCE4DF] border-t-2 border-t-[#255841] bg-[#F7FAF8] p-2.5">
                          <p className="text-[7.8px] font-bold uppercase tracking-wider text-[#7A8883]">
                            Fachada & Janela
                          </p>
                          <p className="text-sm font-black font-mono text-[#18221F] mt-0.5">
                            {vista3DLaudo.azimute}° · {formatarNumero(vista3DLaudo.alturaJanelaM, 1)} m
                          </p>
                        </div>
                        <div className="rounded-xl border border-[#DCE4DF] border-t-2 border-t-[#255841] bg-[#F7FAF8] p-2.5">
                          <p className="text-[7.8px] font-bold uppercase tracking-wider text-[#7A8883]">
                            Posição Solar
                          </p>
                          <p className="text-sm font-black font-mono text-[#18221F] mt-0.5">
                            {vista3DLaudo.azimuteSolar != null && vista3DLaudo.elevacaoSolar != null
                              ? `Az ${formatarNumero(vista3DLaudo.azimuteSolar, 0)}° · El ${formatarNumero(vista3DLaudo.elevacaoSolar, 1)}°`
                              : "—"}
                          </p>
                        </div>
                        <div
                          className={`rounded-xl border border-t-2 p-2.5 ${
                            vista3DLaudo.status === "sol"
                              ? "border-amber-200 border-t-amber-500 bg-amber-50/70"
                              : vista3DLaudo.status === "bloqueado"
                                ? "border-rose-200 border-t-rose-600 bg-rose-50/70"
                                : "border-[#DCE4DF] border-t-slate-400 bg-slate-50"
                          }`}
                        >
                          <p className="text-[7.8px] font-bold uppercase tracking-wider text-[#52605B]">
                            Condição na Janela
                          </p>
                          <p className="text-[11px] font-black text-[#18221F] mt-0.5 leading-tight">
                            {vista3DLaudo.statusLabel}
                          </p>
                        </div>
                      </div>

                      <aside className="mt-auto rounded-xl border border-[#DCE4DF] bg-[#F7FAF8] p-3 text-[9px] leading-relaxed text-[#52605B]">
                        Registro gerado diretamente do Estúdio Solar 3D Vector-X para a fachada{" "}
                        <strong className="text-[#18221F]">
                          {vista3DLaudo.orientacao} ({vista3DLaudo.azimute}°)
                        </strong>{" "}
                        com janela simulada a{" "}
                        <strong className="text-[#18221F]">
                          {formatarNumero(vista3DLaudo.alturaJanelaM, 1)} m
                        </strong>{" "}
                        do solo. A projeção de sombra reflete a posição solar calculada e os
                        obstáculos mapeados no modelo digital de superfície (DSM).
                      </aside>
                    </div>

                    <footer className="pt-2 border-t border-[#DCE4DF] flex items-center justify-between text-[8px] text-[#7A8883] shrink-0">
                      <span>
                        Anexo Visual 3D · {form.nomeProjeto || "Imóvel Analisado"}
                      </span>
                      <span className="font-mono font-semibold">
                        Vector-X · {new Date().toLocaleDateString("pt-BR")}
                      </span>
                    </footer>
                  </div>
                )}
              </div>
            )}

            {/* SIMULADOR 3D INTERATIVO (COM ÓRBITA 360° E ZOOM) */}
            {calculoSolarAtual?.Verao && (
              <section
                ref={simuladorSectionRef}
                className="rounded-3xl border border-[#DCE4DF] bg-surface p-4 md:p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-brand-strong">
                      Estúdio Solar Interativo · Órbita 360°
                    </p>
                    <h3 className="text-xl font-black text-ink">
                      Simulação 3D da fachada e trajetória solar
                    </h3>
                    <p className="text-xs text-ink-soft mt-1">
                      Arraste para girar em 360°, use a roda do mouse (ou +/−) para
                      aproximar, alterne entre Maquete e DSM, teste pavimentos ou
                      exporte a vista atual em PNG.
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-xl border border-[#DCE4DF] bg-[#F7FAF8] px-3 py-1.5 text-[10.5px] font-mono font-bold text-[#255841]">
                    <Building2 className="size-4 text-brand shrink-0" />
                    <span>Fachada {fachadaAtual}</span>
                  </div>
                </div>
                <SimuladorSombreamento3D
                  calculoSolar={calculoSolarAtual}
                  obstrucao={obstrucaoPrincipal}
                  fachadaAtual={fachadaAtual}
                  latitude={form.lat}
                  longitude={form.lng}
                  telhado={sombreamentoReal?.segmento_usado}
                  mostrarJanelasIlustrativas
                  perfilHorizonte={perfilHorizonteReal}
                  horizonte={{
                    ...(sombreamentoReal || {}),
                    mapa: sombreamentoReal?.mapa ?? dadosBioclimaticos?.horizonteMapa,
                    modelo3D:
                      sombreamentoReal?.modelo3D ??
                      dadosBioclimaticos?.horizonteModelo3D,
                  }}
                  observador={sombreamentoReal?.mapa?.observador ?? null}
                  azimuteFachadaUsado={azimuteFachadaAtual}
                  avisoImageryAntiga={sombreamentoReal?.aviso_imagery_antiga}
                  azimutesBloqueantes={azimutesBloqueantes}
                  onEnviarParaLaudo={(captura: CapturaSimulador3D) => {
                    setVista3DLaudo(captura);
                    setAbaAtiva("completo");
                    window.setTimeout(() => irParaSecao("pdf-page-3d"), 120);
                  }}
                />
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
