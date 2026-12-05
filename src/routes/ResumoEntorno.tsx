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
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2">
        <div
          style={{
            backgroundColor: "#F7FAF8",
            borderColor: "#DCE4DF",
            borderTop: "2px solid #18221F",
          }}
          className="rounded-lg border px-2.5 py-1.5"
        >
          <p className="text-[7.5px] font-black uppercase tracking-wider text-[#52605B]">
            Direções com obstrução solar
          </p>
          <p className="text-sm font-black text-[#18221F] mt-0.5 font-mono tabular-nums">
            {bloqueantes}{" "}
            <span className="text-[10px] font-semibold text-[#7A8883]">
              / {avaliados.length}
            </span>
          </p>
        </div>
        <div
          style={{
            backgroundColor: "#F7FAF8",
            borderColor: "#DCE4DF",
            borderTop: "2px solid #255841",
          }}
          className="rounded-lg border px-2.5 py-1.5"
        >
          <p className="text-[7.5px] font-black uppercase tracking-wider text-[#52605B]">
            Direções sem interferência
          </p>
          <p className="text-sm font-black text-[#255841] mt-0.5 font-mono tabular-nums">
            {livres}{" "}
            <span className="text-[10px] font-semibold text-[#7A8883]">
              / {avaliados.length}
            </span>
          </p>
        </div>
        <div
          style={{
            backgroundColor: "#FFF1F2",
            borderColor: "#FECDD3",
            borderTop: "2px solid #E11D48",
          }}
          className="rounded-lg border px-2.5 py-1.5"
        >
          <p className="text-[7.5px] font-black uppercase tracking-wider text-rose-800">
            Maior obstrução que afeta o sol
          </p>
          <p className="text-sm font-black text-rose-950 mt-0.5 font-mono tabular-nums">
            {principal?.pico
              ? `${principal.direcao} · ${formatarNumero(principal.pico.anguloObstrucaoGraus, 1)}°`
              : "Sem obstrução solar"}
          </p>
        </div>
      </div>

      <p className="text-[8.2px] leading-snug text-[#52605B]">
        Leitura válida em <strong>{avaliados.length}</strong> de {lista.length} direções.
        O destaque acima aponta o <strong>maior obstáculo que efetivamente bloqueia o sol</strong> na fachada (outras direções podem ter ângulos maiores na tabela sem interceptar a trajetória solar).
      </p>

      <div
        style={{ borderColor: "#DCE4DF" }}
        className="overflow-hidden rounded-lg border"
      >
        <table className="w-full text-left border-collapse">
          <thead>
            <tr
              style={{ backgroundColor: "#255841", color: "#FFFFFF" }}
              className="text-[7.5px] font-black uppercase tracking-wider"
            >
              <th className="py-1.5 px-2">Direção</th>
              <th className="py-1.5 px-2">Ângulo máx.</th>
              <th className="py-1.5 px-2">Distância</th>
              <th className="py-1.5 px-2">Altura</th>
              <th className="py-1.5 px-2">Tipo (DSM)</th>
              <th className="py-1.5 px-2">Efeito solar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCE4DF] text-[8.2px]">
            {lista.map((s, idx) => {
              const ehPrincipal = direcaoPrincipal && s.direcao === direcaoPrincipal;
              const ang = s.pico?.anguloObstrucaoGraus;
              const dist = s.pico?.distanciaObstaculoMetros;
              const alt = s.pico?.alturaObstaculoAcimaDoSoloMetros;
              const mascaraObs = s.pico?.ponto?.mascara;
              const barraPct = ang != null ? Math.min(100, Math.round((Number(ang) / 60) * 100)) : 0;
              const bgLinha = ehPrincipal
                ? "#FFF1F2"
                : s.afetaFachada
                  ? "#FFFBEB"
                  : idx % 2 === 1
                    ? "#F7FAF8"
                    : "#FFFFFF";
              const corBarra = ehPrincipal
                ? "#E11D48"
                : s.afetaFachada
                  ? "#F59E0B"
                  : "#3A7D5E";

              return (
                <tr
                  key={s.direcao}
                  style={{ backgroundColor: bgLinha }}
                  className={ehPrincipal ? "font-semibold" : ""}
                >
                  <td className="py-1 px-2 font-bold text-[#18221F]">{s.direcao}</td>
                  <td className="py-1 px-2 font-mono tabular-nums">
                    {ang != null ? (
                      <div className="flex items-center gap-1.5">
                        <span className="w-8">{formatarNumero(ang, 1)}°</span>
                        <span
                          style={{
                            display: "inline-block",
                            height: "6px",
                            width: "40px",
                            borderRadius: "9999px",
                            backgroundColor: "#E2EAE3",
                            overflow: "hidden",
                          }}
                        >
                          <span
                            style={{
                              display: "block",
                              height: "100%",
                              borderRadius: "9999px",
                              backgroundColor: corBarra,
                              width: `${barraPct}%`,
                            }}
                          />
                        </span>
                      </div>
                    ) : (
                      <span className="text-[#7A8883]">Sem dado</span>
                    )}
                  </td>
                  <td className="py-1 px-2 font-mono tabular-nums">
                    {dist != null ? `${formatarNumero(dist, 0)} m` : "—"}
                  </td>
                  <td className="py-1 px-2 font-mono tabular-nums">
                    {alt != null ? `${formatarNumero(alt, 1)} m` : "—"}
                  </td>
                  <td className="py-1 px-2">
                    {mascaraObs === 1 ? (
                      <span
                        style={{
                          backgroundColor: "#F1F5F9",
                          borderColor: "#CBD5E1",
                          color: "#334155",
                        }}
                        className="inline-flex items-center rounded border px-1.5 py-0.5 text-[7.2px] font-bold"
                      >
                        Edificação
                      </span>
                    ) : mascaraObs === 0 ? (
                      <span
                        style={{
                          backgroundColor: "#ECFDF5",
                          borderColor: "#A7F3D0",
                          color: "#065F46",
                        }}
                        className="inline-flex items-center rounded border px-1.5 py-0.5 text-[7.2px] font-bold"
                      >
                        Vegetação/Entorno
                      </span>
                    ) : (
                      <span className="text-[7.5px] text-[#7A8883]">—</span>
                    )}
                  </td>
                  <td className="py-1 px-2">
                    {ehPrincipal ? (
                      <span
                        style={{
                          backgroundColor: "#FFE4E6",
                          borderColor: "#FECDD3",
                          color: "#881337",
                        }}
                        className="inline-flex items-center rounded border px-1.5 py-0.5 text-[7.5px] font-bold uppercase"
                      >
                        Bloqueio solar{" "}
                        {s.bloqueio?.horas?.length
                          ? `(${s.bloqueio.horas.slice(0, 2).join(", ")})`
                          : ""}
                      </span>
                    ) : s.afetaFachada ? (
                      <span
                        style={{
                          backgroundColor: "#FEF3C7",
                          borderColor: "#FDE68A",
                          color: "#78350F",
                        }}
                        className="inline-flex items-center rounded border px-1.5 py-0.5 text-[7.5px] font-bold uppercase"
                      >
                        Intercepta trajetória solar
                      </span>
                    ) : !s.pico ? (
                      <span className="text-[8px] text-[#7A8883]">
                        Sem leitura válida
                      </span>
                    ) : (
                      <span className="text-[8px] text-[#255841] font-semibold">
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
      <p className="text-[7.8px] text-[#7A8883]">
        A altura é apresentada acima do terreno. Quando essa medição não está
        disponível, o relatório não substitui o valor por uma cota de elevação.
      </p>
    </div>
  );
}

export default ResumoEntorno;
