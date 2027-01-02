import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Building2, Mail } from "lucide-react";
import {
  CONTACT_EMAIL,
  CONTACT_EMAIL_URL,
  CONTACT_WHATSAPP_DISPLAY,
  CONTACT_WHATSAPP_NUMBER,
  WhatsAppIcon,
} from "@/components/FloatingContact";

const SITE_ORIGIN = "https://vector.ecomindsx.com.br";

type TipologiaProjeto = "residencial" | "corporativo" | "logistico" | "hospitalidade";
type PrioridadeProjeto = "credito" | "valorizacao" | "saude" | "agilidade";

const TIPOLOGIAS_GUIA: { id: TipologiaProjeto; label: string }[] = [
  { id: "residencial", label: "Residencial / Incorporação" },
  { id: "corporativo", label: "Corporativo / Escritórios" },
  { id: "logistico", label: "Galpão / Logística" },
  { id: "hospitalidade", label: "Hotelaria / Clínicas / Uso Misto" },
];

const PRIORIDADES_GUIA: { id: PrioridadeProjeto; label: string }[] = [
  { id: "credito", label: "Juros menores & Crédito Brasil" },
  { id: "valorizacao", label: "Valorização & Fundos Globais" },
  { id: "saude", label: "Saúde, Bem-Estar & ESG-S" },
  { id: "agilidade", label: "Rápido, objetivo & ROI direto" },
];

function recomendarSelos(
  tipologia: TipologiaProjeto,
  prioridade: PrioridadeProjeto,
): { principal: string; complementar: string; motivo: string } {
  if (tipologia === "residencial") {
    if (prioridade === "credito") {
      return {
        principal: "Selo Casa Azul",
        complementar: "EDGE",
        motivo:
          "O Selo Casa Azul + CAIXA reduz diretamente os juros no financiamento da obra (SBPE/Plano Empresário), enquanto o EDGE agrega eficiência comprovada (≥20% em energia, água e materiais) para IPTU Verde.",
      };
    }
    if (prioridade === "saude") {
      return {
        principal: "AQUA-HQE",
        complementar: "WELL",
        motivo:
          "O AQUA-HQE é 100% tropicalizado às normas brasileiras (NBR 15575 e NBR 15220) com forte foco em conforto higrotérmico, acústico e saúde dos moradores.",
      };
    }
    if (prioridade === "agilidade") {
      return {
        principal: "EDGE",
        complementar: "Selo Casa Azul",
        motivo:
          "O EDGE (IFC/Banco Mundial) é a rota internacional mais ágil e econômica para incorporações residenciais, comprovando pelo menos 20% de economia real sem burocracia excessiva.",
      };
    }
    return {
      principal: "AQUA-HQE",
      complementar: "LEED",
      motivo:
        "Para empreendimentos residenciais de alto padrão que buscam valorização patrimonial e reconhecimento de mercado no Brasil, o AQUA-HQE combina rigor internacional com aderência total às NBRs.",
    };
  }
  if (tipologia === "corporativo") {
    if (prioridade === "saude") {
      return {
        principal: "WELL",
        complementar: "LEED",
        motivo:
          "A combinação WELL + LEED é o padrão ouro em sedes corporativas Triple-A: o WELL comprova saúde, luz circadiana e qualidade do ar em campo, elevando retenção e prêmio de locação.",
      };
    }
    if (prioridade === "valorizacao") {
      return {
        principal: "LEED",
        complementar: "BREEAM",
        motivo:
          "LEED (e BREEAM para investidores europeus) é o principal selo exigido por FIIs e multinacionais, trazendo prêmio médio de aluguel e liquidez para o ativo.",
      };
    }
    if (prioridade === "agilidade") {
      return {
        principal: "EDGE",
        complementar: "LEED",
        motivo:
          "O EDGE permite certificar eficiência energética, hídrica e de materiais com rapidez e baixo custo de auditoria, ideal para retrofits e escritórios médios.",
      };
    }
    return {
      principal: "AQUA-HQE",
      complementar: "LEED",
      motivo:
        "O AQUA-HQE facilita linhas de crédito verde e incentivos municipais no Brasil com auditoria nas 3 fases da obra e total aderência às normas da ABNT.",
    };
  }
  if (tipologia === "logistico") {
    if (prioridade === "agilidade" || prioridade === "credito") {
      return {
        principal: "EDGE",
        complementar: "LEED",
        motivo:
          "Para galpões logísticos, o EDGE valida rapidamente redução de energia, iluminação zenital, cobertura térmica e água, destravando Green Bonds e descontos fiscais.",
      };
    }
    return {
      principal: "LEED",
      complementar: "EDGE",
      motivo:
        "Fundos logísticos e grandes operadores de e-commerce priorizam galpões LEED para reportar metas globais de descarbonização e garantir baixa vacância.",
    };
  }
  // hospitalidade / clínicas / uso misto
  if (prioridade === "saude") {
    return {
      principal: "WELL",
      complementar: "AQUA-HQE",
      motivo:
        "Em clínicas, hospitais e hotelaria wellness, o WELL coloca qualidade do ar, acústica, água e luz circadiana como diferenciais auditados na experiência do hóspede ou paciente.",
    };
  }
  if (prioridade === "agilidade") {
    return {
      principal: "EDGE",
      complementar: "WELL",
      motivo:
        "Em hotéis e uso misto, o EDGE gera retorno direto na conta de energia e água (maiores custos operacionais da hotelaria) com processo simplificado.",
    };
  }
  return {
    principal: "LEED",
    complementar: "BREEAM",
    motivo:
      "Projetos de uso misto e hospitalidade de grande porte ganham reconhecimento internacional e acesso a capital verde com LEED ou BREEAM.",
  };
}

const REFERENCIAS_GLOBAIS = [
  {
    nome: "One Central Park",
    local: "Sydney, Austrália",
    ano: "2014",
    tipologia: "Residencial & Uso Misto",
    arquiteto: "Ateliers Jean Nouvel + PTW + Patrick Blanc",
    certificacao: "Green Star 5★",
    metricaChave: "42 heliostatos + 320 refletores",
    destaque:
      "Duas torres cobertas por jardins hidropônicos verticais desenhados por Patrick Blanc e um sistema pioneiro de heliostatos no cantilever que devolve luz solar direta às áreas sombreadas.",
    caracteristicas: [
      "42 heliostatos motorizados no topo da torre menor redirecionam a luz solar para 320 refletores Fresnel sob o balanço (cantilever) da torre mais alta",
      "Fachada hidropônica viva com cerca de 35 mil a 38 mil plantas de 350 espécies diferentes adaptadas à orientação solar e ao vento de cada pavimento",
      "Central própria de trigeração (energia, aquecimento e resfriamento) e estação interna de reciclagem de águas negras para irrigação e bacias sanitárias",
      "Eleito Melhor Edifício Alto do Mundo pelo CTBUH em 2014, com 5 estrelas no sistema australiano Green Star",
    ],
    imagem: "/images/wellness/ocp-1.webp",
    imagens: [
      {
        url: "/images/wellness/ocp-1.webp",
        legenda: "Vista geral das torres e do cantilever com refletores solares",
      },
      {
        url: "/images/wellness/ocp-2.webp",
        legenda: "Detalhe da fachada biofílica e integração com iluminação natural",
      },
      {
        url: "/images/wellness/ocp-3.webp",
        legenda: "Inserção urbana e microclima no contexto de Sydney",
      },
    ],
    seloRelacionado: "WELL",
  },
  {
    nome: "The Edge",
    local: "Amsterdã, Países Baixos",
    ano: "2014",
    tipologia: "Corporativo High-Tech (40.000 m²)",
    arquiteto: "PLP Architecture",
    certificacao: "BREEAM-NL Outstanding (98,36%)",
    metricaChave: "≈28.000 sensores IoT",
    destaque:
      "Referência mundial em edifícios inteligentes e energia positiva: um átrio orientado ao norte para luz difusa constante, combinado a 28 mil sensores que ajustam luz e clima por ocupante.",
    caracteristicas: [
      "Cerca de 28 mil sensores integrados (iluminação LED Power-over-Ethernet da Philips) monitoram presença, luz, temperatura e umidade em tempo real",
      "Balanço energético positivo: fachada sul e cobertura com painéis fotovoltaicos aliados a 4.100 m² adicionais em telhados vizinhos conveniados",
      "Sistema de armazenamento térmico em aquífero (ATES) a 130 metros de profundidade bombeia água aquecida ou resfriada conforme a estação do ano",
      "Alcançou 98,36% no BREEAM-NL New Construction e consome cerca de 70% menos eletricidade que um edifício corporativo convencional de mesmo porte",
    ],
    imagem: "/images/wellness/the-edge-1.webp",
    imagens: [
      {
        url: "/images/wellness/the-edge-1.webp",
        legenda: "Átrio envidraçado voltado ao Norte para iluminação natural sem ofuscamento",
      },
      {
        url: "/images/wellness/the-edge-2.webp",
        legenda: "Espaços internos colaborativos com sensores de luz e clima por ocupante",
      },
      {
        url: "/images/wellness/the-edge-3.webp",
        legenda: "Envoltória de vidro de alto desempenho e captação solar",
      },
    ],
    seloRelacionado: "BREEAM",
  },
  {
    nome: "Bosco Verticale",
    local: "Milão, Itália",
    ano: "2014",
    tipologia: "Residencial Biofílico (Torres de 111m e 76m)",
    arquiteto: "Boeri Studio (Stefano Boeri)",
    certificacao: "LEED Gold + Int'l Highrise Award",
    metricaChave: "≈20.000 m² de floresta equivalente",
    destaque:
      "Duas torres residenciais em Porta Nuova que concentram na envoltória o equivalente a 2 hectares de floresta, regulando o microclima interno e a ilha de calor urbana.",
    caracteristicas: [
      "Reúne cerca de 800 árvores (de 3 a 9 metros), 4.500 arbustos e 15 mil plantas perenes testadas em túnel de vento antes da instalação nas sacadas em balanço",
      "A cortina vegetal filtra poeira fina urbana, absorve cerca de 19 a 30 toneladas de CO₂/ano e produz cerca de 19 toneladas de oxigênio por ano",
      "No verão, o sombreamento vivo e a evapotranspiração reduzem a temperatura da fachada e do ar interno em até 2,5°C a 3°C, cortando picos de ar-condicionado",
      "Certificado LEED Gold e vencedor do International Highrise Award (2014) e do CTBUH Best Tall Building Worldwide (2015)",
    ],
    imagem: "/images/wellness/bosco-1.webp",
    imagens: [
      {
        url: "/images/wellness/bosco-1.webp",
        legenda: "Sacadas desencontradas de 3,3 m para permitir o crescimento das copas",
      },
      {
        url: "/images/wellness/bosco-2.webp",
        legenda: "Vista das torres de 111m e 76m no bairro Porta Nuova, Milão",
      },
      {
        url: "/images/wellness/bosco-3.webp",
        legenda: "Detalhe da densidade arbórea e proteção solar passiva nas janelas",
      },
    ],
    seloRelacionado: "LEED",
  },
  {
    nome: "PARKROYAL Collection Pickering",
    local: "Singapura",
    ano: "2013",
    tipologia: "Hotelaria & Arquitetura Bioclimática",
    arquiteto: "WOHA Architects",
    certificacao: "BCA Green Mark Platinum",
    metricaChave: "215% de reposição verde do lote",
    destaque:
      "Um 'hotel-em-um-jardim' onde terraços em curvas orgânicas inspiradas em arrozais somam 15 mil m² de vegetação — mais que o dobro da área do próprio terreno.",
    caracteristicas: [
      "15.000 m² de skygardens em balanço a cada quatro andares, cascatas, espelhos d'água e paredes verdes que absorvem calor e sombreiam os quartos",
      "Corredores externos abertos e ventilados naturalmente reduzem drasticamente a área que exige ar-condicionado contínuo no clima equatorial de Singapura",
      "Irrigação por gravidade abastecida por captação pluvial no topo e 262 painéis fotovoltaicos que alimentam 100% da iluminação paisagística",
      "Certificado BCA Green Mark Platinum (nota máxima de Singapura) e vencedor do CTBUH Urban Habitat Award",
    ],
    imagem: "/images/wellness/parkroyal-1.webp",
    imagens: [
      {
        url: "/images/wellness/parkroyal-1.webp",
        legenda: "Terraços curvos em camadas topográficas sombreados por vegetação tropical",
      },
      {
        url: "/images/wellness/parkroyal-2.webp",
        legenda: "Integração de arquitetura biofílica e espelhos d'água em Singapura",
      },
      {
        url: "/images/wellness/parkroyal-3.webp",
        legenda: "Ambiência de hospitalidade com sombreamento natural e brisas tropicais",
      },
    ],
    seloRelacionado: "LEED",
  },
  {
    nome: "The Spheres (Amazon HQ)",
    local: "Seattle, EUA",
    ano: "2018",
    tipologia: "Espaço de Trabalho Biofílico",
    arquiteto: "NBBJ",
    certificacao: "LEED Platinum (Complexo) & Design Biofílico",
    metricaChave: "40.000 plantas de mais de 30 países",
    destaque:
      "Três domos geodésicos pentakis dodecaedros concebidos para substituir salas de reunião fechadas por trilhas, pontes suspensas e paredes vivas em clima de floresta nublada.",
    caracteristicas: [
      "Abriga cerca de 40 mil plantas originárias de florestas nubladas de altitude (montane cloud forests) de mais de 30 países",
      "Clima diurno controlado em 22°C e 60% de umidade relativa (e 13°C com 85% de umidade à noite) para saúde simultânea de pessoas e plantas",
      "Parede viva ('The Canyon') de quatro andares com 25 mil plantas em tecido fibroso irrigado por gravidade e climatizado com calor residual de um data center vizinho",
      "Vidro laminado de baixa emissividade (Low-E) com película interlayer que bloqueia o infravermelho (calor) mantendo os comprimentos de onda exigidos pela fotossíntese",
    ],
    imagem: "/images/wellness/amazon-1.webp",
    imagens: [
      {
        url: "/images/wellness/amazon-1.webp",
        legenda: "As três esferas geodésicas de aço e vidro Low-E no centro de Seattle",
      },
      {
        url: "/images/wellness/amazon-2.webp",
        legenda: "Microclima interno de floresta nublada com 40 mil plantas",
      },
      {
        url: "/images/wellness/amazon-3.webp",
        legenda: "Paredes vivas verticais que regulam umidade e qualidade acústica",
      },
    ],
    seloRelacionado: "WELL",
  },
  {
    nome: "CapitaSpring",
    local: "Singapura",
    ano: "2021",
    tipologia: "Torre Corporativa & Uso Misto (280 m)",
    arquiteto: "BIG (Bjarke Ingels Group) + Carlo Ratti Associati",
    certificacao: "BCA Green Mark Platinum + Universal Design GoldPLUS",
    metricaChave: "80.000 plantas · 140% área verde",
    destaque:
      "Arranha-céu de 51 andares onde a fachada de alumínio se abre no meio da torre para revelar um oásis público espiralado de quatro pavimentos e a fazenda urbana mais alta de Singapura.",
    caracteristicas: [
      "'Green Oasis' entre os andares 17 e 20: um parque vertical aberto de 35 metros de altura com trilha botânica espiral que imita a hierarquia de luz da floresta tropical",
      "Mais de 80 mil plantas distribuídas em 8.300 m² de paisagismo (140% da área do lote); no Green Oasis, mais de 63% das espécies são nativas, para atrair biodiversidade local",
      "Sky Garden no 51º andar (a 280 metros de altura) abriga uma fazenda urbana com 150 variedades de frutas, verduras e ervas que abastecem os restaurantes do prédio",
      "Certificado BCA Green Mark Platinum, com sensores IoT em toda a torre, reaproveitamento de água de condensação do ar-condicionado e ciclovia integrada com 165 vagas",
    ],
    imagem: "/images/wellness/capitaspring-1.webp",
    imagens: [
      {
        url: "/images/wellness/capitaspring-1.webp",
        legenda: "A fachada se abre como cortinas para revelar o Green Oasis no meio da torre",
      },
      {
        url: "/images/wellness/capitaspring-2.webp",
        legenda: "Torre de 280m de altura no distrito financeiro de Raffles Place, Singapura",
      },
      {
        url: "/images/wellness/capitaspring-3.webp",
        legenda: "Horta urbana e jardim produtivo no topo do edifício",
      },
    ],
    seloRelacionado: "LEED",
  },
] as const;

export type CategoriaSeloFiltro = "todos" | "saude" | "brasil" | "acessivel";

const FILTROS_OBJETIVO: {
  id: CategoriaSeloFiltro;
  titulo: string;
  subtitulo: string;
}[] = [
  {
    id: "todos",
    titulo: "Visão Completa (6 Selos)",
    subtitulo: "Compare padrões globais e nacionais",
  },
  {
    id: "saude",
    titulo: "Saúde & Produtividade",
    subtitulo: "Foco em pessoas, ar, luz e conforto",
  },
  {
    id: "brasil",
    titulo: "Foco Brasil & Crédito",
    subtitulo: "Normas locais (NBR) e juros menores",
  },
  {
    id: "acessivel",
    titulo: "Rápido & Custo Acessível",
    subtitulo: "ROI direto em água, energia e IPTU",
  },
];

const CERTIFICACOES = [
  {
    sigla: "LEED",
    nome: "Leadership in Energy and Environmental Design",
    origem: "EUA · USGBC / GBCI (v4.1 e v5)",
    foco: "Eficiência energética, água, materiais e ambiente interno",
    porQueEscolher:
      "Padrão global exigido por multinacionais e fundos imobiliários (FIIs) para comprovar eficiência operacional e liquidez de ativos comerciais ou logísticos.",
    ganhoPrincipal:
      "Aluguel cerca de 4% maior em escritórios dos EUA (CBRE, 2022) e menos salas vazias em São Paulo (JLL, 2024).",
    regraFactual:
      "Até 110 pontos. Energia vale 33 nas duas versões; Qualidade Interna vale 16 no v4.1 e 13 no v5 (novas construções).",
    perfilIdeal: "Corporativo Triple-A, Galpões Logísticos e Fundos Globais",
    complexidade: "Auditoria GBCI",
    auditoriaCampo: "Revisão documental GBCI + Comissionamento obrigatório de sistemas",
    categoriasFiltro: ["todos", "saude"] as CategoriaSeloFiltro[],
    descricao:
      "O sistema mais adotado globalmente. Avalia 8 categorias (com maior peso em Energia e Atmosfera) numa escala de 40 a 110 pontos, de Certified a Platinum.",
    destaqueRotulo: "Prêmio de aluguel",
    destaqueValor: "cerca de +4% (EUA)",
    cor: "#15803D",
  },
  {
    sigla: "WELL",
    nome: "WELL Building Standard (v2)",
    origem: "EUA · IWBI",
    foco: "100% voltado à saúde biológica, conforto e bem-estar humano",
    porQueEscolher:
      "Ideal quando o foco principal são as pessoas: atrair talentos, reduzir absenteísmo e comprovar qualidade do ar, água, luz circadiana e acústica.",
    ganhoPrincipal:
      "Aluguel 4,4% a 7,7% maior em prédios com selo de saúde nos EUA (MIT, 2020) e metas de saúde do ESG.",
    regraFactual:
      "Avalia 10 conceitos de saúde humana (Ar, Água, Luz, Som, Mente, etc.) até 100 pontos + 10 de inovação.",
    perfilIdeal: "Sedes Corporativas, Escritórios, Clínicas e Educação",
    complexidade: "Ensaios in loco",
    auditoriaCampo: "Verificação presencial obrigatória com medições laboratoriais em campo",
    categoriasFiltro: ["todos", "saude"] as CategoriaSeloFiltro[],
    descricao:
      "Foco exclusivo em quem ocupa o espaço: 10 conceitos de saúde física e mental verificados com medições reais de ar, água, luz e acústica no prédio pronto.",
    destaqueRotulo: "Prêmio de aluguel",
    destaqueValor: "+4,4% a 7,7% (EUA)",
    cor: "#6D28D9",
  },
  {
    sigla: "BREEAM",
    nome: "Building Research Establishment Environmental Assessment Method",
    origem: "Reino Unido · BRE (1990)",
    foco: "Ciclo de vida completo, carbono, ecologia do terreno e gestão",
    porQueEscolher:
      "Recomendado para ativos com investidores europeus ou grandes complexos que exigem rigor científico em carbono, biodiversidade do lote e cadeia de materiais.",
    ganhoPrincipal:
      "Aluguel 3,7% a 12,3% maior em escritórios do centro de Londres (Knight Frank, 2021).",
    regraFactual:
      "Pondera 9 categorias ambientais + inovação em nota percentual (energia e saúde estão entre as de maior peso).",
    perfilIdeal: "Portfólios Europeus/Globais, Varejo e Grandes Complexos",
    complexidade: "Assessor Licenciado",
    auditoriaCampo: "Auditoria documental e presencial por BREEAM Assessor licenciado",
    categoriasFiltro: ["todos"] as CategoriaSeloFiltro[],
    descricao:
      "O selo mais antigo do mundo (1990). Pondera 9 categorias ambientais mais inovação, exigindo nota percentual auditada de Pass (≥30%) até Outstanding (≥85%).",
    destaqueRotulo: "Prêmio de aluguel",
    destaqueValor: "+3,7% a 12,3% (Londres)",
    cor: "#4338CA",
  },
  {
    sigla: "EDGE",
    nome: "Excellence in Design for Greater Efficiencies",
    origem: "Global · IFC / Banco Mundial",
    foco: "Economia física direta em 3 eixos: Energia, Água e Materiais",
    porQueEscolher:
      "A rota internacional mais rápida e financeiramente acessível para incorporadoras certificarem eficiência real de recursos sem burocracia excessiva.",
    ganhoPrincipal:
      "Elegibilidade a desconto de IPTU Verde municipal, acesso a Green Bonds e projeto com pelo menos 20% menos consumo de água e energia.",
    regraFactual:
      "Exige redução mínima comprovada de 20% em Energia, 20% em Água e 20% em Energia Incorporada nos Materiais (não avalia saúde/ar).",
    perfilIdeal: "Incorporação Residencial, Hotelaria e Galpões em Mercados Emergentes",
    complexidade: "Ágil · EDGE App",
    auditoriaCampo: "Simulação no software oficial EDGE App + Auditoria de projeto e obra",
    categoriasFiltro: ["todos", "acessivel", "brasil"] as CategoriaSeloFiltro[],
    descricao:
      "Criado pelo braço do Banco Mundial (IFC): foca 100% em comprovar redução mínima de 20% em energia operacional, água e materiais frente ao padrão local.",
    destaqueRotulo: "Incentivo fiscal",
    destaqueValor: "IPTU Verde + Economia",
    cor: "#B45309",
  },
  {
    sigla: "Selo Casa Azul",
    nome: "Selo Casa Azul + CAIXA",
    origem: "Brasil · Caixa Econômica Federal",
    foco: "Habitação sustentável, conforto NBR 15575 e critérios ASG no Brasil",
    porQueEscolher:
      "Escolha natural para construtoras e incorporadoras residenciais que financiam a produção da obra ou a venda das unidades junto à CAIXA.",
    ganhoPrincipal:
      "Juros de 0,25% a 1% menores em financiamentos pelo SBPE, conforme o nível do selo.",
    regraFactual:
      "Avalia cerca de 50 critérios em 6 categorias (Qualidade Urbana, Energia e Conforto, Água, Produção Sustentável, Desenvolvimento Social e Inovação).",
    perfilIdeal: "Incorporadoras Residenciais com Financiamento CAIXA (SBPE/SFI)",
    complexidade: "Engenharia CAIXA",
    auditoriaCampo: "Análise técnica de projeto + Vistorias nas medições de obra pela CAIXA",
    categoriasFiltro: ["todos", "brasil", "acessivel"] as CategoriaSeloFiltro[],
    descricao:
      "Instrumento ASG da CAIXA com cerca de 50 critérios em 6 categorias, conectando desempenho térmico, água e impacto social a juros menores no Brasil.",
    destaqueRotulo: "Custo de financiamento",
    destaqueValor: "−0,25% a 1% nos juros",
    cor: "#1D4ED8",
  },
  {
    sigla: "AQUA-HQE",
    nome: "Alta Qualidade Ambiental (Fundação Vanzolini)",
    origem: "França/Brasil · Vanzolini & Poli-USP",
    foco: "Gestão ambiental e conforto adaptados às normas brasileiras (NBR)",
    porQueEscolher:
      "Ideal para quem busca o rigor de uma certificação internacional (HQE francês), mas 100% tropicalizada pela USP para as normas e o clima do Brasil.",
    ganhoPrincipal:
      "Forte reconhecimento no mercado nacional (mais de 1.000 edifícios), pontuação em leis de IPTU Verde e controle rigoroso da obra.",
    regraFactual:
      "Residenciais, versão 2024: gestão do projeto e 20 temas, em 3 compromissos (qualidade de vida, meio ambiente e desempenho econômico).",
    perfilIdeal: "Construtoras Brasileiras, Edifícios Públicos, Comerciais e Residenciais",
    complexidade: "3 Auditorias Presenciais",
    auditoriaCampo: "Auditorias presenciais independentes nas fases de Pré-projeto, Projeto e Obra",
    categoriasFiltro: ["todos", "brasil", "saude"] as CategoriaSeloFiltro[],
    descricao:
      "Desenvolvido a partir do francês HQE e adaptado pela Poli-USP às normas brasileiras (NBR 15575 e NBR 15220). Acompanha o projeto do início à obra pronta.",
    destaqueRotulo: "Adoção no Brasil",
    destaqueValor: "+1.000 edifícios",
    cor: "#047857",
  },
] as const;

/** Estudos de onde saem os números de aluguel, valor e juros (consultados em 29/12/2026). */
const FONTES_VALORIZACAO: Record<string, { rotulo: string; url: string }[]> = {
  LEED: [
    { rotulo: "CBRE, 2022", url: "https://www.cbre.com/insights/viewpoints/green-is-good-the-endurance-of-the-rent-premium-in-leed-certified-us-office-buildings" },
    { rotulo: "JLL São Paulo, 2025", url: "https://www.jll.com/en-us/insights/edificios-verdes-certificados-atraem-mais-ocupantes-em-sao-paulo" },
  ],
  WELL: [{ rotulo: "MIT, 2020", url: "https://realestateinnovationlab.mit.edu/research_article/the-financial-impact-of-healthy-buildings" }],
  BREEAM: [
    { rotulo: "Knight Frank, 2021", url: "https://knightfrank.com/skireport/2021-09-02-the-sustainability-series" },
    { rotulo: "JLL, 2023", url: "https://www.jll.com/en-uk/newsroom/environmentally-sustainable-real-estate-attracts-higher-prices" },
  ],
  "Selo Casa Azul": [{ rotulo: "Sienge, 2026", url: "https://sienge.com.br/blog/selo-azul-da-caixa/" }],
  "AQUA-HQE": [{ rotulo: "Fundação Vanzolini, 2025", url: "https://vanzolini.org.br/wp-content/programas/RLT_de_Atividades_FCAV_2025__.pdf" }],
};

const DETALHES_CERTIFICACAO: Record<
  string,
  {
    comoFunciona: string;
    criterios: string[];
    niveis: string[];
    valorizacao: string;
    impacto: string;
    olharInvestidor: string;
    fonte?: string;
  }
> = {
  LEED: {
    comoFunciona:
      "Há duas versões em uso: o v5, mais recente, e o v4/v4.1, que aceita novos registros comerciais até 30/06/2027. Nas duas, o projeto precisa cumprir pré-requisitos eliminatórios e soma pontos em 8 categorias (Localização e Transporte, Terrenos Sustentáveis, Eficiência Hídrica, Energia e Atmosfera, Materiais e Recursos, Qualidade Ambiental Interna, Inovação e Prioridade Regional), até o teto de 110 pontos.",
    criterios: [
      "Energia e Atmosfera (maior peso da certificação — até 33 pontos)",
      "Eficiência Hídrica interna e externa",
      "Materiais, Análise de Ciclo de Vida (ACV) e Resíduos",
      "Qualidade Ambiental Interna (renovação de ar, luz natural e conforto térmico)",
    ],
    niveis: [
      "Certified · 40 a 49 pontos",
      "Silver · 50 a 59 pontos",
      "Gold · 60 a 79 pontos",
      "Platinum · 80 a 110 pontos",
    ],
    valorizacao:
      "Nos EUA, a CBRE comparou cerca de 20 mil escritórios e encontrou aluguel perto de 4% maior nos prédios LEED, já descontados idade, tamanho e localização (2022). Em São Paulo, a JLL registrou em 2024 vacância de 18% nos prédios certificados e de 31% nos demais.",
    impacto:
      "Exige comissionamento fundamental dos sistemas de energia e água, garantindo que o edifício opere na prática conforme simulado em projeto.",
    olharInvestidor:
      "Padrão global de liquidez para fundos imobiliários (FIIs) e investidores institucionais estrangeiros na leitura de risco operacional e descarbonização.",
    fonte: "https://www.usgbc.org/leed/",
  },
  WELL: {
    comoFunciona:
      "Enquanto o LEED foca no edifício, o WELL v2 foca na biologia humana dentro dele. Avalia 10 conceitos com pré-condições obrigatórias e otimizações pontuadas (até 100 pontos + 10 de inovação). Diferente de outros selos, exige verificação presencial com instrumentos calibrados (Performance Verification) após a ocupação.",
    criterios: [
      "Ar e Água (medição laboratorial in loco de VOCs, PM2.5, PM10, CO₂ e qualidade potável)",
      "Luz e Conforto Térmico (iluminação circadiana equivalente em melanopsina e zoneamento térmico)",
      "Som e Materiais (tempo de reverberação, isolamento acústico e restrição de compostos tóxicos)",
      "Nutrição, Movimento, Mente e Comunidade (acesso à natureza/biofilia, ergonomia e saúde mental)",
    ],
    niveis: [
      "WELL Bronze · 40 a 49 pontos",
      "WELL Silver · 50 a 59 pontos",
      "WELL Gold · 60 a 79 pontos",
      "WELL Platinum · 80 a 110 pontos",
    ],
    valorizacao:
      "O MIT Real Estate Innovation Lab (2020) encontrou aluguel de 4,4% a 7,7% maior em prédios com selo WELL ou Fitwel, em dez cidades dos EUA. Não há estudo equivalente conhecido por nós para o Brasil.",
    impacto:
      "Coloca a saúde física e cognitiva do ocupante como métrica de engenharia, reduzindo o turnover corporativo e elevando a permanência contratual.",
    olharInvestidor:
      "Principal diferencial competitivo para atrair sedes de tecnologia, bancos e escritórios jurídicos que disputam talentos e reportam metas de S (Social) no ESG.",
    fonte:
      "https://support.wellcertified.com/hc/en-us/articles/25650185551383-WELL-Certification-overview",
  },
  BREEAM: {
    comoFunciona:
      "Criado em 1990 pelo BRE no Reino Unido, avalia 9 categorias ambientais ponderadas (Gestão, Saúde e Bem-Estar, Energia, Transporte, Água, Materiais, Resíduos, Uso do Solo/Ecologia e Poluição) mais Inovação. Um BREEAM Assessor licenciado audita as evidências de projeto e obra para emitir a nota percentual final.",
    criterios: [
      "Energia e emissões de carbono ao longo do ciclo de vida",
      "Saúde, bem-estar visual, qualidade do ar interno e conforto acústico",
      "Ecologia do terreno, biodiversidade líquida positiva e controle de poluição",
      "Materiais responsáveis, durabilidade e gestão de canteiro de obras",
    ],
    niveis: [
      "Pass · ≥ 30%",
      "Good · ≥ 45%",
      "Very Good · ≥ 55%",
      "Excellent · ≥ 70%",
      "Outstanding · ≥ 85%",
    ],
    valorizacao:
      "No centro de Londres, a Knight Frank (2021) encontrou aluguel de 3,7% a 12,3% maior em escritórios com nota Very Good a Outstanding. A JLL (2023) encontrou preço de venda 20,6% maior em escritórios com BREEAM, em 592 negócios de 2017 a 2021. São números de Londres, não do Brasil.",
    impacto:
      "Forte rigor em análise de ciclo de vida, resiliência climática e biodiversidade do lote, blindando o imóvel contra futuras exigências regulatórias de carbono.",
    olharInvestidor:
      "Certificação preferida por fundos de pensão europeus e portfólios globais que exigem rastreabilidade estrita da cadeia de suprimentos e governança de obra.",
    fonte: "https://breeam.com/standards/new-construction",
  },
  EDGE: {
    comoFunciona:
      "Desenvolvido pela IFC (Banco Mundial) para democratizar a certificação em mercados emergentes. A equipe modela a geometria, orientação e sistemas no software gratuito EDGE App, comparando o projeto a um edifício base local. Para certificar, é obrigatório atingir pelo menos 20% de redução simultânea nos três eixos.",
    criterios: [
      "Eficiência Energética (mínimo 20% de redução via relação janela-parede, pintura refletiva, brises, isolamento e HVAC)",
      "Eficiência Hídrica (mínimo 20% de redução via metais econômicos, reúso e paisagismo nativo)",
      "Energia Incorporada nos Materiais (mínimo 20% de redução no carbono/energia de lajes, blocos, vidros e isolantes)",
    ],
    niveis: [
      "EDGE Certified · ≥ 20% em Energia, Água e Materiais",
      "EDGE Advanced · ≥ 40% em Energia (+ 20% em Água e Materiais)",
      "EDGE Zero Carbon · Advanced + 100% renovável ou compensação de carbono em operação",
    ],
    valorizacao:
      "Destrava descontos de IPTU Verde em diversos municípios brasileiros (como Salvador, São Paulo, Curitiba, Belo Horizonte e Guarulhos, conforme legislação municipal vigente) e habilita emissão de Green Bonds e financiamentos com taxas reduzidas junto a bancos de fomento.",
    impacto:
      "Foca 100% em escolhas físicas de arquitetura passiva e sistemas eficientes com o menor custo de consultoria e auditoria do mercado internacional.",
    olharInvestidor:
      "Melhor relação custo-benefício para incorporadoras residenciais, habitação de interesse social, hotéis e galpões logísticos comprovarem eficiência real ao comprador final.",
    fonte: "https://edgebuildings.com/certify/certification/",
  },
  "Selo Casa Azul": {
    comoFunciona:
      "Classificação socioambiental oficial da CAIXA para empreendimentos habitacionais. A metodologia atual avalia cerca de 50 critérios em 6 categorias: Qualidade Urbana e Bem-Estar, Eficiência Energética e Conforto Ambiental, Gestão Eficiente da Água, Produção Sustentável, Desenvolvimento Social e Inovação.",
    criterios: [
      "Eficiência Energética e Conforto Ambiental (desempenho térmico e lumínico conforme NBR 15220 e NBR 15575, ventilação cruzada e sombreamento)",
      "Energia e Gestão Eficiente da Água (aquecimento solar, geração fotovoltaica, medição individualizada e aproveitamento pluvial)",
      "Produção Sustentável (gestão de resíduos de obra, fôrmas reutilizáveis e madeira rastreada)",
      "Qualidade Urbana e Desenvolvimento Social (integração com entorno, áreas de convívio e educação ambiental de moradores e trabalhadores)",
    ],
    niveis: [
      "Cristal · ≥ 50 pontos",
      "Topázio · ≥ 60 pontos",
      "Safira · ≥ 80 pontos",
      "Diamante · ≥ 100 pontos (+ mais critérios obrigatórios e inovação)",
    ],
    valorizacao:
      "Gera benefício financeiro imediato na planilha de viabilidade da incorporadora: juros de 0,25% a 1% menores nos financiamentos pelo SBPE, conforme o nível do selo. Não conseguimos abrir a página da CAIXA: os níveis vêm do guia de 2020 e de um resumo do Sienge. Confirme a condição vigente com a CAIXA.",
    impacto:
      "Auditoria realizada pela própria engenharia da CAIXA durante as medições de obra, garantindo que os itens sustentáveis não sejam cortados no meio da execução.",
    olharInvestidor:
      "Instrumento indispensável para construtoras habitacionais no Brasil reduzirem custo de capital (funding) e cumprirem exigências crescentes para grandes financiamentos via SFI/SBPE.",
    fonte:
      "https://www.caixa.gov.br/sustentabilidade/negocios-sustentaveis/selo-casa-azul-caixa/Paginas/default.aspx",
  },
  "AQUA-HQE": {
    comoFunciona:
      "Adaptado do processo francês Démarche HQE pela Fundação Vanzolini e professores da Poli-USP, respeitando integralmente o clima e a normalização brasileira (NBR 15575 e NBR 15220). Divide-se em dois instrumentos auditados presencialmente em 3 fases (Pré-projeto, Projeto e Execução): a gestão do empreendimento e o desempenho do edifício. Desde outubro de 2026, novos processos residenciais seguem só a versão 2024.",
    criterios: [
      "Qualidade de vida, 10 temas (ar interno, água, conforto higrotérmico, acústico e visual, segurança, espaços e transporte)",
      "Respeito ao meio ambiente, 8 temas (energia, água, resíduos, materiais, canteiro, mudanças climáticas, uso da terra e biodiversidade)",
      "Desempenho econômico, 2 temas (serviço e manutenção, consumo e produção responsáveis)",
      "Gestão e governança do empreendimento, auditadas em cada fase",
    ],
    niveis: [
      "Residencial novo (versão 2024), de 0 a 4 estrelas em cada um dos 3 compromissos:",
      "HQE Très Performant · 6 estrelas, o mínimo para certificar",
      "HQE Excellent · 7 a 9 estrelas",
      "HQE Exceptionnel · 10 a 12 estrelas",
      "Edifícios não residenciais seguem outro referencial: confirme com a Fundação Vanzolini",
    ],
    valorizacao:
      "A Fundação Vanzolini informa mais de 1.000 edifícios certificados, com atuação em 24 estados (relatório de 2025). O selo pode ajudar no acesso a crédito verde e a descontos de IPTU, conforme o banco e a cidade.",
    impacto:
      "Exige que o empreendedor defina o perfil ambiental desejado ainda na concepção e comprove a entrega em três auditorias independentes até o término da obra.",
    olharInvestidor:
      "Tradução mais fiel de um selo internacional de primeira linha para a cultura construtiva, climática e regulatória do Brasil.",
    fonte: "https://vanzolini.org.br/organizacoes/certificacoes/aqua-hqe/",
  },
};

const seloAnchorId = (sigla: string) => `selo-${sigla.toLowerCase().replace(/\s+/g, "-")}`;

function CertificacaoIllustration({ sigla, color }: { sigla: string; color: string }) {
  const variant =
    sigla === "WELL"
      ? "well"
      : sigla === "EDGE"
        ? "edge"
        : sigla === "BREEAM"
          ? "breeam"
          : sigla === "Selo Casa Azul"
            ? "casa"
            : sigla === "AQUA-HQE"
              ? "aqua"
              : "leed";
  return (
    <svg
      viewBox="0 0 340 230"
      className="h-full w-full"
      role="img"
      aria-label={`Ilustração de desempenho ${sigla}`}
    >
      <defs>
        <radialGradient id={`cert-glow-${seloAnchorId(sigla)}`} cx="50%" cy="48%" r="60%">
          <stop stopColor={color} stopOpacity=".28" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="170" cy="115" r="120" fill={`url(#cert-glow-${seloAnchorId(sigla)})`} />
      {variant === "leed" && (
        <>
          <path
            d="M58 184l111-92 115 92H58z"
            fill={color}
            fillOpacity=".14"
            stroke={color}
            strokeWidth="1.5"
          />
          <path
            d="M100 184v-73l69-57 71 57v73M126 184v-48h29v48M191 109h29v31h-29z"
            fill="none"
            stroke={color}
            strokeWidth="2"
          />
          <path
            d="M68 153c24-13 38-35 42-64 21 10 32 30 29 54-18 18-40 21-71 10z"
            fill={color}
            fillOpacity=".42"
          />
        </>
      )}
      {variant === "well" && (
        <>
          <circle
            cx="170"
            cy="112"
            r="53"
            fill={color}
            fillOpacity=".1"
            stroke={color}
            strokeWidth="1.5"
          />
          <circle cx="170" cy="85" r="15" fill={color} fillOpacity=".35" />
          <path
            d="M136 161c2-30 16-47 34-47s32 17 34 47M91 114c19-17 34-20 50-9M249 114c-19-17-34-20-50-9"
            fill="none"
            stroke={color}
            strokeLinecap="round"
            strokeWidth="2"
          />
          <circle cx="86" cy="116" r="5" fill={color} />
          <circle cx="254" cy="116" r="5" fill={color} />
        </>
      )}
      {variant === "breeam" && (
        <>
          <path
            d="M75 180l95-120 95 120H75z"
            fill={color}
            fillOpacity=".11"
            stroke={color}
            strokeWidth="1.5"
          />
          <path
            d="M170 60v120M116 180l54-64 54 64M91 160h158"
            fill="none"
            stroke={color}
            strokeWidth="1.5"
          />
          <circle cx="170" cy="115" r="10" fill={color}>
            <animate attributeName="r" values="8;12;8" dur="2.3s" repeatCount="indefinite" />
          </circle>
        </>
      )}
      {variant === "edge" && (
        <>
          <path
            d="M63 166l107-104 107 104-107 39L63 166z"
            fill={color}
            fillOpacity=".12"
            stroke={color}
            strokeWidth="1.5"
          />
          <path
            d="M63 166l107-48 107 48M170 62v143M116 142l54 24 54-24"
            fill="none"
            stroke={color}
            strokeWidth="1.5"
          />
          <path d="M192 83l39 18-39 19z" fill={color} fillOpacity=".55" />
        </>
      )}
      {variant === "casa" && (
        <>
          <path
            d="M70 178l100-95 100 95v24H70z"
            fill={color}
            fillOpacity=".13"
            stroke={color}
            strokeWidth="1.5"
          />
          <path
            d="M104 178v-58l66-62 66 62v58M145 202v-47h50v47"
            fill="none"
            stroke={color}
            strokeWidth="2"
          />
          <path
            d="M84 130c29-19 52-14 67 8 13 18 33 19 56 2"
            fill="none"
            stroke={color}
            strokeLinecap="round"
            strokeWidth="2"
            strokeDasharray="5 6"
          >
            <animate
              attributeName="stroke-dashoffset"
              from="0"
              to="-30"
              dur="2.5s"
              repeatCount="indefinite"
            />
          </path>
        </>
      )}
      {variant === "aqua" && (
        <>
          <path
            d="M70 172c36-86 87-118 100-118s64 32 100 118c-35 25-70 36-100 36s-65-11-100-36z"
            fill={color}
            fillOpacity=".13"
            stroke={color}
            strokeWidth="1.5"
          />
          <path
            d="M96 164c24-36 48-54 74-54s50 18 74 54M119 181c17-18 34-27 51-27s34 9 51 27"
            fill="none"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="170" cy="88" r="9" fill={color}>
            <animate attributeName="opacity" values="1;.3;1" dur="2s" repeatCount="indefinite" />
          </circle>
        </>
      )}
      <text
        x="170"
        y="214"
        textAnchor="middle"
        fontSize="11"
        fill={color}
        fontFamily="monospace"
        fontWeight="bold"
        letterSpacing="2"
      >
        {sigla.toUpperCase()}
      </text>
    </svg>
  );
}

/* Modal acessível: Esc fecha, foco vai para o botão de fechar e volta ao gatilho. */
function useModalA11y(aberto: boolean, onClose: () => void) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const gatilho = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!aberto) return;
    gatilho.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      gatilho.current?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  return closeRef;
}

type ConteudoInstitucional = "sobre" | "referencias" | "educativo";

function ReferenciasPage() {
  const [refSelecionada, setRefSelecionada] = useState<(typeof REFERENCIAS_GLOBAIS)[number] | null>(
    null,
  );
  const [fotoModalIdx, setFotoModalIdx] = useState(0);
  const [fotoCardMap, setFotoCardMap] = useState<Record<string, number>>({});
  const [certSelecionada, setCertSelecionada] = useState<(typeof CERTIFICACOES)[number] | null>(
    null,
  );
  const [seloDestacado, setSeloDestacado] = useState<string | null>(null);
  const [filtroObjetivo, setFiltroObjetivo] = useState<CategoriaSeloFiltro>("todos");
  const [filtroCaseSelo, setFiltroCaseSelo] = useState("TODOS");
  const [tipologiaGuia, setTipologiaGuia] = useState<TipologiaProjeto>("residencial");
  const [prioridadeGuia, setPrioridadeGuia] = useState<PrioridadeProjeto>("credito");
  const destaqueTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const recomendacao = recomendarSelos(tipologiaGuia, prioridadeGuia);
  const certPrincipal = CERTIFICACOES.find((c) => c.sigla === recomendacao.principal);
  const certComplementar = CERTIFICACOES.find((c) => c.sigla === recomendacao.complementar);

  useEffect(
    () => () => {
      if (destaqueTimeout.current) clearTimeout(destaqueTimeout.current);
    },
    [],
  );

  useEffect(() => {
    setFotoModalIdx(0);
  }, [refSelecionada]);

  function irParaSelo(sigla: string) {
    setRefSelecionada(null);
    setFiltroObjetivo("todos");
    const id = seloAnchorId(sigla);
    setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" });
      setSeloDestacado(sigla);
      if (destaqueTimeout.current) clearTimeout(destaqueTimeout.current);
      destaqueTimeout.current = setTimeout(() => setSeloDestacado(null), 2400);
    }, 150);
  }

  function trocarFotoCard(
    e: React.MouseEvent,
    nomeRef: string,
    totalFotos: number,
    direcao: 1 | -1,
  ) {
    e.stopPropagation();
    setFotoCardMap((prev) => {
      const atual = prev[nomeRef] ?? 0;
      return { ...prev, [nomeRef]: (atual + direcao + totalFotos) % totalFotos };
    });
  }

  const fecharRef = useModalA11y(!!refSelecionada, () => setRefSelecionada(null));
  const fecharCertRef = useModalA11y(!!certSelecionada, () => setCertSelecionada(null));
  const detalhesCertSelecionada = certSelecionada
    ? DETALHES_CERTIFICACAO[certSelecionada.sigla]
    : null;
  const certificacoesFiltradas = CERTIFICACOES.filter((c) =>
    c.categoriasFiltro.includes(filtroObjetivo),
  );
  const referenciasFiltradas =
    filtroCaseSelo === "TODOS"
      ? REFERENCIAS_GLOBAIS
      : REFERENCIAS_GLOBAIS.filter((r) => r.seloRelacionado === filtroCaseSelo);

  return (
    <div className="min-h-screen bg-[#F5F6F2] text-[#18221F] selection:bg-[#255841] selection:text-white">
      <main className="mx-auto max-w-7xl px-4 pt-8 pb-24 sm:px-8">
        {/* ── 1. Cabeçalho Editorial de Caderno (padrão Notícias & Educativo) ── */}
        <header className="border-b-2 border-[#18221F] pb-6">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <h1 className="text-display text-4xl font-medium leading-[1.08] tracking-tight text-[#18221F] sm:text-5xl">
                Certificações de Desempenho
              </h1>
            </div>
            <p className="max-w-md text-sm leading-relaxed text-[#4A5853]">
              LEED, WELL, BREEAM, EDGE, Casa Azul e AQUA-HQE traduzem decisões de engenharia em
              critérios auditáveis — destravando crédito verde e protegendo o valor do ativo.
            </p>
          </div>
        </header>

        {/* Faixa de indicadores financeiros de mercado */}
        <dl className="grid grid-cols-1 gap-5 border-b border-[#DCE2DD] py-6 sm:grid-cols-3 sm:gap-6">
          {[
            {
              valor: "cerca de +4%",
              rotulo: "Aluguel de escritórios com LEED",
              fonte: "CBRE, 2022 · Estados Unidos",
              url: "https://www.cbre.com/insights/viewpoints/green-is-good-the-endurance-of-the-rent-premium-in-leed-certified-us-office-buildings",
            },
            {
              valor: "18% × 31%",
              rotulo: "Salas vazias: prédios com selo × sem selo",
              fonte: "JLL, dados de 2024 · São Paulo",
              url: "https://www.jll.com/en-us/insights/edificios-verdes-certificados-atraem-mais-ocupantes-em-sao-paulo",
            },
            {
              valor: "−0,25% a 1%",
              rotulo: "Juros com o Selo Casa Azul (SBPE)",
              fonte: "Sienge, 2026 · confirme com a CAIXA",
              url: "https://sienge.com.br/blog/selo-azul-da-caixa/",
            },
          ].map((stat, idx) => (
            <div
              key={stat.rotulo}
              className={`flex flex-col ${idx > 0 ? "sm:border-l sm:border-[#DCE2DD] sm:pl-6" : ""}`}
            >
              <dt className="order-2 mt-1 text-sm font-medium text-[#18221F]">{stat.rotulo}</dt>
              <dd className="text-display text-2xl font-medium text-[#255841] sm:text-3xl">
                {stat.valor}
              </dd>
              <dd className="order-last">
              <a
                href={stat.url}
                target="_blank"
                rel="noreferrer"
                className="mt-0.5 inline-block text-xs text-[#55635D] underline decoration-[#C6D3C9] underline-offset-4 hover:text-[#255841] hover:decoration-[#255841]"
              >
                {stat.fonte}
              </a>
              </dd>
            </div>
          ))}
        </dl>

        {/* ── 2. Assistente Rápido em 2 Cliques (em faixa areia editorial #EFECE4) ── */}
        <section className="mt-10 rounded-2xl border border-[#DCE2DD] bg-[#EFECE4] p-5 sm:p-8">
          <div className="mb-6 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
                Qual selo combina com o seu empreendimento?
              </h2>
              <p className="mt-1 text-sm text-[#4A5853]">
                Escolha tipologia e prioridade de negócio para receber uma recomendação imediata.
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
            <div className="space-y-5 lg:col-span-7">
              <div>
                <p className="mb-2.5 text-xs font-semibold text-[#18221F]">
                  1. Tipologia do empreendimento
                </p>
                <div className="flex flex-wrap gap-2">
                  {TIPOLOGIAS_GUIA.map((t) => {
                    const ativo = tipologiaGuia === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTipologiaGuia(t.id)}
                        className={`rounded-full border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer sm:!min-h-0 ${
                          ativo
                            ? "border-[#255841] bg-[#255841] text-white"
                            : "border-[#DCE2DD] bg-white text-[#18221F] hover:border-[#255841]"
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="mb-2.5 text-xs font-semibold text-[#18221F]">
                  2. Principal objetivo de negócio
                </p>
                <div className="flex flex-wrap gap-2">
                  {PRIORIDADES_GUIA.map((p) => {
                    const ativo = prioridadeGuia === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPrioridadeGuia(p.id)}
                        className={`rounded-full border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer sm:!min-h-0 ${
                          ativo
                            ? "border-[#18221F] bg-[#18221F] text-white"
                            : "border-[#DCE2DD] bg-white text-[#18221F] hover:border-[#255841]"
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {certPrincipal && (
              <div className="flex flex-col justify-between rounded-xl border border-[#DCE2DD] bg-white p-5 sm:p-6 lg:col-span-5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#A14A30]">
                      Indicação principal
                    </span>
                    {certComplementar && (
                      <button
                        type="button"
                        onClick={() => setCertSelecionada(certComplementar)}
                        className="text-xs font-medium text-[#55635D] underline decoration-[#C6D3C9] underline-offset-4 transition-colors hover:text-[#255841] hover:decoration-[#255841] cursor-pointer sm:!min-h-0"
                      >
                        Complementar: {certComplementar.sigla}
                      </button>
                    )}
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="text-display text-3xl font-medium tracking-tight text-[#18221F]">
                      {certPrincipal.sigla}
                    </h3>
                    <span className="font-mono text-xs font-medium text-[#255841]">
                      {certPrincipal.destaqueValor}
                    </span>
                  </div>

                  <p className="mt-2.5 text-sm leading-relaxed text-[#55635D]">
                    {recomendacao.motivo}
                  </p>
                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[#EAEDE8] pt-4">
                  <button
                    type="button"
                    onClick={() => setCertSelecionada(certPrincipal)}
                    className="inline-flex items-center justify-center rounded-lg bg-[#255841] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4633] cursor-pointer"
                  >
                    Ver auditoria e níveis
                  </button>
                  <a
                    href={`https://wa.me/${CONTACT_WHATSAPP_NUMBER}?text=${encodeURIComponent(`Olá! Quero saber mais sobre a certificação ${certPrincipal.sigla} para um projeto ${TIPOLOGIAS_GUIA.find((t) => t.id === tipologiaGuia)?.label ?? ""}.`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#18221F] underline decoration-[#C6D3C9] underline-offset-4 transition-colors hover:text-[#255841] hover:decoration-[#255841]"
                  >
                    <WhatsAppIcon className="size-3.5 text-[#1FA855]" />
                    <span>Falar sobre {certPrincipal.sigla}</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* ── 3. Os 6 Selos com Filtro Editorial Limpo ── */}
        <section id="certificacoes" className="mt-14 scroll-mt-24">
          <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[#DCE2DD] pb-4 lg:flex-row lg:items-end">
            <div>
              <h2 className="text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
                Selos auditáveis no mercado brasileiro
              </h2>
              <p className="mt-1 text-sm text-[#55635D]">
                Toque em qualquer certificação para consultar critérios, faixas de pontuação e
                retorno estimado.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {FILTROS_OBJETIVO.map((f) => {
                const ativo = filtroObjetivo === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFiltroObjetivo(f.id)}
                    title={f.subtitulo}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:!min-h-0 ${
                      ativo
                        ? "bg-[#255841] text-white font-semibold"
                        : "bg-[#EFECE4] text-[#4A5853] hover:bg-[#E2DDD2]"
                    }`}
                  >
                    {f.titulo}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {certificacoesFiltradas.map((cert) => {
              const destacado = seloDestacado === cert.sigla;
              return (
                <button
                  key={cert.sigla}
                  id={seloAnchorId(cert.sigla)}
                  type="button"
                  onClick={() => setCertSelecionada(cert)}
                  className={`group relative flex flex-col justify-between overflow-hidden rounded-xl border bg-white p-6 text-left transition-colors scroll-mt-24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#255841] cursor-pointer ${
                    destacado
                      ? "border-[#255841] ring-2 ring-[#255841]/20"
                      : "border-[#DCE2DD] hover:border-[#255841]"
                  }`}
                >
                  <span
                    className="absolute inset-x-0 top-0 h-[3px]"
                    style={{ backgroundColor: cert.cor }}
                  />

                  <div>
                    <div className="flex items-baseline justify-between gap-2 text-xs text-[#55635D]">
                      <span className="truncate">{cert.origem.split("·")[0].trim()}</span>
                      <span className="shrink-0 font-mono text-[11px]">{cert.complexidade}</span>
                    </div>

                    <div className="mt-3">
                      <h3 className="text-display text-3xl font-medium leading-none text-[#18221F] transition-colors group-hover:text-[#255841]">
                        {cert.sigla}
                      </h3>
                      <p className="mt-1.5 text-sm font-medium leading-snug text-[#4A5853]">
                        {cert.nome}
                      </p>
                    </div>

                    <p className="mt-4 border-l-2 border-[#DCE2DD] pl-3 text-sm leading-relaxed text-[#18221F]">
                      {cert.porQueEscolher}
                    </p>

                    <p className="mt-3 text-xs leading-relaxed text-[#55635D]">
                      {cert.regraFactual}
                    </p>
                  </div>

                  <div className="mt-5 flex items-baseline justify-between gap-3 border-t border-[#EAEDE8] pt-3.5 text-xs">
                    <span className="font-mono font-medium text-[#255841]">
                      {cert.destaqueRotulo}: {cert.destaqueValor}
                    </span>
                    <span className="shrink-0 font-semibold text-[#18221F] group-hover:text-[#255841]">
                      Ver auditoria
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* ── 4. Comparativo Direto (Tabela Executiva Única — sem cards duplicados) ── */}
        <section className="mt-16 border-t border-[#DCE2DD] pt-12">
          <div className="mb-6 max-w-2xl">
            <h2 className="text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
              Comparativo direto entre os selos
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#55635D]">
              Visão executiva de foco, modelo de auditoria e principal retorno financeiro. Clique em
              qualquer linha para abrir os níveis de certificação.
            </p>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#DCE2DD] bg-white">
            <table className="tabela-fichas w-full border-collapse sm:min-w-[720px] text-left">
              <thead>
                <tr className="border-b border-[#DCE2DD] bg-[#F5F6F2] text-xs font-semibold text-[#4A5853]">
                  <th className="px-4 py-3.5">Certificação</th>
                  <th className="px-4 py-3.5">Foco principal</th>
                  <th className="px-4 py-3.5">Auditoria</th>
                  <th className="px-4 py-3.5">Destaque financeiro</th>
                  <th className="px-4 py-3.5 text-right">Manual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAEDE8] text-sm">
                {CERTIFICACOES.map((cert) => (
                  <tr
                    key={`tbl-${cert.sigla}`}
                    onClick={() => setCertSelecionada(cert)}
                    className="cursor-pointer transition-colors hover:bg-[#F5F6F2]"
                  >
                    <td className="px-4 py-3.5">
                      <span className="text-display text-base font-medium text-[#18221F]">
                        {cert.sigla}
                      </span>
                      <span className="mt-0.5 block text-xs text-[#55635D]">
                        {cert.origem.split("·")[0].trim()}
                      </span>
                    </td>
                    <td data-rotulo="Foco" className="px-4 py-3.5 text-xs leading-relaxed text-[#18221F] sm:max-w-[260px]">
                      {cert.foco}
                    </td>
                    <td data-rotulo="Auditoria" className="px-4 py-3.5 text-xs text-[#55635D]">{cert.complexidade}</td>
                    <td data-rotulo="Destaque financeiro" className="px-4 py-3.5">
                      <span className="font-mono text-xs font-medium text-[#255841] sm:whitespace-nowrap">
                        {cert.destaqueValor}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-[#255841] sm:text-right">
                      Abrir
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ── 5. Referências Globais Auditadas (Fotos Limpas, Sem Neon) ── */}
        <section id="referencias" className="mt-16 border-t border-[#DCE2DD] pt-12">
          <div className="mb-8 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <h2 className="text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
                Empreendimentos reais que definem o padrão
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#55635D]">
                Edifícios auditados que comprovam a viabilidade técnica e financeira da engenharia
                bioclimática. Navegue pelas imagens ou abra a ficha técnica completa.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {["TODOS", "LEED", "WELL", "BREEAM"].map((selo) => {
                const ativo = filtroCaseSelo === selo;
                return (
                  <button
                    key={selo}
                    type="button"
                    onClick={() => setFiltroCaseSelo(selo)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer sm:!min-h-0 ${
                      ativo
                        ? "bg-[#18221F] text-white font-semibold"
                        : "bg-[#EFECE4] text-[#4A5853] hover:bg-[#E2DDD2]"
                    }`}
                  >
                    {selo === "TODOS" ? "Todos (6)" : selo}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {referenciasFiltradas.map((ref) => {
              const idxAtivo = fotoCardMap[ref.nome] ?? 0;
              const fotoAtual = ref.imagens[idxAtivo] ?? ref.imagens[0];

              return (
                <article
                  key={ref.nome}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-[#DCE2DD] bg-white text-left transition-colors hover:border-[#255841] has-[h3_button:focus-visible]:ring-2 has-[h3_button:focus-visible]:ring-[#255841]"
                >
                  <div>
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#E5EAE6]">
                      <img
                        src={fotoAtual.url}
                        alt={`${ref.nome} — ${fotoAtual.legenda}`}
                        loading="lazy"
                        onError={(e) => {
                          const target = e.currentTarget;
                          if (target.src !== window.location.origin + ref.imagem) {
                            target.src = ref.imagem;
                          }
                        }}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />

                      {ref.imagens.length > 1 && (
                        <div className="absolute inset-x-3 bottom-3 flex items-center justify-between">
                          <span className="rounded-md bg-[#18221F]/75 px-2 py-0.5 font-mono text-[11px] text-white backdrop-blur-xs">
                            {idxAtivo + 1}/{ref.imagens.length}
                          </span>
                          <div className="relative z-10 flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="Foto anterior"
                              onClick={(e) => trocarFotoCard(e, ref.nome, ref.imagens.length, -1)}
                              className="flex size-7 items-center justify-center rounded-full bg-[#18221F]/75 text-xs text-white transition-colors hover:bg-[#255841] cursor-pointer sm:!min-h-0"
                            >
                              ‹
                            </button>
                            <button
                              type="button"
                              aria-label="Próxima foto"
                              onClick={(e) => trocarFotoCard(e, ref.nome, ref.imagens.length, 1)}
                              className="flex size-7 items-center justify-center rounded-full bg-[#18221F]/75 text-xs text-white transition-colors hover:bg-[#255841] cursor-pointer sm:!min-h-0"
                            >
                              ›
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#A14A30]">{ref.certificacao}</span>
                        <span className="text-[#55635D]">
                          {ref.local} ({ref.ano})
                        </span>
                      </div>

                      <h3 className="mt-2 text-display text-xl font-medium leading-snug text-[#18221F] transition-colors group-hover:text-[#255841]">
                        {/* O botão cobre o cartão inteiro; as setas das fotos ficam por cima. */}
                        <button
                          type="button"
                          aria-haspopup="dialog"
                          onClick={() => setRefSelecionada(ref)}
                          className="cursor-pointer text-left outline-none after:absolute after:inset-0 after:content-['']"
                        >
                          {ref.nome}
                        </button>
                      </h3>

                      <p className="mt-1 text-xs text-[#55635D]">
                        {ref.tipologia} — {ref.arquiteto}
                      </p>

                      <p className="mt-3 text-sm leading-relaxed text-[#4A5853]">{ref.destaque}</p>
                    </div>
                  </div>

                  <div className="flex items-baseline justify-between gap-3 border-t border-[#EAEDE8] px-5 py-3.5 text-xs">
                    <span className="font-mono font-medium text-[#255841]">{ref.metricaChave}</span>
                    <span className="shrink-0 font-semibold text-[#18221F] group-hover:text-[#255841]">
                      Abrir ficha
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* ── 6. Fechamento Editorial de Conversão ── */}
        <section className="mt-16 border-t-2 border-[#18221F] pt-10">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <h2 className="text-display text-2xl font-medium leading-tight text-[#18221F] sm:text-3xl">
                Comece sua certificação pela física do terreno — não no fim da obra.
              </h2>
              <p className="mt-3 max-w-[62ch] text-sm leading-relaxed text-[#55635D]">
                Parte dos créditos de conforto, energia e clima depende da posição do prédio, do sol e
                das paredes. O Vector-X mostra isso antes do projeto executivo.
              </p>

              <ul className="mt-5 grid gap-2 text-xs text-[#4A5853] sm:grid-cols-2">
                {[
                  "Zoneamento oficial NBR 15220-3:2024 por cidade",
                  "Simulação solar 3D com sombra real do entorno",
                  "Risco higrotérmico de mofo (ISO 13788)",
                  "Potencial de captação pluvial e brises por fachada",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#255841]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col gap-3 lg:col-span-5 lg:items-end">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to="/wellness-analise-solar"
                  search={{ obraId: undefined, acesso: undefined }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#255841] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1D4633]"
                >
                  <Building2 className="size-4" aria-hidden="true" />
                  <span>Pedir Estudo Solar 3D</span>
                </Link>
                <Link
                  to="/clima"
                  className="inline-flex items-center justify-center rounded-xl border border-[#DCE2DD] bg-white px-4 py-3 text-sm font-semibold text-[#18221F] transition-colors hover:border-[#255841] hover:text-[#255841]"
                >
                  Consultar clima da cidade
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#55635D]">
                <a
                  href={`https://wa.me/${CONTACT_WHATSAPP_NUMBER}?text=${encodeURIComponent("Olá! Vim pela página de Certificações da EcomindsX e gostaria de conversar sobre qual selo faz sentido para o meu projeto.")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#255841] hover:underline underline-offset-4"
                >
                  <WhatsAppIcon className="size-3.5 text-[#1FA855]" />
                  <span>WhatsApp: {CONTACT_WHATSAPP_DISPLAY}</span>
                </a>
                <a
                  href={CONTACT_EMAIL_URL}
                  className="inline-flex items-center gap-1.5 hover:text-[#18221F] hover:underline underline-offset-4"
                >
                  <Mail className="size-3.5" aria-hidden="true" />
                  <span>{CONTACT_EMAIL}</span>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Modal de Referência Global */}
        {refSelecionada && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Detalhes: ${refSelecionada.nome}`}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#18221F]/70 p-4 backdrop-blur-xs"
          >
            <div className="absolute inset-0" onClick={() => setRefSelecionada(null)} />
            <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#DCE2DD] bg-white shadow-2xl">
              <div className="relative aspect-[16/10] overflow-hidden bg-[#18221F]">
                <img
                  src={(refSelecionada.imagens[fotoModalIdx] ?? refSelecionada.imagens[0]).url}
                  alt={refSelecionada.nome}
                  onError={(e) => {
                    const target = e.currentTarget;
                    if (target.src !== window.location.origin + refSelecionada.imagem) {
                      target.src = refSelecionada.imagem;
                    }
                  }}
                  className="h-full w-full object-cover"
                />

                <button
                  ref={fecharRef}
                  type="button"
                  onClick={() => setRefSelecionada(null)}
                  className="absolute top-3.5 right-3.5 rounded-full bg-[#18221F]/80 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-xs transition-colors hover:bg-[#255841] cursor-pointer sm:!min-h-0"
                >
                  Fechar
                </button>

                <div className="absolute inset-x-4 bottom-3 flex items-end justify-between gap-3">
                  <p className="rounded-md bg-[#18221F]/75 px-2.5 py-1 text-xs text-white backdrop-blur-xs">
                    {(refSelecionada.imagens[fotoModalIdx] ?? refSelecionada.imagens[0]).legenda}
                  </p>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Foto anterior"
                      onClick={() =>
                        setFotoModalIdx(
                          (prev) =>
                            (prev - 1 + refSelecionada.imagens.length) %
                            refSelecionada.imagens.length,
                        )
                      }
                      className="flex size-8 items-center justify-center rounded-full bg-[#18221F]/80 text-white transition-colors hover:bg-[#255841] cursor-pointer sm:!min-h-0"
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      aria-label="Próxima foto"
                      onClick={() =>
                        setFotoModalIdx((prev) => (prev + 1) % refSelecionada.imagens.length)
                      }
                      className="flex size-8 items-center justify-center rounded-full bg-[#18221F]/80 text-white transition-colors hover:bg-[#255841] cursor-pointer sm:!min-h-0"
                    >
                      ›
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 border-b border-[#DCE2DD] bg-[#F5F6F2] px-5 py-3">
                {refSelecionada.imagens.map((imgItem, idx) => {
                  const selecionada = idx === fotoModalIdx;
                  return (
                    <button
                      key={imgItem.legenda}
                      type="button"
                      onClick={() => setFotoModalIdx(idx)}
                      className={`h-14 overflow-hidden rounded-lg border transition-all cursor-pointer sm:h-16 ${
                        selecionada
                          ? "border-[#255841] ring-2 ring-[#255841]/30"
                          : "border-[#DCE2DD] opacity-65 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={imgItem.url}
                        alt={imgItem.legenda}
                        onError={(e) => {
                          const target = e.currentTarget;
                          if (target.src !== window.location.origin + refSelecionada.imagem) {
                            target.src = refSelecionada.imagem;
                          }
                        }}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  );
                })}
              </div>

              <div className="space-y-5 p-6 sm:p-8">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-[#A14A30]">
                      {refSelecionada.certificacao}
                    </span>
                    <span className="text-[#55635D]">
                      {refSelecionada.local} ({refSelecionada.ano}) — {refSelecionada.tipologia}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-display text-2xl font-medium text-[#18221F] sm:text-3xl">
                    {refSelecionada.nome}
                  </h2>
                  <p className="mt-1 text-xs text-[#55635D]">{refSelecionada.arquiteto}</p>
                </div>

                <p className="text-sm leading-relaxed text-[#4A5853]">{refSelecionada.destaque}</p>

                <div className="rounded-xl border border-[#DCE2DD] bg-[#F5F6F2] p-5">
                  <p className="text-xs font-semibold text-[#255841]">
                    Soluções de engenharia aplicadas
                  </p>
                  <ul className="mt-3 space-y-2.5">
                    {refSelecionada.caracteristicas.map((c) => (
                      <li
                        key={c}
                        className="flex items-start gap-2.5 text-sm leading-relaxed text-[#18221F]"
                      >
                        <span className="mt-2 size-1.5 shrink-0 rounded-full bg-[#255841]" />
                        {c}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs leading-relaxed text-[#55635D]">
                    Números divulgados pelos projetistas, donos do prédio e entidades do setor. Podem variar um
                    pouco de uma publicação para outra.
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="font-mono text-xs font-semibold text-[#255841]">
                    {refSelecionada.metricaChave}
                  </span>
                  <button
                    type="button"
                    onClick={() => irParaSelo(refSelecionada.seloRelacionado)}
                    className="rounded-lg border border-[#255841]/35 px-3.5 py-2 text-xs font-semibold text-[#255841] transition-colors hover:border-[#255841] hover:bg-[#EFECE4] cursor-pointer"
                  >
                    Destacar selo {refSelecionada.seloRelacionado} na lista
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal de Auditoria da Certificação */}
        {certSelecionada && detalhesCertSelecionada && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Certificação ${certSelecionada.sigla}`}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#18221F]/70 p-4 backdrop-blur-xs"
          >
            <div className="absolute inset-0" onClick={() => setCertSelecionada(null)} />
            <article className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#DCE2DD] bg-white shadow-2xl">
              <button
                ref={fecharCertRef}
                type="button"
                onClick={() => setCertSelecionada(null)}
                className="absolute top-4 right-4 z-10 rounded-full border border-[#DCE2DD] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#55635D] transition-colors hover:border-[#255841] hover:text-[#18221F] cursor-pointer sm:!min-h-0"
              >
                Fechar
              </button>

              <div className="grid grid-cols-1 border-b border-[#DCE2DD] lg:grid-cols-[0.85fr_1.15fr]">
                <div className="flex min-h-[240px] flex-col justify-between bg-[#F5F6F2] p-6 sm:p-8">
                  <div className="h-full min-h-[180px]">
                    <CertificacaoIllustration
                      sigla={certSelecionada.sigla}
                      color={certSelecionada.cor}
                    />
                  </div>
                  <div className="mt-4 rounded-xl border border-[#DCE2DD] bg-white p-3.5">
                    <span className="block text-xs font-medium text-[#55635D]">Perfil ideal</span>
                    <p className="mt-0.5 text-xs font-semibold text-[#18221F]">
                      {certSelecionada.perfilIdeal}
                    </p>
                  </div>
                </div>

                <div className="p-6 sm:p-8">
                  <span className="text-xs font-semibold text-[#A14A30]">
                    Certificação de desempenho
                  </span>
                  <h2 className="mt-1.5 text-display text-4xl font-medium tracking-tight text-[#18221F] sm:text-5xl">
                    {certSelecionada.sigla}
                  </h2>
                  <p className="mt-2 text-base font-medium leading-snug text-[#18221F]">
                    {certSelecionada.nome}
                  </p>
                  <p className="mt-1 text-xs text-[#55635D]">
                    {certSelecionada.origem} — {certSelecionada.auditoriaCampo}
                  </p>
                  <p className="mt-4 text-sm leading-relaxed text-[#4A5853]">
                    {certSelecionada.descricao}
                  </p>
                  <div className="mt-5 rounded-xl border border-[#DCE2DD] bg-[#EFECE4] p-4">
                    <span className="text-xs font-semibold text-[#255841]">
                      Como funciona em resumo
                    </span>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#18221F]">
                      {detalhesCertSelecionada.comoFunciona}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 p-6 sm:grid-cols-2 sm:p-8">
                <section className="rounded-xl border border-[#DCE2DD] bg-[#FAFBF8] p-5">
                  <h3 className="text-xs font-semibold text-[#255841]">
                    Principais critérios avaliados
                  </h3>
                  <ul className="mt-3.5 space-y-2.5">
                    {detalhesCertSelecionada.criterios.map((criterio) => (
                      <li
                        key={criterio}
                        className="flex items-start gap-2.5 text-sm text-[#18221F]"
                      >
                        <span className="mt-2 size-1.5 shrink-0 rounded-full bg-[#255841]" />
                        {criterio}
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="rounded-xl border border-[#DCE2DD] bg-[#FAFBF8] p-5">
                  <h3 className="text-xs font-semibold text-[#255841]">
                    Níveis e pontuação oficiais
                  </h3>
                  <div className="mt-3.5 flex flex-wrap gap-2">
                    {detalhesCertSelecionada.niveis.map((nivel) => (
                      <span
                        key={nivel}
                        className="rounded-lg border border-[#DCE2DD] bg-white px-3 py-2 font-mono text-xs font-medium text-[#18221F]"
                      >
                        {nivel}
                      </span>
                    ))}
                  </div>
                </section>

                <section className="rounded-xl border border-[#DCE2DD] bg-[#EFECE4] p-5 sm:col-span-2">
                  <h3 className="text-xs font-semibold text-[#255841]">
                    Valorização do ativo (ROI e funding)
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#18221F]">
                    {detalhesCertSelecionada.valorizacao}
                  </p>
                  {FONTES_VALORIZACAO[certSelecionada.sigla] && (
                    <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                      {FONTES_VALORIZACAO[certSelecionada.sigla].map((f) => (
                        <a
                          key={f.url}
                          href={f.url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-[#255841] underline decoration-[#255841]/35 underline-offset-4 hover:decoration-[#255841]"
                        >
                          Fonte: {f.rotulo}
                        </a>
                      ))}
                    </p>
                  )}
                </section>

                <section className="rounded-xl border border-[#DCE2DD] bg-[#FAFBF8] p-5 sm:col-span-2">
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <h3 className="text-xs font-semibold text-[#255841]">Impacto no ativo</h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#18221F]">
                        {detalhesCertSelecionada.impacto}
                      </p>
                    </div>
                    <div>
                      <h3 className="text-xs font-semibold text-[#255841]">
                        Olhar de investidores e construtoras
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#18221F]">
                        {detalhesCertSelecionada.olharInvestidor}
                      </p>
                    </div>
                  </div>
                </section>
              </div>

              {detalhesCertSelecionada.fonte && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE2DD] px-6 py-4 sm:px-8">
                  <a
                    href={detalhesCertSelecionada.fonte}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-[#255841] underline decoration-[#255841]/35 underline-offset-4 transition-colors hover:decoration-[#255841]"
                  >
                    Consultar critérios na fonte oficial
                  </a>
                  <Link
                    to="/wellness-analise-solar"
                    search={{ obraId: undefined, acesso: undefined }}
                    onClick={() => setCertSelecionada(null)}
                    className="inline-flex items-center rounded-lg bg-[#255841] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4633]"
                  >
                    Pedir Estudo Solar 3D
                  </Link>
                </div>
              )}
            </article>
          </div>
        )}
      </main>
    </div>
  );
}

export const Route = createFileRoute("/referencias")({
  head: () => ({
    meta: [
      {
        title:
          "Certificações Sustentáveis: LEED, WELL, BREEAM, EDGE, Casa Azul e AQUA-HQE | Vector-X EcomindsX",
      },
      {
        name: "description",
        content:
          "Guia técnico e financeiro das 6 principais certificações de construção sustentável no Brasil e no mundo: LEED, WELL, BREEAM, EDGE, Selo Casa Azul + CAIXA e AQUA-HQE. Compare critérios, auditoria, valorização e juros menores.",
      },
      {
        name: "keywords",
        content:
          "certificação LEED, certificação WELL, BREEAM, certificação EDGE, Selo Casa Azul CAIXA, AQUA-HQE, certificações construção sustentável, IPTU verde, financiamento verde, arquitetura bioclimática, NBR 15575",
      },
      { property: "og:url", content: `${SITE_ORIGIN}/referencias` },
      {
        property: "og:title",
        content:
          "Certificações Sustentáveis (LEED, WELL, BREEAM, EDGE, Casa Azul e AQUA-HQE) · EcomindsX",
      },
      {
        property: "og:description",
        content:
          "Descubra qual selo sustentável combina com seu projeto em 2 cliques, compare critérios, auditoria e retorno financeiro, e explore 6 edifícios referência mundiais.",
      },
    ],
    links: [{ rel: "canonical", href: `${SITE_ORIGIN}/referencias` }],
  }),
  component: ReferenciasPage,
});
