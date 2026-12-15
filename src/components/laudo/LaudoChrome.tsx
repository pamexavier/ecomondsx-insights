import ecomindsxLogo from "@/assets/ecomindsx-logo.png";

export interface MarcaLaudoConfig {
  nomeEscritorio?: string;
  registroProfissional?: string;
  logoDataUrl?: string;
}

export function formatarPagina(atual: number, total: number): string {
  const a = String(Math.max(1, Math.round(atual))).padStart(2, "0");
  const t = String(Math.max(1, Math.round(total))).padStart(2, "0");
  return `PÁG. ${a} / ${t}`;
}

export function gerarCodigoLaudo(
  nomeProjeto?: string,
  cidade?: string,
  uf?: string,
): string {
  const ano = new Date().getFullYear();
  const siglaUf = (uf || "BR")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, 2) || "BR";
  const base = `${nomeProjeto || "imovel"}|${cidade || ""}|${siglaUf}`;
  let hash = 2166136261;
  for (let i = 0; i < base.length; i += 1) {
    hash ^= base.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const sufixo = (hash >>> 0).toString(16).toUpperCase().slice(0, 4).padStart(4, "0");
  return `VX-${ano}-${siglaUf}-${sufixo}`;
}

export function LaudoTopBar() {
  return (
    <div
      className="absolute inset-x-0 top-0 h-2"
      style={{
        background:
          "linear-gradient(90deg, #102019 0%, #1F4936 52%, #B89352 88%, #D9BC82 100%)",
      }}
    />
  );
}

export function LaudoPageHeader({
  secao,
  titulo,
  paginaAtual,
  totalPaginas,
  marcaLaudo,
  codigoLaudo,
  compacto = false,
}: {
  secao: string;
  titulo: string;
  paginaAtual: number;
  totalPaginas: number;
  marcaLaudo?: MarcaLaudoConfig;
  codigoLaudo?: string;
  compacto?: boolean;
}) {
  const nomeMarca = marcaLaudo?.nomeEscritorio?.trim() || "";
  const registroMarca = marcaLaudo?.registroProfissional?.trim() || "";
  const logoMarca = marcaLaudo?.logoDataUrl || "";
  const temWhiteLabel = Boolean(nomeMarca || logoMarca);
  const rotuloMarca = temWhiteLabel
    ? `${(nomeMarca || "ESTUDO BIOCLIMÁTICO").toUpperCase()}${registroMarca ? ` · ${registroMarca}` : ""}`
    : "VECTOR-X BY ECOMINDSX";

  return (
    <header
      className={`flex items-center justify-between gap-3 border-b border-[#D6E1DA] shrink-0 ${
        compacto ? "pb-2 pt-1" : "pb-2.5 pt-1"
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        {logoMarca ? (
          <img
            src={logoMarca}
            alt={nomeMarca || "Logo do escritório"}
            className="h-10 max-w-[148px] object-contain rounded-md shrink-0"
          />
        ) : (
          <div className="size-9 rounded-lg bg-[#F4F8F5] border border-[#D4E0D8] p-1 flex items-center justify-center shrink-0 shadow-[0_1px_2px_rgba(18,35,27,0.06)]">
            <img
              src={ecomindsxLogo}
              alt="Vector-X by EcomindsX"
              className="w-full h-full object-contain"
            />
          </div>
        )}
        <div className="min-w-0">
          <p className="text-[7.8px] font-mono font-bold uppercase tracking-[0.16em] text-[#255841] leading-none truncate flex items-center gap-1.5">
            <span>{rotuloMarca}</span>
            <span className="inline-block size-1 rounded-full bg-[#B89352] shrink-0" />
            <span className="text-[#687570]">{secao}</span>
          </p>
          <p className="text-display text-[13px] font-semibold tracking-tight text-[#12231B] mt-0.5 leading-tight truncate">
            {titulo}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {codigoLaudo && (
          <span className="text-[7.8px] font-mono font-medium text-[#687570] inline">
            {codigoLaudo}
          </span>
        )}
        <span className="rounded-full bg-[#14261E] border border-[#B89352]/40 px-2.5 py-0.5 text-[8px] font-mono font-bold text-[#F6E8C8]">
          {formatarPagina(paginaAtual, totalPaginas)}
        </span>
      </div>
    </header>
  );
}

export function LaudoPageFooter({
  notaEsquerda,
  marcaLaudo,
  codigoLaudo,
}: {
  notaEsquerda: string;
  marcaLaudo?: MarcaLaudoConfig;
  codigoLaudo?: string;
}) {
  const nomeMarca = marcaLaudo?.nomeEscritorio?.trim() || "";
  const registroMarca = marcaLaudo?.registroProfissional?.trim() || "";
  const assinatura = nomeMarca
    ? `${nomeMarca}${registroMarca ? ` · ${registroMarca}` : ""}`
    : "Vector-X · EcomindsX";
  const dataEmissao = new Date().toLocaleDateString("pt-BR");

  return (
    <footer className="pt-2 border-t border-[#D6E1DA] flex items-center justify-between gap-2 text-[8px] text-[#687570] shrink-0">
      <span className="truncate flex items-center gap-1.5">
        <span className="inline-block size-1.5 rounded-full bg-[#B89352]/80 shrink-0" />
        <span className="truncate">{notaEsquerda}</span>
      </span>
      <span className="font-mono font-semibold text-[#3C4D46] shrink-0">
        {assinatura}
        {codigoLaudo ? ` · ${codigoLaudo}` : ""} · {dataEmissao}
      </span>
    </footer>
  );
}
