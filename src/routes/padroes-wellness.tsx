import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Building2 } from "lucide-react";
import { LIBERAR_ANALISES } from "@/lib/flags";

type DimensaoWellness = {
  id: string;
  titulo: string;
  resumo: string;
  detalhe: string;
  exemplos: string[];
  atalhoLab?: {
    label: string;
    search: {
      trilha?: "inicio" | "iluminacao" | "simulador" | "fisica" | "wellness";
      fisica?: "mofo" | "parede" | "estufa" | "ventilacao" | "acustica";
    };
  };
};

const DIMENSOES_WELLNESS: DimensaoWellness[] = [
  {
    id: "ar",
    titulo: "Ar",
    resumo: "Respirar melhor começa por controlar fontes e renovar o ar.",
    detalhe:
      "A qualidade do ar interior depende de várias camadas: reduzir poluentes na origem, dimensionar a ventilação para o uso real, filtrar partículas quando necessário e manter sistemas limpos. CO₂ pode ajudar a avaliar a ventilação em espaços ocupados, mas não representa todos os poluentes e não deve ser interpretado como medição de VOCs, partículas ou risco à saúde.",
    exemplos: ["Fontes de emissão", "Ventilação", "Filtragem", "Manutenção", "Monitoramento"],
    atalhoLab: {
      label: "Simular CO₂ e VOCs na Trilha Wellness",
      search: { trilha: "wellness" },
    },
  },
  {
    id: "agua",
    titulo: "Água",
    resumo: "Acesso, qualidade e gestão segura da água usada no edifício.",
    detalhe:
      "Uma estratégia de água considera a qualidade adequada ao consumo e aos diferentes usos, a manutenção dos sistemas, a prevenção de contaminações e o acesso conveniente a pontos de hidratação. A segurança depende de análise, operação e manutenção — não apenas da presença de um filtro ou equipamento.",
    exemplos: [
      "Qualidade potável",
      "Acesso à hidratação",
      "Operação segura",
      "Manutenção",
      "Uso responsável",
    ],
  },
  {
    id: "alimentacao",
    titulo: "Alimentação",
    resumo: "Ambientes que tornam escolhas alimentares equilibradas mais acessíveis.",
    detalhe:
      "O espaço pode facilitar o acesso a água potável e a opções variadas e nutritivas, além de apoiar informação clara e escolhas inclusivas. O desenho do edifício influencia oportunidades; não determina, por si só, a alimentação ou a saúde de cada pessoa.",
    exemplos: ["Acesso", "Disponibilidade", "Informação clara", "Inclusão", "Apoio a escolhas"],
  },
  {
    id: "luz",
    titulo: "Luz",
    resumo: "Luz diurna útil, conforto visual e iluminação elétrica bem planejada.",
    detalhe:
      "Uma boa estratégia combina luz natural, controle de ofuscamento, distribuição adequada da iluminação elétrica e controles compreensíveis. A luz também participa dos ritmos circadianos: horário, duração, intensidade e composição espectral importam. Não existe uma temperatura de cor única que seja ideal para todos os horários, pessoas e tarefas.",
    exemplos: [
      "Luz natural",
      "Controle de ofuscamento",
      "Níveis de iluminância",
      "Controles claros",
      "Exposição ao longo do dia",
    ],
    atalhoLab: {
      label: "Testar iluminação em camadas no Estúdio",
      search: { trilha: "iluminacao" },
    },
  },
  {
    id: "movimento",
    titulo: "Movimento",
    resumo: "O projeto pode tornar deslocamentos ativos e acessíveis mais naturais.",
    detalhe:
      "Circulações legíveis, escadas seguras e convidativas, bicicletários, conexões com áreas externas e espaços que permitem mudar de postura podem apoiar o movimento cotidiano. A abordagem deve oferecer opções, respeitar diferentes capacidades e evitar transformar atividade física em obrigação.",
    exemplos: [
      "Escadas convidativas",
      "Caminhabilidade",
      "Ergonomia",
      "Acessibilidade",
      "Variedade de posturas",
    ],
  },
  {
    id: "conforto-termico",
    titulo: "Conforto térmico",
    resumo: "Temperatura percebida resulta de mais fatores do que o termostato.",
    detalhe:
      "Temperatura do ar, temperatura radiante das superfícies, velocidade do ar, umidade, roupa, atividade e adaptação individual afetam a sensação térmica. Estratégias de projeto e controles acessíveis ajudam a reduzir desconforto, mas a preferência varia entre pessoas e ao longo do tempo.",
    exemplos: [
      "Temperatura do ar",
      "Radiação das superfícies",
      "Velocidade do ar",
      "Umidade",
      "Controles individuais",
    ],
    atalhoLab: {
      label: "Simular inércia térmica e ventilação na Física",
      search: { trilha: "fisica", fisica: "parede" },
    },
  },
  {
    id: "som",
    titulo: "Som",
    resumo: "Acústica adequada protege concentração, comunicação, descanso e privacidade.",
    detalhe:
      "Conforto acústico não é simplesmente eliminar todo som. É controlar ruídos indesejados, limitar reverberação onde a fala precisa ser compreendida, garantir privacidade entre ambientes e escolher soluções coerentes com cada atividade. Fontes externas, equipamentos e comportamento dos ocupantes também fazem parte do problema.",
    exemplos: [
      "Ruído de fundo",
      "Reverberação",
      "Inteligibilidade",
      "Privacidade",
      "Zoneamento acústico",
    ],
    atalhoLab: {
      label: "Simular vidro e vedação no Lab de Acústica",
      search: { trilha: "fisica", fisica: "acustica" },
    },
  },
  {
    id: "materiais",
    titulo: "Materiais",
    resumo: "Escolhas de materiais influenciam emissões, manutenção e impacto ambiental.",
    detalhe:
      "A seleção pode considerar emissões para o ar interior, ingredientes e informações disponíveis, durabilidade, limpeza, manutenção e impactos ao longo do ciclo de vida. Uma alegação comercial ou um material isolado não comprovam que todo o ambiente seja saudável; contexto, instalação e operação importam.",
    exemplos: ["Emissões (VOCs)", "Transparência", "Durabilidade", "Manutenção", "Ciclo de vida"],
  },
  {
    id: "mente",
    titulo: "Mente",
    resumo: "Espaços podem apoiar restauração, tranquilidade, autonomia e pertencimento.",
    detalhe:
      "Luz, ruído, privacidade, contato com a natureza, legibilidade dos espaços e disponibilidade de áreas de pausa influenciam a experiência cotidiana. O projeto pode oferecer condições mais acolhedoras e restauradoras, sem prometer tratar ou prevenir transtornos de saúde mental.",
    exemplos: [
      "Áreas de restauração",
      "Privacidade",
      "Contato com a natureza",
      "Autonomia",
      "Acolhimento",
    ],
  },
  {
    id: "comunidade",
    titulo: "Comunidade",
    resumo: "Bem-estar também depende de inclusão, acesso e relações sociais.",
    detalhe:
      "Entradas, circulações, instalações e serviços devem ser pensados para diferentes idades e capacidades. Espaços compartilhados, orientação clara e oportunidades de encontro podem favorecer participação e conexão, desde que também existam alternativas para quem precisa de privacidade ou menor estímulo.",
    exemplos: ["Acessibilidade", "Inclusão", "Orientação clara", "Encontro", "Participação"],
  },
];

const ETAPAS_PROJETO = [
  {
    numero: "01",
    titulo: "Entender quem usa o espaço",
    texto: "Mapear atividades, horários, necessidades, sensibilidades e barreiras de acesso.",
  },
  {
    numero: "02",
    titulo: "Priorizar riscos e oportunidades",
    texto: "Observar fontes de poluição, ruído, ofuscamento, desconforto e falta de acesso.",
  },
  {
    numero: "03",
    titulo: "Integrar disciplinas",
    texto:
      "Compatibilizar arquitetura, instalações, iluminação, acústica, operação e manutenção.",
  },
  {
    numero: "04",
    titulo: "Verificar e manter",
    texto:
      "Definir como soluções serão comissionadas, avaliadas e mantidas depois da entrega.",
  },
] as const;

function PadroesWellnessPage() {
  const [dimensaoAtivaIdx, setDimensaoAtivaIdx] = useState(0);
  const dimensaoAtual = DIMENSOES_WELLNESS[dimensaoAtivaIdx] ?? DIMENSOES_WELLNESS[0];

  return (
    <div className="min-h-screen bg-[#F5F6F2] text-[#18221F] selection:bg-[#255841] selection:text-white">
      <main className="mx-auto max-w-7xl px-4 pt-8 pb-24 sm:px-8">
        {/* ── 1. Cabeçalho Editorial de Caderno ── */}
        <header className="border-b-2 border-[#18221F] pb-6">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <h1 className="text-display text-4xl font-medium leading-[1.08] tracking-tight text-[#18221F] sm:text-5xl">
              Padrões Wellness
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-[#4A5853]">
              Como decisões de projeto, construção, operação e manutenção moldam saúde, conforto,
              autonomia e convivência no ambiente construído.
            </p>
          </div>
        </header>

        {/* ── 2. Abertura Editorial + 3 Princípios ── */}
        <section className="border-b border-[#DCE2DD] py-12">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-5">
              <h2 className="text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
                O que significa projetar para Wellness?
              </h2>
            </div>
            <div className="space-y-4 text-sm leading-relaxed text-[#4A5853] sm:text-base lg:col-span-7">
              <p>
                Wellness no ambiente construído é uma abordagem para considerar como edifícios e
                espaços afetam a experiência cotidiana das pessoas — sem reduzir bem-estar a um
                selo ou a uma única tecnologia.
              </p>
              <p className="text-sm text-[#55635D]">
                Significa olhar para o conjunto: o ar que circula, a água disponível, a luz ao longo
                do dia, o ruído, a temperatura, os materiais, as oportunidades de movimento, o
                contato com a natureza e a forma como diferentes pessoas conseguem usar e
                compartilhar os espaços.
              </p>
            </div>
          </div>

          <div
            className="mt-10 grid grid-cols-1 gap-6 border-t border-[#DCE2DD] pt-8 md:grid-cols-3 md:gap-0 md:divide-x md:divide-[#DCE2DD]"
            aria-label="Princípios da abordagem Wellness"
          >
            {[
              {
                titulo: "É multidimensional",
                texto:
                  "Conforto, saúde, experiência e inclusão dependem de fatores físicos e humanos que se relacionam.",
              },
              {
                titulo: "É uma prática contínua",
                texto:
                  "O desempenho real depende do projeto, da execução correta e da operação ao longo do tempo.",
              },
              {
                titulo: "É centrada nas pessoas",
                texto:
                  "Boas soluções oferecem segurança, acesso, escolha e conforto para diferentes usuários e rotinas.",
              },
            ].map((item, idx) => (
              <div
                key={item.titulo}
                className={idx === 0 ? "md:pr-8" : idx === 1 ? "md:px-8" : "md:pl-8"}
              >
                <h3 className="text-display text-xl font-medium text-[#18221F]">{item.titulo}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#55635D]">{item.texto}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── 3. Explorador Interativo das 10 Dimensões WELL ── */}
        <section className="py-14">
          <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <h2 className="text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
                Os dez temas do bem-estar no espaço
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#55635D]">
                Selecione uma dimensão para entender sua relação com o ambiente, decisões de projeto
                e cuidados práticos. Categorias alinhadas aos conceitos do WELL Building Standard.
              </p>
            </div>
            <span className="shrink-0 font-mono text-xs text-[#55635D]">
              {dimensaoAtivaIdx + 1} de {DIMENSOES_WELLNESS.length} temas
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
            {/* Índice de 10 dimensões (2 colunas compactas — confortável no mobile e no desktop) */}
            <div
              role="tablist"
              aria-label="Dimensões de projeto Wellness"
              className="grid grid-cols-2 gap-2 lg:col-span-5"
            >
              {DIMENSOES_WELLNESS.map((dim, idx) => {
                const ativo = idx === dimensaoAtivaIdx;
                return (
                  <button
                    key={dim.id}
                    type="button"
                    role="tab"
                    aria-controls="painel-dimensao"
                    aria-selected={ativo}
                    onClick={() => setDimensaoAtivaIdx(idx)}
                    className={`rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#255841] ${
                      ativo
                        ? "border-[#255841] bg-[#255841] text-white"
                        : "border-[#DCE2DD] bg-white text-[#18221F] hover:border-[#255841]/55 hover:bg-[#FAFBF8]"
                    }`}
                  >
                    <span className="block text-sm font-semibold leading-snug">{dim.titulo}</span>
                    <span
                      className={`mt-0.5 block truncate text-[11px] ${
                        ativo ? "text-[#DCECE2]" : "text-[#55635D]"
                      }`}
                    >
                      {dim.exemplos[0]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Folha de leitura da dimensão selecionada */}
            <div
              id="painel-dimensao"
              role="tabpanel"
              aria-label={dimensaoAtual.titulo}
              className="flex flex-col justify-between rounded-2xl border border-[#DCE2DD] bg-white p-6 sm:p-8 lg:col-span-7"
            >
              <div>
                <span className="text-xs font-semibold text-[#A14A30]">Dimensão Wellness</span>
                <h3 className="mt-1.5 text-display text-3xl font-medium text-[#18221F]">
                  {dimensaoAtual.titulo}
                </h3>
                <p className="mt-2 text-base font-medium leading-snug text-[#255841]">
                  {dimensaoAtual.resumo}
                </p>

                <p className="mt-4 max-w-[62ch] text-sm leading-relaxed text-[#4A5853] sm:text-base">
                  {dimensaoAtual.detalhe}
                </p>

                <div className="mt-6 rounded-xl border border-[#DCE2DD] bg-[#EFECE4] p-4">
                  <p className="text-xs font-semibold text-[#18221F]">O que observar em projeto</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {dimensaoAtual.exemplos.map((ex) => (
                      <span
                        key={ex}
                        className="rounded-full border border-[#D7D2C6] bg-white px-3 py-1 text-xs font-medium text-[#18221F]"
                      >
                        {ex}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#EAEDE8] pt-4">
                <div>
                  {dimensaoAtual.atalhoLab && (
                    <Link
                      to="/educativo"
                      search={dimensaoAtual.atalhoLab.search}
                      className="text-xs font-semibold text-[#255841] underline decoration-[#255841]/35 underline-offset-4 transition-colors hover:decoration-[#255841]"
                    >
                      {dimensaoAtual.atalhoLab.label}
                    </Link>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setDimensaoAtivaIdx(
                        (prev) => (prev - 1 + DIMENSOES_WELLNESS.length) % DIMENSOES_WELLNESS.length,
                      )
                    }
                    className="rounded-lg border border-[#DCE2DD] bg-[#F5F6F2] px-3 py-1.5 text-xs font-semibold text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841] cursor-pointer sm:!min-h-0"
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDimensaoAtivaIdx((prev) => (prev + 1) % DIMENSOES_WELLNESS.length)
                    }
                    className="rounded-lg border border-[#DCE2DD] bg-[#F5F6F2] px-3 py-1.5 text-xs font-semibold text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841] cursor-pointer sm:!min-h-0"
                  >
                    Próximo tema
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 4. Ensaios de Aprofundamento: Rigor Técnico, Luz Circadiana e Biofilia ── */}
        <section className="border-t border-[#DCE2DD] py-14">
          <div className="mb-10 max-w-3xl">
            <span className="text-xs font-semibold text-[#A14A30]">
              Entenda antes de escolher soluções
            </span>
            <h2 className="mt-1.5 text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
              Wellness não é apenas decoração ou tecnologia
            </h2>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#4A5853] sm:text-base">
              <p>
                Plantas, luz natural, sensores ou mobiliário ergonômico podem contribuir para um
                ambiente melhor, mas nenhum desses elementos isoladamente comprova desempenho. É
                preciso entender a necessidade, escolher critérios pertinentes, especificar
                soluções, executar corretamente e verificar se o espaço funciona como esperado.
              </p>
              <p className="text-sm text-[#55635D]">
                A certificação WELL é uma estrutura voluntária do International WELL Building
                Institute (IWBI). A versão aplicável e o processo de verificação devem ser
                confirmados diretamente na documentação oficial vigente. Esta página educativa
                explica conceitos — não concede certificação nem representa avaliação médica.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-10 border-t border-[#DCE2DD] pt-10 lg:grid-cols-2 lg:gap-0 lg:divide-x lg:divide-[#DCE2DD]">
            <article className="lg:pr-10">
              <span className="text-xs font-semibold text-[#A14A30]">Luz e ritmos diários</span>
              <h3 className="mt-1.5 text-display text-2xl font-medium text-[#18221F]">
                Iluminação, ciclo circadiano e conforto visual
              </h3>
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#4A5853]">
                <p>
                  O sistema circadiano ajuda a sincronizar ritmos biológicos com sinais ambientais,
                  entre eles o ciclo claro-escuro. A luz que chega aos olhos varia em intensidade,
                  duração, horário e composição espectral; avaliar iluminação apenas pela potência
                  da lâmpada ou pela temperatura de cor é insuficiente.
                </p>
                <p>
                  Durante o dia, acesso adequado à luz natural apoia orientação temporal e qualidade
                  visual, desde que ofuscamento, calor excessivo e contrastes sejam controlados. À
                  noite, níveis e espectros podem ser ajustados às tarefas sem comprometer segurança
                  ou necessidades individuais.
                </p>
                <p className="text-xs text-[#55635D]">
                  A resposta biológica varia entre pessoas e depende de hábitos e exposição fora do
                  edifício. Um projeto melhora as condições de luz, sem substituir orientação
                  clínica.
                </p>
              </div>
            </article>

            <article className="lg:pl-10">
              <span className="text-xs font-semibold text-[#A14A30]">Natureza e experiência</span>
              <h3 className="mt-1.5 text-display text-2xl font-medium text-[#18221F]">
                Biofilia: mais do que colocar plantas
              </h3>
              <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#4A5853]">
                <p>
                  Biofilia descreve a conexão humana com a natureza. Na arquitetura, pode incluir
                  vista e acesso a paisagens, luz natural, ventilação, materiais e texturas
                  naturais, padrões orgânicos e espaços de restauração.
                </p>
                <p>
                  Plantas internas fazem parte da experiência, mas exigem escolha de espécies, luz,
                  irrigação e manutenção adequadas. Elas não substituem ventilação, filtragem ou
                  controle de fontes poluentes e não devem ser apresentadas como purificadores
                  universais do ar.
                </p>
                <p className="text-xs text-[#55635D]">
                  Uma estratégia responsável considera clima local, água, manutenção, alergias,
                  segurança e acessibilidade — integrando natureza como experiência espacial.
                </p>
              </div>
            </article>
          </div>
        </section>

        {/* ── 5. Como Aplicar em 4 Etapas Reais (Faixa Areia #EFECE4) ── */}
        <section className="rounded-2xl border border-[#DCE2DD] bg-[#EFECE4] p-6 sm:p-10">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-5">
              <h2 className="text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
                Como aplicar os princípios em um projeto
              </h2>
              <p className="mt-2.5 max-w-[44ch] text-sm leading-relaxed text-[#4A5853]">
                Da intenção inicial ao desempenho comprovado após a entrega da obra.
              </p>
            </div>

            <ol className="divide-y divide-[#D7D2C6] border-t border-b border-[#D7D2C6] lg:col-span-7">
              {ETAPAS_PROJETO.map((etapa) => (
                <li key={etapa.numero} className="py-4 first:pt-3.5 last:pb-3.5">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-xs font-semibold text-[#A14A30]">
                      {etapa.numero}
                    </span>
                    <h3 className="text-display text-lg font-medium text-[#18221F]">
                      {etapa.titulo}
                    </h3>
                  </div>
                  <p className="mt-1.5 pl-7 text-sm leading-relaxed text-[#4A5853]">
                    {etapa.texto}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── 6. Fechamento Editorial ── */}
        <section className="mt-14 border-t-2 border-[#18221F] pt-10">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-xl">
              <h2 className="text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
                Conecte os conceitos a um ambiente real
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#55635D]">
                Simule renovação de ar, VOCs e iluminação no laboratório educativo ou gere o relatório
                bioclimático do seu endereço.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/educativo"
                search={{ trilha: "wellness" }}
                className="inline-flex items-center justify-center rounded-xl bg-[#255841] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1D4633]"
              >
                Abrir trilha Wellness no Educativo
              </Link>
              {LIBERAR_ANALISES && (
                <Link
                  to="/wellness-analise-solar"
                  search={{ obraId: undefined, acesso: undefined }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCE2DD] bg-white px-4 py-3 text-sm font-semibold text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841]"
                >
                  <Building2 className="size-4" aria-hidden="true" />
                  <span>Pedir Estudo Solar 3D</span>
                </Link>
              )}
              <Link
                to="/referencias"
                className="text-sm font-semibold text-[#255841] underline decoration-[#255841]/35 underline-offset-4 transition-colors hover:decoration-[#255841]"
              >
                Ver certificações
              </Link>
            </div>
          </div>

          <footer className="mt-10 border-t border-[#DCE2DD] pt-5 text-xs leading-relaxed text-[#55635D]">
            <p>
              Conteúdo educativo. Os requisitos de certificação, referências técnicas e métodos de
              verificação podem ser atualizados. Para avaliar elegibilidade ou certificar um
              projeto, consulte a documentação vigente do{" "}
              <a
                href="https://www.wellcertified.com/"
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-[#255841] underline underline-offset-2"
              >
                International WELL Building Institute
              </a>{" "}
              e profissionais qualificados.
            </p>
          </footer>
        </section>
      </main>
    </div>
  );
}

export const Route = createFileRoute("/padroes-wellness")({
  head: () => ({
    meta: [
      {
        title:
          "Padrões Wellness em Edificações: Ar, Água, Luz, Conforto Térmico e Acústica | Vector-X EcomindsX",
      },
      {
        name: "description",
        content:
          "Guia prático dos pilares de bem-estar na construção civil (WELL, Fitwel e NBR 15575): qualidade do ar interior, iluminação circadiana, conforto térmico, acústica e materiais saudáveis.",
      },
      { property: "og:url", content: "https://vector.ecomindsx.com.br/padroes-wellness" },
      {
        property: "og:title",
        content: "Padrões Wellness na Arquitetura e Construção Sustentável | EcomindsX",
      },
      {
        property: "og:description",
        content:
          "Entenda como ar, luz, água, conforto térmico e acústica valorizam imóveis e elevam a saúde dos ocupantes.",
      },
    ],
    links: [{ rel: "canonical", href: "https://vector.ecomindsx.com.br/padroes-wellness" }],
  }),
  component: PadroesWellnessPage,
});
