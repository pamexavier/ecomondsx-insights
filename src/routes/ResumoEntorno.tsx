import { formatarNumero } from "@/utils/calculosBioclimaticos";

export function ResumoEntorno({
  setores,
  direcaoPrincipal,
}: {
  setores: any[];
  direcaoPrincipal?: string;
  azimuteFachada?: number | null;
}) {
  const lista = setores || [];
  const avaliados = lista.filter((s) => s.pico);
  const bloqueantes = avaliados.filter((s) => s.afetaFachada).length;
  const livres = avaliados.filter(
    (s) => !s.afetaFachada && !s.atrasDaFachada,
  ).length;
  const principal = lista.find((s) => direcaoPrincipal && s.direcao === direcaoPrincipal);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-[#DCE4DF] border-t-2 border-t-[#18221F] bg-[#F7FAF8] px-3 py-2">
          <p className="text-[8px] font-black uppercase tracking-wider text-[#52605B]">
            Direções com obstrução solar
          </p>
          <p className="text-sm font-black text-[#18221F] mt-0.5 font-mono tabular-nums">
            {bloqueantes} <span className="text-[10px] font-semibold text-[#7A8883]">/ {avaliados.length}</span>
          </p>
        </div>
        <div className="rounded-xl border border-[#DCE4DF] border-t-2 border-t-[#255841] bg-[#F7FAF8] px-3 py-2">
          <p className="text-[8px] font-black uppercase tracking-wider text-[#52605B]">
            Direções sem interferência
          </p>
          <p className="text-sm font-black text-[#255841] mt-0.5 font-mono tabular-nums">
            {livres} <span className="text-[10px] font-semibold text-[#7A8883]">/ {avaliados.length}</span>
          </p>
        </div>
        <div className="rounded-xl border border-rose-200 border-t-2 border-t-rose-600 bg-rose-50/70 px-3 py-2">
          <p className="text-[8px] font-black uppercase tracking-wider text-rose-800">
            Maior ângulo de obstrução
          </p>
          <p className="text-sm font-black text-rose-950 mt-0.5 font-mono tabular-nums">
            {principal?.pico
              ? `${principal.direcao} · ${formatarNumero(principal.pico.anguloObstrucaoGraus, 1)}°`
              : "Sem obstrução"}
          </p>
        </div>
      </div>

      <p className="text-[8.8px] leading-relaxed text-[#52605B]">
        Leitura válida em <strong>{avaliados.length}</strong> de {lista.length} direções. A
        classificação indica se a obstrução intercepta a trajetória solar da
        fachada; direções sem amostra válida não entram nos totais.
      </p>

      <div className="overflow-hidden rounded-xl border border-[#DCE4DF]">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#255841] text-[8px] font-black uppercase tracking-wider text-white">
              <th className="py-2 px-2">Direção</th>
              <th className="py-2 px-2">Ângulo máx.</th>
              <th className="py-2 px-2">Distância</th>
              <th className="py-2 px-2">Altura</th>
              <th className="py-2 px-2">Tipo (DSM)</th>
              <th className="py-2 px-2">Efeito solar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCE4DF] text-[8.5px]">
            {lista.map((s, idx) => {
              const ehPrincipal = direcaoPrincipal && s.direcao === direcaoPrincipal;
              const ang = s.pico?.anguloObstrucaoGraus;
              const dist = s.pico?.distanciaObstaculoMetros;
              const alt = s.pico?.alturaObstaculoAcimaDoSoloMetros;
              const mascaraObs = s.pico?.ponto?.mascara;
              const barraPct = ang != null ? Math.min(100, Math.round((Number(ang) / 60) * 100)) : 0;

              return (
                <tr
                  key={s.direcao}
                  className={
                    ehPrincipal
                      ? "bg-rose-50/85 font-semibold"
                      : s.afetaFachada
                        ? "bg-amber-50/45"
                        : idx % 2 === 1
                          ? "bg-[#F7FAF8]/70"
                          : "bg-white"
                  }
                >
                  <td className="py-1.5 px-2 font-bold text-[#18221F]">{s.direcao}</td>
                  <td className="py-1.5 px-2 font-mono tabular-nums">
                    {ang != null ? (
                      <div className="flex items-center gap-1.5">
                        <span className="w-8">{formatarNumero(ang, 1)}°</span>
                        <span className="h-1.5 w-10 overflow-hidden rounded-full bg-[#E2EAE3] inline-block">
                          <span
                            className={`block h-full rounded-full ${ehPrincipal ? "bg-rose-600" : s.afetaFachada ? "bg-amber-500" : "bg-[#3A7D5E]"}`}
                            style={{ width: `${barraPct}%` }}
                          />
                        </span>
                      </div>
                    ) : (
                      <span className="text-[#7A8883]">Sem dado</span>
                    )}
                  </td>
                  <td className="py-1.5 px-2 font-mono tabular-nums">
                    {dist != null ? `${formatarNumero(dist, 0)} m` : "—"}
                  </td>
                  <td className="py-1.5 px-2 font-mono tabular-nums">
                    {alt != null ? `${formatarNumero(alt, 1)} m` : "—"}
                  </td>
                  <td className="py-1.5 px-2">
                    {mascaraObs === 1 ? (
                      <span className="inline-flex items-center rounded bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-[7.5px] font-bold text-slate-700">
                        Edificação
                      </span>
                    ) : mascaraObs === 0 ? (
                      <span className="inline-flex items-center rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[7.5px] font-bold text-emerald-800">
                        Vegetação/Entorno
                      </span>
                    ) : (
                      <span className="text-[8px] text-[#7A8883]">—</span>
                    )}
                  </td>
                  <td className="py-1.5 px-2">
                    {ehPrincipal ? (
                      <span className="inline-flex items-center rounded bg-rose-100 border border-rose-200 px-1.5 py-0.5 text-[8px] font-bold uppercase text-rose-900">
                        Obstáculo Principal{" "}
                        {s.bloqueio?.horas?.length
                          ? `(${s.bloqueio.horas.slice(0, 2).join(", ")})`
                          : ""}
                      </span>
                    ) : s.afetaFachada ? (
                      <span className="inline-flex items-center rounded bg-amber-100 border border-amber-200 px-1.5 py-0.5 text-[8px] font-bold uppercase text-amber-900">
                        Intercepta trajetória solar
                      </span>
                    ) : !s.pico ? (
                      <span className="text-[8.5px] text-[#7A8883]">
                        Sem leitura válida
                      </span>
                    ) : (
                      <span className="text-[8.5px] text-[#255841] font-semibold">
                        Sem interferência solar
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-[8.2px] text-[#7A8883]">
        A altura é apresentada acima do terreno. Quando essa medição não está
        disponível, o relatório não substitui o valor por uma cota de elevação.
      </p>
    </div>
  );
}

export default ResumoEntorno;
