import { formatarNumero } from "@/utils/calculosBioclimaticos";

export function ResumoEntorno({
  setores,
  direcaoPrincipal,
  modoPainel = false,
}: {
  setores: any[];
  direcaoPrincipal?: string;
  azimuteFachada?: number | null;
  modoPainel?: boolean;
}) {
  const lista = setores || [];
  const avaliados = lista.filter((s) => s.pico || s.bloqueio?.horas?.length);
  const bloqueantes = avaliados.filter((s) => s.afetaFachada).length;
  const livres = avaliados.filter(
    (s) => !s.afetaFachada && !s.atrasDaFachada,
  ).length;
  const principal = lista.find((s) => direcaoPrincipal && s.direcao === direcaoPrincipal);
  const bloqueioConfirmado = lista.find((s) => s.afetaFachada);

  return (
    <div className={modoPainel ? "space-y-4" : "space-y-2"}>
      <div className={`grid grid-cols-1 sm:grid-cols-3 ${modoPainel ? "gap-3" : "gap-2"}`}>
        <div
          style={{
            backgroundColor: "#FAFBF9",
            borderColor: "#DCE4DF",
            borderTop: "2px solid #14261E",
          }}
          className={`rounded-xl border ${modoPainel ? "px-4 py-3" : "px-2.5 py-1.5"}`}
        >
          <p
            className={`font-mono font-bold uppercase tracking-wider text-[#52605B] ${
              modoPainel ? "text-[10px]" : "text-[7.5px]"
            }`}
          >
            Direções com obstrução solar
          </p>
          <p
            className={`font-black text-[#14261E] mt-1 font-mono tabular-nums ${
              modoPainel ? "text-xl" : "text-sm"
            }`}
          >
            {bloqueantes}{" "}
            <span
              className={`font-semibold text-[#7A8883] ${
                modoPainel ? "text-xs" : "text-[10px]"
              }`}
            >
              / {avaliados.length}
            </span>
          </p>
        </div>

        <div
          style={{
            backgroundColor: "#FAFBF9",
            borderColor: "#DCE4DF",
            borderTop: "2px solid #255841",
          }}
          className={`rounded-xl border ${modoPainel ? "px-4 py-3" : "px-2.5 py-1.5"}`}
        >
          <p
            className={`font-mono font-bold uppercase tracking-wider text-[#52605B] ${
              modoPainel ? "text-[10px]" : "text-[7.5px]"
            }`}
          >
            Direções sem interferência
          </p>
          <p
            className={`font-black text-[#255841] mt-1 font-mono tabular-nums ${
              modoPainel ? "text-xl" : "text-sm"
            }`}
          >
            {livres}{" "}
            <span
              className={`font-semibold text-[#7A8883] ${
                modoPainel ? "text-xs" : "text-[10px]"
              }`}
            >
              / {avaliados.length}
            </span>
          </p>
        </div>

        <div
          style={{
            backgroundColor: "#FDF5F6",
            borderColor: "#ECC9D0",
            borderTop: "2px solid #A83246",
          }}
          className={`rounded-xl border ${modoPainel ? "px-4 py-3" : "px-2.5 py-1.5"}`}
        >
          <p
            className={`font-mono font-bold uppercase tracking-wider text-[#882236] ${
              modoPainel ? "text-[10px]" : "text-[7.5px]"
            }`}
          >
            Maior obstrução solar
          </p>
          <p
            className={`font-black text-[#6B1828] mt-1 font-mono tabular-nums ${
              modoPainel ? "text-xl" : "text-sm"
            }`}
          >
            {principal?.pico
              ? `${principal.direcao} · ${formatarNumero(principal.pico.anguloObstrucaoGraus, 1)}°`
              : bloqueioConfirmado
                ? `${bloqueioConfirmado.direcao} · bloqueio confirmado`
                : "Sem bloqueio solar"}
          </p>
        </div>
      </div>

      <p
        className={`leading-relaxed text-[#52605B] ${
          modoPainel ? "text-xs" : "text-[8.2px]"
        }`}
      >
        Leitura válida em <strong>{avaliados.length}</strong> de {lista.length} direções. O
        destaque acima aponta o <strong>maior obstáculo que efetivamente bloqueia o sol</strong> na
        fachada (outras direções podem apresentar ângulos maiores sem interceptar a trajetória
        solar).
      </p>

      <div
        style={{ borderColor: "#DCE4DF" }}
        className="overflow-x-auto rounded-xl border bg-white"
      >
        <table
          className={`w-full text-left border-collapse ${
            modoPainel ? "tabela-cartoes sm:min-w-[680px]" : "min-w-0"
          }`}
        >
          <thead>
            <tr
              style={{ backgroundColor: "#14261E", color: "#FFFFFF" }}
              className={`font-mono font-bold uppercase tracking-wider ${
                modoPainel ? "text-[10px]" : "text-[7.4px]"
              }`}
            >
              <th className={modoPainel ? "py-2.5 px-3.5" : "py-1.5 px-2"}>Direção</th>
              <th className={modoPainel ? "py-2.5 px-3.5" : "py-1.5 px-2"}>Ângulo máx.</th>
              <th className={modoPainel ? "py-2.5 px-3.5" : "py-1.5 px-2"}>Distância</th>
              <th className={modoPainel ? "py-2.5 px-3.5" : "py-1.5 px-2"}>Altura</th>
              <th className={modoPainel ? "py-2.5 px-3.5" : "py-1.5 px-2"}>Tipo (DSM)</th>
              <th className={modoPainel ? "py-2.5 px-3.5" : "py-1.5 px-2"}>Efeito solar</th>
            </tr>
          </thead>
          <tbody
            className={`divide-y divide-[#E6ECE8] ${
              modoPainel ? "text-xs" : "text-[8px]"
            }`}
          >
            {lista.map((s, idx) => {
              const ehPrincipal = direcaoPrincipal && s.direcao === direcaoPrincipal;
              const ang = s.pico?.anguloObstrucaoGraus;
              const dist = s.pico?.distanciaObstaculoMetros;
              const alt = s.pico?.alturaObstaculoAcimaDoSoloMetros;
              const mascaraObs = s.pico?.ponto?.mascara;
              const barraPct =
                ang != null ? Math.min(100, Math.round((Number(ang) / 60) * 100)) : 0;
              const bgLinha = ehPrincipal
                ? "#FDF5F6"
                : s.afetaFachada
                  ? "#FCF9F2"
                  : idx % 2 === 1
                    ? "#F9FBFA"
                    : "#FFFFFF";
              const corBarra = ehPrincipal
                ? "#A83246"
                : s.afetaFachada
                  ? "#C98E27"
                  : "#3A7D5E";

              const cellPad = modoPainel ? "py-2.5 px-3.5" : "py-1 px-2";

              return (
                <tr
                  key={s.direcao}
                  style={{ backgroundColor: bgLinha }}
                  className={`${ehPrincipal ? "font-semibold" : ""} ${s.pico ? "" : "linha-vazia"}`}
                >
                  <td className={`${cellPad} font-bold text-[#14261E] whitespace-nowrap`}>
                    {s.direcao}
                  </td>
                  <td data-rotulo="Ângulo máximo" className={`${cellPad} font-mono tabular-nums whitespace-nowrap`}>
                    {ang != null ? (
                      <div className="flex items-center gap-2">
                        <span className={modoPainel ? "w-11" : "w-8"}>
                          {formatarNumero(ang, 1)}°
                        </span>
                        <span
                          style={{
                            display: "inline-block",
                            height: modoPainel ? "6px" : "5px",
                            width: modoPainel ? "56px" : "36px",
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
                      <span className="text-[#8A9791]">Sem dado</span>
                    )}
                  </td>
                  <td data-rotulo="Distância" className={`${cellPad} font-mono tabular-nums whitespace-nowrap`}>
                    {dist != null ? `${formatarNumero(dist, 0)} m` : "—"}
                  </td>
                  <td data-rotulo="Altura" className={`${cellPad} font-mono tabular-nums whitespace-nowrap`}>
                    {alt != null ? `${formatarNumero(alt, 1)} m` : "—"}
                  </td>
                  <td data-rotulo="Tipo" className={`${cellPad} whitespace-nowrap`}>
                    {mascaraObs === 1 ? (
                      <span
                        style={{
                          backgroundColor: "#F1F5F9",
                          borderColor: "#CBD5E1",
                          color: "#334155",
                        }}
                        className={`inline-flex items-center rounded-md border font-semibold ${
                          modoPainel ? "px-2 py-0.5 text-[11px]" : "px-1.5 py-0.5 text-[7px]"
                        }`}
                      >
                        Edificação
                      </span>
                    ) : mascaraObs === 0 ? (
                      <span
                        style={{
                          backgroundColor: "#EFF7F2",
                          borderColor: "#BBD9C7",
                          color: "#1F513B",
                        }}
                        className={`inline-flex items-center rounded-md border font-semibold ${
                          modoPainel ? "px-2 py-0.5 text-[11px]" : "px-1.5 py-0.5 text-[7px]"
                        }`}
                      >
                        Vegetação / Entorno
                      </span>
                    ) : (
                      <span className="text-[#8A9791]">—</span>
                    )}
                  </td>
                  <td data-rotulo="Efeito solar" className={`${cellPad} whitespace-nowrap`}>
                    {ehPrincipal ? (
                      <span
                        style={{
                          backgroundColor: "#FCE8EC",
                          borderColor: "#EABAC3",
                          color: "#882236",
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-md border font-mono font-bold uppercase ${
                          modoPainel ? "px-2.5 py-0.5 text-[10px]" : "px-1.5 py-0.5 text-[7px]"
                        }`}
                      >
                        <span className="size-1.5 rounded-full bg-[#A83246]" />
                        Bloqueio solar
                        {s.bloqueio?.horas?.length
                          ? ` (${s.bloqueio.horas.slice(0, 2).join(", ")})`
                          : ""}
                      </span>
                    ) : s.afetaFachada ? (
                      <span
                        style={{
                          backgroundColor: "#FBF5E6",
                          borderColor: "#E4CE9F",
                          color: "#7A5416",
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-md border font-mono font-bold uppercase ${
                          modoPainel ? "px-2.5 py-0.5 text-[10px]" : "px-1.5 py-0.5 text-[7px]"
                        }`}
                      >
                        <span className="size-1.5 rounded-full bg-[#C98E27]" />
                        Intercepta trajetória
                      </span>
                    ) : !s.pico ? (
                      <span className="text-[#8A9791]">Sem leitura válida</span>
                    ) : (
                      <span className="text-[#255841] font-medium">Sem interferência</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className={`text-[#7A8883] ${modoPainel ? "text-[11px]" : "text-[7.6px]"}`}>
        A altura é apresentada acima do terreno. Quando essa medição não está disponível, o
        relatório não substitui o valor por uma cota de elevação.
      </p>
    </div>
  );
}

export default ResumoEntorno;
