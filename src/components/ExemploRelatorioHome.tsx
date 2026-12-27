import { useMemo, useState } from "react";
import {
  calcularDuracaoExataQuarteiraoDia,
  calcularPerfilQuarteiraoFicticio,
  QUARTEIRAO_FICTICIO,
} from "@/data/exemploImovelFicticio";
import {
  calcularIncidenciaFachada,
  calcularPosicaoSolarNOAA,
  fusoHorarioBrasil,
  obstruidoPeloPerfil,
} from "@/utils/duracaoSolar";

const HORAS = [9, 11, 13] as const;
const Q = QUARTEIRAO_FICTICIO;

/** 5,67 h → "5 h 40 min" */
function porExtenso(horas: number): string {
  const min = Math.round((horas * 60) / 5) * 5;
  const h = Math.floor(min / 60);
  return min % 60 ? `${h} h ${min % 60} min` : `${h} h`;
}

const anguloRelativo = (azimute: number) => ((azimute - Q.azimuteFachada + 540) % 360) - 180;

/** Calcula o dia 21 de junho com as mesmas funções do relatório. */
function calcularExemplo() {
  const perfil = calcularPerfilQuarteiraoFicticio();
  const { horasSemVizinhos, horasComVizinhos } = calcularDuracaoExataQuarteiraoDia(Q, 6, 21);
  const tz = fusoHorarioBrasil(Q.uf, Q.lng);
  const sol = Array.from({ length: 21 }, (_, i) => 7 + i / 2)
    .map((hora) => {
      const pos = calcularPosicaoSolarNOAA({
        ano: 2026,
        mes: 6,
        dia: 21,
        horaCivil: hora,
        lat: Q.lat,
        lng: Q.lng,
        tzOffsetHoras: tz,
      });
      const direto = calcularIncidenciaFachada(pos.elevacao, pos.azimute, Q.azimuteFachada).direto;
      return {
        hora,
        elevacao: pos.elevacao,
        rel: anguloRelativo(pos.azimute),
        naFachada: pos.elevacao > 0 && direto,
        livre: direto && !obstruidoPeloPerfil(pos.azimute, pos.elevacao, perfil),
      };
    })
    .filter((s) => s.naFachada);
  const horizonte = perfil
    .map((p) => ({ rel: anguloRelativo(p.azimute), ang: p.anguloObstrucaoGraus }))
    .filter((p) => Math.abs(p.rel) <= 90)
    .sort((a, b) => a.rel - b.rel);
  return { horasComVizinhos, perdidas: horasSemVizinhos - horasComVizinhos, sol, horizonte };
}

type Exemplo = ReturnType<typeof calcularExemplo>;

/** O que se vê da janela: silhueta dos vizinhos e caminho do sol de inverno. */
function VistaDaJanela({ exemplo, hora }: { exemplo: Exemplo; hora: number }) {
  // Arredondado para o servidor e o navegador gerarem exatamente o mesmo desenho
  const X = (rel: number) => Math.round((160 + (rel / 90) * 150) * 10) / 10;
  const Y = (ang: number) => Math.round((196 - (ang / 50) * 170) * 10) / 10;
  const silhueta = exemplo.horizonte.map((p) => `${X(p.rel)},${Y(p.ang)}`).join(" ");
  return (
    <svg
      viewBox="0 0 320 240"
      role="img"
      aria-label="Vista da janela: silhueta dos vizinhos e caminho do sol em 21 de junho"
      className="block h-full w-full"
    >
      <rect width="320" height="240" fill="#EEF3F0" />
      <polygon
        points={`${X(-90)},196 ${silhueta} ${X(90)},196`}
        fill="#8FA39A"
        stroke="#55706A"
        strokeWidth="1"
      />
      <polyline
        points={exemplo.sol.map((s) => `${X(s.rel)},${Y(s.elevacao)}`).join(" ")}
        fill="none"
        stroke="#C98A1B"
        strokeWidth="1.5"
        strokeDasharray="3 3"
      />
      {exemplo.sol.map((s) => (
        <circle
          key={s.hora}
          cx={X(s.rel)}
          cy={Y(s.elevacao)}
          r={s.hora === hora ? 8 : 4}
          fill={s.livre ? "#F2A51F" : "#A83246"}
          stroke="#fff"
          strokeWidth={s.hora === hora ? 2.5 : 1}
        />
      ))}
      <line x1="10" x2="310" y1="196" y2="196" stroke="#55706A" />
      <g fontSize="12" fill="#18221F">
        <circle cx="16" cy="219" r="5" fill="#F2A51F" />
        <text x="26" y="223">
          sol chega na janela
        </text>
        <circle cx="166" cy="219" r="5" fill="#A83246" />
        <text x="176" y="223">
          vizinho faz sombra
        </text>
      </g>
    </svg>
  );
}

export function ExemploRelatorioHome() {
  const exemplo = useMemo(calcularExemplo, []);
  const [hora, setHora] = useState<(typeof HORAS)[number]>(9);
  const livre = exemplo.sol.find((s) => s.hora === hora)?.livre ?? false;

  const paineis = [
    {
      titulo: "O local",
      texto: "O imóvel em laranja, com as ruas e os vizinhos em volta.",
      conteudo: (
        <img
          src="/images/exemplo/local.webp"
          alt="Quarteirão visto de cima, com o imóvel destacado em laranja"
          width={640}
          height={480}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      ),
    },
    {
      titulo: "As alturas (DSM)",
      texto: "O modelo de superfície mostra a altura de prédios e árvores. Mais escuro, mais alto.",
      conteudo: (
        <img
          src="/images/exemplo/dsm.webp"
          alt="Mapa de alturas do mesmo quarteirão, com os prédios mais altos em verde-escuro"
          width={640}
          height={640}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      ),
    },
    {
      titulo: "Os bloqueios",
      texto: "O que se vê da janela e onde o sol de inverno passa atrás dos vizinhos.",
      conteudo: <VistaDaJanela exemplo={exemplo} hora={hora} />,
    },
  ];

  return (
    <article
      aria-labelledby="exemplo-relatorio-titulo"
      className="overflow-hidden rounded-2xl border border-[#D7E0D9] bg-white"
    >
      <div className="grid lg:grid-cols-12">
        <figure className="relative lg:col-span-8">
          {HORAS.map((h) => (
            <img
              key={h}
              src={`/images/exemplo/maquete-${h}h.webp`}
              alt={
                h === hora
                  ? `Maquete 3D do quarteirão de exemplo às ${h}h de 21 de junho, com as sombras dos prédios`
                  : ""
              }
              aria-hidden={h !== hora}
              width={1280}
              height={800}
              className={`aspect-[16/10] w-full object-cover ${
                h === HORAS[0] ? "" : "absolute inset-0 h-full"
              } ${h === hora ? "" : "invisible"}`}
            />
          ))}
          <figcaption className="absolute left-3 top-3 rounded-lg bg-white px-2.5 py-1 text-xs font-medium text-[#18221F]">
            Exemplo com quarteirão fictício
          </figcaption>
        </figure>

        <div className="flex flex-col justify-between gap-8 px-5 pt-4 pb-10 sm:px-7 sm:pt-5 lg:col-span-4 lg:gap-6 lg:py-7">
          <div>
            <h2
              id="exemplo-relatorio-titulo"
              className="text-display text-2xl font-medium leading-tight text-[#18221F]"
            >
              Um exemplo do que o relatório mostra
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#18221F]">
              Em 21 de junho, esta janela do {Q.andar}º andar recebe{" "}
              <strong>{porExtenso(exemplo.horasComVizinhos)} de sol</strong>. Os vizinhos tiram{" "}
              <strong>{porExtenso(exemplo.perdidas)}</strong>.
            </p>
          </div>

          {/* No celular os botões ficam colados na maquete, que é a imagem que eles mudam */}
          <div className="order-first lg:order-none">
            <p className="text-sm font-medium text-[#18221F]">Veja a sombra andar</p>
            <div
              role="group"
              aria-label="Horário da maquete"
              className="mt-2 grid grid-cols-3 gap-2"
            >
              {HORAS.map((h) => (
                <button
                  key={h}
                  type="button"
                  aria-pressed={h === hora}
                  onClick={() => setHora(h)}
                  className={`min-h-11 rounded-xl border text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234B3A] focus-visible:ring-offset-2 ${
                    h === hora
                      ? "border-[#234B3A] bg-[#234B3A] text-white"
                      : "border-[#C6D3C9] bg-white text-[#18221F] hover:border-[#234B3A]"
                  }`}
                >
                  {h}h
                </button>
              ))}
            </div>
            <p className="mt-3 flex items-center gap-2 text-sm text-[#18221F]" aria-live="polite">
              <span
                className={`size-3 shrink-0 rounded-full ${livre ? "bg-[#F2A51F]" : "bg-[#A83246]"}`}
              />
              {livre
                ? `Às ${hora}h, o sol bate direto na janela.`
                : `Às ${hora}h, o prédio vizinho faz sombra na janela.`}
            </p>
          </div>
        </div>
      </div>

      <div className="grid border-t border-[#D7E0D9] sm:grid-cols-3 sm:divide-x sm:divide-[#D7E0D9]">
        {paineis.map((p) => (
          <figure
            key={p.titulo}
            className="border-b border-[#D7E0D9] last:border-b-0 sm:border-b-0"
          >
            <div className="aspect-[4/3] overflow-hidden bg-[#EEF3F0]">{p.conteudo}</div>
            <figcaption className="px-5 py-4">
              <h3 className="text-sm font-semibold text-[#18221F]">{p.titulo}</h3>
              <p className="mt-1 text-sm leading-relaxed text-[#55635D]">{p.texto}</p>
            </figcaption>
          </figure>
        ))}
      </div>
    </article>
  );
}
