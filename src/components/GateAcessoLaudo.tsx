import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Compass,
  FileText,
  KeyRound,
  Loader2,
  LogOut,
  ShieldCheck,
  Sparkles,
  Sun,
} from "lucide-react";
import {
  CONTACT_EMAIL,
  CONTACT_WHATSAPP_DISPLAY,
  CONTACT_WHATSAPP_NUMBER,
  WhatsAppIcon,
} from "@/components/FloatingContact";

const STORAGE_KEY = "vectorx_codigo_acesso_v1";

export interface SimulacaoRuntimeConfig {
  googleMapsApiKey: string;
  google3DTilesKey: string;
  n8nWebhookUrl: string;
  horizonteApiUrl: string;
  horizonteApiKey: string;
}

const DEFAULT_RUNTIME_CONFIG: SimulacaoRuntimeConfig = {
  googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "",
  google3DTilesKey:
    import.meta.env.VITE_GOOGLE_3D_TILES_KEY ||
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY ||
    "",
  n8nWebhookUrl: import.meta.env.VITE_N8N_WEBHOOK_URL || "",
  horizonteApiUrl:
    import.meta.env.VITE_HORIZONTE_API_URL || "https://horizonte.ecomindsx.com.br",
  horizonteApiKey: import.meta.env.VITE_HORIZONTE_API_KEY || "",
};

const RuntimeConfigContext = createContext<SimulacaoRuntimeConfig>(
  DEFAULT_RUNTIME_CONFIG,
);

export function useSimulacaoRuntimeConfig(): SimulacaoRuntimeConfig {
  return useContext(RuntimeConfigContext);
}

function mesclarRuntimeConfig(
  recebida?: Partial<SimulacaoRuntimeConfig> | null,
): SimulacaoRuntimeConfig {
  if (!recebida) return DEFAULT_RUNTIME_CONFIG;
  const googleMapsApiKey =
    recebida.googleMapsApiKey || DEFAULT_RUNTIME_CONFIG.googleMapsApiKey;
  return {
    googleMapsApiKey,
    google3DTilesKey:
      recebida.google3DTilesKey ||
      googleMapsApiKey ||
      DEFAULT_RUNTIME_CONFIG.google3DTilesKey,
    n8nWebhookUrl:
      recebida.n8nWebhookUrl || DEFAULT_RUNTIME_CONFIG.n8nWebhookUrl,
    horizonteApiUrl:
      recebida.horizonteApiUrl || DEFAULT_RUNTIME_CONFIG.horizonteApiUrl,
    horizonteApiKey:
      recebida.horizonteApiKey || DEFAULT_RUNTIME_CONFIG.horizonteApiKey,
  };
}

export interface SessaoAcesso {
  codigo: string;
  cliente: string;
  tipo: string;
  validadeAte: string | null;
  limiteUsos: number | null;
  usosRealizados: number;
}

export function GateAcessoLaudo({
  children,
  onSessaoChange,
}: {
  children: ReactNode;
  onSessaoChange?: (sessao: SessaoAcesso | null) => void;
}) {
  const [verificando, setVerificando] = useState(true);
  const [gateAtivo, setGateAtivo] = useState(false);
  const [sessao, setSessao] = useState<SessaoAcesso | null>(null);
  const [runtimeConfig, setRuntimeConfig] = useState<SimulacaoRuntimeConfig>(
    DEFAULT_RUNTIME_CONFIG,
  );
  const [codigoInput, setCodigoInput] = useState("");
  const [validandoForm, setValidandoForm] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const atualizarSessao = (nova: SessaoAcesso | null) => {
    setSessao(nova);
    onSessaoChange?.(nova);
  };

  const validarCodigoServidor = async (
    codigoBruto: string,
    silencioso = false,
  ): Promise<boolean> => {
    const limpo = codigoBruto.trim().toUpperCase().replace(/\s+/g, "");
    if (!limpo) {
      if (!silencioso) setErro("Digite seu código de acesso para continuar.");
      return false;
    }

    try {
      const resp = await fetch("/api/validar-acesso", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codigo: limpo }),
      });
      const data = (await resp.json()) as {
        autorizado?: boolean;
        cliente?: string;
        tipo?: string;
        validadeAte?: string | null;
        limiteUsos?: number | null;
        usosRealizados?: number;
        config?: Partial<SimulacaoRuntimeConfig>;
        erro?: string;
      };

      if (resp.ok && data.autorizado) {
        if (data.config) {
          setRuntimeConfig(mesclarRuntimeConfig(data.config));
        }
        const novaSessao: SessaoAcesso = {
          codigo: limpo,
          cliente: data.cliente || "Cliente Vector-X",
          tipo: data.tipo || "cliente",
          validadeAte: data.validadeAte ?? null,
          limiteUsos: data.limiteUsos ?? null,
          usosRealizados: data.usosRealizados ?? 0,
        };
        try {
          window.localStorage.setItem(STORAGE_KEY, limpo);
        } catch {
          // ignore
        }
        setErro(null);
        atualizarSessao(novaSessao);
        return true;
      }

      if (!silencioso) {
        setErro(
          data.erro ||
            "Código não reconhecido. Confira ou solicite seu acesso pelo WhatsApp.",
        );
      }
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore
      }
      atualizarSessao(null);
      return false;
    } catch {
      if (!silencioso) {
        setErro("Falha de conexão ao validar seu código. Tente novamente.");
      }
      return false;
    }
  };

  useEffect(() => {
    let cancelado = false;

    (async () => {
      try {
        // 1. Verifica se existe ?acesso=CODIGO na URL (link direto para favoritos / clientes)
        const params = new URLSearchParams(window.location.search);
        const codigoUrl = params.get("acesso")?.trim() || "";
        if (codigoUrl) {
          // Limpa imediatamente o parâmetro da URL para não vazar em prints ou compartilhamentos
          params.delete("acesso");
          const novaQuery = params.toString();
          const novaUrl = `${window.location.pathname}${novaQuery ? `?${novaQuery}` : ""}${window.location.hash}`;
          window.history.replaceState({}, "", novaUrl);
        }

        // 2. Verifica se o controle por código está ativo no ambiente
        const statusResp = await fetch("/api/validar-acesso");
        const statusData = statusResp.ok
          ? ((await statusResp.json()) as {
              gateAtivo?: boolean;
              config?: Partial<SimulacaoRuntimeConfig>;
            })
          : { gateAtivo: false };

        if (cancelado) return;

        if (!statusData.gateAtivo) {
          if (statusData.config) {
            setRuntimeConfig(mesclarRuntimeConfig(statusData.config));
          }
          setGateAtivo(false);
          setVerificando(false);
          return;
        }

        setGateAtivo(true);

        // 3. Tenta validar código da URL ou código já salvo no navegador
        let salvo = "";
        try {
          salvo = window.localStorage.getItem(STORAGE_KEY) || "";
        } catch {
          // ignore
        }

        const candidato = codigoUrl || salvo;
        if (candidato) {
          const ok = await validarCodigoServidor(candidato, !codigoUrl);
          if (!ok && codigoUrl) {
            setCodigoInput(codigoUrl.toUpperCase());
          }
        }
      } catch {
        // Se a API não responder, não bloqueia indevidamente
        if (!cancelado) setGateAtivo(false);
      } finally {
        if (!cancelado) setVerificando(false);
      }
    })();

    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidandoForm(true);
    setErro(null);
    await validarCodigoServidor(codigoInput, false);
    setValidandoForm(false);
  };

  const handleSair = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    setCodigoInput("");
    atualizarSessao(null);
  };

  if (verificando) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <div className="inline-flex items-center gap-2.5 rounded-2xl border border-[#DCE4DF] bg-white px-5 py-3.5 shadow-2xs text-xs font-semibold text-[#255841]">
          <Loader2 className="size-4 animate-spin" />
          <span>Verificando acesso ao Diagnóstico Solar 3D…</span>
        </div>
      </div>
    );
  }

  // Se o gate não estiver ativo ainda (nenhum código cadastrado) ou se o usuário já estiver autorizado
  if (!gateAtivo || sessao) {
    return (
      <RuntimeConfigContext.Provider value={runtimeConfig}>
        {gateAtivo && sessao && (
          <div className="bg-[#14261E] text-white border-b border-white/10 print:hidden">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2">
                <span className="inline-block size-2 rounded-full bg-[#4ADE80]" />
                <span className="font-semibold text-white">{sessao.cliente}</span>
                {sessao.limiteUsos != null && (
                  <span className="font-mono text-[10px] text-emerald-200">
                    · {sessao.usosRealizados}/{sessao.limiteUsos} análises
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleSair}
                className="inline-flex items-center gap-1 rounded-md border border-white/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-100 hover:bg-white/10 transition cursor-pointer"
              >
                <LogOut className="size-3" />
                Trocar código
              </button>
            </div>
          </div>
        )}
        {children}
      </RuntimeConfigContext.Provider>
    );
  }

  // Tela comercial premium de desbloqueio por Código de Acesso
  const waSolicitarUrl = `https://wa.me/${CONTACT_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    "Olá! Quero solicitar um código de acesso para gerar meu Diagnóstico Solar 3D e Laudo A4 no Vector-X.",
  )}`;

  return (
    <div className="min-h-screen bg-[#F5F6F2] text-[#18221F] px-4 py-10 sm:py-16">
      <div className="mx-auto max-w-5xl space-y-8">
        <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] items-stretch">
          {/* Coluna Esquerda: Proposta de Valor Executiva */}
          <div
            className="rounded-3xl p-6 sm:p-8 text-white shadow-md flex flex-col justify-between gap-6"
            style={{
              background:
                "linear-gradient(135deg, #12231B 0%, #1B3529 58%, #254B39 100%)",
            }}
          >
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C9A96E]/45 bg-[#C9A96E]/15 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#F6E8C8]">
                <Sparkles className="size-3" />
                Vector-X · Diagnóstico Bioclimático &amp; Solar 3D
              </span>

              <h1 className="mt-4 text-display text-2xl sm:text-3xl font-semibold leading-tight text-white">
                Dossiê técnico completo do seu imóvel — com sol 3D real, entorno e Laudo A4.
              </h1>

              <p className="mt-3 text-sm leading-relaxed text-emerald-100/90">
                Antes de comprar, projetar ou reformar, descubra com rigor normativo como o sol, o
                entorno e o clima real se comportam na fachada e no andar exato do imóvel.
              </p>

              <ul className="mt-5 space-y-2.5 text-xs sm:text-[13px] text-emerald-50">
                {[
                  "Simulação Solar 3D fotorealística + Simulador de Prédio Novo no entorno",
                  "Matriz Solar 06h–18h nas 4 estações, Carta Solar e Dimensionamento de Brise (VSA)",
                  "Climograma real 12 meses (INMET) + Risco de Condensação e Mofo (ISO 13788)",
                  "Laudo Executivo em PDF A4 pesquisável — com opção White-Label (sua logo e CAU/CRECI)",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#86EFAC]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-white/15 pt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-emerald-100/85">
                <span className="block font-mono text-[10px] uppercase tracking-wider text-[#E4CFA3]">
                  Quer testar os dados climáticos da sua cidade grátis?
                </span>
                <Link
                  to="/clima"
                  className="mt-0.5 inline-flex items-center gap-1 font-bold text-white hover:underline"
                >
                  <Compass className="size-3.5" />
                  Abrir Explorador Clima BR (5.570 municípios)
                  <ArrowRight className="size-3.5" />
                </Link>
              </div>
            </div>
          </div>

          {/* Coluna Direita: Entrada com Código de Acesso + Solicitar no WhatsApp */}
          <div className="rounded-3xl border border-[#DCE4DF] bg-white p-6 sm:p-8 shadow-sm flex flex-col justify-between gap-6">
            <div>
              <div className="inline-flex size-10 items-center justify-center rounded-2xl bg-[#EBF3EE] text-[#255841]">
                <KeyRound className="size-5" />
              </div>

              <h2 className="mt-4 text-display text-2xl font-semibold text-[#18221F]">
                Acesse com seu código
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#52605B]">
                Digite o código de cliente recebido da EcomindsX para liberar o Simulador 3D e a
                exportação do Laudo A4.
              </p>

              <form onSubmit={handleSubmit} className="mt-5 space-y-3">
                <label className="block">
                  <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#52605B] mb-1.5">
                    Código de acesso
                  </span>
                  <input
                    type="text"
                    value={codigoInput}
                    onChange={(e) => setCodigoInput(e.target.value.toUpperCase())}
                    placeholder="EX: ECOMINDS-2026"
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full rounded-xl border border-[#CFDAD1] bg-[#FAFBF9] px-4 py-3 font-mono text-sm font-bold uppercase tracking-wider text-[#18221F] placeholder:text-[#9AA8A2] focus:border-[#255841] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#255841]/20"
                  />
                </label>

                {erro && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                    {erro}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={validandoForm}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#255841] hover:bg-[#1D4633] disabled:opacity-60 px-4 py-3 text-xs sm:text-sm font-bold text-white shadow-xs transition cursor-pointer"
                >
                  {validandoForm ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      Validando código…
                    </>
                  ) : (
                    <>
                      <span>Liberar Diagnóstico 3D</span>
                      <ArrowRight className="size-4" />
                    </>
                  )}
                </button>
              </form>

              <p className="mt-3 text-[11px] leading-relaxed text-[#6B7570]">
                <ShieldCheck className="size-3.5 inline mr-1 text-[#255841]" />
                Sem senhas ou cadastro invasivo. Ao acessar, você concorda com nossa{" "}
                <Link
                  to="/privacidade"
                  className="font-semibold text-[#255841] underline hover:opacity-80"
                >
                  Política de Privacidade (LGPD) e Termos de Uso
                </Link>
                .
              </p>
            </div>

            <div className="rounded-2xl border border-[#DCE4DF] bg-[#F7FAF8] p-4 space-y-2.5">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#255841]">
                Ainda não tem um código?
              </p>
              <p className="text-xs leading-relaxed text-[#52605B]">
                Atendemos <strong>laudos avulsos</strong> para compradores,{" "}
                <strong>planos mensais White-Label</strong> para arquitetos/corretores e{" "}
                <strong>estudos para incorporadoras</strong>.
              </p>
              <a
                href={waSolicitarUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition"
              >
                <WhatsAppIcon className="size-4" />
                <span>Solicitar acesso · {CONTACT_WHATSAPP_DISPLAY}</span>
              </a>
              <p className="text-center font-mono text-[10px] text-[#7A8883]">
                Ou por e-mail: {CONTACT_EMAIL}
              </p>
            </div>
          </div>
        </div>

        {/* Mini faixa de formatos atendidos */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {[
            {
              icon: Sun,
              titulo: "Laudo Avulso (Comprador / Reforma)",
              desc: "Dossiê A4 completo do imóvel com sol 3D, mofo ISO 13788 e checklist de vistoria.",
            },
            {
              icon: FileText,
              titulo: "Plano Profissional White-Label",
              desc: "Gere laudos mensais com a logo do seu escritório e CAU/CREA/CRECI em todas as páginas.",
            },
            {
              icon: Building2,
              titulo: "Incorporadoras & Imobiliárias",
              desc: "Comparativo de torres/andares, cenário de obra vizinha e aderência a selos sustentáveis.",
            },
          ].map((c) => {
            const Icon = c.icon;
            return (
              <div
                key={c.titulo}
                className="rounded-2xl border border-[#DCE4DF] bg-white p-4 shadow-2xs"
              >
                <div className="flex items-center gap-2 text-[#255841]">
                  <Icon className="size-4 shrink-0" />
                  <h3 className="text-xs font-bold text-[#18221F]">{c.titulo}</h3>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#52605B]">{c.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
