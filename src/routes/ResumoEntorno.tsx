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
        <div className="rounded-xl border border-[#DCE4DF] bg-[#F7FAF8] px-3 py-2">
          <p className="text-[8.5px] font-black uppercase tracking-wider text-[#52605B]">
            Direções avaliadas com obstrução solar
          </p>
          <p className="text-sm font-black text-[#18221F] mt-0.5 tabular-nums">
            {bloqueantes} / {avaliados.length}
          </p>
        </div>
        <div className="rounded-xl border border-[#DCE4DF] bg-[#F7FAF8] px-3 py-2">
          <p className="text-[8.5px] font-black uppercase tracking-wider text-[#52605B]">
            Direções avaliadas sem interferência solar
          </p>
          <p className="text-sm font-black text-[#255841] mt-0.5 tabular-nums">
            {livres} / {avaliados.length}
          </p>
        </div>
        <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2">
          <p className="text-[8.5px] font-black uppercase tracking-wider text-rose-800">
            Maior ângulo de obstrução
          </p>
          <p className="text-sm font-black text-rose-950 mt-0.5 tabular-nums">
            {principal?.pico
              ? `${principal.direcao} · ${formatarNumero(principal.pico.anguloObstrucaoGraus, 1)}°`
              : "Sem obstrução identificada"}
          </p>
        </div>
      </div>

      <p className="text-[9px] leading-relaxed text-[#52605B]">
        Leitura válida em {avaliados.length} de {lista.length} direções. A
        classificação indica se a obstrução pode interceptar a trajetória solar
        da fachada; direções sem amostra válida não entram nos totais.
      </p>

      <div className="overflow-hidden rounded-xl border border-[#DCE4DF]">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#F7FAF8] border-b border-[#DCE4DF] text-[8.5px] font-black uppercase tracking-wider text-[#52605B]">
              <th className="py-2 px-2.5">Direção</th>
              <th className="py-2 px-2.5">Ângulo máximo</th>
              <th className="py-2 px-2.5">Distância</th>
              <th className="py-2 px-2.5">Altura sobre o terreno</th>
              <th className="py-2 px-2.5">Efeito solar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCE4DF] text-[9px]">
            {lista.map((s) => {
              const ehPrincipal = direcaoPrincipal && s.direcao === direcaoPrincipal;
              const ang = s.pico?.anguloObstrucaoGraus;
              const dist = s.pico?.distanciaObstaculoMetros;
              const alt = s.pico?.alturaObstaculoAcimaDoSoloMetros;

              return (
                <tr
                  key={s.direcao}
                  className={
                    ehPrincipal
                      ? "bg-rose-50/80 font-semibold"
                      : s.afetaFachada
                        ? "bg-cyan-50/40"
                        : "bg-white"
                  }
                >
                  <td className="py-1.5 px-2.5 font-bold text-[#18221F]">{s.direcao}</td>
                  <td className="py-1.5 px-2.5 font-mono tabular-nums">
                    {ang != null ? `${formatarNumero(ang, 1)}°` : "Sem dado"}
                  </td>
                  <td className="py-1.5 px-2.5 font-mono tabular-nums">
                    {dist != null ? `${formatarNumero(dist, 0)} m` : "Sem dado"}
                  </td>
                  <td className="py-1.5 px-2.5 font-mono tabular-nums">
                    {alt != null ? `${formatarNumero(alt, 1)} m` : "Sem dado"}
                  </td>
                  <td className="py-1.5 px-2.5">
                    {ehPrincipal ? (
                      <span className="inline-flex items-center rounded bg-rose-100 px-1.5 py-0.5 text-[8.5px] font-bold uppercase text-rose-800">
                        Obstáculo Principal{" "}
                        {s.bloqueio?.horas?.length
                          ? `(${s.bloqueio.horas.slice(0, 2).join(", ")})`
                          : ""}
                      </span>
                    ) : s.afetaFachada ? (
                      <span className="inline-flex items-center rounded bg-cyan-100 px-1.5 py-0.5 text-[8.5px] font-bold uppercase text-cyan-800">
                        Intercepta trajetória solar
                      </span>
                    ) : !s.pico ? (
                      <span className="text-[9px] text-[#7A8883]">
                        Sem leitura válida
                      </span>
                    ) : (
                      <span className="text-[9px] text-[#255841] font-medium">
                        Sem interferência solar na fachada
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-[8.5px] text-[#7A8883]">
        A altura é apresentada acima do terreno. Quando essa medição não está
        disponível, o relatório não substitui o valor por uma cota de elevação.
      </p>
    </div>
  );
}

export default ResumoEntorno;
