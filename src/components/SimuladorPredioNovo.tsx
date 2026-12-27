import { useState } from "react";
import {
  Building2,
  Eye,
  EyeOff,
  Plus,
  Sparkles,
  Trash2,
  TreeDeciduous,
  X,
} from "lucide-react";
import {
  calcularGeometriaPredio,
  type ImpactoPrediosSimulados,
  type PredioSimulado,
} from "@/utils/prediosSimulados";
import { formatarNumero } from "@/utils/calculosBioclimaticos";

const DIRECOES_RAPIDAS = [
  { sigla: "N", az: 0 },
  { sigla: "NE", az: 45 },
  { sigla: "L", az: 90 },
  { sigla: "SE", az: 135 },
  { sigla: "S", az: 180 },
  { sigla: "SO", az: 225 },
  { sigla: "O", az: 270 },
  { sigla: "NO", az: 315 },
] as const;

const PRESETS_PREDIO = [
  { label: "Torre 12 andares", andares: 12, dist: 25, larg: 20, prof: 14 },
  { label: "Prédio 6 andares", andares: 6, dist: 15, larg: 16, prof: 12 },
  { label: "Torre 20 andares", andares: 20, dist: 35, larg: 22, prof: 16 },
  { label: "Sobrado vizinho", andares: 2, dist: 8, larg: 10, prof: 10 },
] as const;

const PRESETS_ARVORE = [
  { label: "Árvore pequena", altura: 5, dist: 5, copa: 4 },
  { label: "Árvore média", altura: 9, dist: 8, copa: 7 },
  { label: "Árvore grande", altura: 15, dist: 12, copa: 12 },
] as const;

export function SimuladorPredioNovo({
  aberto,
  onFechar,
  azimutePadrao,
  alturaJanelaMetros,
  predios,
  onChangePredios,
  impacto,
}: {
  aberto: boolean;
  onFechar: () => void;
  azimutePadrao: number;
  alturaJanelaMetros: number;
  predios: PredioSimulado[];
  onChangePredios: (lista: PredioSimulado[]) => void;
  impacto: ImpactoPrediosSimulados;
}) {
  const [tipo, setTipo] = useState<"predio" | "arvore">("predio");
  const ehArvore = tipo === "arvore";
  const [nome, setNome] = useState("Torre Vizinha");
  const [azimute, setAzimute] = useState<number>(Math.round(((azimutePadrao % 360) + 360) % 360));
  const [andares, setAndares] = useState<number>(12);
  const [alturaM, setAlturaM] = useState<number>(36);
  const [distanciaM, setDistanciaM] = useState<number>(25);
  const [larguraM, setLarguraM] = useState<number>(20);
  const [profundidadeM, setProfundidadeM] = useState<number>(14);

  const escolherTipo = (novo: "predio" | "arvore") => {
    if (novo === tipo) return;
    setTipo(novo);
    if (novo === "arvore") {
      const m = PRESETS_ARVORE[1];
      setNome("Árvore nova");
      setAlturaM(m.altura);
      setDistanciaM(m.dist);
      setLarguraM(m.copa);
    } else {
      const m = PRESETS_PREDIO[0];
      setNome("Torre Vizinha");
      setAndares(m.andares);
      setAlturaM(m.andares * 3);
      setDistanciaM(m.dist);
      setLarguraM(m.larg);
      setProfundidadeM(m.prof);
    }
  };

  if (!aberto && predios.length === 0) return null;

  const previewGeom = calcularGeometriaPredio(
    {
      id: "preview",
      tipo,
      nome,
      azimuteGraus: azimute,
      distanciaMetros: distanciaM,
      alturaMetros: alturaM,
      larguraMetros: larguraM,
      profundidadeMetros: profundidadeM,
      ativo: true,
    },
    alturaJanelaMetros,
  );

  const adicionarPredio = () => {
    const novo: PredioSimulado = {
      id: `sim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tipo,
      nome: nome.trim() || `${ehArvore ? "Árvore" : "Edificação"} ${predios.length + 1}`,
      azimuteGraus: ((Math.round(azimute) % 360) + 360) % 360,
      distanciaMetros: Math.max(2, Math.min(80, Number(distanciaM) || 20)),
      alturaMetros: ehArvore
        ? Math.max(2, Math.min(40, Number(alturaM) || 9))
        : Math.max(3, Math.min(200, Number(alturaM) || 30)),
      larguraMetros: ehArvore
        ? Math.max(2, Math.min(25, Number(larguraM) || 7))
        : Math.max(4, Math.min(100, Number(larguraM) || 18)),
      profundidadeMetros: ehArvore
        ? Math.max(2, Math.min(25, Number(larguraM) || 7))
        : Math.max(4, Math.min(60, Number(profundidadeM) || 14)),
      ativo: true,
    };
    onChangePredios([...predios, novo]);
    setNome(`${ehArvore ? "Árvore nova" : "Torre Vizinha"} ${predios.length + 2}`);
  };

  const togglePredio = (id: string) => {
    onChangePredios(
      predios.map((p) => (p.id === id ? { ...p, ativo: !p.ativo } : p)),
    );
  };

  const removerPredio = (id: string) => {
    onChangePredios(predios.filter((p) => p.id !== id));
  };

  const ativos = predios.filter((p) => p.ativo);

  return (
    <section className="rounded-3xl border border-[#C9A96E]/55 bg-gradient-to-br from-[#FCF9F3] via-white to-[#F4F8F5] p-4 sm:p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-8 items-center justify-center rounded-xl bg-[#14261E] text-[#F3E7CE]">
            <Building2 className="size-4" />
          </span>
          <div>
            <p className="font-mono text-[9.5px] font-bold uppercase tracking-[0.18em] text-[#8A6728]">
              Testar uma mudança na vizinhança
            </p>
            <h4 className="text-sm sm:text-base font-bold text-[#14261E]">
              Inserir prédio ou árvore (o sol, a maquete e o PDF são recalculados)
            </h4>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {ativos.length > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EABAC3] bg-[#FDF2F4] px-3 py-1 font-mono text-[10.5px] font-bold text-[#882236]">
              <Sparkles className="size-3" />
              {impacto.horasPerdidasTotal > 0
                ? `Impacto: −${impacto.horasPerdidasInverno}h Inv · −${impacto.horasPerdidasVerao}h Ver${
                    impacto.percentualAntes != null && impacto.percentualDepois != null
                      ? ` (${impacto.percentualAntes}% → ${impacto.percentualDepois}%)`
                      : ""
                  }`
                : `${ativos.length} item(ns) ativo(s) · sem perda adicional de sol`}
            </span>
          )}
          {aberto && (
            <button
              type="button"
              onClick={onFechar}
              aria-label="Recolher formulário"
              className="rounded-lg border border-[#DCE4DF] bg-white p-1.5 text-[#52605B] hover:text-[#14261E] cursor-pointer"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      {/* Formulário para adicionar novo prédio */}
      {aberto && (
        <div className="rounded-2xl border border-[#DCE4DF] bg-white p-4 space-y-3.5">
          <div role="group" aria-label="O que inserir" className="flex gap-2">
            {(
              [
                ["predio", "Prédio", Building2],
                ["arvore", "Árvore", TreeDeciduous],
              ] as const
            ).map(([valor, rotulo, Icone]) => (
              <button
                key={valor}
                type="button"
                aria-pressed={tipo === valor}
                onClick={() => escolherTipo(valor)}
                className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition cursor-pointer ${
                  tipo === valor
                    ? "border-[#255841] bg-[#255841] text-white"
                    : "border-[#CFDAD1] bg-white text-[#18221F] hover:border-[#255841]"
                }`}
              >
                <Icone className="size-4" /> {rotulo}
              </button>
            ))}
          </div>
          {ehArvore && (
            <p className="text-xs leading-snug text-[#52605B]">
              O cálculo trata a copa como fechada o ano todo. Se a árvore perde as folhas no inverno,
              a janela pode receber mais sol do que o resultado mostra.
            </p>
          )}

          {/* Presets rápidos */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#6B7570] mr-1">
              Atalhos:
            </span>
            {ehArvore &&
              PRESETS_ARVORE.map((pr) => (
                <button
                  key={pr.label}
                  type="button"
                  onClick={() => {
                    setNome(pr.label);
                    setAlturaM(pr.altura);
                    setDistanciaM(pr.dist);
                    setLarguraM(pr.copa);
                  }}
                  className="rounded-lg border border-[#DCE4DF] bg-[#FAFBF9] px-2.5 py-1 text-[11px] font-semibold text-[#18221F] hover:border-[#255841] hover:text-[#255841] transition cursor-pointer"
                >
                  {pr.label} ({pr.altura} m · a {pr.dist} m)
                </button>
              ))}
            {!ehArvore && PRESETS_PREDIO.map((pr) => (
              <button
                key={pr.label}
                type="button"
                onClick={() => {
                  setNome(pr.label);
                  setAndares(pr.andares);
                  setAlturaM(pr.andares * 3);
                  setDistanciaM(pr.dist);
                  setLarguraM(pr.larg);
                  setProfundidadeM(pr.prof);
                }}
                className="rounded-lg border border-[#DCE4DF] bg-[#FAFBF9] px-2.5 py-1 text-[11px] font-semibold text-[#18221F] hover:border-[#255841] hover:text-[#255841] transition cursor-pointer"
              >
                {pr.label} ({pr.andares * 3} m · a {pr.dist} m)
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <label className="lg:col-span-2 block">
              <span className="block font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#52605B] mb-1">
                {ehArvore ? "Nome da árvore" : "Nome da edificação"}
              </span>
              <input
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex: Torre em construção na frente"
                className="w-full rounded-xl border border-[#CFDAD1] bg-[#FAFBF9] px-3 py-2 text-xs font-medium text-[#18221F] focus:border-[#255841] focus:outline-none"
              />
            </label>

            {!ehArvore && <label className="block">
              <span className="block font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#52605B] mb-1">
                Andares (~3 m/and.)
              </span>
              <input
                type="number"
                min={1}
                max={65}
                value={andares}
                onChange={(e) => {
                  const v = Math.max(1, Math.min(65, Number(e.target.value) || 1));
                  setAndares(v);
                  setAlturaM(v * 3);
                }}
                className="w-full rounded-xl border border-[#CFDAD1] bg-[#FAFBF9] px-3 py-2 font-mono text-xs font-bold text-[#18221F] focus:border-[#255841] focus:outline-none"
              />
            </label>}

            <label className="block">
              <span className="block font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#52605B] mb-1">
                Altura total (m)
              </span>
              <input
                type="number"
                min={ehArvore ? 2 : 3}
                max={ehArvore ? 40 : 200}
                value={alturaM}
                onChange={(e) => {
                  const v = ehArvore
                    ? Math.max(2, Math.min(40, Number(e.target.value) || 2))
                    : Math.max(3, Math.min(200, Number(e.target.value) || 3));
                  setAlturaM(v);
                  if (!ehArvore) setAndares(Math.max(1, Math.round(v / 3)));
                }}
                className="w-full rounded-xl border border-[#CFDAD1] bg-[#FAFBF9] px-3 py-2 font-mono text-xs font-bold text-[#18221F] focus:border-[#255841] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="block font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#52605B] mb-1">
                Distância (m)
              </span>
              <input
                type="number"
                min={2}
                max={80}
                value={distanciaM}
                onChange={(e) =>
                  setDistanciaM(Math.max(2, Math.min(80, Number(e.target.value) || 2)))
                }
                className="w-full rounded-xl border border-[#CFDAD1] bg-[#FAFBF9] px-3 py-2 font-mono text-xs font-bold text-[#18221F] focus:border-[#255841] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="block font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#52605B] mb-1">
                {ehArvore ? "Largura da copa (m)" : "Largura fachada (m)"}
              </span>
              <input
                type="number"
                min={ehArvore ? 2 : 4}
                max={ehArvore ? 25 : 100}
                value={larguraM}
                onChange={(e) =>
                  setLarguraM(
                    ehArvore
                      ? Math.max(2, Math.min(25, Number(e.target.value) || 2))
                      : Math.max(4, Math.min(100, Number(e.target.value) || 4)),
                  )
                }
                className="w-full rounded-xl border border-[#CFDAD1] bg-[#FAFBF9] px-3 py-2 font-mono text-xs font-bold text-[#18221F] focus:border-[#255841] focus:outline-none"
              />
            </label>
          </div>

          {/* Direção / Azimute + Prévia trigonométrica + Botão Adicionar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#EEF2EF]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[9.5px] font-bold uppercase tracking-wider text-[#52605B] mr-1">
                Direção ({azimute}°):
              </span>
              {DIRECOES_RAPIDAS.map((d) => {
                const ativo = Math.abs(azimute - d.az) <= 10;
                return (
                  <button
                    key={d.sigla}
                    type="button"
                    onClick={() => setAzimute(d.az)}
                    className={`rounded-lg border px-2 py-1 font-mono text-[10.5px] font-bold transition cursor-pointer ${
                      ativo
                        ? "border-[#14261E] bg-[#14261E] text-white"
                        : "border-[#DCE4DF] bg-white text-[#52605B] hover:border-[#255841]"
                    }`}
                  >
                    {d.sigla}
                  </button>
                );
              })}
              <input
                type="number"
                min={0}
                max={359}
                value={azimute}
                onChange={(e) =>
                  setAzimute(((Number(e.target.value) || 0) % 360 + 360) % 360)
                }
                aria-label="Azimute exato em graus"
                className="w-16 rounded-lg border border-[#CFDAD1] bg-[#FAFBF9] px-2 py-1 font-mono text-[11px] font-bold text-center text-[#18221F]"
              />
              <button
                type="button"
                onClick={() =>
                  setAzimute(Math.round(((azimutePadrao % 360) + 360) % 360))
                }
                className="rounded-lg border border-[#255841]/30 bg-[#EBF3EE] px-2 py-1 font-mono text-[10px] font-bold text-[#255841] hover:bg-[#DCECE2] cursor-pointer"
              >
                Em frente à fachada ({Math.round(((azimutePadrao % 360) + 360) % 360)}°)
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {previewGeom.anguloVerticalGraus <= 0 && (
                <span className="text-xs text-[#6B4A0E]">
                  Fica abaixo da janela, então não faz sombra nela. Aumente a altura para testar.
                </span>
              )}
              <span className="font-mono text-[10.5px] text-[#52605B]">
                Bloqueio calculado:{" "}
                <strong className="text-[#14261E]">
                  {formatarNumero(previewGeom.anguloVerticalGraus, 1)}°
                </strong>{" "}
                (faixa ±{formatarNumero(previewGeom.meiaLarguraGraus, 0)}°)
              </span>
              <button
                type="button"
                onClick={adicionarPredio}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#255841] hover:bg-[#1D4633] px-4 py-2 text-xs font-bold text-white shadow-xs transition cursor-pointer"
              >
                <Plus className="size-3.5" />
                <span>Adicionar à simulação</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lista de Prédios Adicionados (com toggle ligar/desligar para comparar Antes × Depois) */}
      {predios.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {predios.map((p) => {
            const g = calcularGeometriaPredio(p, alturaJanelaMetros);
            return (
              <div
                key={p.id}
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs transition ${
                  p.ativo
                    ? "border-[#A83246]/45 bg-[#FDF5F6] text-[#14261E]"
                    : "border-[#DCE4DF] bg-white/70 text-[#7A8883] opacity-75"
                }`}
              >
                <button
                  type="button"
                  onClick={() => togglePredio(p.id)}
                  title={p.ativo ? "Desativar para ver cenário original" : "Mostrar de novo na simulação"}
                  className={`inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase cursor-pointer ${
                    p.ativo ? "text-[#882236]" : "text-[#6B7570]"
                  }`}
                >
                  {p.ativo ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                  {p.ativo ? "Ativo" : "Oculto"}
                </button>
                <span className="font-bold">{p.nome}</span>
                <span className="font-mono text-[10.5px] text-[#52605B]">
                  {p.alturaMetros}m · a {p.distanciaMetros}m · Az {p.azimuteGraus}° (
                  {formatarNumero(g.anguloVerticalGraus, 1)}°)
                </span>
                <button
                  type="button"
                  onClick={() => removerPredio(p.id)}
                  aria-label={`Remover ${p.nome}`}
                  className="text-[#882236]/75 hover:text-[#882236] cursor-pointer"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
