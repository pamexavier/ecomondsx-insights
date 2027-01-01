import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Download, FileText, X } from "lucide-react";
import type { MunicipioClima } from "@/lib/climaBrasil";
import { emailValido, erroNoContato, formatarTelefone } from "@/lib/contato";
import { gerarFichaClimaticaPDF } from "@/utils/geradorFichaClimaticaPDF";

const STORAGE_KEY = "vectorx_lead_ficha_v1";

const PERFIS = [
  { id: "arquiteto", label: "Arquiteto(a)" },
  { id: "engenheiro", label: "Engenheiro(a)" },
  { id: "construtora", label: "Construtora / Incorp." },
  { id: "proprietario", label: "Cliente / Proprietário" },
] as const;

type PerfilId = (typeof PERFIS)[number]["id"];

interface StoredLead {
  nome: string;
  email: string;
  perfil: PerfilId;
}

function lerLeadSalvo(): StoredLead | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredLead> & { contato?: string };
    if (parsed.nome) {
      // Antes o campo era único ("WhatsApp ou e-mail"): só o e-mail é reaproveitado.
      const email = parsed.email ?? parsed.contato ?? "";
      return {
        nome: parsed.nome,
        email: emailValido(email) ? email : "",
        perfil: (parsed.perfil as PerfilId) || "arquiteto",
      };
    }
  } catch {
    return null;
  }
  return null;
}

interface Props {
  municipio: MunicipioClima;
  aberto: boolean;
  onFechar: () => void;
}

export function ModalFichaClimaticaPDF({ municipio, aberto, onFechar }: Props) {
  const salvo = lerLeadSalvo();
  const [nome, setNome] = useState(salvo?.nome ?? "");
  const [email, setEmail] = useState(salvo?.email ?? "");
  const [aceitaWhatsapp, setAceitaWhatsapp] = useState(false);
  const [whatsapp, setWhatsapp] = useState("");
  const [perfil, setPerfil] = useState<PerfilId>(salvo?.perfil ?? "arquiteto");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [baixado, setBaixado] = useState(false);

  if (!aberto) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nomeLimpo = nome.trim();
    const emailLimpo = email.trim();
    if (nomeLimpo.length < 2) {
      setErro("Informe seu nome para gerar a ficha.");
      return;
    }
    const erroContato = erroNoContato({ email: emailLimpo, aceitaWhatsapp, whatsapp });
    if (erroContato) {
      setErro(erroContato);
      return;
    }

    setErro(null);
    setEnviando(true);

    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ nome: nomeLimpo, email: emailLimpo, perfil }),
      );
    } catch {
      // ignora erro de storage privado
    }

    // Registra lead no servidor (sem bloquear o download em caso de falha de rede)
    try {
      await fetch("/api/capturar-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nome: nomeLimpo,
          email: emailLimpo,
          aceitaWhatsapp,
          whatsapp: aceitaWhatsapp ? whatsapp : "",
          perfil,
          cidadeSlug: municipio.slug,
          cidadeNome: municipio.nome,
          uf: municipio.uf,
          zonaCodigo: municipio.zonaCodigo,
          origemUrl: typeof window !== "undefined" ? window.location.pathname : "",
        }),
      });
    } catch {
      // mantém fluxo fluido para o usuário
    }

    try {
      gerarFichaClimaticaPDF(municipio);
      setBaixado(true);
    } catch {
      setErro("Não foi possível gerar o PDF agora. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-ficha-titulo"
      onClick={(e) => {
        if (e.target === e.currentTarget) onFechar();
      }}
    >
      <div className="relative w-full max-w-md rounded-2xl border border-[#DCE2DD] bg-[#F5F6F2] p-6 shadow-2xl">
        <button
          type="button"
          onClick={onFechar}
          aria-label="Fechar janela"
          className="absolute right-4 top-4 rounded-full p-1.5 text-[#55635D] transition-colors hover:bg-[#E7EBE8] hover:text-[#18221F]"
        >
          <X className="size-4" />
        </button>

        {baixado ? (
          <div className="space-y-4 py-2 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#EBF3EE] text-[#255841]">
              <CheckCircle2 className="size-6" />
            </div>
            <div>
              <h2 id="modal-ficha-titulo" className="text-display text-2xl font-medium text-[#18221F]">
                Ficha PDF gerada!
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4A5853]">
                O download da Ficha Bioclimática A4 de{" "}
                <strong className="text-[#18221F]">
                  {municipio.nome} ({municipio.uf})
                </strong>{" "}
                já começou. Você pode anexar no seu projeto ou enviar para o cliente.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => gerarFichaClimaticaPDF(municipio)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#255841] bg-white px-4 py-2 text-xs font-semibold text-[#255841] hover:bg-[#EBF3EE]"
              >
                <Download className="size-3.5" />
                Baixar novamente
              </button>
              <button
                type="button"
                onClick={onFechar}
                className="rounded-full bg-[#255841] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1D4633]"
              >
                Fechar
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="pr-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF3EE] px-2.5 py-1 font-mono text-[10.5px] font-semibold text-[#255841]">
                <FileText className="size-3" />
                PDF A4 GRATUITO · 1 PÁGINA
              </span>
              <h2
                id="modal-ficha-titulo"
                className="mt-2 text-display text-2xl font-medium leading-tight text-[#18221F]"
              >
                Ficha Bioclimática de {municipio.nome} ({municipio.uf})
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4A5853]">
                Inclui Zona {municipio.zonaCodigo} (NBR 15220-3:2024), climograma mensal INMET,
                risco de mofo (ISO 13788), captação de chuva e diretrizes construtivas prontas para
                anexar em projetos.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#18221F]">
                  Seu nome
                </label>
                <input
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex.: Arq. Mariana Silva"
                  className="w-full rounded-xl border border-[#DCE2DD] bg-white px-3.5 py-2.5 text-sm text-[#18221F] placeholder:text-[#8A9691] focus:border-[#255841] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="ficha-email"
                  className="mb-1 block text-xs font-semibold text-[#18221F]"
                >
                  Seu e-mail
                </label>
                <input
                  id="ficha-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  className="w-full rounded-xl border border-[#DCE2DD] bg-white px-3.5 py-2.5 text-sm text-[#18221F] placeholder:text-[#8A9691] focus:border-[#255841] focus:outline-none"
                />
              </div>

              <div>
                <label className="flex items-center gap-2 text-xs text-[#4A5853]">
                  <input
                    type="checkbox"
                    checked={aceitaWhatsapp}
                    onChange={(e) => setAceitaWhatsapp(e.target.checked)}
                    className="size-4 shrink-0 accent-[#255841]"
                  />
                  Pode me chamar no WhatsApp (opcional)
                </label>
                {aceitaWhatsapp && (
                  <input
                    type="tel"
                    inputMode="tel"
                    required
                    aria-label="WhatsApp com DDD"
                    autoComplete="tel-national"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(formatarTelefone(e.target.value))}
                    placeholder="(51) 99999-9999"
                    className="mt-2 w-full rounded-xl border border-[#DCE2DD] bg-white px-3.5 py-2.5 text-sm text-[#18221F] placeholder:text-[#8A9691] focus:border-[#255841] focus:outline-none"
                  />
                )}
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold text-[#18221F]">
                  Qual é o seu perfil?
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {PERFIS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPerfil(p.id)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        perfil === p.id
                          ? "border-[#255841] bg-[#255841] text-white"
                          : "border-[#DCE2DD] bg-white text-[#4A5853] hover:border-[#255841]"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {erro && (
              <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {erro}
              </p>
            )}

            <button
              type="submit"
              disabled={enviando}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#255841] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1D4633] disabled:opacity-60"
            >
              <Download className="size-4" />
              <span>{enviando ? "Gerando PDF A4..." : "Baixar Ficha Bioclimática (PDF)"}</span>
            </button>

            <p className="text-center text-[11px] leading-relaxed text-[#65736D]">
              Sem spam. Só chamamos no WhatsApp se você marcar a caixinha. Seus dados são tratados conforme nossa{" "}
              <Link to="/privacidade" className="underline hover:text-[#255841]">
                Política de Privacidade (LGPD)
              </Link>
              .
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
