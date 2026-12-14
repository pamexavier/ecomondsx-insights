import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Link } from "@tanstack/react-router";
import {
  KeyRound,
  Loader2,
  LogOut,
  ShieldCheck,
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

export interface SessaoAcessoContextValue {
  sessao: SessaoAcesso | null;
  atualizarUsosRealizados: (usos: number) => void;
}

const SessaoAcessoContext = createContext<SessaoAcessoContextValue>({
  sessao: null,
  atualizarUsosRealizados: () => {},
});

export function useSimulacaoRuntimeConfig(): SimulacaoRuntimeConfig {
  return useContext(RuntimeConfigContext);
}

export function useSessaoAcesso(): SessaoAcessoContextValue {
  return useContext(SessaoAcessoContext);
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

        // 2. Verifica se o controle por código está ativo no ambiente (fail-closed)
        const statusResp = await fetch("/api/validar-acesso");
        if (!statusResp.ok) {
          if (!cancelado) {
            setGateAtivo(true);
            setErro(
              "Não foi possível verificar o status do acesso agora. Informe seu código ou tente novamente em instantes.",
            );
          }
          return;
        }
        const statusData = (await statusResp.json()) as {
          gateAtivo?: boolean;
          config?: Partial<SimulacaoRuntimeConfig>;
        };

        if (cancelado) return;

        if (statusData.gateAtivo === false) {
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
        // Fail-closed: se a API não responder, mantém o gate ativo para proteger o diagnóstico pago
        if (!cancelado) {
          setGateAtivo(true);
          setErro(
            "Falha de conexão ao verificar acesso. Recarregue a página ou informe seu código.",
          );
        }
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
  const atualizarUsosRealizados = (usos: number) => {
    setSessao((atual) => {
      if (!atual) return atual;
      const proxima = { ...atual, usosRealizados: usos };
      onSessaoChange?.(proxima);
      return proxima;
    });
  };

  if (!gateAtivo || sessao) {
    return (
      <RuntimeConfigContext.Provider value={runtimeConfig}>
        <SessaoAcessoContext.Provider value={{ sessao, atualizarUsosRealizados }}>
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
        </SessaoAcessoContext.Provider>
      </RuntimeConfigContext.Provider>
    );
  }

  // Tela comercial premium de desbloqueio por Código de Acesso
  const waSolicitarUrl = `https://wa.me/${CONTACT_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    "Olá! Quero solicitar um código de acesso para gerar meu Diagnóstico Solar 3D e Relatório A4 no Vector-X.",
  )}`;

  return (
    <div className="min-h-screen bg-[#F5F6F2] text-[#18221F] px-4 py-10 sm:px-8 sm:py-14">
      <div className="mx-auto max-w-6xl space-y-10">
        {/* Cabeçalho editorial alinhado ao site */}
        <header className="border-b-2 border-[#18221F] pb-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <h1 className="text-display text-3xl font-medium leading-[1.08] tracking-tight text-[#18221F] sm:text-5xl">
              Diagnóstico Bioclimático &amp; Solar 3D
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-[#4A5853]">
              Dossiê técnico completo do endereço — com relevo solar 3D real, entorno urbano,
              climograma INMET e relatório executivo em PDF A4.
            </p>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-12 items-stretch">
          {/* Coluna Esquerda: Proposta de Valor Executiva em areia editorial */}
          <div className="lg:col-span-7 rounded-2xl border border-[#DCE2DD] bg-[#EFECE4] p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <span className="text-xs font-semibold text-[#C86D51]">
                O que está incluído no acesso
              </span>

              <h2 className="mt-2 text-display text-2xl font-medium leading-snug text-[#18221F] sm:text-3xl">
                Decida com rigor normativo antes de comprar, projetar ou reformar.
              </h2>

              <p className="mt-3 text-sm leading-relaxed text-[#4A5853]">
                Descubra como o sol, a sombra dos prédios vizinhos e o clima real se comportam na
                fachada e no andar exato do imóvel.
              </p>

              <ul className="mt-6 space-y-3 text-sm text-[#18221F]">
                {[
                  "Simulação solar 3D fotorealística e simulador de prédio novo no entorno",
                  "Matriz solar 06h–18h nas 4 estações, carta solar e dimensionamento de brise (VSA)",
                  "Climograma real de 12 meses (INMET) e risco de condensação e mofo (ISO 13788)",
                  "Relatório executivo em PDF A4 pesquisável — com opção White-Label (sua logo e CAU/CRECI)",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-[#255841]" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-[#D7D2C6] pt-4 text-xs text-[#4A5853]">
              <span className="block">Quer testar os dados climáticos da sua cidade grátis?</span>
              <Link
                to="/clima"
                className="mt-1 inline-block text-sm font-semibold text-[#255841] underline decoration-[#255841]/35 underline-offset-4 transition-colors hover:decoration-[#255841]"
              >
                Abrir Explorador Clima BR (5.570 municípios)
              </Link>
            </div>
          </div>

          {/* Coluna Direita: Entrada com Código de Acesso + Solicitar no WhatsApp */}
          <div className="lg:col-span-5 rounded-2xl border border-[#DCE2DD] bg-white p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div>
              <div className="inline-flex size-10 items-center justify-center rounded-xl bg-[#EFECE4] text-[#255841]">
                <KeyRound className="size-5" aria-hidden="true" />
              </div>

              <h2 className="mt-4 text-display text-2xl font-medium text-[#18221F]">
                Acesse com seu código
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#55635D]">
                Digite o código recebido da EcomindsX para liberar o Simulador 3D e a exportação do
                Relatório A4.
              </p>

              <form onSubmit={handleSubmit} className="mt-5 space-y-3">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#18221F]">
                    Código de acesso
                  </span>
                  <input
                    type="text"
                    value={codigoInput}
                    onChange={(e) => setCodigoInput(e.target.value.toUpperCase())}
                    placeholder="EX: ECOMINDS-2026"
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full rounded-xl border border-[#C6D3C9] bg-[#FAFBF8] px-4 py-3 font-mono text-sm font-semibold uppercase tracking-wider text-[#18221F] placeholder:text-[#7A8883] focus:border-[#255841] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#255841]/20"
                  />
                </label>

                {erro && (
                  <p className="rounded-xl border border-[#E6C5BC] bg-[#FBF2EF] px-3.5 py-2.5 text-xs font-medium text-[#8C3122]">
                    {erro}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={validandoForm}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#255841] hover:bg-[#1D4633] disabled:opacity-60 px-4 py-3 text-sm font-semibold text-white transition-colors cursor-pointer"
                >
                  {validandoForm ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>Validando código…</span>
                    </>
                  ) : (
                    <span>Liberar diagnóstico 3D</span>
                  )}
                </button>
              </form>

              <p className="mt-3 text-xs leading-relaxed text-[#55635D]">
                <ShieldCheck className="size-3.5 inline mr-1 text-[#255841]" aria-hidden="true" />
                Sem senhas ou cadastro invasivo. Ao acessar, você concorda com nossa{" "}
                <Link
                  to="/privacidade"
                  className="font-semibold text-[#255841] underline underline-offset-2 hover:opacity-80"
                >
                  Política de Privacidade (LGPD)
                </Link>
                .
              </p>
            </div>

            <div className="rounded-xl border border-[#DCE2DD] bg-[#F5F6F2] p-4 space-y-2.5">
              <p className="text-xs font-semibold text-[#18221F]">Ainda não tem um código?</p>
              <p className="text-xs leading-relaxed text-[#55635D]">
                Atendemos <strong>relatórios avulsos</strong> para compradores,{" "}
                <strong>planos mensais White-Label</strong> para arquitetos e corretores e{" "}
                <strong>estudos para incorporadoras</strong>.
              </p>
              <a
                href={waSolicitarUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#255841]/30 bg-white hover:border-[#255841] px-4 py-2.5 text-xs font-semibold text-[#18221F] transition-colors"
              >
                <WhatsAppIcon className="size-4 text-[#1FA855]" />
                <span>Solicitar acesso · {CONTACT_WHATSAPP_DISPLAY}</span>
              </a>
              <p className="text-center font-mono text-[11px] text-[#55635D]">
                Ou por e-mail: {CONTACT_EMAIL}
              </p>
            </div>
          </div>
        </div>

        {/* Formatos atendidos em colunas limpas separadas por filetes */}
        <div className="grid grid-cols-1 gap-6 border-t border-[#DCE2DD] pt-8 sm:grid-cols-3 sm:gap-0 sm:divide-x sm:divide-[#DCE2DD]">
          {[
            {
              titulo: "Relatório avulso (comprador ou reforma)",
              desc: "Dossiê A4 completo do imóvel com sol 3D, mofo ISO 13788 e checklist de vistoria.",
            },
            {
              titulo: "Plano profissional White-Label",
              desc: "Gere relatórios mensais com a logo do seu escritório e CAU/CREA/CRECI em todas as páginas.",
            },
            {
              titulo: "Incorporadoras e imobiliárias",
              desc: "Comparativo de torres e andares, cenário de obra vizinha e aderência a selos sustentáveis.",
            },
          ].map((c, idx) => (
            <div
              key={c.titulo}
              className={idx === 0 ? "sm:pr-6" : idx === 1 ? "sm:px-6" : "sm:pl-6"}
            >
              <h3 className="text-display text-lg font-medium text-[#18221F]">{c.titulo}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#55635D]">{c.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
