import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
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
  ArrowRight,
  Droplets,
  Sparkles,
  X,
  Zap,
  LayoutDashboard,
  Loader2,
  FileText,
  Upload,
  BadgeCheck,
  SlidersHorizontal,
  HeartPulse,
} from "lucide-react";

import { supabase } from "@/lib/supabase";
import {
  formatarNumero,
  formatarMoeda,
  calcularEconomiaAgua,
  calcularEconomiaSolar,
  tarifasDoMunicipio,
  telhadoEhCompartilhado,
  normalizarPotencialFotovoltaico,
  obterAreaTelhadoComOrigem,
} from "@/utils/calculosBioclimaticos";
import { gerarPDFPaginado } from "@/utils/geradorPDF";
import {
  obterEstadoBloqueioSolar,
  obterEstadoBloqueioSolarNaAltura,
} from "@/utils/estadoBloqueioSolar";
import {
  sugerirBordaRealDoPoligono,
  verificarCoberturaAngularPerfil,
} from "@/utils/duracaoSolar";

import SimuladorSombreamento3D, {
  type CapturaSimulador3D,
} from "@/components/SimuladorSombreamento3D";
import { precarregarCesium } from "@/components/PalcoGoogle3D";
import AnaliseAvancadaSolar from "@/components/AnaliseAvancadaSolar";
import { SolarAnalysisDemo } from "@/components/SolarAnalysisDemo";
import { ResumoEntorno } from "./ResumoEntorno";
import ClimogramaInmet from "@/components/clima/ClimogramaInmet";
import {
  gerarCodigoLaudo,
} from "@/components/laudo/LaudoChrome";
import RelatorioLaudo, { listarPaginasLaudo } from "@/components/laudo/RelatorioLaudo";
import { useEntornoPlanta } from "@/components/laudo/useEntornoPlanta";
import { grupoFachada } from "@/components/laudo/conteudoLaudo";
import {
  type AmbienteWellnessConfigurado,
  calcularDiagnosticoWellnessInterno,
  criarConfigWellnessPadrao,
  PainelConfigWellnessInterno,
  type ConfigWellnessInterno,
} from "@/components/laudo/PaginaWellnessInterno";
import { SimuladorPredioNovo } from "@/components/SimuladorPredioNovo";
import {
  GateAcessoLaudo,
  useSessaoAcesso,
  useSimulacaoRuntimeConfig,
} from "@/components/GateAcessoLaudo";
import {
  mesclarPerfilComPredios,
  recalcularSolarComPredios,
  type PredioSimulado,
} from "@/utils/prediosSimulados";
import {
  aplicarRemocoesNoPerfil,
  filtrarEntornoRetirado,
  recalcularSolarComRemocoes,
  type RemocaoEntorno,
} from "@/utils/remocoesEntorno";
import {
  MEIO_DA_PAREDE,
  faixaDeSolNaParede,
  lerEntornoNaJanela,
  obstaculoPertoDaJanela,
  paredeDaFachada,
  precisaRelerEntorno,
  recalcularSolarNaJanela,
} from "@/utils/janelaParede";
import {
  calcularRiscoCondensacao,
  extremosMediosEstacao,
  periodoDadosEstacao,
  resolverClimaParaEndereco,
} from "@/lib/climaBrasil";

export const Route = createFileRoute("/wellness-analise-solar")({
  beforeLoad: () => {
    if (!LIBERAR_ANALISES) throw redirect({ to: "/" });
  },
  validateSearch: (search: Record<string, unknown>) => ({
    obraId:
      typeof search.obraId === "string" && search.obraId.trim()
        ? search.obraId.trim()
        : undefined,
    acesso:
      typeof search.acesso === "string" && search.acesso.trim()
        ? search.acesso.trim()
        : undefined,
  }),
  head: () => ({
    meta: [{ title: "Vector-X · Diagnóstico Bioclimático & Solar 3D" }],
  }),
  component: VectorZoneamentoComAcesso,
});

function VectorZoneamentoComAcesso() {
  return (
    <GateAcessoLaudo>
      <VectorZoneamento />
    </GateAcessoLaudo>
  );
}

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";
const TABELA_PROPRIA = "analises_vectorx";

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

function horarioBloqueadoNaFachada(d: any): boolean {
  return obterEstadoBloqueioSolar(d) === "bloqueado";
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
      ? ` Na média anual das 4 estações, ${percentual}% dos horários diurnos recebem sol direto.`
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
                const componentes = resultados[0].address_components || [];
                const temRua = componentes.some((c: any) => c.types?.includes("route"));
                moverPino(coordenadas, !temRua);
                // Completa rua, bairro, cidade e UF mesmo quando a pessoa não escolheu uma sugestão
                if (temRua)
                  callbacksRef.current.onLocalSelecionado({
                    ponto: coordenadas,
                    placeId: resultados[0].place_id || "",
                    componentes,
                    endereco: resultados[0].formatted_address || logradouro,
                  });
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
  {
    titulo: "Geocodificação & contorno do imóvel",
    detalhe: "Localizando coordenadas exatas e geometria do prédio",
  },
  {
    titulo: "Modelo 3D de elevação (satélite DSM)",
    detalhe: "Medindo altura e distância das obstruções vizinhas",
  },
  {
    titulo: "Trajetória solar nas 4 estações",
    detalhe: "Calculando elevação, azimute e horas de sol direto na fachada",
  },
  {
    titulo: "Estação INMET & NBR 15220-3:2024",
    detalhe: "Cruzando série climática real de 5 anos e diretrizes normativas",
  },
  {
    titulo: "Síntese técnica & dimensionamento",
    detalhe: "Consolidando brises, materiais de envoltória e potencial hídrico",
  },
];

const DICAS_ESPERA_ANALISE = [
  {
    tag: "Fachada & Vidro",
    titulo: "Por que cortina interna quase não barra o calor?",
    texto:
      "Depois que a radiação solar atravessa o vidro comum (FS ~0,85), a cortina esquenta a mais de 40 °C e irradia calor para dentro. Proteger ANTES do vidro (brise ou vidro seletivo) corta até 85% do ganho solar.",
  },
  {
    tag: "NBR 15220 · Inércia",
    titulo: "Por que o quarto continua quente às 22h?",
    texto:
      "Paredes e lajes sem isolamento estocam calor da tarde e liberam essa onda térmica de 3 a 6 horas depois — justamente na hora de dormir. Cor externa clara + isolamento derrubam esse fluxo em até 80%.",
  },
  {
    tag: "ISO 13788 · Mofo",
    titulo: "Mofo no inverno nem sempre é infiltração",
    texto:
      "Duas pessoas dormindo liberam ~800 ml de vapor por noite. Quando a parede Sul fria fica abaixo do ponto de orvalho do ar interno, o vapor vira água líquida direto na tinta — igual a um copo gelado.",
  },
  {
    tag: "Potencial Hídrico",
    titulo: "1 mm de chuva = 1 litro por m² de telhado",
    texto:
      "Em uma cidade com 1.400 mm/ano e telhado de 100 m², caem ~140.000 litros de água por ano. Mesmo com fator de escoamento de 80%, é uma reserva enorme para irrigação e descargas.",
  },
  {
    tag: "Sombreamento 3D",
    titulo: "Por que o andar e os vizinhos mudam tudo?",
    texto:
      "Duas unidades na mesma fachada podem ter insolação completamente oposta: nos andares mais baixos, edificações vizinhas e árvores bloqueiam o sol raso de inverno e alteram o conforto térmico real.",
  },
  {
    tag: "Brise & Geometria",
    titulo: "Brise horizontal ou vertical?",
    texto:
      "Na face Norte o sol passa alto e um beiral/brise horizontal resolve muito bem. Já nas faces Leste e Oeste o sol chega baixo no horizonte — exigindo brises verticais, móveis ou vegetação externa.",
  },
];

function leituraRapidaFachada(fachada?: string): string {
  const f = (fachada || "").toLowerCase();
  if (f.includes("oeste") && !f.includes("noroeste") && !f.includes("sudoeste")) {
    return "Fachada Oeste recebe sol baixo e intenso à tarde (pico às 16h) — estamos medindo se há vizinhos sombreando e dimensionando o brise ideal.";
  }
  if (f.includes("norte")) {
    return "No Hemisfério Sul, a face Norte recebe sol ao longo do dia — excelente no inverno e fácil de proteger no verão com beiral/brise horizontal.";
  }
  if (f.includes("leste")) {
    return "Fachada Leste recebe sol direto pela manhã, quando o ar externo ainda está ameno — estamos verificando o ângulo solar e eventuais obstruções.";
  }
  if (f.includes("sul")) {
    return "Fachada Sul tem predomínio de luz difusa e menos calor no verão, mas exige atenção à umidade, condensação e isolamento no inverno.";
  }
  if (f.includes("noroeste")) {
    return "Fachada Noroeste combina boa insolação diurna com sol quente da tarde — estamos avaliando as janelas de sol em cada estação.";
  }
  if (f.includes("nordeste")) {
    return "Fachada Nordeste reúne sol da manhã com boa iluminação natural ao longo do ano — estamos checando a geometria real do entorno.";
  }
  return "Estamos cruzando a orientação exata da fachada com o modelo 3D do entorno e os dados reais da estação INMET mais próxima.";
}

function AnaliseLoadingState({
  cidade,
  uf,
  fachada,
  andar,
  modalidade,
}: {
  cidade?: string;
  uf?: string;
  fachada?: string;
  andar?: string | number;
  modalidade?: string;
}) {
  const [etapa, setEtapa] = useState(0);
  const [dicaIdx, setDicaIdx] = useState(0);
  const [segundos, setSegundos] = useState(0);

  useEffect(() => {
    const timerSec = setInterval(() => setSegundos((s) => s + 1), 1000);
    const timerEtapa = setInterval(() => {
      setEtapa((v) => (v < ANALISE_LOADING_STEPS.length - 1 ? v + 1 : v));
    }, 3400);
    const timerDica = setInterval(() => {
      setDicaIdx((v) => (v + 1) % DICAS_ESPERA_ANALISE.length);
    }, 6500);
    return () => {
      clearInterval(timerSec);
      clearInterval(timerEtapa);
      clearInterval(timerDica);
    };
  }, []);

  const progressoPct = Math.min(94, Math.round(14 + (etapa / ANALISE_LOADING_STEPS.length) * 72 + Math.min(segundos, 20) * 0.6));
  const dica = DICAS_ESPERA_ANALISE[dicaIdx];
  const localResumo = [cidade, uf].filter(Boolean).join(" - ");

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="overflow-hidden rounded-[28px] border border-line bg-surface shadow-[0_24px_80px_rgba(24,34,31,0.14)]">
        {/* Cabeçalho com contexto imediato do imóvel */}
        <div className="border-b border-line bg-gradient-to-br from-[#F7FAF8] via-white to-[#EEF5EF] px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="relative flex size-10 shrink-0 items-center justify-center rounded-2xl bg-amber-50 border border-amber-200/80">
                <div className="size-5 rounded-full bg-gradient-to-br from-amber-300 via-yellow-400 to-orange-500 shadow-[0_0_16px_rgba(251,191,36,0.55)] animate-pulse" />
              </div>
              <div>
                <p className="text-sm font-extrabold text-ink leading-tight">
                  Calculando Diagnóstico Bioclimático Real
                </p>
                <p className="text-[11px] text-ink-soft mt-0.5">
                  {localResumo || "Localizando endereço"}
                  {fachada ? ` · Fachada ${fachada}` : ""}
                  {andar !== undefined && andar !== "" ? ` · ${andar}º andar` : ""}
                  {modalidade ? ` · ${modalidade === "reforma" ? "Reforma" : "Obra nova"}` : ""}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-line bg-white px-2.5 py-1 font-mono text-[11px] font-bold text-brand-strong tabular-nums">
              {String(Math.floor(segundos / 60)).padStart(2, "0")}:
              {String(segundos % 60).padStart(2, "0")}
            </span>
          </div>

          {/* Barra de progresso contínua */}
          <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-[#E2EAE3]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#255841] via-[#3A7D5E] to-amber-500 transition-all duration-700"
              style={{ width: `${progressoPct}%` }}
            />
          </div>
        </div>

        {/* Corpo em 2 colunas: etapas técnicas + pílula interativa para entreter */}
        <div className="grid gap-4 p-5 sm:p-6 md:grid-cols-[1.05fr_1fr]">
          <div className="space-y-2">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-brand-strong">
              Motor em execução
            </p>
            <ul className="space-y-1.5">
              {ANALISE_LOADING_STEPS.map((st, idx) => {
                const concluida = idx < etapa;
                const atual = idx === etapa;
                return (
                  <li
                    key={st.titulo}
                    className={`flex items-start gap-2.5 rounded-xl border px-3 py-2 transition-all ${
                      atual
                        ? "border-brand/40 bg-surface-soft shadow-2xs"
                        : concluida
                          ? "border-transparent bg-[#F7FAF8] opacity-85"
                          : "border-transparent opacity-45"
                    }`}
                  >
                    <span
                      className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full text-[9px] font-bold ${
                        concluida
                          ? "bg-[#255841] text-white"
                          : atual
                            ? "bg-amber-500 text-white animate-pulse"
                            : "bg-[#DCE4DF] text-[#6B7570]"
                      }`}
                    >
                      {concluida ? "✓" : idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11.5px] font-bold text-ink leading-tight">{st.titulo}</p>
                      {atual && (
                        <p className="mt-0.5 text-[10.5px] leading-snug text-ink-soft">
                          {st.detalhe}...
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="flex flex-col justify-between gap-3">
            {/* Prévia imediata da orientação escolhida */}
            <div className="rounded-2xl border border-brand/25 bg-[#F4F7F3] p-3.5">
              <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#255841]">
                Prévia da sua fachada{fachada ? ` · ${fachada}` : ""}
              </span>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink">
                {leituraRapidaFachada(fachada)}
              </p>
            </div>

            {/* Pílula técnica clicável (enquanto espera) */}
            <div className="rounded-2xl border border-line bg-white p-3.5 shadow-2xs">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-md bg-amber-50 border border-amber-200/70 px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wider text-amber-800">
                  Você sabia? · {dica.tag}
                </span>
                <button
                  type="button"
                  onClick={() => setDicaIdx((v) => (v + 1) % DICAS_ESPERA_ANALISE.length)}
                  className="text-[11px] font-bold text-[#255841] hover:underline cursor-pointer"
                >
                  Próxima dica →
                </button>
              </div>
              <p className="mt-2 text-xs font-extrabold text-ink leading-snug">{dica.titulo}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-soft">{dica.texto}</p>

              <div className="mt-2.5 flex items-center gap-1.5">
                {DICAS_ESPERA_ANALISE.map((item, idx) => (
                  <button
                    key={item.titulo}
                    type="button"
                    onClick={() => setDicaIdx(idx)}
                    aria-label={`Ver dica ${idx + 1}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === dicaIdx ? "w-5 bg-[#255841]" : "w-1.5 bg-[#DCE4DF] hover:bg-[#3A7D5E]/60"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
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

const ESTACOES_RELATORIO = ["Verao", "Outono", "Inverno", "Primavera"] as const;
type EstacaoMapaEntorno = "Todas" | (typeof ESTACOES_RELATORIO)[number];

const COR_ESTACAO_MAPA: Record<
  EstacaoMapaEntorno,
  { cor: string; badgeBg: string; rotulo: string }
> = {
  Todas: { cor: "#06B6D4", badgeBg: "#255841", rotulo: "Todas" },
  Verao: { cor: "#F59E0B", badgeBg: "#D97706", rotulo: "Verão" },
  Outono: { cor: "#FB923C", badgeBg: "#EA580C", rotulo: "Outono" },
  Inverno: { cor: "#38BDF8", badgeBg: "#0284C7", rotulo: "Inverno" },
  Primavera: { cor: "#34D399", badgeBg: "#059669", rotulo: "Primavera" },
};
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
  estacaoFiltro: EstacaoMapaEntorno = "Todas",
): boolean {
  const anguloObs = Number(ponto?.anguloObstrucaoGraus);
  if (!Number.isFinite(anguloObs) || anguloObs < 3) return false;
  if (!calculoSolar) return false;

  const estacoes =
    estacaoFiltro === "Todas" ? ESTACOES_RELATORIO : [estacaoFiltro];

  // Quando calculoSolar já traz status / obstruidoReal calculados pelo motor solar,
  // usamos essa avaliação como fonte única de verdade — evita falsos positivos
  // quando o sol está atrás da fachada (Sombra própria) ou acima do obstáculo no andar escolhido.
  let temAvaliacaoDsmNoCalculo = false;
  for (const estacao of ESTACOES_RELATORIO) {
    const horarios = calculoSolar[estacao];
    if (!horarios) continue;
    for (const d of Object.values(horarios) as any[]) {
      if (typeof d?.obstruidoReal === "boolean" || typeof d?.status === "string") {
        temAvaliacaoDsmNoCalculo = true;
        break;
      }
    }
    if (temAvaliacaoDsmNoCalculo) break;
  }

  for (const estacao of estacoes) {
    const horarios = calculoSolar[estacao];
    if (!horarios) continue;
    for (const d of Object.values(horarios) as any[]) {
      const azSol = Number(d?.azimute);
      const elevSol = Number(d?.elevacao);
      if (!Number.isFinite(azSol) || elevSol <= 0) continue;

      if (diffAngular(ponto.azimute, azSol) <= margemAzimute) {
        if (horarioBloqueadoNaFachada(d)) {
          return true;
        }
        if (
          !temAvaliacaoDsmNoCalculo &&
          anguloObs + toleranciaElevacao >= elevSol
        ) {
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
  estacaoFiltro: EstacaoMapaEntorno = "Todas",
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
        obstaculoGeraSombraReal(p, calculoSolar, 15, 3, estacaoFiltro),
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
      if (horarioBloqueadoNaFachada(d)) {
        const az = Math.round(Number(d.azimute));
        if (Number.isFinite(az)) {
          const item = mapa.get(az) || { azimute: az, horas: [] };
          const hNum = parseInt(String(hora).replace(/\D/g, ""), 10);
          const horaFmt = Number.isFinite(hNum)
            ? `às ${String(hNum).padStart(2, "0")}h`
            : `às ${hora}`;
          item.horas.push(`${horaFmt} (${ROTULO_ESTACAO[estacao] || estacao})`);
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
    const bloqueiosDoSetor = [...bloqueios.entries()].filter(
      ([az]) => diffAngular(az, centro) <= 22.5,
    );
    const horas = bloqueiosDoSetor.flatMap(([, bloqueio]) => bloqueio.horas);
    const bloqueioNaFrente =
      azimuteFachada !== null &&
      bloqueiosDoSetor.some(
        ([az]) => diffAngular(az, azimuteFachada) <= 90,
      );
    const afetaFachada = (naFrente && geraSombra) || bloqueioNaFrente;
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
    const obstruidos = amostrasDiurnas.filter((dado) =>
      horarioBloqueadoNaFachada(dado),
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

export function MapaEntorno({
  mapa,
  perfil,
  azimuteFachada,
  calculoSolar,
  modoMapa = "rgb",
  prediosSimulados = [],
  estacaoSelecionada = "Todas",
  onSelectEstacao,
  compacto = false,
}: {
  mapa: any;
  perfil: any[];
  azimuteFachada: number | null;
  calculoSolar?: any;
  modoMapa?: "rgb" | "fluxo";
  prediosSimulados?: PredioSimulado[];
  estacaoSelecionada?: EstacaoMapaEntorno;
  onSelectEstacao?: (estacao: EstacaoMapaEntorno) => void;
  compacto?: boolean;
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
  const infoEstacao = COR_ESTACAO_MAPA[estacaoSelecionada];

  const resumoEstacoes = ESTACOES_RELATORIO.map((est) => {
    const horarios = calculoSolar?.[est];
    let horasSol = 0;
    let horasBloq = 0;
    const pontosSol: {
      horaNum: number;
      horaLabel: string;
      azimute: number;
      elevacao: number;
      bloqueado: boolean;
      naFrente: boolean;
      solDireto: boolean;
    }[] = [];

    if (horarios && typeof horarios === "object") {
      for (const [horaStr, d] of Object.entries(horarios) as [string, any][]) {
        const az = Number(d?.azimute);
        const el = Number(d?.elevacao);
        if (!Number.isFinite(az) || !Number.isFinite(el) || el <= 0) continue;
        const naFrente =
          typeof d?.incidenciaFachada === "boolean"
            ? d.incidenciaFachada
            : azimuteFachada === null || diffAngular(az, azimuteFachada) <= 90;
        const bloqueado = horarioBloqueadoNaFachada(d);
        const solDireto = estadoDoPonto(d?.status) === "sol";
        if (bloqueado) horasBloq += 1;
        else if (solDireto) horasSol += 1;
        const horaNum = parseInt(String(horaStr).replace(/\D/g, ""), 10);
        pontosSol.push({
          horaNum: Number.isFinite(horaNum) ? horaNum : 0,
          horaLabel: Number.isFinite(horaNum)
            ? `${String(horaNum).padStart(2, "0")}h`
            : String(horaStr),
          azimute: az,
          elevacao: el,
          bloqueado,
          naFrente,
          solDireto,
        });
      }
    }
    pontosSol.sort((a, b) => a.horaNum - b.horaNum);
    return {
      estacao: est,
      rotulo: ROTULO_ESTACAO[est] || est,
      cor: COR_ESTACAO_MAPA[est].cor,
      horasSol,
      horasBloq,
      pontosSol,
    };
  });

  const dadosEstacaoAtiva =
    estacaoSelecionada === "Todas"
      ? null
      : resumoEstacoes.find((r) => r.estacao === estacaoSelecionada) || null;

  const pontosBrutos = (perfil || []).filter(
    (p) => p?.ponto && typeof p.anguloObstrucaoGraus === "number",
  );
  const principal: any = escolherObstaculoPrincipal(
    perfil,
    azimuteFachada,
    calculoSolar,
    estacaoSelecionada,
  );
  const poli: number[][] = mapa.poligonoXY || [];

  const pontosFoco = pontosBrutos.filter((p) => {
    const naFrente =
      azimuteFachada === null || diffAngular(p.azimute, azimuteFachada) <= 90;
    return (
      p === principal ||
      (naFrente &&
        obstaculoGeraSombraReal(p, calculoSolar, 15, 3, estacaoSelecionada) &&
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
          className={`block w-full ${compacto ? "" : "aspect-[16/9]"}`}
          style={compacto ? { aspectRatio: `${w} / ${h}` } : undefined}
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
                    x={-u * 4.0}
                    y={-u * 1.75}
                    width={u * 8.0}
                    height={u * 3.2}
                    rx={u * 1.4}
                    fill="#0F172A"
                    fillOpacity="0.80"
                  />
                  <text
                    x={0}
                    y={u * 0.65}
                    textAnchor="middle"
                    fontSize={u * 2.25}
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

            {/* Prédios simulados desenhados em escala real (metros) sobre a foto aérea */}
            {(prediosSimulados || [])
              .filter((pr) => pr.ativo)
              .map((pr) => {
                const azRad = (pr.azimuteGraus * Math.PI) / 180;
                const dCentro = pr.distanciaMetros + pr.profundidadeMetros / 2;
                const cx = obs.x + Math.sin(azRad) * dCentro;
                const cy = -(obs.y + Math.cos(azRad) * dCentro);
                return (
                  <g key={pr.id}>
                    <g transform={`translate(${cx}, ${cy}) rotate(${pr.azimuteGraus})`}>
                      <rect
                        x={-pr.larguraMetros / 2}
                        y={-pr.profundidadeMetros / 2}
                        width={pr.larguraMetros}
                        height={pr.profundidadeMetros}
                        rx={pr.tipo === "arvore" ? pr.larguraMetros / 2 : u * 0.35}
                        fill={pr.tipo === "arvore" ? "#3F8A4C" : "#A83246"}
                        fillOpacity="0.58"
                        stroke="#FFFFFF"
                        strokeWidth={u * 0.45}
                        strokeDasharray={`${u * 0.8} ${u * 0.5}`}
                      />
                    </g>
                    <g transform={`translate(${cx}, ${cy})`}>
                      <rect
                        x={-u * 6.4}
                        y={-u * 1.4}
                        width={u * 12.8}
                        height={u * 2.6}
                        rx={u * 0.7}
                        fill={pr.tipo === "arvore" ? "#2F6B3C" : "#882236"}
                        fillOpacity="0.92"
                        stroke="#FFFFFF"
                        strokeWidth={u * 0.16}
                      />
                      <text
                        x={0}
                        y={u * 0.4}
                        textAnchor="middle"
                        fontSize={u * 1.45}
                        fontWeight="800"
                        fill="#FFFFFF"
                      >
                        {`${pr.nome.slice(0, 14)} · ${pr.alturaMetros}m`}
                      </text>
                    </g>
                  </g>
                );
              })}

            {pontosBrutos.map((p) => {
              const naFrente =
                azimuteFachada === null ||
                diffAngular(p.azimute, azimuteFachada) <= 90;
              if (!naFrente) return null;
              const geraSombra = obstaculoGeraSombraReal(
                p,
                calculoSolar,
                15,
                3,
                estacaoSelecionada,
              );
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

            {/* Trajetória solar completa (nascer → meio-dia → pôr do sol) da estação selecionada */}
            {dadosEstacaoAtiva && dadosEstacaoAtiva.pontosSol.length > 0 && (() => {
              const rMax = Math.min(raioCone * 0.92, Math.min(w, h) * 0.44);
              const pts = dadosEstacaoAtiva.pontosSol.map((pt) => {
                const azRad = (pt.azimute * Math.PI) / 180;
                const elRad = (Math.max(0, Math.min(89, pt.elevacao)) * Math.PI) / 180;
                // Projeção de planta: sol baixo fica na borda externa, sol alto (verão ao meio-dia) passa próximo ao telhado
                const rProj = rMax * (0.22 + 0.78 * Math.cos(elRad));
                return {
                  ...pt,
                  x: obs.x + Math.sin(azRad) * rProj,
                  y: -obs.y - Math.cos(azRad) * rProj,
                };
              });
              const ptsNaFrente = pts.filter((p) => p.naFrente && (p.solDireto || p.bloqueado));
              const indicesLabel = new Set<number>([
                0,
                Math.floor(pts.length / 2),
                pts.length - 1,
              ]);
              return (
                <g>
                  {/* Arco completo da estação (tracejado suave no trecho atrás da fachada) */}
                  {pts.length > 1 && (
                    <>
                      <polyline
                        points={pts.map((pt) => `${pt.x},${pt.y}`).join(" ")}
                        fill="none"
                        stroke="#0F172A"
                        strokeOpacity="0.45"
                        strokeWidth={u * 0.95}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <polyline
                        points={pts.map((pt) => `${pt.x},${pt.y}`).join(" ")}
                        fill="none"
                        stroke={dadosEstacaoAtiva.cor}
                        strokeOpacity="0.72"
                        strokeWidth={u * 0.48}
                        strokeDasharray={`${u * 1.1} ${u * 0.7}`}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </>
                  )}
                  {/* Destaque sólido no trecho em que o sol efetivamente incide na fachada */}
                  {ptsNaFrente.length > 1 && (
                    <polyline
                      points={ptsNaFrente.map((pt) => `${pt.x},${pt.y}`).join(" ")}
                      fill="none"
                      stroke={dadosEstacaoAtiva.cor}
                      strokeOpacity="1"
                      strokeWidth={u * 0.72}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  {/* Raios sutis nos horários de incidência na fachada */}
                  {ptsNaFrente.map((pt) => (
                    <line
                      key={`raio-${pt.horaLabel}`}
                      x1={obs.x}
                      y1={-obs.y}
                      x2={pt.x}
                      y2={pt.y}
                      stroke={pt.bloqueado ? "#FB7185" : dadosEstacaoAtiva.cor}
                      strokeOpacity={pt.bloqueado ? 0.45 : 0.32}
                      strokeWidth={u * 0.2}
                      strokeDasharray={`${u * 0.65} ${u * 0.65}`}
                    />
                  ))}
                  {/* Pontos horários ao longo do arco da estação */}
                  {pts.map((pt, idx) => {
                    const ativoFachada = pt.naFrente && (pt.solDireto || pt.bloqueado);
                    return (
                      <g key={pt.horaLabel}>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={u * (indicesLabel.has(idx) ? 1.05 : ativoFachada ? 0.78 : 0.52)}
                          fill={
                            pt.bloqueado
                              ? "#E11D48"
                              : ativoFachada
                                ? dadosEstacaoAtiva.cor
                                : "#1E293B"
                          }
                          stroke={ativoFachada || pt.bloqueado ? "#FFFFFF" : dadosEstacaoAtiva.cor}
                          strokeWidth={u * 0.26}
                        />
                        {indicesLabel.has(idx) && (
                          <g transform={`translate(${pt.x}, ${pt.y - u * 1.9})`}>
                            <rect
                              x={-u * 2.5}
                              y={-u * 1.15}
                              width={u * 5.0}
                              height={u * 2.15}
                              rx={u * 0.9}
                              fill="#0F172A"
                              fillOpacity="0.9"
                              stroke={pt.bloqueado ? "#FB7185" : dadosEstacaoAtiva.cor}
                              strokeWidth={u * 0.16}
                            />
                            <text
                              x={0}
                              y={u * 0.35}
                              textAnchor="middle"
                              fontSize={u * 1.35}
                              fontWeight="800"
                              fill="#FFFFFF"
                            >
                              {pt.horaLabel}
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })()}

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
                  {estacaoSelecionada === "Todas"
                    ? "BLOQUEIO SOLAR"
                    : `BLOQUEIO · ${infoEstacao.rotulo.toUpperCase()}`}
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

            {!callout && (() => {
              const semSolNaEstacao =
                Boolean(dadosEstacaoAtiva) &&
                dadosEstacaoAtiva!.horasSol === 0 &&
                dadosEstacaoAtiva!.horasBloq === 0;
              const textoSelo = semSolNaEstacao
                ? `${infoEstacao.rotulo.toUpperCase()} · SEM SOL DIRETO NA FACHADA`
                : estacaoSelecionada === "Todas"
                  ? "SEM BLOQUEIO SOLAR NA FACHADA"
                  : `SEM OBSTRUÇÃO NO ${infoEstacao.rotulo.toUpperCase()}`;
              const larguraSelo = semSolNaEstacao ? u * 33.5 : u * 27.5;
              return (
                <g
                  transform={`translate(${svgX + w - larguraSelo - u * 2}, ${
                    svgY + h - u * 5.2
                  })`}
                >
                  <rect
                    x={0}
                    y={0}
                    width={larguraSelo}
                    height={u * 3.6}
                    rx={u * 1.8}
                    fill={semSolNaEstacao ? "#1E293B" : "#064E3B"}
                    fillOpacity="0.92"
                    stroke={semSolNaEstacao ? infoEstacao.cor : "#34D399"}
                    strokeWidth={u * 0.18}
                  />
                  <text
                    x={larguraSelo / 2}
                    y={u * 2.3}
                    textAnchor="middle"
                    fontSize={u * 1.35}
                    fontWeight="800"
                    fill="#F8FAFC"
                  >
                    {textoSelo}
                  </text>
                </g>
              );
            })()}

            <g
              transform={`translate(${svgX + w - u * (estacaoSelecionada === "Todas" ? 19.5 : 26.5)}, ${
                svgY + u * 2.1
              })`}
            >
              <rect
                x={0}
                y={0}
                width={u * (estacaoSelecionada === "Todas" ? 17.6 : 24.6)}
                height={u * 3.4}
                rx={u * 1.7}
                fill="#0F172A"
                fillOpacity="0.8"
                stroke={estacaoSelecionada === "Todas" ? "none" : infoEstacao.cor}
                strokeWidth={u * 0.18}
              />
              <text
                x={u * (estacaoSelecionada === "Todas" ? 8.8 : 12.3)}
                y={u * 2.25}
                textAnchor="middle"
                fontSize={u * 1.45}
                fontWeight="700"
                fill={
                  estacaoSelecionada !== "Todas"
                    ? infoEstacao.cor
                    : mostrarFluxo
                      ? "#FDE68A"
                      : "#E2E8F0"
                }
              >
                {`${estacaoSelecionada !== "Todas" ? `${infoEstacao.rotulo.toUpperCase()} · ` : ""}${
                  mostrarFluxo
                    ? "FLUXO SOLAR"
                    : ehRgb
                      ? `ORTOFOTO ${mapa.imagemAno || "DSM"}`
                      : ehHillshade
                        ? `RELEVO DSM ${mapa.imagemAno || ""}`
                        : `DSM ${mapa.imagemAno || "SATÉLITE"}`
                }`}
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
        {(prediosSimulados || []).some((pr) => pr.ativo) && (
          <li className="flex items-center gap-1.5">
            <i className="inline-block h-2.5 w-3 rounded-[2px] border border-[#882236] bg-[#A83246]/70" />
            Prédio ou árvore inserida
          </li>
        )}
        {estacaoSelecionada !== "Todas" && (
          <li className="flex items-center gap-1.5">
            <i
              className="inline-block h-0.5 w-4 rounded-full"
              style={{ backgroundColor: infoEstacao.cor }}
            />
            Direção do sol ({infoEstacao.rotulo})
          </li>
        )}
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

      {calculoSolar && !onSelectEstacao && (
        <p className="legenda">
          Horários por estação:{" "}
          {resumoEstacoes
            .map((e) =>
              e.horasBloq > 0
                ? `${e.rotulo.toLowerCase()}, ${e.horasBloq} com bloqueio`
                : `${e.rotulo.toLowerCase()}, ${e.horasSol} com sol livre`,
            )
            .join("; ")}
          .
        </p>
      )}
      {calculoSolar && onSelectEstacao && (
        <div className="mt-1.5 grid grid-cols-4 gap-1.5">
          {resumoEstacoes.map((item) => {
            const ativo = estacaoSelecionada === item.estacao;
            const clicavel = Boolean(onSelectEstacao);
            return (
              <button
                key={item.estacao}
                type="button"
                disabled={!clicavel}
                onClick={() =>
                  onSelectEstacao?.(ativo ? "Todas" : item.estacao)
                }
                className={`flex items-center justify-between gap-1 rounded-lg border px-2 py-1 text-left transition-colors ${
                  ativo
                    ? "border-[#18221F] bg-[#18221F] text-white"
                    : "border-[#DCE4DF] bg-white text-[#18221F]"
                } ${clicavel ? "cursor-pointer hover:border-[#255841]" : "cursor-default"}`}
                title={
                  clicavel
                    ? `Ver obstáculos e direção do sol no ${item.rotulo} (clique novamente para voltar a Todas)`
                    : undefined
                }
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <span
                    className="size-2 rounded-full shrink-0"
                    style={{ backgroundColor: item.cor }}
                  />
                  <span className="text-[8.5px] font-bold truncate">
                    {item.rotulo}
                  </span>
                </span>
                <span
                  className={`text-[8px] font-mono font-semibold shrink-0 ${
                    ativo
                      ? "text-white/90"
                      : item.horasBloq > 0
                        ? "text-rose-700"
                        : "text-emerald-700"
                  }`}
                >
                  {item.horasBloq > 0
                    ? `${item.horasBloq}h bloq.`
                    : `${item.horasSol}h livre`}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
function CartaSolarPainel({
  fachadaAtual,
  sombreamentoReal,
  perfilHorizonte: perfilHorizonteProp,
  calculoSolarAtual,
  percentualReal,
  fonteSombreamentoResumo,
  obstrucaoPrincipal,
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
    perfilHorizonteProp ??
    sombreamentoReal?.perfil ??
    sombreamentoReal?.perfil_horizonte ??
    [];
  const resumoSolar = resumoSolarGerado(
    calculoSolarAtual,
    rotuloFachada,
    percentualReal,
  );

  return (
    <div className="space-y-4">
      <div>
        <h4 className="text-display text-xl font-semibold text-[#14261E]">
          Carta solar da fachada {rotuloFachada}
        </h4>
        {divergeDoInformado && (
          <p className="text-xs text-[#52605B] mt-1">
            Orientação nominal informada: {fachadaAtual}; o contorno predial indica{" "}
            <strong>{Math.round(azReal)}°</strong>.
          </p>
        )}

        <p className="text-sm text-[#18221F] leading-relaxed mt-2">{resumoSolar}</p>
      </div>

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

              return (
                <div className="grid md:grid-cols-[1.25fr_0.75fr] gap-4 items-start">
                  <div className="border border-[#DCE4DF] rounded-xl p-1.5 sm:p-3">
                    <svg
                      viewBox="50 18 280 264"
                      className="w-full h-auto max-h-[460px]"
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
                        x={cx - raio * 0.48}
                        y={cy + raio * 0.48}
                        textAnchor="middle"
                        paintOrder="stroke"
                        stroke="#FFFFFF"
                        strokeWidth="3"
                        className="fill-[#7A8883] text-[9.5px] font-mono font-bold"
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
                        x={cx - raio * 0.24}
                        y={cy + raio * 0.24}
                        textAnchor="middle"
                        paintOrder="stroke"
                        stroke="#FFFFFF"
                        strokeWidth="3"
                        className="fill-[#7A8883] text-[9.5px] font-mono font-bold"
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
                        className="fill-[#52605B] text-[13px] font-black"
                      >
                        N
                      </text>
                      <text
                        x={cx}
                        y={cy + raio + 17}
                        textAnchor="middle"
                        className="fill-[#52605B] text-[13px] font-black"
                      >
                        S
                      </text>
                      <text
                        x={cx + raio + 14}
                        y={cy + 4}
                        textAnchor="middle"
                        className="fill-[#52605B] text-[13px] font-black"
                      >
                        L
                      </text>
                      <text
                        x={cx - raio - 14}
                        y={cy + 4}
                        textAnchor="middle"
                        className="fill-[#52605B] text-[13px] font-black"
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
                            const elev = Number(d.elevacao) || 0;
                            if (elev <= 0) return null;
                            const r = elevacaoParaRaio(elev, raio) + 14;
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
                                paintOrder="stroke"
                                stroke="#FFFFFF"
                                strokeWidth="3.5"
                                className="fill-[#2E3532] text-[10.5px] font-mono font-bold"
                              >
                                {String(h).padStart(2, "0")}h
                              </text>
                            );
                          },
                        )}
                    </svg>

                    <div className="space-y-2 pt-2.5 border-t border-[#EEF3F0]">
                      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs font-semibold text-[#3C4A44]">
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
                      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 pb-1 text-[11px] text-[#52605B]">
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

                  <div className="grid gap-3">
                    <div className="bg-white rounded-xl border border-[#DCE4DF] border-t-2 border-t-[#255841] p-3">
                      <p className="text-xs font-bold text-[#255841]">
                        {fonteSombreamentoResumo === "perfil_real_dsm"
                          ? "Insolação medida com o entorno real"
                          : "Insolação estimada"}
                      </p>
                      {percentualReal != null ? (
                        <>
                          <p className="text-2xl font-black font-mono text-[#255841] mt-1 leading-none tabular-nums">
                            {percentualReal}%
                          </p>
                          <p className="text-xs text-[#52605B] mt-1 leading-snug">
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
                      <p className="text-xs font-bold text-[#52605B]">
                        Como ler este gráfico
                      </p>
                      <p className="text-[13px] text-[#18221F] mt-1 leading-relaxed">
                        A faixa verde mostra o campo de visão da janela: do{" "}
                        <strong>{ini}</strong> ao <strong>{fim}</strong>.{" "}
                        {pathMascara
                          ? "A mancha rosa indica onde prédios ou árvores vizinhas tapam o céu."
                          : ""}
                      </p>
                    </div>

                    {obstrucaoPrincipal && (
                      <div className="bg-rose-50/90 rounded-xl border border-rose-200 border-l-4 border-l-rose-600 p-3">
                        <p className="text-xs font-bold text-rose-800">
                          Maior obstrução solar ({obstrucaoPrincipal.direcao})
                        </p>
                        <p className="text-[13px] text-rose-950 mt-1 leading-relaxed">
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

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {["Verao", "Outono", "Inverno", "Primavera"].map((estacao) => {
          const ensolaradas = horasComSol(calculoSolarAtual?.[estacao]).length;
          return (
            <div key={estacao} className="border border-[#DCE4DF] rounded-xl p-3">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#52605B]">
                <i
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: CORES_ESTACAO[estacao] }}
                />
                {ROTULO_ESTACAO[estacao]}
              </p>
              <p className="text-lg font-bold text-[#18221F] mt-0.5">
                {ensolaradas}{" "}
                <span className="text-xs font-medium text-[#52605B]">
                  {ensolaradas === 1 ? "horário com sol" : "horários com sol"}
                </span>
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function VectorZoneamento() {
  const { obraId } = Route.useSearch();
  const runtimeConfig = useSimulacaoRuntimeConfig();
  const { sessao, atualizarUsosRealizados } = useSessaoAcesso();
  const googleMapsApiKey = runtimeConfig.googleMapsApiKey || GOOGLE_MAPS_API_KEY;
  const google3DTilesKey =
    runtimeConfig.google3DTilesKey ||
    runtimeConfig.googleMapsApiKey ||
    GOOGLE_MAPS_API_KEY;
  const codigoSessao = sessao?.codigo ?? "";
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
  const [avisoParedes, setAvisoParedes] = useState("");
  const [paredeSelecionadaAz, setParedeSelecionadaAz] = useState<number | null>(
    null,
  );
  const [azimuteConfirmadoUsuario, setAzimuteConfirmadoUsuario] = useState<
    number | null
  >(null);
  const [incluirPotencialCondominio, setIncluirPotencialCondominio] =
    useState(false);
  const [areaTelhadoManualM2, setAreaTelhadoManualM2] = useState("");
  const [vista3DLaudo, setVista3DLaudo] = useState<CapturaSimulador3D | null>(
    null,
  );
  const [ambientesWellness, setAmbientesWellness] = useState<
    AmbienteWellnessConfigurado[]
  >(() => [
    {
      id: "ambiente-wellness-1",
      nome: "Suíte / Dormitório",
      config: criarConfigWellnessPadrao("quarto", false),
    },
  ]);
  const [ambienteSelecionadoWellnessId, setAmbienteSelecionadoWellnessId] =
    useState("ambiente-wellness-1");
  const proximoIdAmbienteWellness = useRef(2);
  const ambienteSelecionadoWellness =
    ambientesWellness.find(
      (ambiente) => ambiente.id === ambienteSelecionadoWellnessId,
    ) ?? ambientesWellness[0];
  const configWellness =
    ambienteSelecionadoWellness?.config ?? criarConfigWellnessPadrao("quarto", false);

  const atualizarConfigWellness = (config: ConfigWellnessInterno) => {
    setAmbientesWellness((atuais) =>
      atuais.map((ambiente) =>
        ambiente.id === ambienteSelecionadoWellnessId
          ? { ...ambiente, config }
          : ambiente,
      ),
    );
  };

  const adicionarAmbienteWellness = () => {
    const id = `ambiente-wellness-${proximoIdAmbienteWellness.current++}`;
    setAmbientesWellness((atuais) => [
      ...atuais,
      {
        id,
        nome: `Cômodo ${atuais.length + 1}`,
        config: criarConfigWellnessPadrao("quarto", false),
      },
    ]);
    setAmbienteSelecionadoWellnessId(id);
  };

  const alterarNomeAmbienteWellness = (nome: string) => {
    setAmbientesWellness((atuais) =>
      atuais.map((ambiente) =>
        ambiente.id === ambienteSelecionadoWellnessId
          ? { ...ambiente, nome }
          : ambiente,
      ),
    );
  };

  const removerAmbienteWellnessSelecionado = () => {
    const restantes = ambientesWellness.filter(
      (ambiente) => ambiente.id !== ambienteSelecionadoWellnessId,
    );
    setAmbientesWellness(restantes);
    setAmbienteSelecionadoWellnessId(restantes[0]?.id ?? "");
  };
  const [modoMapaEntorno, setModoMapaEntorno] = useState<"rgb" | "fluxo">(
    "rgb",
  );
  const [estacaoMapaEntorno, setEstacaoMapaEntorno] =
    useState<EstacaoMapaEntorno>("Todas");

  useEffect(() => {
    if (form.lat === null || form.lng === null) {
      setParedesDetectadas([]);
      setParedeSelecionadaAz(null);
      setBuscandoParedes(false);
      return;
    }

    let cancelado = false;
    setBuscandoParedes(true);
    setAvisoParedes("");
    setParedeSelecionadaAz(null);

    fetch("/api/paredes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(codigoSessao ? { "x-vectorx-codigo": codigoSessao } : {}),
      },
      body: JSON.stringify({ lat: form.lat, lng: form.lng }),
    })
      .then((res) => {
        if (!res.ok) throw new Error(`paredes: HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (cancelado) return;
        if (
          data?.disponivel &&
          Array.isArray(data.paredes) &&
          data.paredes.length > 0
        ) {
          setParedesDetectadas(data.paredes);
        } else {
          setParedesDetectadas([]);
          setAvisoParedes(
            "Não encontramos um telhado neste ponto. Clique no mapa bem em cima do prédio ou escolha a fachada abaixo.",
          );
        }
      })
      .catch((erro) => {
        console.error("[fachadas] detecção falhou:", erro);
        if (cancelado) return;
        setParedesDetectadas([]);
        setAvisoParedes(
          "A detecção automática de fachadas não respondeu agora. Escolha a fachada abaixo para continuar.",
        );
      })
      .finally(() => {
        if (!cancelado) setBuscandoParedes(false);
      });

    return () => {
      cancelado = true;
    };
  }, [form.lat, form.lng, codigoSessao]);

  const router = useRouter();

  const voltar = () => {
    if (window.history.length > 1) router.history.back();
    else router.navigate({ to: "/" });
  };

  const [loading, setLoading] = useState(false);
  const [erroAnalise, setErroAnalise] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState(false);
  const [localConfirmado, setLocalConfirmado] = useState(false);
  const [erroLocalizacao, setErroLocalizacao] = useState("");
  const [formAberto, setFormAberto] = useState(false);
  const [dadosBioclimaticos, setDadosBioclimaticos] = useState<any>(null);
  const [alturaJanelaSimulada, setAlturaJanelaSimulada] =
    useState<number | null>(null);
  const [abaAtiva, setAbaAtiva] = useState<"painel" | "laudo">("painel");
  const [moduloPainel, setModuloPainel] = useState<
    | "horarios"
    | "avancado"
    | "carta"
    | "comodos"
    | "entorno"
    | "clima"
    | "wellness"
  >("horarios");
  const [exportandoPdf, setExportandoPdf] = useState(false);
  const [modalMarcaAberto, setModalMarcaAberto] = useState(false);
  const [prediosSimulados, setPrediosSimulados] = useState<PredioSimulado[]>([]);
  const [remocoesEntorno, setRemocoesEntorno] = useState<RemocaoEntorno[]>([]);
  /** Onde fica a janela na parede (0 a 1); null = não informado, usa o meio. */
  const [posicaoJanela, setPosicaoJanela] = useState<number | null>(null);
  const [obstaculosConfirmados, setObstaculosConfirmados] = useState<string[]>([]);
  const painelInserirRef = useRef<HTMLDivElement | null>(null);
  const [simuladorPredioAberto, setSimuladorPredioAberto] = useState(false);
  const [marcaLaudo, setMarcaLaudo] = useState<{
    nomeEscritorio: string;
    registroProfissional: string;
    logoDataUrl: string;
  }>(() => {
    if (typeof window === "undefined") {
      return { nomeEscritorio: "", registroProfissional: "", logoDataUrl: "" };
    }
    try {
      const salvo = window.localStorage.getItem("vectorx_marca_laudo_v1");
      if (salvo) {
        const parsed = JSON.parse(salvo);
        return {
          nomeEscritorio: String(parsed?.nomeEscritorio || ""),
          registroProfissional: String(parsed?.registroProfissional || ""),
          logoDataUrl: String(parsed?.logoDataUrl || ""),
        };
      }
    } catch {
      // ignore
    }
    return { nomeEscritorio: "", registroProfissional: "", logoDataUrl: "" };
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(
        "vectorx_marca_laudo_v1",
        JSON.stringify(marcaLaudo),
      );
    } catch {
      // ignore quota errors
    }
  }, [marcaLaudo]);

  const handleUploadLogoMarca = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error("Escolha uma logo com até 2 MB (PNG, JPG ou SVG).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setMarcaLaudo((prev) => ({ ...prev, logoDataUrl: reader.result as string }));
        toast.success("Logo aplicada ao relatório White-Label!");
      }
    };
    reader.readAsDataURL(file);
  };

  const temMarcaPersonalizada = Boolean(
    marcaLaudo.nomeEscritorio.trim() || marcaLaudo.logoDataUrl,
  );
  const assinaturaRodapeLaudo = marcaLaudo.nomeEscritorio.trim()
    ? `${marcaLaudo.nomeEscritorio.trim()}${marcaLaudo.registroProfissional.trim() ? ` · ${marcaLaudo.registroProfissional.trim()}` : ""}`
    : "Vector-X";

  const relatorioRef = useRef<HTMLDivElement>(null);
  const simuladorSectionRef = useRef<HTMLElement>(null);
  const modulosPainelRef = useRef<HTMLDivElement>(null);

  const abrirModuloPainel = (
    mod: "horarios" | "avancado" | "carta" | "comodos" | "entorno" | "clima",
  ) => {
    setModuloPainel(mod);
    window.setTimeout(() => {
      modulosPainelRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 40);
  };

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
      !form.nomeProjeto ||
      !form.tipoImovel
    ) {
      toast.error(
        "Preencha os campos obrigatórios (Tipo de imóvel, Rua, Cidade, UF, Fachada e Projeto)",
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
    setErroAnalise(null);
    const gerarIdSeguro = () => {
      if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
      }
      return `vx-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    };
    const analiseId = obraId || gerarIdSeguro();
    setLoading(true);
    // Pré-carrega CesiumJS em paralelo apenas no desktop (no celular prioriza banda total para o POST)
    if (typeof window !== "undefined" && window.innerWidth >= 768) {
      precarregarCesium();
    }
    const enderecoCompleto = `${form.logradouro}${form.numero ? ", " + form.numero : ""}${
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
      // Usa o proxy same-origin /api/analise-solar (Cloudflare -> n8n), eliminando falhas de CORS/QUIC em 4G/5G no celular
      let codigoAcesso = sessao?.codigo || "";
      if (!codigoAcesso) {
        try {
          codigoAcesso =
            window.localStorage.getItem("vectorx_codigo_acesso_v1") || "";
        } catch {
          // ignore
        }
      }
      const res = await fetch("/api/analise-solar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(codigoAcesso ? { "x-vectorx-codigo": codigoAcesso } : {}),
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        let detalheErro = `HTTP ${res.status}`;
        try {
          const errJson = (await res.json()) as { erro?: string; detalhe?: string };
          if (errJson?.erro) {
            detalheErro = errJson.detalhe
              ? `${errJson.erro} — ${errJson.detalhe}`
              : errJson.erro;
          }
        } catch {
          const txt = await res.text().catch(() => "");
          if (txt) detalheErro = `HTTP ${res.status}: ${txt.slice(0, 120)}`;
        }
        throw new Error(detalheErro);
      }

      const usosHeader = res.headers.get("X-VectorX-Usos-Realizados");
      if (usosHeader !== null) {
        const usosNum = Number(usosHeader);
        if (Number.isFinite(usosNum)) {
          atualizarUsosRealizados(usosNum);
        }
      }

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

      setAlturaJanelaSimulada(null);
      setDadosBioclimaticos(analiseNormalizada);
      setErroAnalise(null);
      try {
        await persistirAnaliseVectorX(analiseId, analiseNormalizada);
      } catch (saveErr) {
        console.warn("Falha não-crítica ao salvar histórico da análise:", saveErr);
      }
      toast.success("Mapeamento concluído!");
    } catch (err) {
      console.error("Erro ao processar IA:", err);
      const detalhe =
        err instanceof Error && err.message ? err.message.slice(0, 160) : "Erro desconhecido";
      const msgFinal = `Falha ao processar a análise: ${detalhe}`;
      setErroAnalise(msgFinal);
      toast.error(msgFinal);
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

  const climaInmetLaudo = useMemo(() => {
    const latNum = Number(dadosBioclimaticos?.lat ?? form.lat);
    const lngNum = Number(dadosBioclimaticos?.lng ?? form.lng);
    return resolverClimaParaEndereco({
      municipio: dadosBioclimaticos?.municipio || form.cidade,
      uf: dadosBioclimaticos?.uf || form.uf,
      nomeEstacao: dadosBioclimaticos?.nome_estacao,
      lat: Number.isFinite(latNum) ? latNum : null,
      lng: Number.isFinite(lngNum) ? lngNum : null,
    });
  }, [
    dadosBioclimaticos?.lat,
    dadosBioclimaticos?.lng,
    dadosBioclimaticos?.municipio,
    dadosBioclimaticos?.uf,
    dadosBioclimaticos?.nome_estacao,
    form.lat,
    form.lng,
    form.cidade,
    form.uf,
  ]);

  const chuvaMilimetros =
    (typeof climaInmetLaudo?.estacao?.chuvaAnualMm === "number" &&
    Number.isFinite(climaInmetLaudo.estacao.chuvaAnualMm) &&
    climaInmetLaudo.estacao.chuvaAnualMm > 0
      ? climaInmetLaudo.estacao.chuvaAnualMm
      : null) ??
    extrairMm(dadosBioclimaticos?.potencial_hidrico?.precipitacao_mm) ??
    extrairMm(dadosBioclimaticos?.potencial_hidrico?.precipitacao_anual_mm) ??
    extrairMm(dadosBioclimaticos?.potencial_hidrico?.indice_chuvas) ??
    extrairMm(dadosBioclimaticos?.clima?.precipitacao_mm) ??
    extrairMm(dadosBioclimaticos?.clima?.indice_chuvas);

  const areaTelhadoManualNum = Number(areaTelhadoManualM2.replace(",", "."));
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
    {
      tipoImovel: form.tipoImovel || dadosBioclimaticos?.tipo_imovel || null,
      areaManualM2:
        Number.isFinite(areaTelhadoManualNum) && areaTelhadoManualNum > 0
          ? areaTelhadoManualNum
          : null,
    },
  );

  const andarAnalise = Number(dadosBioclimaticos?.andar ?? form.andar ?? 0);
  const alturaJanelaAnalise =
    Number(
      dadosBioclimaticos?.alturaJanelaUsada ??
        sombreamentoReal?.alturaJanelaUsada,
    ) ||
    (Number.isFinite(andarAnalise) && andarAnalise > 0
      ? andarAnalise * 3 + 1.5
      : 1.5);
  const alturaJanelaAtiva =
    alturaJanelaSimulada ?? alturaJanelaAnalise;

  const azimuteFachadaAtual = useMemo(() => {
    if (
      typeof azimuteConfirmadoUsuario === "number" &&
      Number.isFinite(azimuteConfirmadoUsuario)
    ) {
      return azimuteConfirmadoUsuario;
    }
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
    azimuteConfirmadoUsuario,
    fachadaAtual,
    sombreamentoReal?.azimute_fachada_usado,
    sombreamentoReal?.azimuteFachadaUsado,
  ]);

  const perfilHorizonteServico =
    dadosBioclimaticos?.horizontePerfil ??
    sombreamentoReal?.perfil_horizonte ??
    sombreamentoReal?.perfil ??
    [];

  const mapaDaAnalise = sombreamentoReal?.mapa ?? dadosBioclimaticos?.horizonteMapa;
  const modeloDaAnalise =
    sombreamentoReal?.modelo3D ?? dadosBioclimaticos?.horizonteModelo3D ?? mapaDaAnalise?.modelo3D;

  // As retiradas valem só para o endereço em que foram feitas
  const chaveLocalAnalise = `${dadosBioclimaticos?.lat ?? form.lat},${dadosBioclimaticos?.lng ?? form.lng}`;
  useEffect(() => {
    setRemocoesEntorno([]);
    setPosicaoJanela(null);
    setObstaculosConfirmados([]);
  }, [chaveLocalAnalise]);

  const paramsJanela = useMemo(() => {
    const azimuteFachada = azimuteFachadaAtual;
    const parede = paredeDaFachada(
      mapaDaAnalise?.poligonoXY,
      azimuteFachada,
      mapaDaAnalise?.observador,
    );
    const lat = Number(dadosBioclimaticos?.lat ?? form.lat);
    const lng = Number(dadosBioclimaticos?.lng ?? form.lng);
    if (!parede || azimuteFachada === null || !lat || !lng) return null;
    return {
      modelo3D: modeloDaAnalise,
      poligonoXY: mapaDaAnalise?.poligonoXY as number[][],
      parede,
      azimuteFachada,
      alturaJanelaM: alturaJanelaAnalise,
      lat,
      lng,
      uf: (dadosBioclimaticos?.uf || form.uf) as string,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dadosBioclimaticos, azimuteFachadaAtual, alturaJanelaAnalise]);

  // Sem relevo ou sem contorno do prédio, fica valendo a leitura do serviço
  const leituraNaJanela = useMemo(
    () =>
      paramsJanela && precisaRelerEntorno(perfilHorizonteServico, posicaoJanela !== null)
        ? lerEntornoNaJanela(paramsJanela, posicaoJanela ?? MEIO_DA_PAREDE)
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [paramsJanela, posicaoJanela],
  );
  const perfilHorizonteOriginal = leituraNaJanela?.perfil ?? perfilHorizonteServico;
  const observadorEntorno =
    leituraNaJanela?.observador ??
    sombreamentoReal?.mapa?.observador ??
    dadosBioclimaticos?.horizonteMapa?.observador ??
    null;

  const perfilHorizonteBase = useMemo(
    () =>
      aplicarRemocoesNoPerfil(perfilHorizonteOriginal, remocoesEntorno, {
        modelo3D: modeloDaAnalise,
        alturaJanelaM: alturaJanelaAnalise,
        azimuteFachada: azimuteFachadaAtual,
        poligonoImovelXY: mapaDaAnalise?.poligonoXY,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      dadosBioclimaticos,
      leituraNaJanela,
      remocoesEntorno,
      alturaJanelaAnalise,
      azimuteFachadaAtual,
    ],
  );

  const perfilHorizonteReal = useMemo(
    () =>
      mesclarPerfilComPredios(
        perfilHorizonteBase,
        prediosSimulados,
        alturaJanelaAnalise,
        observadorEntorno,
      ),
    [perfilHorizonteBase, prediosSimulados, alturaJanelaAnalise, observadorEntorno],
  );

  /** Mesmas retiradas e volumes inseridos, aplicados a outra leitura do entorno. */
  const ajustarPerfil = (
    perfil: any[],
    observador: { x: number; y: number } | null,
    remocoes: RemocaoEntorno[],
  ) =>
    mesclarPerfilComPredios(
      aplicarRemocoesNoPerfil(perfil, remocoes, {
        modelo3D: modeloDaAnalise,
        alturaJanelaM: alturaJanelaAnalise,
        azimuteFachada: azimuteFachadaAtual,
        poligonoImovelXY: mapaDaAnalise?.poligonoXY,
      }),
      prediosSimulados,
      alturaJanelaAnalise,
      observador,
    );

  const faixaParede = useMemo(
    () =>
      paramsJanela
        ? faixaDeSolNaParede(paramsJanela, (l) =>
            ajustarPerfil(l.perfil, l.observador, remocoesEntorno),
          )
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [paramsJanela, remocoesEntorno, prediosSimulados],
  );
  // Com a janela marcada o resultado já é o daquele ponto; a faixa só vale sem marcação
  const estacoesIncertas =
    posicaoJanela === null ? (faixaParede ?? []).filter((e) => e.variaMuito) : [];

  const obstaculoPerto = useMemo(
    () =>
      paramsJanela
        ? obstaculoPertoDaJanela(paramsJanela, perfilHorizonteReal, (remocao) =>
            ajustarPerfil(perfilHorizonteOriginal, observadorEntorno, [
              ...remocoesEntorno,
              remocao,
            ]),
          )
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [paramsJanela, perfilHorizonteReal],
  );
  const perguntarObstaculo =
    obstaculoPerto && !obstaculosConfirmados.includes(obstaculoPerto.remocao.id)
      ? obstaculoPerto
      : null;
  const descricaoJanela = !paramsJanela
    ? null
    : posicaoJanela === null
      ? "meio da parede (posição da janela não informada)"
      : `marcada a ${formatarNumero(posicaoJanela * paramsJanela.parede.comprimentoM, 1)} m da ponta ${paramsJanela.parede.ladoA.toLowerCase()} da parede`;

  const telhadoCompartilhado = telhadoEhCompartilhado(
    form.tipoImovel,
    andarAnalise,
  );
  const tarifas = tarifasDoMunicipio(
    dadosBioclimaticos?.municipio || form.cidade,
    dadosBioclimaticos?.uf || form.uf,
  );
  const economiaAgua = telhadoCompartilhado
    ? null
    : calcularEconomiaAgua(chuvaMilimetros, areaTelhado.areaM2, tarifas);
  const economiaSolar = potencialFotovoltaico && !telhadoCompartilhado
    ? calcularEconomiaSolar(potencialFotovoltaico.geracaoAnualMaximaKwh, null, tarifas)
    : null;

  const exportarPDF = async () => {
    if (exportandoPdf) return;
    setExportandoPdf(true);
    const abaAnterior = abaAtiva;
    const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));
    try {
      if (abaAnterior !== "laudo") setAbaAtiva("laudo");
      // O relatório monta em A4; sem imagem de satélite, espera os contornos da planta
      await pausa(520);
      await entornoPlanta.aguardar();
      await pausa(300);
      await gerarPDFPaginado(
        relatorioRef,
        `Relatorio_Bioclimatico_${(form.nomeProjeto || "VectorX").replace(
          /\s+/g,
          "_",
        )}`,
      );
    } finally {
      if (abaAnterior !== "laudo") {
        setAbaAtiva(abaAnterior);
      }
      setExportandoPdf(false);
    }
  };

  const percentualServico = dadosBioclimaticos?.resumo?.percentualIluminacao;
  const fonteSombreamentoResumo =
    dadosBioclimaticos?.resumo?.fonteSombreamento;
  const calculoSolarServico =
    dadosBioclimaticos?.classificacao || dadosBioclimaticos?.calculo_solar;
  const { calculo: calculoSolarOriginal, percentual: percentualOriginal } = useMemo(() => {
    if (!leituraNaJanela || azimuteFachadaAtual === null) {
      return { calculo: calculoSolarServico, percentual: percentualServico };
    }
    const r = recalcularSolarNaJanela(
      calculoSolarServico,
      leituraNaJanela.perfil,
      azimuteFachadaAtual,
    );
    return { calculo: r.calculo, percentual: r.percentual ?? percentualServico };
  }, [calculoSolarServico, percentualServico, leituraNaJanela, azimuteFachadaAtual]);
  const { calculo: calculoSolarBase, percentual: percentualBase } = useMemo(
    () =>
      recalcularSolarComRemocoes(
        calculoSolarOriginal,
        perfilHorizonteOriginal,
        perfilHorizonteBase,
        azimuteFachadaAtual,
        percentualOriginal,
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [calculoSolarOriginal, perfilHorizonteBase, azimuteFachadaAtual, percentualOriginal],
  );

  const { calculo: calculoSolarAtual, impacto: impactoPredios } = useMemo(
    () =>
      recalcularSolarComPredios(
        calculoSolarBase,
        prediosSimulados,
        alturaJanelaAnalise,
        percentualBase,
      ),
    [calculoSolarBase, prediosSimulados, alturaJanelaAnalise, percentualBase],
  );

  const percentualReal =
    impactoPredios.qtdAtivos > 0
      ? impactoPredios.percentualDepois
      : percentualBase;

  const prediosSimuladosAtivos = useMemo(
    () => prediosSimulados.filter((p) => p.ativo),
    [prediosSimulados],
  );
  const resumoPrediosSimulados =
    [
      ...prediosSimuladosAtivos.map(
        (p) =>
          `inserido: ${p.nome} (${p.alturaMetros} m a ${p.distanciaMetros} m · Az ${p.azimuteGraus}°)`,
      ),
      ...remocoesEntorno.filter((r) => r.ativo).map((r) => `retirado: ${r.nome}`),
    ].join("; ") || null;

  const calculoSolarNaAlturaAtiva = useMemo(() => {
    if (
      !calculoSolarAtual ||
      Math.abs(alturaJanelaAtiva - alturaJanelaAnalise) < 0.25
    ) {
      return calculoSolarAtual;
    }

    const azimuteFachada =
      azimuteFachadaAtual ?? azimuteNominal(fachadaAtual);
    const resultado = { ...calculoSolarAtual };
    for (const estacao of ESTACOES_RELATORIO) {
      const horarios = calculoSolarAtual[estacao];
      if (!horarios || typeof horarios !== "object") continue;
      resultado[estacao] = Object.fromEntries(
        Object.entries(horarios).map(([hora, amostra]: [string, any]) => {
          const estado = obterEstadoBloqueioSolarNaAltura(amostra, {
            azimuteFachada,
            alturaJanela: alturaJanelaAtiva,
            alturaBase: alturaJanelaAnalise,
            perfilHorizonte: perfilHorizonteReal,
          });
          const status =
            estado === "bloqueado"
              ? "Obstruído pelo entorno"
              : estado === "sol"
                ? amostra?.status === "Meia Sombra"
                  ? "Meia Sombra"
                  : "Pleno Sol"
                : "Sombra";

          return [
            hora,
            {
              ...amostra,
              status,
              obstruidoReal: estado === "bloqueado",
              incidenciaFachada: estado !== "sem",
            },
          ];
        }),
      );
    }
    return resultado;
  }, [
    calculoSolarAtual,
    alturaJanelaAtiva,
    alturaJanelaAnalise,
    perfilHorizonteReal,
    azimuteFachadaAtual,
    fachadaAtual,
  ]);

  const leituraSolar = useMemo(
    () => resumirExposicaoSolar(calculoSolarNaAlturaAtiva, perfilHorizonteReal),
    [calculoSolarNaAlturaAtiva, perfilHorizonteReal],
  );

  const bloqueios = useMemo(
    () => calcularBloqueios(calculoSolarNaAlturaAtiva, perfilHorizonteReal),
    [calculoSolarNaAlturaAtiva, perfilHorizonteReal],
  );

  const azimutesBloqueantes = useMemo(() => [...bloqueios.keys()], [bloqueios]);

  const setoresEntorno = useMemo(
    () =>
      resumirEntornoPorSetor(
        perfilHorizonteReal,
        azimuteFachadaAtual,
        calculoSolarNaAlturaAtiva,
        bloqueios,
      ),
    [perfilHorizonteReal, azimuteFachadaAtual, calculoSolarNaAlturaAtiva, bloqueios],
  );

  const pontoPrincipal = useMemo(
    () =>
      escolherObstaculoPrincipal(
        perfilHorizonteReal,
        azimuteFachadaAtual,
        calculoSolarNaAlturaAtiva,
      ),
    [perfilHorizonteReal, azimuteFachadaAtual, calculoSolarNaAlturaAtiva],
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

  const riscoCondensacaoLaudo = useMemo(
    () =>
      climaInmetLaudo
        ? calcularRiscoCondensacao(
            climaInmetLaudo.estacao,
            climaInmetLaudo.municipioMatch?.altitude,
          )
        : null,
    [climaInmetLaudo],
  );
  // Extremos médios medidos na estação (substituem as "temperaturas de projeto" sem fonte).
  const extremosClimaLaudo = useMemo(
    () => (climaInmetLaudo ? extremosMediosEstacao(climaInmetLaudo.estacao) : null),
    [climaInmetLaudo],
  );

  const temPaginaEntorno = leituraSolar.pontosComDado > 0;
  // Mesma média dos 12 meses que o relatório mostra; sem ela, usa a do serviço
  const mesesClima = climaInmetLaudo?.estacao?.meses ?? [];
  const mesesComUmidade = mesesClima.filter((m) => m.umidadePct != null);
  const temperaturaPainel = mesesClima.length
    ? mesesClima.reduce((s, m) => s + m.tempMedia, 0) / mesesClima.length
    : (dadosBioclimaticos?.temp_media ?? dadosBioclimaticos?.temperatura_media ?? null);
  const umidadePainel = mesesComUmidade.length
    ? mesesComUmidade.reduce((s, m) => s + Number(m.umidadePct), 0) / mesesComUmidade.length
    : (dadosBioclimaticos?.umidade_media ?? null);

  const temPaginaClima = Boolean(climaInmetLaudo && riscoCondensacaoLaudo);
  const ambientesWellnessAtivos = useMemo(
    () => ambientesWellness.filter((ambiente) => ambiente.config.ativo),
    [ambientesWellness],
  );

  const paginasLaudo = listarPaginasLaudo({
    temClima: temPaginaClima,
    temEntorno: temPaginaEntorno,
    temVista3D: Boolean(vista3DLaudo),
    ambientes: ambientesWellnessAtivos,
    telhadoCompartilhado,
    incluirPotencialCondominio,
  });
  const totalPaginas = paginasLaudo.length;

  const zonaCodigoWellness =
    dadosBioclimaticos?.zona && dadosBioclimaticos?.subzona
      ? `${dadosBioclimaticos.zona}${dadosBioclimaticos.subzona}`
      : climaInmetLaudo?.municipioMatch?.zonaCodigo;

  const codigoLaudo = gerarCodigoLaudo(
    form.nomeProjeto || dadosBioclimaticos?.endereco,
    dadosBioclimaticos?.municipio || form.cidade,
    dadosBioclimaticos?.uf || form.uf,
  );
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
  const mapaEntornoAtual = useMemo(() => {
    const mapa = sombreamentoReal?.mapa ?? dadosBioclimaticos?.horizonteMapa ?? null;
    return mapa && leituraNaJanela ? { ...mapa, observador: leituraNaJanela.observador } : mapa;
  }, [sombreamentoReal?.mapa, dadosBioclimaticos?.horizonteMapa, leituraNaJanela]);
  const sugestaoBordaReal = useMemo(
    () =>
      sugerirBordaRealDoPoligono(
        mapaEntornoAtual?.poligonoXY,
        azimuteFachadaAtual ?? azimuteNominal(fachadaAtual),
      ),
    [mapaEntornoAtual?.poligonoXY, azimuteFachadaAtual, fachadaAtual],
  );
  const coberturaPerfilAtual = useMemo(
    () =>
      verificarCoberturaAngularPerfil(
        perfilHorizonteReal,
        azimuteFachadaAtual ?? azimuteNominal(fachadaAtual),
      ),
    [perfilHorizonteReal, azimuteFachadaAtual, fachadaAtual],
  );
  const temMapaFluxoSolar = Boolean(
    typeof mapaEntornoAtual?.imagemFluxoSolar === "string" &&
      mapaEntornoAtual.imagemFluxoSolar.startsWith("data:image"),
  );
  const raioEntornoMetros = Number(sombreamentoReal?.mapa?.raioMetros ?? 60);
  const rotuloRaioEntorno =
    Number.isFinite(raioEntornoMetros) && raioEntornoMetros > 0
      ? `raio de ${formatarNumero(raioEntornoMetros, 0)} m`
      : "raio não informado";
  const rotuloFachadaPadronizado =
    typeof azimuteFachadaAtual === "number" &&
    Number.isFinite(azimuteFachadaAtual)
      ? `${nomeOrientacao(azimuteFachadaAtual).nome} (${Math.round(azimuteFachadaAtual)}°)`
      : fachadaAtual;
  const anoImagemDsm = imageryDateResumo?.year
    ? Number(imageryDateResumo.year)
    : null;
  const imagemDsmAntiga =
    typeof anoImagemDsm === "number" &&
    Number.isFinite(anoImagemDsm) &&
    new Date().getFullYear() - anoImagemDsm >= 5;

  const latAnalise = Number.isFinite(Number(dadosBioclimaticos?.lat))
    ? Number(dadosBioclimaticos.lat)
    : form.lat;
  const lngAnalise = Number.isFinite(Number(dadosBioclimaticos?.lng))
    ? Number(dadosBioclimaticos.lng)
    : form.lng;

  const entornoPlanta = useEntornoPlanta({
    ativo:
      Boolean(dadosBioclimaticos) &&
      (abaAtiva === "laudo" || exportandoPdf) &&
      !(mapaEntornoAtual?.imagem && mapaEntornoAtual?.observador),
    lat: latAnalise,
    lng: lngAnalise,
    modelo3D:
      sombreamentoReal?.modelo3D ??
      dadosBioclimaticos?.horizonteModelo3D ??
      mapaEntornoAtual?.modelo3D,
    perfil: perfilHorizonteReal,
  });

  const resumoWellnessLaudo = useMemo(() => {
    const resumos = ambientesWellnessAtivos.map((ambiente) => {
      const resumo = calcularDiagnosticoWellnessInterno({
        config: ambiente.config,
        fachada: rotuloFachadaPadronizado,
        zonaCodigo: zonaCodigoWellness,
        anguloObstrucaoDsmGraus:
          obstrucaoPrincipal?.anguloObstrucaoGraus ?? null,
        pontoOrvalhoC: riscoCondensacaoLaudo?.pontoOrvalhoC,
        estacaoInmetNome: climaInmetLaudo?.estacao?.nome ?? null,
        extremosClima: extremosClimaLaudo,
      }).resumoParecer;
      return { ...resumo, ambienteNome: ambiente.nome || resumo.ambienteNome };
    });

    if (resumos.length === 0) return null;
    if (resumos.length === 1) return resumos[0];

    return {
      ...resumos[0],
      ambienteNome: `${resumos.length} cômodos`,
      tituloAcao: `Conforto interno & Wellness (${resumos.length} cômodos)`,
      detalheAcao: resumos
        .map(
          (resumo) =>
            `${resumo.ambienteNome}: luz natural ${resumo.iluminanciaNaturalLux} lux, CO₂ ${resumo.co2FinalPpm.toLocaleString("pt-BR")} ppm e renovação recomendada de ${resumo.vazaoRecomendadaM3h} m³/h.`,
        )
        .join(" "),
      normaAcao: "WELL v2 · NBR 15575-1 · NBR 17037",
    };
  }, [
    ambientesWellnessAtivos,
    rotuloFachadaPadronizado,
    zonaCodigoWellness,
    obstrucaoPrincipal?.anguloObstrucaoGraus,
    riscoCondensacaoLaudo?.pontoOrvalhoC,
    climaInmetLaudo?.estacao?.nome,
    extremosClimaLaudo,
  ]);

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-canvas text-ink-soft font-sans selection:bg-brand-soft selection:text-ink flex flex-col md:flex-row relative">
      <Toaster theme="light" position="top-center" />

      {loading && !dadosBioclimaticos && (
        <div className="fixed inset-0 z-[100] bg-canvas/88 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-3xl my-auto">
            <AnaliseLoadingState
              cidade={form.cidade}
              uf={form.uf}
              fachada={form.fachada}
              andar={form.andar}
              modalidade={form.finalidadeAnalise === "projeto" ? form.modalidade : undefined}
            />
          </div>
        </div>
      )}

      {confirmando && (
        <div className="fixed inset-0 z-[70] bg-ink/40 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6">
          <div className="bg-surface border border-line rounded-3xl p-5 sm:p-7 max-w-lg w-full shadow-[0_24px_80px_rgba(46,53,50,0.18)]">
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
              {form.tipoImovel && (
                <>
                  Tipo: <strong className="text-ink">{form.tipoImovel}</strong>
                  <br />
                </>
              )}
              Fachada: <strong className="text-ink">{form.fachada}</strong>
            </p>
            <div className="flex flex-col-reverse sm:flex-row gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setConfirmando(false)}
                className="w-full sm:flex-1 inline-flex items-center justify-center min-h-11 py-2.5 px-5 !whitespace-normal text-center text-sm font-medium leading-snug rounded-full border border-line bg-surface text-ink-soft hover:bg-surface-soft transition-colors cursor-pointer"
              >
                Voltar e corrigir
              </button>
              <button
                type="button"
                onClick={executarAnalise}
                className="w-full sm:flex-1 inline-flex items-center justify-center min-h-11 py-2.5 px-5 !whitespace-normal text-center text-sm font-semibold leading-snug rounded-full bg-brand-strong hover:bg-brand text-white shadow transition-colors cursor-pointer"
              >
                Confirmar e gerar leitura
              </button>
            </div>
          </div>
        </div>
      )}

      {modalMarcaAberto && (
        <div
          className="fixed inset-0 z-[90] bg-ink/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setModalMarcaAberto(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-[#DCE4DF] bg-white p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[#255841]">
                  Relatório White-Label
                </p>
                <h3 className="text-lg font-black text-[#18221F] mt-0.5">
                  Personalizar marca e logo no PDF
                </h3>
                <p className="text-xs text-[#52605B] mt-1">
                  Sua identidade substitui o cabeçalho e o rodapé do relatório A4.
                  Fica salva automaticamente neste navegador.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalMarcaAberto(false)}
                className="p-1.5 rounded-full text-[#52605B] hover:bg-[#F4F7F3] cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#18221F]">
                  Logo do escritório / imobiliária (PNG, JPG ou SVG)
                </Label>
                <div className="flex items-center gap-3 rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F7FAF8] p-3">
                  {marcaLaudo.logoDataUrl ? (
                    <img
                      src={marcaLaudo.logoDataUrl}
                      alt="Prévia da logo"
                      className="h-12 max-w-[120px] object-contain rounded-lg bg-white p-1 border border-[#DCE4DF]"
                    />
                  ) : (
                    <div className="size-12 rounded-xl bg-white border border-[#DCE4DF] flex items-center justify-center text-[#52605B]">
                      <Upload className="size-4" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <label className="inline-flex items-center gap-1.5 rounded-full bg-[#255841] hover:bg-[#1D4633] text-white px-3 py-1.5 text-[11px] font-bold cursor-pointer">
                      <Upload className="size-3" />
                      {marcaLaudo.logoDataUrl ? "Trocar logo" : "Enviar logo"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        onChange={handleUploadLogoMarca}
                        className="hidden"
                      />
                    </label>
                    {marcaLaudo.logoDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setMarcaLaudo((prev) => ({ ...prev, logoDataUrl: "" }))
                        }
                        className="block text-[11px] font-semibold text-rose-700 hover:underline cursor-pointer"
                      >
                        Remover logo
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#18221F]">
                  Nome do escritório ou profissional
                </Label>
                <Input
                  value={marcaLaudo.nomeEscritorio}
                  onChange={(e) =>
                    setMarcaLaudo((prev) => ({
                      ...prev,
                      nomeEscritorio: e.target.value,
                    }))
                  }
                  placeholder="Ex: Studio Silva Arquitetura"
                  className="h-11 rounded-xl border-[#DCE4DF] bg-[#F7FAF8]"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-[#18221F]">
                  Registro profissional (opcional)
                </Label>
                <Input
                  value={marcaLaudo.registroProfissional}
                  onChange={(e) =>
                    setMarcaLaudo((prev) => ({
                      ...prev,
                      registroProfissional: e.target.value,
                    }))
                  }
                  placeholder="Ex: CAU A12345-6 · CREA-RS 98765 · CRECI 54321"
                  className="h-11 rounded-xl border-[#DCE4DF] bg-[#F7FAF8]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#EEF2EF]">
              <button
                type="button"
                onClick={() =>
                  setMarcaLaudo({
                    nomeEscritorio: "",
                    registroProfissional: "",
                    logoDataUrl: "",
                  })
                }
                className="text-xs font-semibold text-[#52605B] hover:text-rose-700 cursor-pointer"
              >
                Restaurar padrão Vector-X
              </button>
              <Button
                type="button"
                onClick={() => setModalMarcaAberto(false)}
                className="rounded-full bg-[#255841] hover:bg-[#1D4633] text-white px-5 text-xs font-bold cursor-pointer"
              >
                Salvar e aplicar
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
        className={`fixed inset-y-0 left-0 z-[65] w-full sm:w-[580px] xl:w-[660px] bg-white border-r border-[#DCE4DF] flex flex-col shadow-[12px_0_48px_rgba(18,42,31,0.16)] transition-[transform,opacity,visibility] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          formAberto
            ? "translate-x-0 scale-100 opacity-100 visible"
            : "-translate-x-full scale-[0.98] opacity-0 invisible"
        }`}
      >
        <div className="relative overflow-hidden px-6 pt-5 pb-6 border-b border-[#1D4633] bg-[#1B3529] text-white">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-sm font-semibold tracking-tight text-white leading-none">
                Vector-X
              </p>
              <p className="text-xs text-[#C9DDD1] mt-0.5">
                Diagnóstico bioclimático · ABNT NBR 15220-3:2024
              </p>
            </div>
            <button
              type="button"
              onClick={() => setFormAberto(false)}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <X className="size-3.5" /> Fechar
            </button>
          </div>
          {!dadosBioclimaticos && (
            <div>
              <h2 className="text-display text-2xl font-medium leading-snug tracking-tight text-white">
                Estudo Solar 3D, análise do entorno e relatório técnico em segundos.
              </h2>
              <p className="text-xs text-[#D7E6DE] mt-1.5 leading-relaxed">
                Preencha os 3 passos abaixo para gerar o painel interativo, comparativo de
                andares/fachadas e o PDF A4 pronto para entrega.
              </p>
            </div>
          )}
        </div>

        {!dadosBioclimaticos ? (
          <form
            onSubmit={submit}
            className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6 bg-[#F8FAF9] custom-scrollbar"
          >
            {/* PASSO 01 · IDENTIFICAÇÃO DO IMÓVEL */}
            <div className="rounded-2xl border border-[#DCE4DF] bg-white p-4 sm:p-5 shadow-2xs space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="size-6 rounded-lg bg-[#255841] text-white font-mono text-[10px] font-black flex items-center justify-center shrink-0">
                  01
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-black uppercase tracking-[0.12em] text-[#18221F]">
                    Identificação do Imóvel
                  </p>
                  <p className="text-[11px] text-[#52605B]">
                    Nome que aparecerá no painel interativo e na capa do PDF.
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold text-[#18221F]">
                  Nome do projeto / imóvel
                </Label>
                <Input
                  value={form.nomeProjeto}
                  onChange={(e) =>
                    setForm({ ...form, nomeProjeto: e.target.value })
                  }
                  className="h-11 rounded-xl border-[#DCE4DF] bg-[#F7FAF8] text-[#18221F]"
                  placeholder="Ex: Residencial Bela Vista · Apto 602"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-[11px] font-bold text-[#18221F]">
                  Tipo de imóvel <span className="text-[#A83246]">*</span>
                </Label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { valor: "Apartamento", rotulo: "Apartamento" },
                    { valor: "Casa", rotulo: "Casa" },
                    { valor: "Cobertura exclusiva", rotulo: "Cobertura exclusiva" },
                    { valor: "Prédio / Condomínio", rotulo: "Prédio / Condomínio" },
                    { valor: "Terreno / Projeto", rotulo: "Terreno / Projeto" },
                  ].map((item) => (
                    <button
                      key={item.valor}
                      type="button"
                      onClick={() =>
                        setForm({ ...form, tipoImovel: item.valor })
                      }
                      className={`h-10 rounded-xl border px-2 text-[11px] sm:text-xs font-bold truncate transition-all cursor-pointer ${
                        form.tipoImovel === item.valor
                          ? "bg-[#255841] border-[#255841] text-white shadow-2xs"
                          : "bg-[#F7FAF8] border-[#DCE4DF] text-[#52605B] hover:text-[#18221F]"
                      }`}
                    >
                      {item.rotulo}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* PASSO 02 · LOCALIZAÇÃO PRECISA NO SATÉLITE */}
            <div className="rounded-2xl border border-[#DCE4DF] bg-white p-4 sm:p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="size-6 rounded-lg bg-[#255841] text-white font-mono text-[10px] font-black flex items-center justify-center">
                    02
                  </span>
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.12em] text-[#18221F]">
                      Localização no Satélite
                    </p>
                    <p className="text-[11px] text-[#52605B]">
                      Posicione o pino sobre o telhado para máxima precisão DSM.
                    </p>
                  </div>
                </div>
                {localConfirmado && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 text-[10px] font-bold text-emerald-900">
                    <BadgeCheck className="size-3" /> Confirmado
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_100px]">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-bold text-[#18221F]">
                    CEP
                  </Label>
                  <Input
                    value={form.cep}
                    onChange={handleCEPChange}
                    placeholder="00000-000"
                    maxLength={9}
                    className="h-10 rounded-xl border-[#DCE4DF] bg-[#F7FAF8] text-[#18221F]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-bold text-[#18221F]">
                    Número
                  </Label>
                  <Input
                    value={form.numero}
                    onChange={(e) =>
                      setForm({ ...form, numero: e.target.value })
                    }
                    placeholder="123"
                    className="h-10 rounded-xl border-[#DCE4DF] bg-[#F7FAF8] text-[#18221F]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-bold text-[#18221F]">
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
                    className="h-10 rounded-xl border-[#DCE4DF] bg-[#F7FAF8] text-[#18221F]"
                  />
                </div>
              </div>

              <SeletorLocalizacao
                apiKey={googleMapsApiKey}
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

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE4DF] bg-[#F7FAF8] p-3">
                <p className="min-w-0 flex-1 text-xs text-[#52605B]">
                  {form.lat !== null && form.lng !== null
                    ? `Pino: ${form.lat.toFixed(6)}, ${form.lng.toFixed(6)}${
                        localConfirmado
                          ? " · local confirmado"
                          : " · clique ao lado para confirmar"
                      }`
                    : "Escolha um endereço ou clique no mapa sobre o prédio."}
                </p>
                <Button
                  type="button"
                  onClick={() => {
                    setLocalConfirmado(true);
                    setErroLocalizacao("");
                  }}
                  disabled={form.lat === null || form.lng === null}
                  className="w-full sm:w-auto shrink-0 rounded-full bg-[#255841] text-white hover:bg-[#1D4633] text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  {localConfirmado ? "Local confirmado ✓" : "Confirmar local"}
                </Button>
              </div>

              {erroLocalizacao && (
                <p className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs text-rose-800">
                  {erroLocalizacao}
                </p>
              )}

              <div className="grid grid-cols-[1fr_72px] gap-3">
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-bold text-[#18221F]">
                    Cidade
                  </Label>
                  <Input
                    value={form.cidade}
                    onChange={(e) =>
                      setForm({ ...form, cidade: e.target.value })
                    }
                    className="h-10 rounded-xl border-[#DCE4DF] bg-[#F7FAF8] text-[#18221F]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[11px] font-bold text-[#18221F]">
                    UF
                  </Label>
                  <Input
                    value={form.uf}
                    onChange={(e) =>
                      setForm({ ...form, uf: e.target.value.toUpperCase() })
                    }
                    maxLength={2}
                    className="h-10 rounded-xl border-[#DCE4DF] bg-[#F7FAF8] text-center text-[#18221F]"
                  />
                </div>
              </div>
            </div>

            {/* PASSO 03 · FACHADA & IDENTIDADE WHITE-LABEL */}
            <div className="rounded-2xl border border-[#DCE4DF] bg-white p-4 sm:p-5 shadow-2xs space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="size-6 rounded-lg bg-[#255841] text-white font-mono text-[10px] font-black flex items-center justify-center">
                  03
                </span>
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.12em] text-[#18221F]">
                    Fachada Principal & Personalização
                  </p>
                  <p className="text-[11px] text-[#52605B]">
                    O sistema também compara automaticamente as outras 3 faces.
                  </p>
                </div>
              </div>

              {buscandoParedes && (
                <p className="rounded-xl border border-[#DCE4DF] bg-[#F7FAF8] px-3 py-2 text-[11px] text-[#52605B] animate-pulse">
                  Detectando as fachadas reais do telhado pelo satélite...
                </p>
              )}

              {!buscandoParedes &&
                avisoParedes &&
                form.lat !== null &&
                form.lng !== null && (
                  <p
                    role="status"
                    className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-900"
                  >
                    {avisoParedes}
                  </p>
                )}

              {!buscandoParedes && paredesDetectadas.length > 0 && (
                <div className="rounded-xl border border-[#255841]/25 bg-[#EBF3EE]/50 p-3 space-y-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#255841] block">
                    Fachadas detectadas no telhado (clique para selecionar)
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {paredesDetectadas.map((p, idx) => {
                      const cardinal = azimuteParaFachadaCardinal(p.azimute);
                      const selecionada = paredeSelecionadaAz === p.azimute;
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
                              ? "border-[#255841] bg-[#255841] text-white shadow-xs"
                              : "border-[#DCE4DF] bg-white text-[#18221F] hover:border-[#255841]/50"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold">
                              {cardinal} ({p.rotulo})
                            </span>
                            <span
                              className={`font-mono text-[10px] font-semibold ${
                                selecionada ? "text-white/90" : "text-[#255841]"
                              }`}
                            >
                              {p.azimute}°
                            </span>
                          </div>
                          <span
                            className={`mt-0.5 block font-mono text-[10px] ${
                              selecionada ? "text-white/80" : "text-[#52605B]"
                            }`}
                          >
                            Parede ~
                            {p.comprimentoMetros.toFixed(1).replace(".", ",")}{" "}
                            m
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: "Norte", sub: "Maior sol" },
                  { id: "Leste", sub: "Manhã" },
                  { id: "Sul", sub: "Difusa" },
                  { id: "Oeste", sub: "Tarde" },
                ].map((f) => {
                  const ativo =
                    form.fachada === f.id && paredeSelecionadaAz === null;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setParedeSelecionadaAz(null);
                        setForm({ ...form, fachada: f.id });
                      }}
                      className={`rounded-xl border py-2.5 px-2 text-center transition-all cursor-pointer ${
                        ativo || form.fachada === f.id
                          ? "border-[#255841] bg-[#255841] text-white shadow-xs"
                          : "border-[#DCE4DF] bg-[#F7FAF8] text-[#18221F] hover:border-[#255841]/40"
                      }`}
                    >
                      <span className="text-xs font-black block truncate">
                        {f.id}
                      </span>
                      <span
                        className={`text-[9.5px] block truncate ${
                          ativo || form.fachada === f.id
                            ? "text-white/80"
                            : "text-[#52605B]"
                        }`}
                      >
                        {f.sub}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Bloco compacto White-Label no formulário */}
              <div className="pt-3 border-t border-[#EEF2EF] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#18221F] flex items-center gap-1.5">
                    <Sparkles className="size-3.5 text-[#255841] shrink-0" />
                    <span className="truncate">
                      White-Label (Logo & CAU/CREA/CRECI no PDF)
                    </span>
                  </p>
                  <p className="text-[11px] text-[#52605B] truncate mt-0.5">
                    {temMarcaPersonalizada
                      ? `Ativo: ${assinaturaRodapeLaudo}`
                      : "Opcional · personalize o relatório com a marca do seu escritório"}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalMarcaAberto(true)}
                  className="shrink-0 w-full sm:w-auto rounded-full h-9 sm:h-8 px-3 text-[11px] font-bold border-[#DCE4DF] text-[#255841] hover:bg-[#EBF3EE] cursor-pointer"
                >
                  {temMarcaPersonalizada ? "Editar marca" : "Adicionar logo"}
                </Button>
              </div>
            </div>
          </form>
        ) : (
          <div className="flex-1 p-5 sm:p-6 space-y-4 overflow-y-auto bg-[#F5F6F2]">
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#55635D]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="size-3.5 text-[#255841]" />
                Parâmetros da análise
              </span>
              {codigoLaudo && (
                <span className="font-mono text-[11px] text-[#55635D]">
                  {codigoLaudo}
                </span>
              )}
            </div>

            {(() => {
              const azNominal = azimuteNominal(fachadaAtual);
              const temAzimuteReal =
                typeof azimuteFachadaAtual === "number" &&
                Number.isFinite(azimuteFachadaAtual);
              const fachadaAjustadaAuto =
                temAzimuteReal &&
                paredeSelecionadaAz === null &&
                diffAngular(azimuteFachadaAtual, azNominal) >= 5;
              const orientacaoReal = temAzimuteReal
                ? nomeOrientacao(azimuteFachadaAtual)
                : null;
              const labelAndar =
                Number.isFinite(andarAnalise) && andarAnalise > 0
                  ? `${andarAnalise}º andar`
                  : "Térreo";
              const labelFinalidade =
                form.finalidadeAnalise === "projeto"
                  ? "Projeto / antes de construir"
                  : "Imóvel existente";
              const labelModalidade =
                form.finalidadeAnalise !== "projeto"
                  ? ""
                  : form.modalidade === "reforma"
                    ? "Reforma"
                    : "Obra nova";

              return (
                <div className="bg-white border border-[#DCE2DD] rounded-2xl p-4 space-y-3.5 text-sm text-[#4A5853]">
                  {/* Identificação & Endereço */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-display text-lg font-medium text-[#18221F] leading-snug">
                        {form.nomeProjeto || "Imóvel Analisado"}
                      </p>
                      {zonaCodigoWellness && (
                        <span className="rounded-full border border-[#C7D9CE] bg-[#EBF3EE] px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-[#255841]">
                          Zona {zonaCodigoWellness}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#4A5853]">
                      {form.logradouro || dadosBioclimaticos?.endereco || "Endereço não informado"}
                      {form.numero && form.logradouro ? `, ${form.numero}` : ""}
                      {form.bairro ? ` · ${form.bairro}` : ""}
                    </p>
                    <p className="text-xs text-[#55635D]">
                      {dadosBioclimaticos?.municipio || form.cidade}
                      {dadosBioclimaticos?.uf || form.uf
                        ? ` - ${dadosBioclimaticos?.uf || form.uf}`
                        : ""}
                      {form.cep ? ` · CEP ${form.cep}` : ""}
                    </p>
                  </div>

                  {/* Coordenadas exatas */}
                  {latAnalise != null && lngAnalise != null && (
                    <div className="rounded-xl border border-[#ECEFE9] bg-[#F8F9F6] px-3 py-2.5">
                      <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#55635D] flex items-center gap-1.5">
                        <MapPin className="size-3 text-[#255841]" />
                        Coordenadas do ponto analisado
                      </p>
                      <p className="mt-1 font-mono text-xs font-semibold text-[#18221F] tabular-nums">
                        {latAnalise.toFixed(6)}, {lngAnalise.toFixed(6)}
                      </p>
                      {typeof cotaBaseResumo === "number" &&
                        Number.isFinite(cotaBaseResumo) && (
                          <p className="mt-0.5 font-mono text-[11px] text-[#55635D]">
                            Cota do terreno: ~{formatarNumero(cotaBaseResumo, 0)} m
                          </p>
                        )}
                    </div>
                  )}

                  {/* Fachada & Ajuste Real */}
                  <div className="border-t border-[#ECEFE9] pt-3 space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-[10.5px] uppercase tracking-wider text-[#55635D]">
                        Fachada em análise
                      </span>
                      <span className="font-semibold text-xs text-[#255841]">
                        {rotuloFachadaPadronizado || fachadaAtual || "—"}
                      </span>
                    </div>

                    {fachadaAjustadaAuto && orientacaoReal && temAzimuteReal && (
                      <div className="rounded-xl border border-[#E3D2AE] bg-[#FBF7EE] px-3 py-2 text-[11.5px] leading-snug text-[#5C4114]">
                        <p className="font-semibold text-[#6F4C10] flex items-center gap-1.5">
                          <Compass className="size-3.5 shrink-0 text-[#8A6728]" />
                          Fachada ajustada pelo contorno do prédio
                        </p>
                        <p className="mt-1">
                          Informada: <strong>{fachadaAtual}</strong> ({azNominal}°) → calibrada
                          para{" "}
                          <strong>
                            {orientacaoReal.nome} ({Math.round(azimuteFachadaAtual)}°)
                          </strong>{" "}
                          com base na geometria real do satélite.
                        </p>
                      </div>
                    )}

                    {sugestaoBordaReal && azimuteConfirmadoUsuario === null && (
                      <div className="rounded-xl border border-[#C7D9CE] bg-[#F3F8F5] px-3 py-2 text-[11.5px] leading-snug text-[#1F4031] space-y-2">
                        <p className="font-semibold flex items-center gap-1.5">
                          <Compass className="size-3.5 shrink-0 text-[#255841]" />
                          Borda real detectada no contorno do prédio
                        </p>
                        <p>
                          A borda mais próxima aponta para{" "}
                          <strong>{formatarNumero(sugestaoBordaReal.azimuteSugerido, 1)}°</strong> (
                          {formatarNumero(sugestaoBordaReal.desvioGraus, 1)}° de diferença da
                          orientação atual). Deseja aplicar nos cálculos?
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setAzimuteConfirmadoUsuario(sugestaoBordaReal.azimuteSugerido)
                          }
                          className="rounded-lg bg-[#255841] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1D4734] cursor-pointer"
                        >
                          Usar {Math.round(sugestaoBordaReal.azimuteSugerido)}° nos cálculos
                        </button>
                      </div>
                    )}

                    {azimuteConfirmadoUsuario !== null && (
                      <div className="rounded-xl border border-[#C7D9CE] bg-[#EBF3EE] px-3 py-2 text-[11.5px] text-[#1F4031] space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span>
                            Orientação confirmada:{" "}
                            <strong>{formatarNumero(azimuteConfirmadoUsuario, 1)}°</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => setAzimuteConfirmadoUsuario(null)}
                            className="text-[11px] underline font-semibold hover:text-[#18221F] cursor-pointer"
                          >
                            Desfazer
                          </button>
                        </div>
                        {!coberturaPerfilAtual.completa && coberturaPerfilAtual.aviso && (
                          <p className="text-[11px] text-[#6F4C10] bg-[#FBF7EE] border border-[#E3D2AE] rounded-lg px-2 py-1">
                            {coberturaPerfilAtual.aviso} Reexecute a análise para ler os obstáculos
                            no novo campo de visão.
                          </p>
                        )}
                      </div>
                    )}

                    {telhadoCompartilhado && (
                      <label className="flex items-start gap-2 rounded-xl border border-[#ECEFE9] bg-[#F8F9F6] px-3 py-2 text-[11.5px] text-[#4A5853] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={incluirPotencialCondominio}
                          onChange={(e) => setIncluirPotencialCondominio(e.target.checked)}
                          className="mt-0.5 accent-[#255841]"
                        />
                        <span>
                          Incluir página <strong>&ldquo;Potencial do condomínio&rdquo;</strong> no
                          relatório (área comum, sem economia individual).
                        </span>
                      </label>
                    )}

                    {!telhadoCompartilhado && areaTelhado.alertaEscala && (
                      <div className="rounded-xl border border-[#E3D2AE] bg-[#FBF7EE] px-3 py-2 text-[11.5px] text-[#5C4114] space-y-1.5">
                        <p>{areaTelhado.alertaEscala}</p>
                        <div className="flex items-center gap-2">
                          <label className="text-[11px] font-semibold whitespace-nowrap">
                            Área real do telhado (m²):
                          </label>
                          <input
                            type="number"
                            min={10}
                            max={50000}
                            placeholder={String(areaTelhado.areaM2)}
                            value={areaTelhadoManualM2}
                            onChange={(e) => setAreaTelhadoManualM2(e.target.value)}
                            className="w-24 rounded-lg border border-[#D4C39D] bg-white px-2 py-1 text-xs text-[#18221F]"
                          />
                        </div>
                      </div>
                    )}

                    {paredeSelecionadaAz !== null && (
                      <p className="text-[11px] text-[#55635D]">
                        Parede selecionada diretamente do contorno do telhado (
                        <span className="font-mono font-medium text-[#18221F]">
                          {Math.round(paredeSelecionadaAz)}°
                        </span>
                        ).
                      </p>
                    )}
                  </div>

                  {/* Detalhes técnicos do imóvel e base DSM */}
                  <div className="grid grid-cols-2 gap-2.5 border-t border-[#ECEFE9] pt-3 text-xs">
                    <div>
                      <span className="block font-mono text-[10px] text-[#55635D]">
                        Andar / janela
                      </span>
                      <strong className="mt-0.5 block font-semibold text-[#18221F]">
                        {labelAndar} · {formatarNumero(alturaJanelaAnalise, 1)} m
                      </strong>
                    </div>
                    <div>
                      <span className="block font-mono text-[10px] text-[#55635D]">
                        Finalidade
                      </span>
                      <strong className="mt-0.5 block font-semibold text-[#18221F]">
                        {labelFinalidade}
                      </strong>
                    </div>
                    {form.tipoImovel && (
                      <div>
                        <span className="block font-mono text-[10px] text-[#55635D]">
                          Tipologia
                        </span>
                        <strong className="mt-0.5 block font-semibold text-[#18221F]">
                          {[form.tipoImovel, labelModalidade].filter(Boolean).join(" · ")}
                        </strong>
                      </div>
                    )}
                    <div>
                      <span className="block font-mono text-[10px] text-[#55635D]">
                        Base solar / entorno
                      </span>
                      <strong className="mt-0.5 block font-semibold text-[#18221F]">
                        {fonteSombreamentoResumo === "perfil_real_dsm"
                          ? `Satélite DSM${anoImagemDsm ? ` (${anoImagemDsm})` : ""}`
                          : "Trajetória solar"}
                      </strong>
                    </div>
                  </div>

                  {resumoPrediosSimulados && (
                    <div className="rounded-xl border border-[#EABAC3] bg-[#FDF5F6] px-3 py-2 text-[11px] text-[#7A1E30]">
                      <strong>Cenário simulado ativo:</strong> {resumoPrediosSimulados}
                    </div>
                  )}
                </div>
              );
            })()}

            <Button
              type="button"
              variant="outline"
              onClick={() => setModalMarcaAberto(true)}
              className="w-full rounded-full border-[#DCE2DD] bg-white text-[#255841] hover:bg-[#EBF3EE] font-semibold text-xs cursor-pointer"
            >
              <SlidersHorizontal className="size-3.5 mr-2" />
              {temMarcaPersonalizada
                ? "Editar Logo / White-Label do PDF"
                : "Personalizar Logo no PDF (White-Label)"}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setAlturaJanelaSimulada(null);
                setDadosBioclimaticos(null);
                setLocalConfirmado(false);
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
                  search: { obraId: undefined, acesso: undefined },
                });
              }}
              className="w-full mt-2 rounded-full border-line bg-surface text-brand-strong hover:bg-brand-soft cursor-pointer"
            >
              Iniciar nova análise
            </Button>
          </div>
        )}

        {!dadosBioclimaticos && (
          <div className="px-4 sm:px-6 py-4 border-t border-[#DCE2DD] bg-white">
            <Button
              onClick={submit}
              disabled={loading}
              className="w-full h-auto min-h-12 py-3 px-4 whitespace-normal text-center leading-snug rounded-xl bg-[#255841] hover:bg-[#1D4633] text-white text-sm font-semibold shadow-xs cursor-pointer"
            >
              Gerar diagnóstico bioclimático
            </Button>
          </div>
        )}
      </aside>

      <main className="flex-1 w-full max-w-full min-w-0 overflow-x-clip min-h-screen bg-[#F5F6F2] px-3 py-5 sm:px-5 md:px-6 custom-scrollbar">
        {dadosBioclimaticos && (
          <div className="mx-auto mb-4 flex w-full max-w-6xl items-center justify-end">
            <Button
              onClick={() => setFormAberto(true)}
              variant="outline"
              className="h-9 rounded-full border-[#DCE2DD] bg-white text-[#255841] hover:bg-[#EFECE4] hover:border-[#255841] text-xs font-semibold cursor-pointer"
            >
              <ShieldCheck className="size-3.5 mr-2" /> Parâmetros da análise
            </Button>
          </div>
        )}

        {erroAnalise && !loading && (
          <div className="mx-auto mb-4 w-full max-w-6xl rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <p className="leading-relaxed break-words">
              <strong>Não foi possível concluir a leitura:</strong> {erroAnalise}
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setErroAnalise(null);
                  setFormAberto(true);
                }}
                className="rounded-full bg-rose-700 hover:bg-rose-800 px-3.5 py-1.5 text-[11px] font-bold text-white cursor-pointer"
              >
                Revisar e tentar novamente
              </button>
              <button
                type="button"
                onClick={() => setErroAnalise(null)}
                className="rounded-full border border-rose-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-rose-800 cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        )}

        {!dadosBioclimaticos && !loading && (
          <div className="mx-auto grid w-full max-w-6xl items-center gap-8 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] lg:gap-10 py-4 sm:py-6">
            <div className="order-2 lg:order-1 space-y-5">
              <p className="text-xs font-semibold text-[#C86D51]">
                Diagnóstico bioclimático e solar 3D
              </p>
              <h1 className="text-display text-[clamp(2rem,3.2vw,3rem)] font-medium text-[#18221F] tracking-tight leading-[1.08]">
                Veja como o sol e o clima afetam o imóvel.
              </h1>
              <p className="text-[#4A5853] max-w-lg text-sm sm:text-base leading-relaxed">
                Avalie uma casa ou apartamento existente, confira um endereço antes de comprar ou
                use os dados climáticos e de entorno 3D para planejar sua obra.
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-3">
                <Button
                  onClick={() => setFormAberto(true)}
                  className="h-11 px-6 bg-[#255841] text-white rounded-xl hover:bg-[#1D4633] text-sm font-semibold shadow-xs cursor-pointer"
                >
                  <Building2 className="size-4 mr-2" />
                  <span>Analisar um endereço</span>
                </Button>
              </div>

              {/* Resumo limpo das 3 etapas */}
              <div className="pt-4 border-t border-[#DCE2DD] grid grid-cols-3 gap-3 max-w-lg">
                {[
                  { n: "01", t: "Endereço e andar" },
                  { n: "02", t: "Mapa e fachada" },
                  { n: "03", t: "3D, clima e PDF A4" },
                ].map((et) => (
                  <div key={et.n} className="space-y-0.5">
                    <span className="block font-mono text-xs font-semibold text-[#C86D51]">
                      {et.n}
                    </span>
                    <span className="block text-xs font-medium text-[#18221F] leading-tight">
                      {et.t}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="order-1 min-w-0 lg:order-2 [&>section]:mx-0 [&>section]:my-0 [&>section]:max-w-none">
              <SolarAnalysisDemo
                onStartAnalysis={() => setFormAberto(true)}
              />
            </div>
          </div>
        )}

        {exportandoPdf && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label="Gerando o PDF"
            tabIndex={-1}
            ref={(el) => el?.focus()}
            onKeyDown={(e) => e.preventDefault()}
            className="fixed inset-0 z-[110] grid place-items-center bg-[#18221F]/55 p-5 outline-none"
          >
            <div className="w-full max-w-xs rounded-xl bg-white p-5 text-center shadow-lg">
              <Loader2 className="mx-auto size-6 animate-spin text-[#255841]" />
              <p className="mt-3 text-sm font-semibold text-[#18221F]">Gerando o PDF</p>
              <p className="mt-1 text-xs leading-relaxed text-[#52605B]">
                Pode levar até um minuto. Mantenha esta página aberta.
              </p>
            </div>
          </div>
        )}

        {dadosBioclimaticos && !loading && (
          <div className="w-full max-w-6xl mx-auto space-y-5 pb-16">
            {/* Barra Superior de Navegação do Diagnóstico (Editorial e Limpa) */}
            <div className="bg-white border border-[#DCE2DD] rounded-2xl p-4 sm:px-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-[#255841]">
                      Zona {dadosBioclimaticos.zona}
                      {dadosBioclimaticos.subzona}
                    </span>
                    <span className="text-[#C6D3C9]" aria-hidden="true">
                      /
                    </span>
                    <span className="font-mono text-[#55635D]">
                      Fachada {rotuloFachadaPadronizado}
                    </span>
                    {vista3DLaudo && (
                      <span className="rounded-full bg-[#EFECE4] px-2.5 py-0.5 text-[11px] font-semibold text-[#7A5412]">
                        Vista 3D anexada ao PDF
                      </span>
                    )}
                  </div>
                  <h2 className="text-display text-xl sm:text-2xl font-medium text-[#18221F] truncate mt-1">
                    {form.nomeProjeto || "Diagnóstico Bioclimático"}
                    <span className="font-sans font-normal text-xs sm:text-sm text-[#55635D] ml-2">
                      — {dadosBioclimaticos.municipio || form.cidade}/
                      {dadosBioclimaticos.uf || form.uf}
                    </span>
                  </h2>
                </div>

                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 w-full lg:w-auto">
                  <div className="grid grid-cols-2 sm:flex items-center gap-1 bg-[#F5F6F2] p-1 rounded-xl border border-[#DCE2DD]">
                    <button
                      type="button"
                      onClick={() => setAbaAtiva("painel")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        abaAtiva === "painel"
                          ? "bg-[#255841] text-white"
                          : "text-[#55635D] hover:text-[#18221F]"
                      }`}
                    >
                      <LayoutDashboard className="size-3.5 shrink-0" />
                      <span className="truncate">Painel e 3D</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setAbaAtiva("laudo")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        abaAtiva === "laudo"
                          ? "bg-[#255841] text-white"
                          : "text-[#55635D] hover:text-[#18221F]"
                      }`}
                    >
                      <FileText className="size-3.5 shrink-0" />
                      <span className="truncate">Relatório</span>
                    </button>
                  </div>

                  <div className="grid sm:flex items-center gap-2">
                    <Button
                      onClick={exportarPDF}
                      disabled={exportandoPdf}
                      className="bg-[#255841] hover:bg-[#1D4633] text-white rounded-xl h-9 px-4 text-xs font-semibold cursor-pointer"
                    >
                      <Download className="size-3.5 mr-1.5 shrink-0" />
                      <span className="truncate">
                        {exportandoPdf ? "Gerando…" : "Baixar PDF"}
                      </span>
                    </Button>
                  </div>
                </div>
              </div>

              {abaAtiva === "laudo" && (
                <div className="flex flex-col sm:flex-row sm:items-start gap-3 pt-3 border-t border-[#DCE4DF] text-sm">
                  <select
                    aria-label="Ir para a página"
                    value=""
                    onChange={(e) => irParaSecao(e.target.value)}
                    className="h-11 sm:h-9 w-full sm:w-72 rounded-xl border border-[#DCE2DD] bg-white px-3 text-[#18221F] cursor-pointer"
                  >
                    <option value="" disabled>
                      Ir para a página…
                    </option>
                    {paginasLaudo.map((p, i) => (
                      <option key={p.id} value={p.id}>
                        {i + 1}. {p.nome}
                      </option>
                    ))}
                  </select>

                  <details className="sm:flex-1 rounded-xl border border-[#DCE2DD] px-3 sm:py-1.5 text-[#18221F]">
                    <summary className="cursor-pointer font-semibold leading-[44px] sm:leading-normal">
                      Ajustes do relatório
                    </summary>
                    <div className="grid sm:grid-cols-2 gap-x-5 gap-y-3 pt-3 pb-1.5">
                      {temPaginaEntorno && mapaEntornoAtual?.imagem && (
                        <label className="grid gap-1 text-[#52605B]">
                          Estação no mapa do entorno
                          <select
                            value={estacaoMapaEntorno}
                            onChange={(e) =>
                              setEstacaoMapaEntorno(e.target.value as EstacaoMapaEntorno)
                            }
                            className="h-11 sm:h-9 rounded-lg border border-[#DCE2DD] bg-white px-2 text-[#18221F]"
                          >
                            {(["Todas", "Verao", "Outono", "Inverno", "Primavera"] as const).map(
                              (est) => (
                                <option key={est} value={est}>
                                  {COR_ESTACAO_MAPA[est].rotulo}
                                </option>
                              ),
                            )}
                          </select>
                        </label>
                      )}
                      {temPaginaEntorno && temMapaFluxoSolar && (
                        <label className="grid gap-1 text-[#52605B]">
                          Imagem do mapa
                          <select
                            value={modoMapaEntorno}
                            onChange={(e) =>
                              setModoMapaEntorno(e.target.value as "rgb" | "fluxo")
                            }
                            className="h-11 sm:h-9 rounded-lg border border-[#DCE2DD] bg-white px-2 text-[#18221F]"
                          >
                            <option value="rgb">Satélite</option>
                            <option value="fluxo">Fluxo solar anual</option>
                          </select>
                        </label>
                      )}
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 sm:col-span-2">
                        <button
                          type="button"
                          onClick={() => setModalMarcaAberto(true)}
                          className="min-h-11 sm:min-h-0 font-semibold text-[#255841] underline underline-offset-4 cursor-pointer"
                        >
                          {temMarcaPersonalizada ? "Trocar a sua logo" : "Usar a sua logo"}
                        </button>
                        {vista3DLaudo && (
                          <button
                            type="button"
                            onClick={() => setVista3DLaudo(null)}
                            className="min-h-11 sm:min-h-0 font-semibold text-[#A83246] underline underline-offset-4 cursor-pointer"
                          >
                            Tirar a vista 3D
                          </button>
                        )}
                      </div>
                    </div>
                  </details>
                </div>
              )}
            </div>

            {/* ── ABA 1 (PADRÃO): PAINEL EXECUTIVO ORGANIZADO + SIMULADOR 3D EXPANDIDO ── */}
            <div className={abaAtiva === "painel" ? "space-y-6" : "hidden"}>
                {imagemDsmAntiga && (
                  <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 flex items-start gap-3 text-xs text-amber-950 shadow-2xs">
                    <span className="shrink-0 mt-0.5 inline-flex items-center rounded-md bg-amber-200/80 px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-950">
                      Base DSM {anoImagemDsm}
                    </span>
                    <p className="leading-relaxed">
                      <strong>Atenção à data da base DSM ({anoImagemDsm}):</strong>{" "}
                      as tabelas e a Carta Solar usam o modelo de relevo (DSM) capturado em{" "}
                      <strong>{anoImagemDsm}</strong>. A imagem do{" "}
                      <strong>Simulador 3D Real abaixo costuma ser mais atualizada</strong> — use o modo{" "}
                      <strong>3D Real</strong> ou <strong>Lado a Lado</strong> para conferir prédios novos e sombras recentes (e anexe a cena ao PDF em <em>+ Relatório</em>).
                    </p>
                  </div>
                )}

                {/* Ponto da janela e avisos que mudam o resultado do sol */}
                {(paramsJanela || !coberturaPerfilAtual.completa) && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                {paramsJanela && (
                  <div className="rounded-2xl border border-[#DCE4DF] bg-white px-4 py-3 text-xs leading-snug text-[#18221F] space-y-2">
                    <label htmlFor="posicao-janela" className="font-semibold block">
                      Onde fica a janela nesta parede?
                    </label>
                    <input
                      id="posicao-janela"
                      type="range"
                      min={5}
                      max={95}
                      step={5}
                      value={Math.round((posicaoJanela ?? MEIO_DA_PAREDE) * 100)}
                      onChange={(e) => setPosicaoJanela(Number(e.target.value) / 100)}
                      aria-valuetext={`Janela: ${descricaoJanela}`}
                      className="w-full h-6 accent-[#255841] cursor-pointer"
                    />
                    <div className="flex justify-between text-xs text-[#52605B]">
                      <span>Ponta {paramsJanela.parede.ladoA.toLowerCase()}</span>
                      <span>Ponta {paramsJanela.parede.ladoB.toLowerCase()}</span>
                    </div>
                    <p className="text-[#52605B]">
                      Janela: {descricaoJanela}.{" "}
                      {posicaoJanela !== null && (
                        <button
                          type="button"
                          onClick={() => setPosicaoJanela(null)}
                          className="font-semibold text-[#255841] underline cursor-pointer"
                        >
                          Voltar ao meio
                        </button>
                      )}
                    </p>
                    {estacoesIncertas.length > 0 && (
                      <div className="rounded-lg border border-[#E3D2AE] bg-[#FBF7EE] px-2.5 py-2 text-[#5C4114]">
                        <p className="font-semibold">O sol muda bastante ao longo desta parede</p>
                        <ul className="mt-1 space-y-0.5">
                          {estacoesIncertas.map((e) => (
                            <li key={e.chave}>
                              {ROTULO_ESTACAO[e.chave]}: de {formatarNumero(e.minHoras, 1)} a{" "}
                              {formatarNumero(e.maxHoras, 1)} h por dia
                            </li>
                          ))}
                        </ul>
                        <p className="mt-1">Marque a janela acima para um resultado mais certo.</p>
                      </div>
                    )}
                  </div>
                )}

                {perguntarObstaculo && (
                  <div className="rounded-2xl border border-[#E3D2AE] bg-[#FBF7EE] px-4 py-3 text-xs leading-snug text-[#5C4114] space-y-2">
                    <p>
                      <strong>
                        O mapa{anoImagemDsm ? ` de ${anoImagemDsm}` : ""} mostra algo com cerca de{" "}
                        {perguntarObstaculo.remocao.alturaM} m de altura a uns{" "}
                        {perguntarObstaculo.remocao.distanciaM} m da janela, na direção{" "}
                        {perguntarObstaculo.direcao.toLowerCase()}. Ainda existe?
                      </strong>{" "}
                      Pode ser árvore, muro ou construção. Sem ele, a janela ganha cerca de{" "}
                      {formatarNumero(perguntarObstaculo.horasGanhas, 1)} h de sol por dia (
                      {perguntarObstaculo.estacaoMaisAfetada}).
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setObstaculosConfirmados((l) => [...l, perguntarObstaculo.remocao.id])
                        }
                        className="min-h-9 rounded-lg border border-[#C9B483] bg-white px-3 font-semibold cursor-pointer"
                      >
                        Ainda existe
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRemocoesEntorno((l) => [...l, perguntarObstaculo.remocao])
                        }
                        className="min-h-9 rounded-lg bg-[#255841] px-3 font-semibold text-white cursor-pointer"
                      >
                        Não existe mais
                      </button>
                    </div>
                  </div>
                )}

                {remocoesEntorno
                  .filter((r) => r.ativo && r.id.startsWith("perto:"))
                  .map((r) => (
                    <p
                      key={r.id}
                      className="rounded-xl border border-[#C7D9CE] bg-[#EBF3EE] px-3 py-2 text-xs text-[#1F4031]"
                    >
                      Fora do cálculo: {r.nome}.{" "}
                      <button
                        type="button"
                        onClick={() => setRemocoesEntorno((l) => l.filter((o) => o.id !== r.id))}
                        className="font-semibold underline cursor-pointer"
                      >
                        Desfazer
                      </button>
                    </p>
                  ))}

                {azimuteConfirmadoUsuario === null &&
                  !coberturaPerfilAtual.completa &&
                  coberturaPerfilAtual.aviso && (
                    <p className="rounded-xl border border-[#E3D2AE] bg-[#FBF7EE] px-3 py-2 text-xs text-[#5C4114]">
                      {coberturaPerfilAtual.aviso}
                    </p>
                  )}
                  </div>
                )}

                {/* 1. Faixa de KPIs Executivos Organizados (clicáveis para abrir o módulo detalhado) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  {/* Card 1: Clima & Zona */}
                  <button
                    type="button"
                    onClick={() => abrirModuloPainel("clima")}
                    className="text-left rounded-2xl border border-[#DCE4DF] hover:border-[#255841]/50 bg-white p-4 shadow-2xs hover:shadow-sm transition-all flex flex-col justify-between gap-2 cursor-pointer"
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="text-[10px] font-black uppercase tracking-[0.14em] text-[#255841]">
                        Zona NBR 15220-3
                      </span>
                      <Thermometer className="size-4 text-[#255841]" />
                    </div>
                    <div>
                      <p className="text-2xl font-black text-[#18221F] leading-tight">
                        <abbr
                          title="Zona Bioclimática oficial da norma ABNT NBR 15220-3, que define as diretrizes construtivas recomendadas para o clima deste município."
                          className="no-underline underline decoration-dotted decoration-[#3A7D5E]/60 cursor-help"
                        >
                          ZB {dadosBioclimaticos.zona}
                          {dadosBioclimaticos.subzona}
                        </abbr>
                      </p>
                      <p className="text-xs text-[#52605B] mt-0.5 line-clamp-1">
                        {dadosBioclimaticos.caracteristica ||
                          `${dadosBioclimaticos.municipio || form.cidade}/${dadosBioclimaticos.uf || form.uf}`}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EEF2EF] text-[11px] font-mono text-[#52605B] w-full">
                      {temperaturaPainel != null && (
                        <span>
                          T. méd:{" "}
                          <strong className="text-[#18221F]">
                            {formatarNumero(temperaturaPainel, 1)}
                            °C
                          </strong>
                        </span>
                      )}
                      {umidadePainel != null && (
                        <span>
                          · UR:{" "}
                          <strong className="text-[#18221F]">
                            {formatarNumero(umidadePainel, 0)}%
                          </strong>
                        </span>
                      )}
                    </div>
                  </button>

                  {/* Card 2: Fachada & Obstrução Real */}
                  <button
                    type="button"
                    onClick={() => abrirModuloPainel("horarios")}
                    className="text-left rounded-2xl border border-[#DCE4DF] hover:border-amber-500/60 bg-white p-4 shadow-2xs hover:shadow-sm transition-all flex flex-col justify-between gap-2 cursor-pointer"
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="text-[10px] font-black uppercase tracking-[0.14em] text-amber-700">
                        Insolação & Fachada
                      </span>
                      <Sun className="size-4 text-amber-600" />
                    </div>
                    <div>
                      <p className="text-xl font-black text-[#18221F] leading-tight">
                        {rotuloFachadaPadronizado}
                        {typeof percentualReal === "number" && (
                          <span
                            title="Média anual de insolação direta considerando as 4 estações do ano (Verão, Outono, Inverno e Primavera)."
                            className="text-sm font-bold text-amber-700 ml-2 underline decoration-dotted cursor-help"
                          >
                            {formatarNumero(percentualReal, 0)}% anual
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#52605B] mt-0.5 line-clamp-1">
                        {obstrucaoPrincipal
                          ? `Bloqueio solar: ${obstrucaoPrincipal.direcao} (${formatarNumero(obstrucaoPrincipal.anguloObstrucaoGraus, 1)}° a ${formatarNumero(obstrucaoPrincipal.distanciaMetros, 0)}m)`
                          : "Horizonte solar frontal sem obstrução severa detectada"}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[#EEF2EF] text-[11px] font-mono text-[#52605B] w-full">
                      <span>
                        Azimute:{" "}
                        <strong className="text-[#18221F]">
                          {typeof azimuteFachadaAtual === "number"
                            ? `${Math.round(azimuteFachadaAtual)}°`
                            : "—"}
                        </strong>
                      </span>
                      {imageryDateResumo?.year && (
                        <abbr
                          title="Modelo Digital de Superfície: mapa 3D por satélite com a altura real de prédios e árvores do entorno."
                          className="underline decoration-dotted cursor-help"
                        >
                          DSM {imageryDateResumo.year}
                        </abbr>
                      )}
                    </div>
                  </button>

                  {/* Card 3: Potencial Solar & Telhado */}
                  <button
                    type="button"
                    onClick={() => abrirModuloPainel("clima")}
                    className="text-left rounded-2xl border border-[#DCE4DF] hover:border-orange-500/60 bg-white p-4 shadow-2xs hover:shadow-sm transition-all flex flex-col justify-between gap-2 cursor-pointer"
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="text-[10px] font-black uppercase tracking-[0.14em] text-orange-700">
                        {telhadoCompartilhado ? "Telhado do prédio" : "Telhado & Solar"}
                      </span>
                      <Zap className="size-4 text-orange-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-black text-[#18221F] leading-tight">
                        {potencialFotovoltaico
                          ? `${formatarNumero(potencialFotovoltaico.geracaoAnualMaximaKwh, 0)} kWh AC/ano`
                          : fluxoSolarReal?.mediaAnualKwhKw
                            ? `${formatarNumero(fluxoSolarReal.mediaAnualKwhKw, 0)} kWh/kW`
                            : `${formatarNumero(areaTelhado.areaM2, 0)} m²`}
                      </p>
                      <p className="text-xs text-[#52605B] mt-0.5 line-clamp-1">
                        {telhadoCompartilhado
                          ? "Área comum: depende do condomínio"
                          : economiaSolar
                          ? `Economia resid. est.: ${formatarMoeda(economiaSolar.economiaMensalEstimada)}/mês`
                          : `Área da cobertura (${areaTelhado.origem === "medida" ? "medida DSM" : "referência"}): ${formatarNumero(areaTelhado.areaM2, 0)} m²`}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[#EEF2EF] text-[11px] font-mono text-[#52605B] w-full">
                      <span>
                        Telhado:{" "}
                        <strong className="text-[#18221F]">
                          {formatarNumero(areaTelhado.areaM2, 0)} m²
                        </strong>
                      </span>
                      {potencialFotovoltaico?.maxPaineis ? (
                        <span>{potencialFotovoltaico.maxPaineis} painéis</span>
                      ) : null}
                    </div>
                  </button>

                  {/* Card 4: Potencial Hídrico */}
                  <button
                    type="button"
                    onClick={() => abrirModuloPainel("clima")}
                    className="text-left rounded-2xl border border-[#DCE4DF] hover:border-sky-500/60 bg-white p-4 shadow-2xs hover:shadow-sm transition-all flex flex-col justify-between gap-2 cursor-pointer"
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="text-[10px] font-black uppercase tracking-[0.14em] text-sky-800">
                        Potencial Hídrico
                      </span>
                      <CloudRain className="size-4 text-sky-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-black text-[#18221F] leading-tight">
                        {economiaAgua
                          ? `${formatarNumero(economiaAgua.m3Ano, 0)} m³/ano`
                          : chuvaMilimetros
                            ? `${formatarNumero(chuvaMilimetros, 0)} mm/ano`
                            : "—"}
                      </p>
                      <p className="text-xs text-[#52605B] mt-0.5 line-clamp-1">
                        {economiaAgua
                          ? `Cobre ~${economiaAgua.coberturaDemandaPct}% do uso não potável (${formatarMoeda(economiaAgua.economiaAnualEstimada)}/ano)`
                          : "Estimativa pluviométrica regional"}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[#EEF2EF] text-[11px] font-mono text-[#52605B] w-full">
                      <span>
                        Chuva:{" "}
                        <strong className="text-[#18221F]">
                          {chuvaMilimetros
                            ? `${formatarNumero(chuvaMilimetros, 0)} mm/ano`
                            : "—"}
                        </strong>
                      </span>
                    </div>
                  </button>
                </div>

                {/* 2. CENTRAL DE ANÁLISES DETALHADAS (CARDS CLICÁVEIS NO TOPO ENQUANTO O 3D CARREGA ABAIXO) */}
                {(() => {
                  const azRef =
                    azimuteFachadaAtual ?? azimuteNominal(fachadaAtual);
                  const orient = nomeOrientacao(azRef);
                  const chaveOrient = grupoFachada(azRef);

                  const resumoTurnosPainel = ESTACOES_RELATORIO.map((est) => {
                    const horariosObj = calculoSolarNaAlturaAtiva?.[est] || {};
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
                        ? `Registros de ${todasComSol[0]}h a ${todasComSol[todasComSol.length - 1]}h (${todasComSol.length} ${todasComSol.length === 1 ? "horário" : "horários"})`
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

                  const vocacaoPainel = (() => {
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
                          "O sol matinal ajuda a regular o ciclo circadiano, reduz a umidade interna e o risco de mofo e mantém o quarto fresco à noite.",
                        ressalva: ["Home Office", "Sala de TV"],
                        motivoRessalva:
                          "Controlar o ofuscamento direto nas primeiras horas da manhã (06h às 09h).",
                        evitar: [
                          "Ambientes que dependam de calor no fim da tarde no inverno",
                        ],
                        motivoEvitar: "Perde radiação direta após o meio-dia.",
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

                  const materiaisBackendPainel = Array.isArray(
                    dadosBioclimaticos.cards_materiais,
                  )
                    ? dadosBioclimaticos.cards_materiais.slice(0, 3)
                    : [];

                  const materiaisPadraoPainel = [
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
                          : "Vidro Laminado Incolor ou Duplo (Insulado), conforme necessidade térmica",
                      especificacao:
                        "Estanqueidade ao ar e água conforme ABNT NBR 10821",
                      beneficio: chaveOrient.includes("oeste")
                        ? "Ajuda a barrar parte do calor solar da tarde mantendo a transparência."
                        : "Vidro laminado pode melhorar segurança, bloqueio UV e atenuação de ruído. Para reduzir perda de calor e condensação no inverno, avaliar vidro duplo (insulado) e esquadria com boa vedação.",
                    },
                    {
                      categoria: "PROTEÇÃO SOLAR EXTERNA",
                      nome: chaveOrient.includes("norte")
                        ? "Brise Horizontal Fixo ou Beiral Dimensionado"
                        : chaveOrient.includes("oeste") ||
                            chaveOrient.includes("leste")
                          ? "Brise Vertical Móvel / Veneziana Externa Regulável"
                          : "Peitoril Claro Reflexivo + Cortina Translúcida Interna",
                      especificacao: `Ajustado para o azimute ${Math.round(azRef)}° (${orient.sigla})`,
                      beneficio: chaveOrient.includes("norte")
                        ? "Barra o sol alto de verão e permite a entrada do sol baixo de inverno."
                        : "Permite controlar o ângulo baixo do sol nascente/poente sem escurecer o cômodo.",
                    },
                  ];

                  const materiaisPainel =
                    materiaisBackendPainel.length > 0
                      ? materiaisBackendPainel.map((m: any, idx: number) => ({
                          categoria:
                            m.tipo ||
                            m.categoria ||
                            materiaisPadraoPainel[idx]?.categoria ||
                            "ELEMENTO CONSTRUTIVO",
                          nome:
                            m.nome ||
                            m.titulo ||
                            materiaisPadraoPainel[idx]?.nome,
                          especificacao:
                            m.transmitancia ||
                            m.especificacao ||
                            materiaisPadraoPainel[idx]?.especificacao,
                          beneficio:
                            m.justificativa ||
                            m.descricao ||
                            m.beneficio ||
                            materiaisPadraoPainel[idx]?.beneficio,
                        }))
                      : materiaisPadraoPainel;

                  const confortoPainel: Array<{
                    diretriz: string;
                    detalhamento?: string;
                  }> =
                    Array.isArray(
                      dadosBioclimaticos.diretrizes_conforto_detalhadas,
                    ) &&
                    dadosBioclimaticos.diretrizes_conforto_detalhadas.length > 0
                      ? dadosBioclimaticos.diretrizes_conforto_detalhadas
                      : (Array.isArray(dadosBioclimaticos.estrategias_conforto)
                          ? dadosBioclimaticos.estrategias_conforto
                          : []
                        ).map((d: string) => ({
                          diretriz: d,
                          detalhamento:
                            "Estratégia passiva recomendada para esta subzona.",
                        }));

                  const resilienciaPainel: Array<{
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

                  const mesesFluxo = [
                    "Jan",
                    "Fev",
                    "Mar",
                    "Abr",
                    "Mai",
                    "Jun",
                    "Jul",
                    "Ago",
                    "Set",
                    "Out",
                    "Nov",
                    "Dez",
                  ];
                  const fluxoMensal: number[] | null =
                    Array.isArray(fluxoSolarReal?.fluxoMensalKwhKw) &&
                    fluxoSolarReal.fluxoMensalKwhKw.length === 12
                      ? fluxoSolarReal.fluxoMensalKwhKw.map((v: unknown) =>
                          typeof v === "number" && Number.isFinite(v) ? v : 0,
                        )
                      : null;
                  const maxFluxoMensal = fluxoMensal
                    ? Math.max(...fluxoMensal, 1)
                    : 1;

                  const cardsModulos: Array<{
                    id:
                      | "horarios"
                      | "avancado"
                      | "carta"
                      | "comodos"
                      | "entorno"
                      | "clima"
                      | "wellness";
                    titulo: string;
                    subtitulo: string;
                    icone: any;
                    visivel?: boolean;
                  }> = [
                    {
                      id: "horarios",
                      titulo: "Horários do Sol",
                      subtitulo: "Turnos & Mapa de Calor",
                      icone: Sun,
                      visivel: true,
                    },
                    {
                      id: "avancado",
                      titulo: "Andares, 4 Faces & Brise",
                      subtitulo: "Comparativo & Beiral",
                      icone: SlidersHorizontal,
                      visivel: Boolean(calculoSolarAtual?.Verao),
                    },
                    {
                      id: "carta",
                      titulo: "Carta Solar",
                      subtitulo: "Trajetórias & Máscara",
                      icone: Compass,
                      visivel: true,
                    },
                    {
                      id: "comodos",
                      titulo: "Cômodos & Materiais",
                      subtitulo: "Uso & Envoltória NBR",
                      icone: Layers,
                      visivel: true,
                    },
                    {
                      id: "entorno",
                      titulo: "Entorno DSM",
                      subtitulo: temPaginaEntorno
                        ? `Setores & Mapa ${Math.round(raioEntornoMetros)}m`
                        : "Sem obstruções mapeadas",
                      icone: Satellite,
                      visivel: temPaginaEntorno,
                    },
                    {
                      id: "clima",
                      titulo: "Clima, Zona & Economia",
                      subtitulo: `ZB ${dadosBioclimaticos.zona}${dadosBioclimaticos.subzona} · Solar & Água`,
                      icone: Thermometer,
                      visivel: true,
                    },
                    {
                      id: "wellness",
                      titulo: "Iluminação & Interior",
                      subtitulo: ambientesWellnessAtivos.length
                        ? `${ambientesWellnessAtivos.length} cômodo(s) no Relatório A4`
                        : `${ambientesWellness.length} cômodo(s) configurado(s)`,
                      icone: HeartPulse,
                      visivel: true,
                    },
                  ];

                  const modulosVisiveis = cardsModulos.filter((c) => c.visivel !== false);
                  const proximoModulo =
                    modulosVisiveis[modulosVisiveis.findIndex((c) => c.id === moduloPainel) + 1];
                  // No celular o conteúdo fica abaixo dos botões: leva a pessoa até ele
                  const abrirModulo = (id: (typeof cardsModulos)[number]["id"]) => {
                    setModuloPainel(id);
                    if (window.matchMedia("(max-width: 639px)").matches) {
                      requestAnimationFrame(() =>
                        document
                          .querySelector("[data-modulo]")
                          ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                      );
                    }
                  };

                  return (
                    <section
                      ref={modulosPainelRef}
                      className="space-y-4 scroll-mt-6"
                    >
                      <div className="flex flex-wrap items-end justify-between gap-3">
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#255841]">
                            Central de Dados Técnicos
                          </p>
                          <h3 className="text-lg font-black text-[#18221F]">
                            Escolha o que quer ver
                          </h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {moduloPainel === "horarios" && (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() => setSimuladorPredioAberto((v) => !v)}
                              className={`rounded-full h-8 text-[11px] font-bold cursor-pointer ${
                                simuladorPredioAberto || prediosSimuladosAtivos.length > 0
                                  ? "border-[#A83246]/45 bg-[#FDF2F4] text-[#882236] hover:bg-[#FCE6EA]"
                                  : "border-[#C9A96E]/60 bg-[#FCF8EF] text-[#7A5416] hover:bg-[#F7EEDB]"
                              }`}
                            >
                              <Building2 className="size-3.5 mr-1.5" />
                              {prediosSimuladosAtivos.length > 0
                                ? `Inseridos (${prediosSimuladosAtivos.length})`
                                : "+ Inserir prédio ou árvore"}
                            </Button>
                          )}
                          {moduloPainel === "horarios" && calculoSolarAtual?.Verao && (
                            <Button
                              type="button"
                              variant="outline"
                              onClick={() =>
                                simuladorSectionRef.current?.scrollIntoView({
                                  behavior: "smooth",
                                  block: "start",
                                })
                              }
                              className="rounded-full h-8 text-[11px] font-bold border-[#255841]/30 bg-[#F2F7F4] text-[#255841] hover:bg-[#E5EFE9] cursor-pointer"
                            >
                              <Building2 className="size-3.5 mr-1.5" /> Simulador 3D ↓
                            </Button>
                          )}
                        </div>
                      </div>

                      {/* Painel Interativo: Simular Prédio Novo / Obra Vizinha */}
                      {moduloPainel === "horarios" && (
                        <div ref={painelInserirRef} className="scroll-mt-4">
                        <SimuladorPredioNovo
                          aberto={simuladorPredioAberto}
                          onFechar={() => setSimuladorPredioAberto(false)}
                          azimutePadrao={azRef}
                          alturaJanelaMetros={alturaJanelaAnalise}
                          predios={prediosSimulados}
                          onChangePredios={setPrediosSimulados}
                          impacto={impactoPredios}
                        />
                        </div>
                      )}

                      {/* Cards Clicáveis de Navegação dos Módulos */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-7 gap-2 sm:gap-3">
                        {cardsModulos
                          .filter((c) => c.visivel !== false)
                          .map((card) => {
                            const Icone = card.icone;
                            const ativo = moduloPainel === card.id;
                            return (
                              <button
                                key={card.id}
                                type="button"
                                onClick={() => abrirModulo(card.id)}
                                title={`${card.titulo} — ${card.subtitulo}`}
                                aria-label={`${card.titulo}: ${card.subtitulo}`}
                                className={`text-left rounded-2xl border p-2.5 sm:p-3.5 transition-all cursor-pointer flex items-center sm:items-start gap-2 sm:gap-3 ${
                                  ativo
                                    ? "bg-[#255841] border-[#255841] text-white shadow-md"
                                    : "bg-white border-[#DCE4DF] hover:border-[#255841]/50 text-[#18221F] shadow-2xs"
                                }`}
                              >
                                <div
                                  className={`size-9 rounded-xl flex items-center justify-center shrink-0 ${
                                    ativo
                                      ? "bg-white/15 text-white"
                                      : "bg-[#EBF3EE] text-[#255841]"
                                  }`}
                                >
                                  <Icone className="size-4" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-[13px] sm:text-xs font-bold leading-tight sm:truncate">
                                    {card.titulo}
                                  </p>
                                  <p
                                    className={`hidden sm:block text-[10.5px] mt-0.5 truncate ${
                                      ativo ? "text-white/80" : "text-[#52605B]"
                                    }`}
                                  >
                                    {card.subtitulo}
                                  </p>
                                </div>
                              </button>
                            );
                          })}
                      </div>

                      {/* Conteúdo do Módulo Selecionado */}
                      <div
                        data-modulo
                        className="painel-modulo scroll-mt-20 rounded-3xl border border-[#DCE4DF] bg-white p-4 sm:p-6 shadow-sm"
                      >
                        {/* MÓDULO 1: HORÁRIOS DO SOL & MATRIZ SOLAR ARQUITETÔNICA */}
                        {moduloPainel === "horarios" &&
                          (() => {
                            const mediaHorasDia =
                              resumoTurnosPainel.length > 0
                                ? resumoTurnosPainel.reduce(
                                    (acc, r) => acc + r.horasSol,
                                    0,
                                  ) / resumoTurnosPainel.length
                                : 0;
                            const estVerao = resumoTurnosPainel.find(
                              (r) => r.estacao === "Verao",
                            );
                            const estInverno = resumoTurnosPainel.find(
                              (r) => r.estacao === "Inverno",
                            );
                            let totalBloqueadosAno = 0;
                            for (const est of ESTACOES_RELATORIO) {
                              const horariosObj =
                                calculoSolarNaAlturaAtiva?.[est] || {};
                              for (let h = 6; h <= 18; h += 1) {
                                const it =
                                  horariosObj[`${h}h`] ??
                                  horariosObj[`${String(h).padStart(2, "0")}h`];
                                if (
                                  Number(it?.elevacao) > 0 &&
                                  estadoDoPonto(it?.status) === "bloqueado"
                                ) {
                                  totalBloqueadosAno += 1;
                                }
                              }
                            }

                            return (
                              <div className="space-y-5">
                                <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E6ECE8] pb-3.5">
                                  <div>
                                    <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#255841]">
                                      Estudo de Insolação Direta · 06h–18h
                                    </span>
                                    <h4 className="mt-0.5 text-display text-xl font-semibold text-[#14261E]">
                                      Incidência Solar na Fachada {orient.nome} ({Math.round(azRef)}°)
                                    </h4>
                                    <p className="text-xs text-[#52605B] mt-0.5">
                                      Estados calculados para a janela a{" "}
                                      {formatarNumero(alturaJanelaAtiva, 1)} m, com sol direto,
                                      luz difusa e bloqueios do entorno nas 4 estações.
                                    </p>
                                  </div>
                                  <span className="rounded-lg bg-[#FAFBF9] border border-[#DCE4DF] px-3 py-1.5 text-[10.5px] font-mono font-semibold text-[#255841]">
                                    Base:{" "}
                                    {fonteSombreamentoResumo === "perfil_real_dsm"
                                      ? "Trajetória Solar + Satélite DSM"
                                      : "Trajetória Solar"}
                                  </span>
                                </div>

                                {/* 4 Indicadores Executivos (calculados diretamente da tabela real) */}
                                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                                  <div className="rounded-xl border border-[#DCE4DF] border-t-2 border-t-[#C98E27] bg-[#FAFBF9] px-3.5 py-2.5">
                                    <span className="block font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#6B7570]">
                                      Média anual de sol direto
                                    </span>
                                    <strong className="mt-1 block font-mono text-lg font-black text-[#14261E] tabular-nums">
                                      {formatarNumero(mediaHorasDia, 1)}{" "}
                                      <span className="text-xs font-semibold text-[#52605B]">
                                        horários/dia
                                      </span>
                                    </strong>
                                  </div>
                                  <div className="rounded-xl border border-[#DCE4DF] border-t-2 border-t-[#255841] bg-[#FAFBF9] px-3.5 py-2.5">
                                    <span className="block font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#6B7570]">
                                      Solstício de Verão
                                    </span>
                                    <strong className="mt-1 block font-mono text-lg font-black text-[#14261E] tabular-nums">
                                      {estVerao?.horasSol ?? 0}{" "}
                                      <span className="text-xs font-semibold text-[#52605B]">
                                        {estVerao?.horasSol === 1 ? "horário" : "horários"}
                                      </span>
                                    </strong>
                                  </div>
                                  <div className="rounded-xl border border-[#DCE4DF] border-t-2 border-t-[#14261E] bg-[#FAFBF9] px-3.5 py-2.5">
                                    <span className="block font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#6B7570]">
                                      Solstício de Inverno
                                    </span>
                                    <strong className="mt-1 block font-mono text-lg font-black text-[#14261E] tabular-nums">
                                      {estInverno?.horasSol ?? 0}{" "}
                                      <span className="text-xs font-semibold text-[#52605B]">
                                        {estInverno?.horasSol === 1 ? "horário" : "horários"}
                                      </span>
                                    </strong>
                                  </div>
                                  <div className="rounded-xl border border-[#DCE4DF] border-t-2 border-t-[#A83246] bg-[#FAFBF9] px-3.5 py-2.5">
                                    <span className="block font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#6B7570]">
                                      Bloqueios do entorno (DSM)
                                    </span>
                                    <strong className="mt-1 block font-mono text-lg font-black text-[#882236] tabular-nums">
                                      {totalBloqueadosAno > 0
                                        ? `${totalBloqueadosAno} horários`
                                        : "Sem bloqueio"}
                                    </strong>
                                  </div>
                                </div>

                                {/* Matriz Sazonal de Precisão (06h–18h) com Elevação Solar Real */}
                                <div className="rounded-2xl border border-[#DCE4DF] bg-[#FAFBF9] p-4 sm:p-5">
                                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
                                    <div>
                                      <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#14261E]">
                                        Matriz Solar Sazonal (06h–18h)
                                      </span>
                                      <p className="text-[11px] text-[#6B7570] mt-0.5">
                                        Altura da janela: {formatarNumero(alturaJanelaAtiva, 1)} m · estados recalculados com o perfil de obstrução do simulador.
                                      </p>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-3.5 text-[11px] font-medium text-[#52605B]">
                                      <span className="inline-flex items-center gap-1.5">
                                        <i
                                          className="inline-block h-2.5 w-4 rounded-[3px]"
                                          style={{ backgroundColor: "#C98E27" }}
                                        />
                                        Sol direto
                                      </span>
                                      <span className="inline-flex items-center gap-1.5">
                                        <i
                                          className="inline-block h-2.5 w-4 rounded-[3px]"
                                          style={{
                                            backgroundImage:
                                              "repeating-linear-gradient(-45deg, #A83246, #A83246 3px, #892436 3px, #892436 6px)",
                                          }}
                                        />
                                        Bloqueio DSM
                                      </span>
                                      <span className="inline-flex items-center gap-1.5">
                                        <i className="inline-block h-2.5 w-4 rounded-[3px] bg-[#E5EAE8] border border-[#CFD9D4]" />
                                        Luz difusa
                                      </span>
                                    </div>
                                  </div>

                                  <div className="overflow-x-auto pb-1">
                                    <div className="matriz-sol sm:min-w-[600px] space-y-2">
                                      {/* Faixa de Turnos (Manhã / Meio-dia / Tarde) */}
                                      <div className="grid grid-cols-[30px_repeat(13,minmax(0,1fr))] sm:grid-cols-[92px_repeat(13,minmax(0,1fr))] gap-[2px] sm:gap-1.5 text-[9.5px] font-mono uppercase tracking-[0.14em] text-[#7A8883]">
                                        <span />
                                        <span className="col-span-5 text-center border-b border-[#DCE4DF] pb-1">
                                          Manhã<span className="hidden sm:inline"> · 06h–10h</span>
                                        </span>
                                        <span className="col-span-4 text-center border-b border-[#DCE4DF] pb-1">
                                          Meio-dia<span className="hidden sm:inline"> · 11h–14h</span>
                                        </span>
                                        <span className="col-span-4 text-center border-b border-[#DCE4DF] pb-1">
                                          Tarde<span className="hidden sm:inline"> · 15h–18h</span>
                                        </span>
                                      </div>

                                      {/* Grid de Horas + Estações */}
                                      <div className="grid grid-cols-[30px_repeat(13,minmax(0,1fr))] sm:grid-cols-[92px_repeat(13,minmax(0,1fr))] gap-[2px] sm:gap-1.5 items-center text-xs font-mono">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B7570]"><span className="hidden sm:inline">Estação</span></span>
                                        {[
                                          6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
                                          16, 17, 18,
                                        ].map((h) => (
                                          <span
                                            key={h}
                                            className="text-center text-[10.5px] text-[#52605B] font-semibold tabular-nums"
                                          >
                                            {String(h).padStart(2, "0")}
                                            <span className="hidden sm:inline">h</span>
                                          </span>
                                        ))}

                                        {ESTACOES_RELATORIO.map((est) => {
                                          const horariosObj =
                                            calculoSolarNaAlturaAtiva?.[est] || {};
                                          return (
                                            <div key={est} className="contents">
                                              <span className="font-sans text-xs font-bold text-[#14261E] sm:pr-2">
                                                <span className="hidden sm:inline">{ROTULO_ESTACAO[est]}</span>
                                                <span className="sm:hidden text-[11px]">
                                                  {ROTULO_ESTACAO[est].slice(0, 3)}
                                                </span>
                                              </span>
                                              {[
                                                6, 7, 8, 9, 10, 11, 12, 13, 14,
                                                15, 16, 17, 18,
                                              ].map((h) => {
                                                const item =
                                                  horariosObj[`${h}h`] ??
                                                  horariosObj[
                                                    `${String(h).padStart(2, "0")}h`
                                                  ];
                                                const elev =
                                                  Number(item?.elevacao) || 0;
                                                const st =
                                                  elev > 0
                                                    ? estadoDoPonto(item?.status)
                                                    : "sem";
                                                const tituloTooltip = `${ROTULO_ESTACAO[est]} · ${String(h).padStart(2, "0")}h — ${
                                                  st === "sol"
                                                    ? `Sol direto (elevação ${formatarNumero(elev, 1)}°)`
                                                    : st === "bloqueado"
                                                      ? `Bloqueado pelo entorno DSM (elevação ${formatarNumero(elev, 1)}°)`
                                                      : elev > 0
                                                        ? `Luz difusa / Sombra (elevação ${formatarNumero(elev, 1)}°)`
                                                        : "Sol abaixo do horizonte"
                                                }`;

                                                if (st === "sol") {
                                                  return (
                                                    <span
                                                      key={h}
                                                      title={tituloTooltip}
                                                      style={{
                                                        background:
                                                          "linear-gradient(180deg, #D89E32 0%, #BD821C 100%)",
                                                      }}
                                                      className="h-7 rounded-[4px] flex items-center justify-center text-[9.5px] font-mono font-bold text-white shadow-2xs tabular-nums"
                                                    >
                                                      {elev >= 5
                                                        ? `${Math.round(elev)}°`
                                                        : ""}
                                                    </span>
                                                  );
                                                }
                                                if (st === "bloqueado") {
                                                  return (
                                                    <span
                                                      key={h}
                                                      title={tituloTooltip}
                                                      style={{
                                                        backgroundImage:
                                                          "repeating-linear-gradient(-45deg, #A83246, #A83246 4px, #8E2538 4px, #8E2538 8px)",
                                                      }}
                                                      className="h-7 rounded-[4px] flex items-center justify-center text-[9px] font-mono font-bold text-white/90"
                                                    >
                                                      ×
                                                    </span>
                                                  );
                                                }
                                                if (elev > 0) {
                                                  return (
                                                    <span
                                                      key={h}
                                                      title={tituloTooltip}
                                                      className="h-7 rounded-[4px] bg-[#E8EDEB] border border-[#D8E1DD]"
                                                    />
                                                  );
                                                }
                                                return (
                                                  <span
                                                    key={h}
                                                    title={tituloTooltip}
                                                    className="h-7 rounded-[4px] bg-[#F3F6F5] border border-dashed border-[#E2E8E5]"
                                                  />
                                                );
                                              })}
                                            </div>
                                          );
                                        })}
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                {/* Tabela Executiva por Turno (tipografia limpa, sem badges infantis) */}
                                <div className="overflow-x-auto rounded-2xl border border-[#DCE4DF] bg-white">
                                  <table className="tabela-cartoes w-full text-left border-collapse sm:min-w-[640px]">
                                    <thead>
                                      <tr className="bg-[#14261E] font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-white">
                                        <th className="py-2.5 px-4">Estação</th>
                                        <th className="py-2.5 px-4">
                                          Manhã (06h–10h)
                                        </th>
                                        <th className="py-2.5 px-4">
                                          Meio-dia (11h–14h)
                                        </th>
                                        <th className="py-2.5 px-4">
                                          Tarde (15h–18h)
                                        </th>
                                        <th className="py-2.5 px-4">
                                          Janela de Sol Direto
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#E6ECE8] text-xs">
                                      {resumoTurnosPainel.map((r) => {
                                        const badgeTurno = (t: {
                                          tipo: "sol" | "bloqueado" | "sombra";
                                          texto: string;
                                        }) => {
                                          if (t.tipo === "sol") {
                                            return (
                                              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E2CCA0] bg-[#FBF6EB] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#6F4C10]">
                                                <span className="size-1.5 rounded-full bg-[#C98E27]" />
                                                {t.texto.replace(/^Sol\s*\((.+)\)$/, "$1")}
                                              </span>
                                            );
                                          }
                                          if (t.tipo === "bloqueado") {
                                            return (
                                              <span className="inline-flex items-center gap-1.5 rounded-md border border-[#EABAC3] bg-[#FDF2F4] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#882236]">
                                                <span className="size-1.5 rounded-xs bg-[#A83246]" />
                                                {t.texto}
                                              </span>
                                            );
                                          }
                                          return (
                                            <span className="text-[11px] text-[#7A8883]">
                                              — Luz difusa
                                            </span>
                                          );
                                        };
                                        return (
                                          <tr
                                            key={r.estacao}
                                            className="bg-white hover:bg-[#FAFBF9]"
                                          >
                                            <td className="py-3 px-4 font-bold text-[#14261E]">
                                              {r.rotulo}
                                            </td>
                                            <td data-rotulo="Manhã (06h–10h)" className="py-3 px-4">
                                              {badgeTurno(r.manha)}
                                            </td>
                                            <td data-rotulo="Meio-dia (11h–14h)" className="py-3 px-4">
                                              {badgeTurno(r.meioDia)}
                                            </td>
                                            <td data-rotulo="Tarde (15h–18h)" className="py-3 px-4">
                                              {badgeTurno(r.tarde)}
                                            </td>
                                            <td data-rotulo="Janela de sol direto" className="py-3 px-4 font-mono text-[11.5px] font-semibold text-[#255841]">
                                              {r.janelaTexto}
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            );
                          })()}

                        {/* MÓDULO AVANÇADO: ANDARES + 4 FACHADAS + DIMENSIONAMENTO DE BRISE */}
                        {moduloPainel === "avancado" &&
                          calculoSolarAtual?.Verao && (
                            <AnaliseAvancadaSolar
                              calculoSolar={calculoSolarAtual}
                              perfilHorizonte={perfilHorizonteReal}
                              azimuteFachada={azRef}
                              alturaBaseJanela={
                                Number(
                                  sombreamentoReal?.alturaJanelaUsada ??
                                    (form.andar
                                      ? Number(form.andar) * 3 + 1.5
                                      : 1.5),
                                ) || 1.5
                              }
                              fachadaAtual={fachadaAtual}
                              zona={`${dadosBioclimaticos.zona ?? ""}${dadosBioclimaticos.subzona ?? ""}`}
                            />
                          )}

                        {/* MÓDULO 2: CARTA SOLAR COMPLETA */}
                        {moduloPainel === "carta" && (
                          <div className="max-w-4xl mx-auto">
                            <CartaSolarPainel
                              fachadaAtual={fachadaAtual}
                              sombreamentoReal={sombreamentoReal}
                              perfilHorizonte={perfilHorizonteReal}
                              calculoSolarAtual={calculoSolarNaAlturaAtiva}
                              percentualReal={percentualReal}
                              fonteSombreamentoResumo={fonteSombreamentoResumo}
                              obstrucaoPrincipal={obstrucaoPrincipal}
                            />
                          </div>
                        )}

                        {/* MÓDULO 3: CÔMODOS RECOMENDADOS & MATERIAIS */}
                        {moduloPainel === "comodos" && (
                          <div className="space-y-6">
                            <div>
                              <h4 className="text-base font-black text-[#18221F]">
                                Vocação dos Cômodos — Fachada {orient.nome} (
                                {Math.round(azRef)}°)
                              </h4>
                              <p className="text-xs text-[#52605B] mt-1">
                                {vocacaoPainel.perfil}
                              </p>
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
                                  <span className="inline-block rounded-md bg-[#255841] px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-white">
                                    ✓ Compatíveis com o perfil
                                  </span>
                                  <ul className="mt-3 space-y-1.5 text-sm font-bold text-[#18221F]">
                                    {vocacaoPainel.ideais.map((c, i) => (
                                      <li key={i}>• {c}</li>
                                    ))}
                                  </ul>
                                  <p className="mt-3 pt-2.5 border-t border-emerald-200/80 text-xs text-[#35473F] leading-relaxed">
                                    {vocacaoPainel.motivoIdeais}
                                  </p>
                                </div>

                                <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
                                  <span className="inline-block rounded-md bg-amber-600 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-white">
                                    ◐ Com proteção solar
                                  </span>
                                  <ul className="mt-3 space-y-1.5 text-sm font-bold text-[#18221F]">
                                    {vocacaoPainel.ressalva.map((c, i) => (
                                      <li key={i}>• {c}</li>
                                    ))}
                                  </ul>
                                  <p className="mt-3 pt-2.5 border-t border-amber-200/80 text-xs text-amber-950 leading-relaxed">
                                    {vocacaoPainel.motivoRessalva}
                                  </p>
                                </div>

                                <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
                                  <span className="inline-block rounded-md bg-rose-700 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-white">
                                    ✕ Exigem controle térmico
                                  </span>
                                  <ul className="mt-3 space-y-1.5 text-sm font-bold text-[#18221F]">
                                    {vocacaoPainel.evitar.map((c, i) => (
                                      <li key={i}>• {c}</li>
                                    ))}
                                  </ul>
                                  <p className="mt-3 pt-2.5 border-t border-rose-200/80 text-xs text-rose-950 leading-relaxed">
                                    {vocacaoPainel.motivoEvitar}
                                  </p>
                                </div>
                              </div>
                            </div>

                            <div className="pt-4 border-t border-[#EEF2EF]">
                              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                <h4 className="text-base font-black text-[#18221F]">
                                  Materiais e{" "}
                                  <abbr
                                    title="Conjunto de paredes externas, janelas, brises e cobertura que separam o interior do imóvel do clima externo."
                                    className="underline decoration-dotted cursor-help"
                                  >
                                    Envoltória
                                  </abbr>{" "}
                                  Recomendados (
                                  <abbr
                                    title="Zona Bioclimática oficial da norma ABNT NBR 15220-3."
                                    className="underline decoration-dotted cursor-help"
                                  >
                                    ZB {dadosBioclimaticos.zona}
                                    {dadosBioclimaticos.subzona}
                                  </abbr>
                                  )
                                </h4>
                                <span className="text-xs font-mono text-[#52605B]">
                                  ABNT NBR 15575 / NBR 15220
                                </span>
                              </div>
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {materiaisPainel.map(
                                  (
                                    mat: {
                                      categoria: string;
                                      nome: string;
                                      especificacao: string;
                                      beneficio: string;
                                    },
                                    idx: number,
                                  ) => (
                                    <div
                                      key={idx}
                                      className="rounded-2xl border border-[#DCE4DF] border-t-4 border-t-[#255841] bg-[#F7FAF8] p-4 flex flex-col justify-between gap-2"
                                    >
                                      <div>
                                        <span className="text-[10px] font-black uppercase tracking-wider text-[#255841]">
                                          {mat.categoria}
                                        </span>
                                        <strong className="text-sm font-black text-[#18221F] block mt-1">
                                          {mat.nome}
                                        </strong>
                                        <p className="text-xs font-mono font-semibold text-[#255841] mt-2">
                                          {mat.especificacao}
                                        </p>
                                      </div>
                                      <p className="text-xs text-[#52605B] leading-relaxed pt-2 border-t border-[#DCE4DF]">
                                        {mat.beneficio}
                                      </p>
                                    </div>
                                  ),
                                )}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* MÓDULO INTERIOR: ILUMINAÇÃO NATURAL, QAI E WELLNESS */}
                        {moduloPainel === "wellness" && (
                          <PainelConfigWellnessInterno
                            ambientes={ambientesWellness}
                            ambienteSelecionadoId={
                              ambienteSelecionadoWellness?.id ?? ""
                            }
                            nomeAmbiente={
                              ambienteSelecionadoWellness?.nome ?? "Ambiente interno"
                            }
                            config={configWellness}
                            onChange={atualizarConfigWellness}
                            onSelecionarAmbiente={
                              setAmbienteSelecionadoWellnessId
                            }
                            onAdicionarAmbiente={adicionarAmbienteWellness}
                            onAlterarNome={alterarNomeAmbienteWellness}
                            onRemoverAmbiente={
                              removerAmbienteWellnessSelecionado
                            }
                            fachada={rotuloFachadaPadronizado}
                            zonaCodigo={zonaCodigoWellness}
                            anguloObstrucaoDsmGraus={
                              obstrucaoPrincipal?.anguloObstrucaoGraus ?? null
                            }
                            pontoOrvalhoC={riscoCondensacaoLaudo?.pontoOrvalhoC}
                            chuvaAnualMm={climaInmetLaudo?.estacao?.chuvaAnualMm ?? null}
                            estacaoInmetNome={climaInmetLaudo?.estacao?.nome ?? null}
                            extremosClima={extremosClimaLaudo}
                            onAbrirLaudo={() => setAbaAtiva("laudo")}
                          />
                        )}

                        {/* MÓDULO 4: ENTORNO DSM & MAPA DE OBSTRUÇÕES */}
                        {moduloPainel === "entorno" && temPaginaEntorno && (
                          <div className="space-y-5">
                            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF2EF] pb-3">
                              <div>
                                <h4 className="text-sm sm:text-base font-black text-[#18221F]">
                                  Análise de Obstruções do Entorno (
                                  <abbr
                                    title="Modelo Digital de Superfície: mapa 3D por satélite com a altura real de edificações e árvores vizinhas."
                                    className="underline decoration-dotted cursor-help"
                                  >
                                    DSM
                                  </abbr>{" "}
                                  · {rotuloRaioEntorno})
                                </h4>
                                <p className="hidden sm:block text-xs text-[#52605B] mt-0.5">
                                  Setores vizinhos, distância e ângulo de bloqueio
                                  solar sobre a fachada.
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
                                <div
                                  className="inline-flex items-center max-w-full overflow-x-auto custom-scrollbar-hide rounded-xl border border-[#DCE4DF] bg-[#F7FAF8] p-0.5 sm:p-1"
                                  title="Filtrar mapa de entorno e direção solar por estação"
                                >
                                  {(
                                    [
                                      "Todas",
                                      "Verao",
                                      "Outono",
                                      "Inverno",
                                      "Primavera",
                                    ] as EstacaoMapaEntorno[]
                                  ).map((est) => {
                                    const ativo = estacaoMapaEntorno === est;
                                    return (
                                      <button
                                        key={est}
                                        type="button"
                                        onClick={() => setEstacaoMapaEntorno(est)}
                                        className={`px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                                          ativo
                                            ? "text-white"
                                            : "text-[#52605B] hover:text-[#18221F]"
                                        }`}
                                        style={
                                          ativo
                                            ? {
                                                backgroundColor:
                                                  COR_ESTACAO_MAPA[est].badgeBg,
                                              }
                                            : undefined
                                        }
                                      >
                                        {COR_ESTACAO_MAPA[est].rotulo}
                                      </button>
                                    );
                                  })}
                                </div>
                                {temMapaFluxoSolar && (
                                  <div className="inline-flex items-center rounded-xl border border-[#DCE4DF] bg-[#F7FAF8] p-0.5 sm:p-1">
                                    <button
                                      type="button"
                                      onClick={() => setModoMapaEntorno("rgb")}
                                      className={`px-2.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                                        modoMapaEntorno === "rgb"
                                          ? "bg-[#255841] text-white"
                                          : "text-[#52605B] hover:text-[#18221F]"
                                      }`}
                                    >
                                      Satélite RGB
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setModoMapaEntorno("fluxo")}
                                      className={`px-2.5 sm:px-3 py-1 rounded-lg text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                                        modoMapaEntorno === "fluxo"
                                          ? "bg-orange-600 text-white"
                                          : "text-[#52605B] hover:text-[#18221F]"
                                      }`}
                                    >
                                      Fluxo Solar Anual
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="space-y-6">
                              <div className="max-w-4xl mx-auto">
                                <MapaEntorno
                                  mapa={mapaEntornoAtual}
                                  perfil={perfilHorizonteReal}
                                  azimuteFachada={azimuteFachadaAtual}
                                  calculoSolar={calculoSolarNaAlturaAtiva}
                                  modoMapa={modoMapaEntorno}
                                  prediosSimulados={prediosSimulados}
                                  estacaoSelecionada={estacaoMapaEntorno}
                                  onSelectEstacao={setEstacaoMapaEntorno}
                                />
                              </div>
                              <ResumoEntorno
                                setores={setoresEntorno}
                                direcaoPrincipal={direcaoPrincipal}
                                azimuteFachada={azimuteFachadaAtual}
                                modoPainel
                              />
                            </div>
                          </div>
                        )}

                        {/* MÓDULO 5: CLIMA, ZONA NBR 15220 & POTENCIAL SOLAR / HÍDRICO */}
                        {moduloPainel === "clima" && (
                          <div className="space-y-6">
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                              {/* Clima & Solicitações */}
                              <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 space-y-3">
                                <p className="text-xs font-black uppercase tracking-[0.14em] text-[#255841] flex items-center gap-1.5">
                                  <Thermometer className="size-4" />{" "}
                                  Comportamento Climático
                                </p>
                                <p className="text-xs text-[#18221F] leading-relaxed">
                                  {dadosBioclimaticos.resumo_climatico ||
                                    `O município de ${dadosBioclimaticos.municipio || form.cidade} insere-se na Zona Bioclimática ${dadosBioclimaticos.zona}${dadosBioclimaticos.subzona}.`}
                                </p>
                                {dadosBioclimaticos.desafio_inverno && (
                                  <div className="rounded-xl bg-sky-50 border border-sky-200 p-3">
                                    <p className="text-[10px] font-black uppercase tracking-wider text-sky-900">
                                      Solicitação de Inverno
                                    </p>
                                    <p className="text-xs text-[#18221F] mt-1 leading-relaxed">
                                      {dadosBioclimaticos.desafio_inverno}
                                    </p>
                                  </div>
                                )}
                                {dadosBioclimaticos.desafio_verao && (
                                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
                                    <p className="text-[10px] font-black uppercase tracking-wider text-amber-900">
                                      Solicitação de Verão
                                    </p>
                                    <p className="text-xs text-[#18221F] mt-1 leading-relaxed">
                                      {dadosBioclimaticos.desafio_verao}
                                    </p>
                                  </div>
                                )}
                              </div>

                              {/* Conforto Térmico */}
                              <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 space-y-2.5">
                                <p className="text-xs font-black uppercase tracking-[0.14em] text-[#255841]">
                                  Diretrizes de Conforto (
                                  {confortoPainel.length})
                                </p>
                                {confortoPainel.map((item, idx) => (
                                  <div
                                    key={idx}
                                    className="rounded-xl bg-white border border-[#DCE4DF] p-2.5 flex items-start gap-2.5"
                                  >
                                    <span className="shrink-0 mt-0.5 rounded bg-[#EBF3EE] px-1.5 py-0.5 font-mono text-[9px] font-black text-[#255841]">
                                      {String(idx + 1).padStart(2, "0")}
                                    </span>
                                    <div className="min-w-0">
                                      <p className="text-xs font-bold text-[#18221F]">
                                        {item.diretriz}
                                      </p>
                                      {item.detalhamento && (
                                        <p className="text-[11px] text-[#52605B] mt-0.5 leading-snug">
                                          {item.detalhamento}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>

                              {/* Resiliência Climática */}
                              <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 space-y-2.5">
                                <p className="text-xs font-black uppercase tracking-[0.14em] text-[#18221F]">
                                  Resiliência Climática (
                                  {resilienciaPainel.length})
                                </p>
                                {resilienciaPainel.map((item, idx) => (
                                  <div
                                    key={idx}
                                    className="rounded-xl bg-white border border-[#DCE4DF] p-2.5 flex items-start gap-2.5"
                                  >
                                    <span className="shrink-0 mt-0.5 rounded bg-[#EEF2F0] px-1.5 py-0.5 font-mono text-[9px] font-black text-[#18221F]">
                                      {String(idx + 1).padStart(2, "0")}
                                    </span>
                                    <div className="min-w-0">
                                      <p className="text-xs font-bold text-[#18221F]">
                                        {item.diretriz}
                                      </p>
                                      {item.detalhamento && (
                                        <p className="text-[11px] text-[#52605B] mt-0.5 leading-snug">
                                          {item.detalhamento}
                                        </p>
                                      )}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* Potencial Solar (com Sazonalidade Mensal) & Potencial Hídrico */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-4 border-t border-[#EEF2EF]">
                              <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 space-y-3">
                                <div className="flex items-center justify-between">
                                  <p className="text-xs font-black uppercase tracking-[0.14em] text-amber-900 flex items-center gap-1.5">
                                    <Zap className="size-4 text-amber-600" />{" "}
                                    Potencial Fotovoltaico & Fluxo do Telhado
                                  </p>
                                  <span className="text-xs font-mono font-bold text-amber-900">
                                    {formatarNumero(areaTelhado.areaM2, 0)} m²
                                  </span>
                                </div>
                                {telhadoCompartilhado && (
                                  <p className="text-xs text-[#18221F] leading-relaxed">
                                    O telhado é área comum do prédio. O potencial
                                    abaixo é do edifício inteiro e depende de decisão
                                    do condomínio; não representa economia para esta
                                    unidade.
                                  </p>
                                )}
                                {economiaSolar && (
                                  <p className="text-xs text-[#18221F] leading-relaxed">
                                    {economiaSolar.textoImpacto}
                                  </p>
                                )}
                                {fluxoMensal && (
                                  <div className="pt-2">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-amber-900 mb-2">
                                      Sazonalidade Mensal do Telhado (kWh/kW·mês)
                                    </p>
                                    <div className="grid grid-cols-12 gap-1.5 items-end h-24 pt-2">
                                      {fluxoMensal.map((val, i) => (
                                        <div
                                          key={mesesFluxo[i]}
                                          className="flex flex-col items-center gap-1 h-full justify-end"
                                          title={`${mesesFluxo[i]}: ${formatarNumero(val, 0)} kWh/kW`}
                                        >
                                          <div
                                            className="w-full rounded-t bg-gradient-to-t from-amber-500 to-orange-400 min-h-[4px]"
                                            style={{
                                              height: `${Math.max(8, Math.round((val / maxFluxoMensal) * 100))}%`,
                                            }}
                                          />
                                          <span className="text-[9px] font-mono text-[#52605B]">
                                            {mesesFluxo[i]}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>

                              <div className="rounded-2xl border border-sky-200 bg-sky-50/40 p-4 space-y-3">
                                <div className="flex items-center justify-between">
                                  <p className="text-xs font-black uppercase tracking-[0.14em] text-sky-900 flex items-center gap-1.5">
                                    <CloudRain className="size-4 text-sky-600" />{" "}
                                    Aproveitamento de Água da Chuva
                                  </p>
                                  {chuvaMilimetros && (
                                    <span className="text-xs font-mono font-bold text-sky-900">
                                      {formatarNumero(chuvaMilimetros, 0)} mm/ano
                                    </span>
                                  )}
                                </div>
                                {economiaAgua ? (
                                  <>
                                    <p className="text-xs text-[#18221F] leading-relaxed">
                                      {economiaAgua.textoImpacto}
                                    </p>
                                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                                      <div className="rounded-xl bg-white border border-sky-200 p-2.5">
                                        <span className="text-[10px] uppercase font-bold text-sky-800 block">
                                          Volume aproveitável
                                        </span>
                                        <strong className="text-base font-black text-[#18221F]">
                                          {formatarNumero(
                                            economiaAgua.m3Ano,
                                            0,
                                          )}{" "}
                                          m³/ano
                                        </strong>
                                      </div>
                                      <div className="rounded-xl bg-white border border-sky-200 p-2.5">
                                        <span className="text-[10px] uppercase font-bold text-sky-800 block">
                                          Economia estimada
                                        </span>
                                        <strong className="text-base font-black text-[#255841]">
                                          {formatarMoeda(
                                            economiaAgua.economiaAnualEstimada,
                                          )}
                                          /ano
                                        </strong>
                                      </div>
                                    </div>
                                    <ul className="text-[11px] text-[#52605B] space-y-0.5 pt-1">
                                      {economiaAgua.premissas.map((p, i) => (
                                        <li key={i}>• {p}</li>
                                      ))}
                                    </ul>
                                  </>
                                ) : (
                                  <p className="text-xs text-[#52605B]">
                                    {telhadoCompartilhado
                                      ? "A captação de chuva usa o telhado, que é área comum. Só é viável como projeto do condomínio."
                                      : "Dados pluviométricos insuficientes para estimar captação neste endereço."}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Climograma 12 Meses (INMET) & Risco de Condensação / Mofo (ISO 13788) */}
                            {climaInmetLaudo && riscoCondensacaoLaudo && (
                              <div className="space-y-4 pt-4 border-t border-[#EEF2EF]">
                                <ClimogramaInmet
                                  estacao={climaInmetLaudo.estacao}
                                  distanciaKm={climaInmetLaudo.distanciaKm}
                                  cidadeNome={
                                    dadosBioclimaticos.municipio ||
                                    form.cidade ||
                                    climaInmetLaudo.estacao.nome
                                  }
                                  altitudeLocalM={climaInmetLaudo.municipioMatch?.altitude}
                                  referenciaDistancia={
                                    typeof latAnalise === "number" &&
                                    typeof lngAnalise === "number" &&
                                    Number.isFinite(latAnalise) &&
                                    Number.isFinite(lngAnalise) &&
                                    (latAnalise !== 0 || lngAnalise !== 0)
                                      ? { lat: latAnalise, lng: lngAnalise, alvo: "imovel" }
                                      : climaInmetLaudo.municipioMatch
                                        ? {
                                            lat: climaInmetLaudo.municipioMatch.latitude,
                                            lng: climaInmetLaudo.municipioMatch.longitude,
                                            alvo: "cidade",
                                          }
                                        : null
                                  }
                                />

                                <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 sm:p-5 space-y-3">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#255841]">
                                      <Droplets className="size-3.5 text-sky-600" />
                                      Risco de Condensação &amp; Mofo · ISO 13788
                                    </span>
                                    <span
                                      className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                                        riscoCondensacaoLaudo.nivel === "alto"
                                          ? "bg-rose-100 text-rose-800 border border-rose-200"
                                          : riscoCondensacaoLaudo.nivel === "moderado"
                                            ? "bg-amber-100 text-amber-800 border border-amber-200"
                                            : "bg-[#EBF3EE] text-[#255841] border border-[#3A7D5E]/25"
                                      }`}
                                    >
                                      Risco {riscoCondensacaoLaudo.nivel}
                                    </span>
                                  </div>

                                  <p className="text-xs text-[#18221F] leading-relaxed">
                                    {riscoCondensacaoLaudo.resumo}
                                  </p>

                                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                                    <div className="rounded-xl bg-white border border-[#DCE4DF] p-2.5">
                                      <span className="block font-mono text-[9.5px] uppercase text-[#6B7570]">
                                        Mês mais frio
                                      </span>
                                      <strong className="mt-0.5 block font-mono text-xs font-extrabold text-[#18221F]">
                                        {riscoCondensacaoLaudo.mesMaisFrio.mesCurto} (
                                        {riscoCondensacaoLaudo.mesMaisFrio.tempMin
                                          .toFixed(1)
                                          .replace(".", ",")}
                                        °C)
                                      </strong>
                                    </div>
                                    <div className="rounded-xl bg-white border border-[#DCE4DF] p-2.5">
                                      <span className="block font-mono text-[9.5px] uppercase text-[#6B7570]">
                                        Canto s/ isolante
                                      </span>
                                      <strong className="mt-0.5 block font-mono text-xs font-extrabold text-sky-800">
                                        {riscoCondensacaoLaudo.tempCantoFrioC
                                          .toFixed(1)
                                          .replace(".", ",")}{" "}
                                        °C
                                      </strong>
                                    </div>
                                    <div className="rounded-xl bg-white border border-[#DCE4DF] p-2.5">
                                      <span className="block font-mono text-[9.5px] uppercase text-[#6B7570]">
                                        Ponto de orvalho
                                      </span>
                                      <strong className="mt-0.5 block font-mono text-xs font-extrabold text-[#18221F]">
                                        {riscoCondensacaoLaudo.pontoOrvalhoC
                                          .toFixed(1)
                                          .replace(".", ",")}{" "}
                                        °C
                                      </strong>
                                    </div>
                                    <div className="rounded-xl bg-white border border-[#DCE4DF] p-2.5">
                                      <span className="block font-mono text-[9.5px] uppercase text-[#6B7570]">
                                        Meses com risco de bolor
                                      </span>
                                      <strong className="mt-0.5 block font-mono text-xs font-extrabold text-[#18221F]">
                                        {riscoCondensacaoLaudo.mesesRiscoMofo}/12 meses
                                      </strong>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#DCE4DF]">
                                    <span className="text-[11px] text-[#6B7570]">
                                      Ref. ISO 13788: concreto U 3,70 W/(m²·K) · ambiente 20 °C / 72% UR
                                    </span>
                                    <div className="flex flex-wrap items-center gap-3">
                                      <Link
                                        to="/educativo"
                                        search={{ trilha: "fisica", fisica: "mofo" }}
                                        className="inline-flex items-center gap-1 text-xs font-bold text-[#255841] hover:underline"
                                      >
                                        <span>Simular mofo no Laboratório</span>
                                        <ArrowRight className="size-3.5" />
                                      </Link>
                                      {climaInmetLaudo.municipioMatch && (
                                        <Link
                                          to="/clima/$slug"
                                          params={{ slug: climaInmetLaudo.municipioMatch.slug }}
                                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#52605B] hover:text-[#255841] hover:underline"
                                        >
                                          <span>Raio-X de {climaInmetLaudo.municipioMatch.nome}</span>
                                          <ArrowRight className="size-3.5" />
                                        </Link>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      {proximoModulo && (
                        <button
                          type="button"
                          onClick={() => abrirModulo(proximoModulo.id)}
                          className="sm:hidden w-full min-h-12 rounded-2xl border border-[#255841]/30 bg-white px-4 text-sm font-semibold text-[#255841] cursor-pointer"
                        >
                          Próximo: {proximoModulo.titulo} →
                        </button>
                      )}
                    </section>
                  );
                })()}

                {/* 3. SIMULADOR 3D INTERATIVO EXPANDIDO (APARECE APENAS NO CARD DE INCIDÊNCIA SOLAR) */}
                {calculoSolarAtual?.Verao && (
                  <section
                    ref={simuladorSectionRef}
                    className={
                      moduloPainel === "horarios"
                        ? "rounded-2xl sm:rounded-3xl border border-[#DCE4DF] bg-surface p-2 sm:p-4 md:p-5 shadow-sm scroll-mt-4"
                        : "hidden"
                    }
                  >
                    <div className="flex items-center justify-between gap-2 mb-2 sm:mb-3.5 px-1 sm:px-0">
                      <div className="min-w-0">
                        <p className="hidden sm:block text-[10px] font-black uppercase tracking-[0.2em] text-brand-strong">
                          Estúdio Solar Interativo · Tela Expandida
                        </p>
                        <h3 className="text-sm sm:text-xl font-black text-ink truncate sm:whitespace-normal">
                          Simulação 3D solar
                          <span className="hidden sm:inline"> da fachada, sombras reais e comparação com satélite</span>
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="inline-flex items-center gap-1 rounded-lg sm:rounded-xl border border-[#DCE4DF] bg-[#F7FAF8] px-2 sm:px-3 py-1 sm:py-1.5 text-[10px] sm:text-[11px] font-mono font-bold text-[#255841]">
                          <Building2 className="size-3 sm:size-3.5 text-brand shrink-0" />
                          {fachadaAtual}
                          {Number.isFinite(andarAnalise) && andarAnalise > 0
                            ? ` · ${andarAnalise}º`
                            : " · Térreo"}
                        </span>
                      </div>
                    </div>
                    <SimuladorSombreamento3D
                      googleMapsApiKey={google3DTilesKey}
                      calculoSolar={calculoSolarAtual}
                      obstrucao={obstrucaoPrincipal}
                      fachadaAtual={fachadaAtual}
                      latitude={latAnalise}
                      longitude={lngAnalise}
                      uf={dadosBioclimaticos.uf || form.uf}
                      telhado={sombreamentoReal?.segmento_usado}
                      alturaJanela={alturaJanelaAnalise}
                      alturaJanelaSelecionada={alturaJanelaAtiva}
                      onAlturaJanelaChange={setAlturaJanelaSimulada}
                      mostrarJanelasIlustrativas
                      perfilHorizonte={perfilHorizonteReal}
                      horizonte={{
                        ...(sombreamentoReal || {}),
                        mapa: mapaEntornoAtual,
                        modelo3D:
                          sombreamentoReal?.modelo3D ??
                          dadosBioclimaticos?.horizonteModelo3D,
                      }}
                      observador={observadorEntorno}
                      azimuteFachadaUsado={azimuteFachadaAtual}
                      avisoImageryAntiga={sombreamentoReal?.aviso_imagery_antiga}
                      azimutesBloqueantes={azimutesBloqueantes}
                      prediosSimulados={prediosSimulados}
                      remocoes={remocoesEntorno}
                      onChangeRemocoes={setRemocoesEntorno}
                      onInserir={() => {
                        setSimuladorPredioAberto(true);
                        painelInserirRef.current?.scrollIntoView({
                          behavior: "smooth",
                          block: "start",
                        });
                      }}
                      onEnviarParaLaudo={(captura: CapturaSimulador3D) => {
                        setVista3DLaudo(captura);
                      }}
                    />
                  </section>
                )}
            </div>

            {/* ── ABA 2: RELATÓRIO ── */}
            {/* Permanece montado durante a exportação: desmontar quebraria as páginas do PDF */}
            {(abaAtiva === "laudo" || exportandoPdf) && (
              <RelatorioLaudo
                containerRef={relatorioRef}
                modoA4={exportandoPdf}
                paginas={paginasLaudo}
                nomeProjeto={form.nomeProjeto || "Projeto Bioclimático"}
                endereco={
                  // O serviço reaproveita a leitura do mesmo ponto; o endereço dele pode ser de outro pedido
                  form.logradouro
                    ? `${form.logradouro}${form.numero ? ", " + form.numero : ""}${
                        form.bairro ? " - " + form.bairro : ""
                      }, ${form.cidade} - ${form.uf}`
                    : dadosBioclimaticos.endereco || `${form.cidade} - ${form.uf}`
                }
                cidade={dadosBioclimaticos.municipio || form.cidade}
                uf={dadosBioclimaticos.uf || form.uf}
                municipioSlug={climaInmetLaudo?.municipioMatch?.slug}
                altitudeMunicipioM={climaInmetLaudo?.municipioMatch?.altitude}
                codigoLaudo={codigoLaudo}
                marca={marcaLaudo}
                dados={dadosBioclimaticos}
                zona={`${dadosBioclimaticos.zona ?? ""}${dadosBioclimaticos.subzona ?? ""}`}
                zonaCodigo={zonaCodigoWellness}
                fachadaInformada={fachadaAtual}
                rotuloFachada={rotuloFachadaPadronizado}
                azimuteFachada={azimuteFachadaAtual ?? azimuteNominal(fachadaAtual)}
                azimuteInformado={azimuteNominal(fachadaAtual)}
                andar={andarAnalise}
                alturaJanelaM={alturaJanelaAtiva}
                entornoPlanta={
                  entornoPlanta.entorno &&
                  filtrarEntornoRetirado(
                    entornoPlanta.entorno,
                    remocoesEntorno,
                    Number(latAnalise),
                    Number(lngAnalise),
                  )
                }
                clima={climaInmetLaudo}
                risco={riscoCondensacaoLaudo}
                extremos={extremosClimaLaudo}
                calculoSolar={calculoSolarNaAlturaAtiva}
                percentualSol={percentualReal}
                relevoReal={fonteSombreamentoResumo === "perfil_real_dsm"}
                perfil={perfilHorizonteReal}
                setores={setoresEntorno}
                direcaoPrincipal={direcaoPrincipal}
                obstrucao={obstrucaoPrincipal}
                mapaAereo={
                  mapaEntornoAtual?.imagem && mapaEntornoAtual?.observador ? (
                    <MapaEntorno
                      mapa={mapaEntornoAtual}
                      perfil={perfilHorizonteReal}
                      azimuteFachada={azimuteFachadaAtual}
                      calculoSolar={calculoSolarNaAlturaAtiva}
                      modoMapa={modoMapaEntorno}
                      prediosSimulados={prediosSimulados}
                      estacaoSelecionada={estacaoMapaEntorno}
                      compacto
                    />
                  ) : null
                }
                mapaBruto={mapaEntornoAtual}
                raioEntornoM={raioEntornoMetros > 0 ? raioEntornoMetros : 60}
                lat={latAnalise}
                lng={lngAnalise}
                anoRelevo={anoImagemDsm}
                mesRelevo={imageryDateResumo?.month}
                relevoAntigo={imagemDsmAntiga}
                descricaoJanela={descricaoJanela}
                estacoesIncertas={estacoesIncertas}
                coberturaMascara={coberturaMascaraResumo}
                cotaBaseM={cotaBaseResumo}
                prediosSimulados={prediosSimulados}
                resumoPredios={resumoPrediosSimulados}
                vista3D={vista3DLaudo}
                ambientes={ambientesWellnessAtivos}
                resumoWellness={resumoWellnessLaudo}
                telhadoCompartilhado={telhadoCompartilhado}
                incluirPotencialCondominio={incluirPotencialCondominio}
                areaTelhado={areaTelhado}
                chuvaMm={chuvaMilimetros}
                radiacaoDiariaWhM2={climaInmetLaudo?.municipioMatch?.radiacaoDiariaWhM2 ?? null}
                tempAnualLabeeeC={climaInmetLaudo?.municipioMatch?.tempMediaAnual ?? null}
                umidadeAnualLabeeePct={climaInmetLaudo?.municipioMatch?.umidadeMediaAnual ?? null}
                fotovoltaico={potencialFotovoltaico}
                economiaSolar={economiaSolar}
                economiaAgua={economiaAgua}
                fluxoSolar={fluxoSolarReal}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
