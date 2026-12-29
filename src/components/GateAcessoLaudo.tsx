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
}

const DEFAULT_RUNTIME_CONFIG: SimulacaoRuntimeConfig = {
  googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "",
  google3DTilesKey:
    import.meta.env.VITE_GOOGLE_3D_TILES_KEY ||
    import.meta.env.VITE_GOOGLE_MAPS_API_KEY ||
    "",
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
          <span>Abrindo o Estudo Solar 3D…</span>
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

  // Quem chega sem código vê primeiro como pedir o estudo; o código fica ao lado.
  const waPedirUrl = `https://wa.me/${CONTACT_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    "Olá! Quero pedir um Estudo Solar 3D. Endereço do imóvel: \nAndar: \nFachada ou janela que quero avaliar: ",
  )}`;

  return (
    <div className="min-h-screen bg-[#F5F6F2] text-[#18221F] px-4 py-10 sm:px-8 sm:py-14">
      <div className="mx-auto max-w-6xl space-y-12">
        <header className="grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-12">
          <div className="lg:col-span-6">
            <h1 className="text-display text-3xl font-medium leading-[1.08] tracking-tight text-[#18221F] sm:text-5xl">
              Peça seu Estudo Solar 3D
            </h1>
            <p className="mt-4 max-w-[52ch] text-base leading-relaxed text-[#4A5853]">
              Saiba onde bate sol, quando o prédio vizinho faz sombra e se há risco de calor ou mofo
              no seu imóvel. Você recebe tudo em um relatório em PDF.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-5">
              <a
                href={waPedirUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#255841] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4633]"
              >
                <WhatsAppIcon className="size-4" />
                <span>Pedir pelo WhatsApp</span>
              </a>
              <a
                href="/#exemplo-relatorio-titulo"
                className="inline-flex items-center justify-center py-2 text-sm font-semibold text-[#18221F] underline decoration-[#C6D3C9] underline-offset-4 transition-colors hover:text-[#255841] hover:decoration-[#255841]"
              >
                Ver um exemplo do relatório
              </a>
            </div>
            <p className="mt-4 text-sm text-[#55635D]">
              {CONTACT_WHATSAPP_DISPLAY} ou{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="underline underline-offset-4">
                {CONTACT_EMAIL}
              </a>
            </p>
          </div>
          <figure className="lg:col-span-6">
            <img
              src="/images/exemplo/maquete-13h.webp"
              alt="Exemplo do estudo: maquete 3D de um quarteirão às 13h, com as sombras dos prédios"
              width={1280}
              height={800}
              className="aspect-[16/10] w-full rounded-2xl border border-[#DCE2DD] object-cover"
            />
            <figcaption className="mt-2 text-xs text-[#55635D]">
              Exemplo com um quarteirão fictício.
            </figcaption>
          </figure>
        </header>

        <div className="grid items-start gap-10 border-t border-[#DCE2DD] pt-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <h2 className="text-display text-2xl font-medium text-[#18221F]">Como funciona</h2>
            <ol className="mt-5 space-y-5">
              {[
                {
                  titulo: "Você manda o endereço",
                  desc: "Com o andar e a fachada ou janela que quer avaliar. Não precisa de planta.",
                },
                {
                  titulo: "A gente combina valor e prazo",
                  desc: "O orçamento sai na conversa, conforme o que você precisa.",
                },
                {
                  titulo: "Você recebe o relatório em PDF",
                  desc: "Sol e sombra nas quatro estações, clima da cidade, risco de mofo e recomendações.",
                },
              ].map((passo, idx) => (
                <li key={passo.titulo} className="flex gap-4">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#EFECE4] font-mono text-sm font-semibold text-[#255841]">
                    {idx + 1}
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-[#18221F]">{passo.titulo}</h3>
                    <p className="mt-0.5 text-sm leading-relaxed text-[#55635D]">{passo.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-7 text-sm text-[#55635D]">
              Só quer conhecer o clima da cidade?{" "}
              <Link
                to="/clima"
                className="font-semibold text-[#255841] underline decoration-[#255841]/35 underline-offset-4 hover:decoration-[#255841]"
              >
                Consulte de graça
              </Link>
              .
            </p>
          </div>

          <div id="codigo" className="rounded-2xl border border-[#DCE2DD] bg-white p-6 lg:col-span-5">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[#18221F]">
              <KeyRound className="size-4 text-[#255841]" aria-hidden="true" />
              Já tem um código?
            </h2>
            <p className="mt-1 text-sm text-[#55635D]">Digite aqui para abrir o simulador.</p>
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
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#255841]/40 bg-white hover:border-[#255841] disabled:opacity-60 px-4 py-3 text-sm font-semibold text-[#255841] transition-colors cursor-pointer"
                >
                  {validandoForm ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>Validando código…</span>
                    </>
                  ) : (
                    <span>Abrir com código</span>
                  )}
                </button>
              </form>
            <p className="mt-3 text-xs leading-relaxed text-[#55635D]">
              <ShieldCheck className="size-3.5 inline mr-1 text-[#255841]" aria-hidden="true" />
              Sem senha nem cadastro. Ao entrar, você concorda com a{" "}
              <Link
                to="/privacidade"
                className="font-semibold text-[#255841] underline underline-offset-2 hover:opacity-80"
              >
                Política de Privacidade
              </Link>
              .
            </p>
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
