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
      className="absolute inset-x-0 top-0 h-1.5"
      style={{
        background:
          "linear-gradient(90deg, #14261E 0%, #255841 58%, #B89352 100%)",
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
      className={`flex items-center justify-between border-b border-[#DCE4DF] shrink-0 ${
        compacto ? "pb-2 pt-0.5" : "pb-2.5 pt-0.5"
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {logoMarca ? (
          <img
            src={logoMarca}
            alt={nomeMarca || "Logo do escritório"}
            className="h-7 max-w-[96px] object-contain rounded-sm shrink-0"
          />
        ) : (
          <div className="size-6 rounded-md bg-[#14261E] border border-[#B89352]/45 flex items-center justify-center text-[#F3E7CE] font-bold text-[9.5px] tracking-tight shrink-0">
            {nomeMarca ? nomeMarca.slice(0, 2).toUpperCase() : "VX"}
          </div>
        )}
        <div className="min-w-0">
          <p className="text-[7.8px] font-mono font-semibold uppercase tracking-[0.15em] text-[#255841] leading-none truncate">
            {rotuloMarca} · {secao}
          </p>
          <p className="text-display text-[12px] font-medium text-[#14261E] mt-0.5 leading-tight truncate">
            {titulo}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {codigoLaudo && (
          <span className="text-[7.8px] font-mono text-[#687570] inline">
            {codigoLaudo}
          </span>
        )}
        <span className="rounded-md bg-[#F3F7F4] border border-[#CFDCD4] px-2.5 py-0.5 text-[8.5px] font-mono font-semibold text-[#14261E]">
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
    <footer className="pt-2 border-t border-[#DCE4DF] flex items-center justify-between gap-2 text-[8px] text-[#687570] shrink-0">
      <span className="truncate">{notaEsquerda}</span>
      <span className="font-mono font-semibold text-[#4A5853] shrink-0">
        {assinatura}
        {codigoLaudo ? ` · ${codigoLaudo}` : ""} · {dataEmissao}
      </span>
    </footer>
  );
}
