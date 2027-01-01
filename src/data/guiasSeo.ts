export interface GuiaSecao {
  subtitulo: string;
  paragrafos: string[];
  lista?: string[];
  destaque?: {
    titulo: string;
    texto: string;
  };
  tabela?: {
    /** Frase curta que descreve a tabela (acessibilidade + contexto para o Google). */
    legenda?: string;
    colunas: string[];
    linhas: string[][];
  };
}

export interface GuiaFaq {
  pergunta: string;
  resposta: string;
}

export interface GuiaAutor {
  nome: string;
  /** Ex.: "Arquiteta e Urbanista · CAU A000000-0" */
  registro?: string;
}

export interface GuiaSeo {
  slug: string;
  categoria: string;
  tempoLeitura: string;
  dataPublicacao: string;
  /** Data da última revisão do conteúdo (AAAA-MM-DD). */
  dataAtualizacao?: string;
  /** Preencher com o responsável técnico pelo texto. */
  autor?: GuiaAutor;
  /** Slugs de outros guias para a seção "Veja também". */
  relacionados?: string[];
  titulo: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string;
  resumo: string;
  whatsappMensagem: string;
  ctaTitulo: string;
  ctaDescricao: string;
  atalhoFerramenta: {
    label: string;
    to: "/clima" | "/educativo" | "/padroes-wellness";
  };
  secoes: GuiaSecao[];
  faqs: GuiaFaq[];
}

/*
 * Autor padrão dos guias. Preencha e descomente, depois adicione
 * `autor: AUTOR_PADRAO,` em cada guia abaixo.
 *
 * const AUTOR_PADRAO: GuiaAutor = {
 *   nome: "Nome do(a) responsável técnico(a)",
 *   registro: "Arquiteto(a) e Urbanista · CAU A000000-0",
 * };
 */

export const GUIAS_SEO: GuiaSeo[] = [
  {
    slug: "melhor-posicao-solar-apartamento-terreno",
    categoria: "Orientação Solar · Hemisfério Sul",
    tempoLeitura: "6 min de leitura",
    dataPublicacao: "2026-12-10",
    dataAtualizacao: "2026-12-10",
    relacionados: [
      "estudo-insolacao-sombreamento-3d-predios-vizinhos",
      "como-evitar-mofo-condensacao-paredes-iso-13788",
      "nbr-15220-2024-o-que-mudou-zoneamento-bioclimatico",
    ],
    titulo: "Qual a melhor posição solar para apartamento ou terreno no Brasil?",
    metaTitle: "Melhor Posição Solar para Apartamento e Terreno | Vector-X",
    metaDescription:
      "Norte, Sul, Leste ou Oeste? Veja qual fachada é melhor no Brasil, como a zona bioclimática muda a escolha e por que prédios vizinhos alteram tudo.",
    keywords:
      "melhor posição solar apartamento, face norte ou leste, apartamento face sul dá mofo, sol da tarde oeste, orientação solar terreno Brasil, estudo de insolação",
    resumo:
      "Não existe uma única fachada 'perfeita' para o Brasil inteiro: no Sul e Sudeste frio, a face Norte é campeã de conforto no inverno; já em capitais muito quentes, o excesso de sol poente (Oeste) exige brises e vidros corretos.",
    whatsappMensagem:
      "Olá! Li o guia sobre melhor posição solar no Vector-X e gostaria de avaliar a insolação real de um imóvel/terreno com vocês.",
    ctaTitulo: "Vai comprar, projetar ou reformar? Estime quantas horas de sol entram",
    ctaDescricao:
      "A regra geral da bússola não enxerga o prédio vizinho nem a árvore na frente da janela. Nosso Estudo Solar 3D estima a insolação por andar e fachada via satélite DSM.",
    atalhoFerramenta: {
      label: "Consultar o clima da minha cidade",
      to: "/clima",
    },
    secoes: [
      {
        subtitulo: "Como o sol se comporta no Brasil (Hemisfério Sul)",
        paragrafos: [
          "Como quase todo o território brasileiro fica no Hemisfério Sul, o sol percorre o céu ligeiramente inclinado para o Norte na maior parte do ano — principalmente no inverno (junho), quando o sol nasce mais baixo no Nordeste, passa pelo Norte ao meio-dia e se põe no Noroeste.",
          "Por isso, a orientação solar define três coisas decisivas no imóvel: temperatura interna (conta de ar-condicionado e aquecedor), risco de umidade/mofo nas paredes e liquidez na revenda.",
        ],
        tabela: {
          legenda: "Comparativo das quatro orientações de fachada no Brasil",
          colunas: ["Fachada", "Quando pega sol", "Ponto forte", "Principal cuidado"],
          linhas: [
            [
              "Norte",
              "Sol suave o dia todo no inverno; alto e fácil de sombrear no verão",
              "Campeã em cidades frias/amenas (Zonas 1, 2 e 3)",
              "Usar pequeno beiral ou brise horizontal para barrar o pico de verão",
            ],
            [
              "Leste",
              "Sol da manhã (mais ameno, após a noite fria)",
              "Excelente para quartos e cozinhas em quase todo o Brasil",
              "Tarde mais fresca; ótima combinação com ventilação cruzada",
            ],
            [
              "Oeste",
              "Sol da tarde (baixo no horizonte + ar externo já quente)",
              "Boa iluminação no fim do dia",
              "Maior carga térmica: exige brises verticais, vidro de controle solar ou varanda profunda",
            ],
            [
              "Sul",
              "Pouco ou nenhum sol direto no inverno (em latitudes ao sul do Trópico); no verão, só no início da manhã e no fim da tarde. Ao norte do Trópico (Brasília, Salvador, Recife), bate sol no Sul durante o dia em parte do verão",
              "Mais fresca em regiões muito quentes (Zonas 5 e 6)",
              "No Sul e Sudeste, maior risco de parede fria, condensação e mofo em dormitórios",
            ],
          ],
        },
      },
      {
        subtitulo: "Por que a Zona Bioclimática da cidade muda o ranking",
        paragrafos: [
          "Uma regra que funciona em Curitiba (subzona 1M) ou Porto Alegre (subzona 2R) da ABNT NBR 15220-3:2024 pode gerar desconforto em Recife, Fortaleza ou Cuiabá (Zonas 5 e 6).",
          "Em cidades frias no inverno, ganhar sol gratuito na face Norte reduz drasticamente a umidade interna e o risco de bolor. Já em cidades quentes o ano inteiro, prioriza-se sombreamento total, proteção do sol poente (Oeste/Noroeste) e captação dos ventos dominantes.",
        ],
        destaque: {
          titulo: "Atenção ao erro mais caro na compra de apartamentos",
          texto:
            "Muitos compradores pagam mais caro por um imóvel 'face Norte' no 3º andar sem perceber que existe uma torre de 15 andares a 20 metros na frente bloqueando quase todo o sol de inverno. Só uma leitura 3D do entorno (DSM) revela a sombra real dos vizinhos.",
        },
      },
      {
        subtitulo: "Checklist rápido antes de fechar negócio ou aprovar a planta",
        paragrafos: [
          "Antes de definir a implantação do terreno ou assinar o contrato de um apartamento, valide estes 4 pontos:",
        ],
        lista: [
          "Consulte a Zona Bioclimática oficial (NBR 15220-3:2024) e a umidade média da cidade no Explorador Climático.",
          "Verifique para onde apontam os dormitórios e a sala (em climas frios/amenos, prefira Norte ou Leste; evite dormitório 100% Sul sem isolamento térmico).",
          "Analise o entorno construído e terrenos vagos vizinhos que possam receber novos prédios no futuro.",
          "Se a fachada for Oeste, já inclua no orçamento brises externos ou vidro de fator solar adequado (cortina interna sozinha não impede o calor de entrar).",
        ],
      },
    ],
    faqs: [
      {
        pergunta: "Qual é a melhor posição solar para apartamento no Sul e Sudeste do Brasil?",
        resposta:
          "Em geral, face Norte (sol durante o inverno, fácil de sombrear no verão) e face Leste (sol suave da manhã). Porém, é indispensável confirmar se prédios vizinhos não estão fazendo sombra naquela fachada.",
      },
      {
        pergunta: "Apartamento face Sul sempre dá mofo?",
        resposta:
          "Não necessariamente, mas tem risco bem mais alto em cidades frias e úmidas porque a parede recebe pouco sol para secar. Com isolamento térmico adequado em pontes térmicas, ventilação cruzada e controle de umidade interna, o problema pode ser evitado.",
      },
      {
        pergunta: "Cortina blackout resolve o calor do sol da tarde (face Oeste)?",
        resposta:
          "Não. Quando a luz solar atravessa o vidro, o calor já entrou no ambiente (efeito estufa). Para bloquear o aquecimento de verdade na face Oeste, a proteção precisa estar do lado de fora (brise, persiana externa, beiral/sacada) ou no próprio vidro (controle solar).",
      },
    ],
  },
  {
    slug: "como-evitar-mofo-condensacao-paredes-iso-13788",
    categoria: "Patologias & Saúde · ISO 13788",
    tempoLeitura: "5 min de leitura",
    dataPublicacao: "2026-12-10",
    dataAtualizacao: "2026-12-10",
    relacionados: [
      "melhor-posicao-solar-apartamento-terreno",
      "nbr-15220-2024-o-que-mudou-zoneamento-bioclimatico",
    ],
    titulo: "Como evitar mofo e condensação em paredes e quartos (Guia ISO 13788)",
    metaTitle: "Como Evitar Mofo e Condensação nas Paredes | Vector-X",
    metaDescription:
      "Por que o mofo surge em cantos frios mesmo sem vazamento, o limite de 80% de umidade superficial da ISO 13788 e soluções duradouras de projeto.",
    keywords:
      "como evitar mofo parede, condensação parede fria, mofo quarto inverno, ISO 13788 mofo, ponte térmica condensação, tinta antimofo funciona",
    resumo:
      "Na maioria dos quartos no inverno, o mofo não vem de vazamento: ele nasce da condensação do vapor da nossa respiração em cantos frios da parede (pontes térmicas) quando a umidade superficial cruza 80% (ISO 13788).",
    whatsappMensagem:
      "Olá! Li o guia sobre mofo e condensação (ISO 13788) no Vector-X e quero ajuda técnica para diagnosticar ou prevenir isso em um projeto/imóvel.",
    ctaTitulo: "Quer eliminar ou prevenir mofo no seu projeto com base em norma?",
    ctaDescricao:
      "O Estudo Solar 3D cruza os dados reais do INMET da sua cidade com a insolação estimada da fachada para indicar uma solução duradoura de envoltória e ventilação.",
    atalhoFerramenta: {
      label: "Testar o Simulador de Mofo e Condensação",
      to: "/educativo",
    },
    secoes: [
      {
        subtitulo: "Por que o mofo surge mesmo sem nenhum vazamento?",
        paragrafos: [
          "Duas pessoas dormindo em um quarto fechado liberam centenas de gramas de vapor d'água durante a noite pela respiração e transpiração. Se o ar não se renova, a umidade relativa interna sobe facilmente para 70% a 80%.",
          "Quando esse ar úmido toca uma superfície fria — como um pilar de concreto, uma viga ou um canto voltado para a face Sul — a camada de ar colada na parede esfria. Segundo a norma internacional ISO 13788:2012, os esporos de fungos já começam a germinar quando a umidade superficial atinge 80%, muito antes de a parede ficar visivelmente molhada (100%, ponto de orvalho).",
        ],
        destaque: {
          titulo: "Por que tinta antimofo sozinha quase sempre falha",
          texto:
            "A tinta antimofo age apenas como paliativo químico temporário na película superficial. Se a parede continua fria e o ambiente continua úmido, o fungo volta em poucos meses assim que o aditivo se degrada.",
        },
      },
      {
        subtitulo: "As 4 frentes para controlar o mofo de forma duradoura",
        paragrafos: [
          "Para eliminar o problema na raiz — tanto em projetos novos quanto em reformas — a engenharia higrotérmica atua na combinação de temperatura superficial e controle de vapor:",
        ],
        lista: [
          "Tratar pontes térmicas: isolar termicamente pilares, vigas e paredes voltadas para o Sul/Sudoeste (ex.: drywall com lã mineral ou argamassa térmica), elevando a temperatura interna da superfície acima do limiar crítico.",
          "Garantir renovação de ar (ventilação cruzada ou controlada): trocar o ar saturado do dormitório logo pela manhã e dimensionar exaustão real em banheiros e lavanderias.",
          "Aproveitar insolação natural: fachadas que recebem sol direto no inverno mantêm a alvenaria mais seca e aquecida.",
          "Evitar móveis colados em paredes externas frias: armários embutidos sem ventilação traseira em parede Sul criam uma 'câmara fria' perfeita para bolor.",
        ],
      },
    ],
    faqs: [
      {
        pergunta: "Qual é a temperatura em que a parede começa a criar mofo?",
        resposta:
          "Depende da temperatura e da umidade interna do cômodo. Em um quarto fechado a 20 °C com 72% de umidade relativa, a temperatura crítica de mofo (80% UR superficial, ISO 13788) já ocorre por volta de 18,3 °C na parede — antes mesmo de aparecer gotículas de água (~14,8 °C).",
      },
      {
        pergunta: "Desumidificador elétrico resolve o problema de mofo?",
        resposta:
          "Ajuda a controlar a umidade do ar em imóveis já prontos onde não é possível reformar a envoltória, mas gera gasto contínuo de energia. Em projetos e reformas, combinar ventilação adequada com correção da parede fria é a solução mais duradoura.",
      },
    ],
  },
  {
    slug: "nbr-15220-2024-o-que-mudou-zoneamento-bioclimatico",
    categoria: "Normas Técnicas · ABNT",
    tempoLeitura: "6 min de leitura",
    dataPublicacao: "2026-12-10",
    dataAtualizacao: "2026-12-10",
    relacionados: [
      "melhor-posicao-solar-apartamento-terreno",
      "como-evitar-mofo-condensacao-paredes-iso-13788",
    ],
    titulo: "ABNT NBR 15220-3:2024: o que mudou no Zoneamento Bioclimático Brasileiro",
    metaTitle: "NBR 15220-3:2024: O Que Mudou no Zoneamento Bioclimático",
    metaDescription:
      "A NBR 15220-3:2024 trocou as 8 zonas de 2005 por 6 zonas e 12 subzonas (1R a 6B). Veja o impacto na NBR 15575 e consulte grátis os 5.570 municípios.",
    keywords:
      "NBR 15220 2024, NBR 15220-3:2024 o que mudou, 12 subzonas bioclimáticas, zoneamento bioclimático atualizado, NBR 15575 desempenho térmico",
    resumo:
      "A revisão 2024 da ABNT NBR 15220-3 substituiu o antigo mapa de 2005 (8 zonas) por uma classificação muito mais fiel ao clima real brasileiro: 6 zonas principais divididas em 12 subzonas (1R a 6B) cobrindo os 5.570 municípios.",
    whatsappMensagem:
      "Olá! Li o guia da NBR 15220-3:2024 no Vector-X e gostaria de aplicar as diretrizes bioclimáticas e o Estudo Solar 3D em um projeto.",
    ctaTitulo: "Precisa adequar seu projeto à NBR 15220-3:2024 e NBR 15575?",
    ctaDescricao:
      "Consulte gratuitamente a classificação de qualquer um dos 5.570 municípios e fale conosco quando precisar do estudo solar 3D completo do lote.",
    atalhoFerramenta: {
      label: "Abrir o Mapa e Busca dos 5.570 Municípios",
      to: "/clima",
    },
    secoes: [
      {
        subtitulo: "Por que a revisão de 2024 era necessária",
        paragrafos: [
          "O mapa bioclimático anterior (NBR 15220-3:2005) foi construído há quase duas décadas com dados climáticos mais antigos e apenas 8 zonas amplas. Na prática, cidades com comportamentos bem diferentes de inverno e verão caíam no mesmo balaio.",
          "Com estudos atualizados do LabEEE/UFSC e bases climáticas recentes para todos os 5.570 municípios brasileiros, a ABNT NBR 15220-3:2024 trouxe um retrato muito mais preciso de temperatura, umidade e severidade sazonal.",
        ],
        tabela: {
          legenda: "Comparativo entre a NBR 15220-3:2005 e a NBR 15220-3:2024",
          colunas: ["Aspecto", "NBR 15220-3:2005 (antiga)", "NBR 15220-3:2024 (atual)"],
          linhas: [
            ["Divisão climática", "8 zonas (ZB 1 a ZB 8)", "6 zonas principais divididas em 12 subzonas (1R, 1M, 2R, 2M, 3A, 3B, 4A, 4B, 5A, 5B, 6A, 6B)"],
            ["Cobertura municipal", "Aproximação por 330 cidades-base", "Classificação individualizada para os 5.570 municípios brasileiros"],
            ["Leitura de inverno e verão", "Menos granularidade entre sub-regiões", "Distingue melhor rigores de inverno (R vs M) e regimes de umidade/calor (A vs B)"],
          ],
        },
      },
      {
        subtitulo: "Como usar o novo zoneamento na prática do escritório",
        paragrafos: [
          "O zoneamento bioclimático não é apenas uma burocracia normativa — ele é o ponto de partida para evitar retrabalho e entregar edificações confortáveis, econômicas e aderentes à norma de desempenho (NBR 15575):",
        ],
        lista: [
          "Definição da envoltória: transmitância térmica e capacidade térmica de paredes e coberturas adequadas à amplitude térmica local.",
          "Estratégias passivas: saber se a prioridade do projeto é aquecimento solar passivo + inércia térmica (Zonas 1 e 2) ou sombreamento + ventilação cruzada intensa (Zonas 5 e 6).",
          "Aberturas e proteções solares: dimensionar tamanho de janelas, brises e fator solar dos vidros antes de fechar a fachada.",
          "Comunicação clara com o cliente: apresentar o climograma real do INMET junto com a norma transforma decisões técnicas em argumentos fáceis de aprovar.",
        ],
      },
    ],
    faqs: [
      {
        pergunta: "Quantas zonas bioclimáticas existem na NBR 15220-3:2024?",
        resposta:
          "São 6 zonas bioclimáticas principais subdivididas em 12 subzonas: 1R, 1M, 2R, 2M, 3A, 3B, 4A, 4B, 5A, 5B, 6A e 6B.",
      },
      {
        pergunta: "Onde consultar gratuitamente a zona bioclimática da minha cidade?",
        resposta:
          "Aqui mesmo no Vector-X (/clima) você consulta gratuitamente todos os 5.570 municípios brasileiros com a subzona NBR 15220-3:2024, climograma real do INMET e opção de baixar a Ficha Bioclimática em PDF.",
      },
    ],
  },
  {
    slug: "estudo-insolacao-sombreamento-3d-predios-vizinhos",
    categoria: "Análise Solar 3D · Satélite DSM",
    tempoLeitura: "5 min de leitura",
    dataPublicacao: "2026-12-10",
    dataAtualizacao: "2026-12-10",
    relacionados: [
      "melhor-posicao-solar-apartamento-terreno",
      "como-evitar-mofo-condensacao-paredes-iso-13788",
    ],
    titulo: "Estudo de insolação e sombreamento 3D: como prédios vizinhos afetam seu imóvel",
    metaTitle: "Estudo de Insolação 3D e Sombra de Prédios | Vector-X",
    metaDescription:
      "O que é um estudo de insolação 3D com modelo digital de superfície (DSM), por que a carta solar sozinha falha na cidade e quando contratar um Estudo Solar 3D.",
    keywords:
      "estudo de insolação, análise solar 3D, sombreamento prédios vizinhos, estudo solar apartamento, carta solar fachada, impacto de novo prédio na sombra",
    resumo:
      "Em cidades verticalizadas, a carta solar teórica mostra um horizonte vazio que não existe na vida real. O Estudo Solar 3D estima a altura dos prédios vizinhos para mostrar em quais horários o sol entra — ou desaparece — em cada andar.",
    whatsappMensagem:
      "Olá! Li o guia sobre estudo de insolação e sombreamento 3D no Vector-X e gostaria de um orçamento de Estudo Solar 3D.",
    ctaTitulo: "Precisa de um Estudo Solar 3D com leitura dos prédios vizinhos?",
    ctaDescricao:
      "Simulamos o entorno real via satélite DSM, inclusive testando o impacto de uma obra vizinha futura, e entregamos o Relatório A4 completo para apoiar a decisão técnica ou comercial.",
    atalhoFerramenta: {
      label: "Ver os Padrões Wellness e Conforto Ambiental",
      to: "/padroes-wellness",
    },
    secoes: [
      {
        subtitulo: "Por que a carta solar 'limpa' engana em áreas urbanas",
        paragrafos: [
          "Quando você calcula a trajetória do sol considerando apenas latitude e orientação da fachada, assume que não há nenhum obstáculo ao redor. Mas em bairros urbanos, uma torre vizinha a 30 metros pode cortar 3 ou 4 horas de sol no inverno (quando o sol está mais baixo no céu).",
          "O oposto também acontece: um apartamento voltado para o Oeste que parecia 'quente demais' pode ser parcialmente protegido no fim da tarde por uma edificação vizinha, mudando completamente a especificação de vidros e brises.",
        ],
      },
      {
        subtitulo: "Quando vale a pena fazer um estudo de insolação 3D",
        paragrafos: [
          "O Estudo Solar 3D com leitura do entorno (DSM) apoia decisões em momentos críticos:",
        ],
        lista: [
          "Compra de apartamento ou cobertura: comparar duas unidades ou andares diferentes antes de assinar o contrato.",
          "Anteprojeto arquitetônico: definir implantação, posicionamento de aberturas, piscinas, áreas gourmet e brises sob medida.",
          "Simulação de obra vizinha: medir quanto sol um apartamento ou terreno vai perder se um novo prédio for construído no lote ao lado.",
          "Valorização comercial (incorporadoras e corretores): apresentar um relatório técnico A4 sobre a insolação estimada e o conforto ambiental das unidades.",
        ],
        destaque: {
          titulo: "O que entra no Estudo Solar 3D do Vector-X",
          texto:
            "Cruzamento da Zona Bioclimática (NBR 15220-3:2024) + climograma real do INMET + perfil de obstrução dos prédios vizinhos via satélite 3D/DSM + horas de sol estimadas nos solstícios de inverno e verão e nos equinócios + recomendações práticas de envoltória e brises.",
        },
      },
    ],
    faqs: [
      {
        pergunta: "Consigo simular a sombra de um prédio novo que ainda vai ser construído ao lado?",
        resposta:
          "Sim! Na plataforma Vector-X é possível inserir a volumetria de uma obra vizinha simulada (altura, distância e largura) para estimar com precisão quantas horas de sol a fachada perde no inverno e no verão.",
      },
      {
        pergunta: "Preciso de planta em AutoCAD/Revit para fazer o diagnóstico inicial?",
        resposta:
          "Não. Apenas com o endereço, andar e orientação da fachada já conseguimos gerar o Estudo Solar 3D do entorno via satélite e entregar o Relatório A4 completo.",
      },
    ],
  },
];

export function buscarGuiaPorSlug(slug: string): GuiaSeo | null {
  return GUIAS_SEO.find((g) => g.slug === slug) ?? null;
}

/** Guias da seção "Veja também", na ordem definida em `relacionados`. */
export function buscarGuiasRelacionados(guia: GuiaSeo): GuiaSeo[] {
  return (guia.relacionados ?? [])
    .map((slug) => buscarGuiaPorSlug(slug))
    .filter((g): g is GuiaSeo => g !== null);
}

/** Estima o tempo de leitura a partir do texto do guia (~200 palavras/min). */
export function calcularTempoLeitura(guia: GuiaSeo): string {
  const textos = [
    guia.resumo,
    ...guia.secoes.flatMap((s) => [
      s.subtitulo,
      ...s.paragrafos,
      ...(s.lista ?? []),
      s.destaque?.titulo ?? "",
      s.destaque?.texto ?? "",
      ...(s.tabela?.linhas.flat() ?? []),
    ]),
    ...guia.faqs.flatMap((f) => [f.pergunta, f.resposta]),
  ];
  const palavras = textos.join(" ").split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.round(palavras / 200))} min de leitura`;
}

/**
 * Dados estruturados (JSON-LD) para o Google entender a página como
 * artigo + perguntas frequentes. Inserir na página dentro de
 * <script type="application/ld+json">.
 */
export function gerarJsonLd(guia: GuiaSeo, urlBase: string) {
  const url = `${urlBase.replace(/\/$/, "")}/guias/${guia.slug}`;
  return [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: guia.titulo,
      description: guia.metaDescription,
      datePublished: guia.dataPublicacao,
      dateModified: guia.dataAtualizacao ?? guia.dataPublicacao,
      mainEntityOfPage: url,
      ...(guia.autor
        ? { author: { "@type": "Person", name: guia.autor.nome } }
        : {}),
      publisher: { "@type": "Organization", name: "Vector-X EcomindsX" },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: guia.faqs.map((f) => ({
        "@type": "Question",
        name: f.pergunta,
        acceptedAnswer: { "@type": "Answer", text: f.resposta },
      })),
    },
  ];
}

/* Conferência automática em desenvolvimento: avisa se algo sair do padrão. */
if (typeof process !== "undefined" && process.env?.NODE_ENV !== "production") {
  const slugs = new Set<string>();
  for (const g of GUIAS_SEO) {
    if (slugs.has(g.slug)) console.warn(`[guias] Slug duplicado: ${g.slug}`);
    slugs.add(g.slug);
    if (g.metaTitle.length > 60)
      console.warn(`[guias] metaTitle com ${g.metaTitle.length} caracteres (máx. 60): ${g.slug}`);
    if (g.metaDescription.length > 160)
      console.warn(`[guias] metaDescription com ${g.metaDescription.length} caracteres (máx. 160): ${g.slug}`);
    for (const r of g.relacionados ?? [])
      if (!GUIAS_SEO.some((x) => x.slug === r))
        console.warn(`[guias] Relacionado inexistente "${r}" em ${g.slug}`);
    for (const s of g.secoes)
      for (const linha of s.tabela?.linhas ?? [])
        if (linha.length !== s.tabela!.colunas.length)
          console.warn(`[guias] Linha de tabela com nº de células errado em ${g.slug}`);
  }
}