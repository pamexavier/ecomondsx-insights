export type CasoEducativoId = "living-oeste" | "suite-mofo" | "suite-noite" | "office-ar-luz";
export type CenarioId = "base" | "paliativo" | "solucao";
export type NivelMetrica = "critico" | "alerta" | "ideal";
export type IconeMetrica = "termometro" | "olho" | "sol" | "vento" | "gota" | "lua" | "sparkles";
export type DestinoPonteLab = "missao-sala" | "fisica-mofo" | "fisica-parede" | "wellness";

export interface HotspotPos {
  id: string;
  x: number;
  y: number;
  labelCurto: string;
}

export interface HotspotDetalhe {
  titulo: string;
  valor: string;
  texto: string;
  severidade: NivelMetrica;
}

export interface MetricaCard {
  label: string;
  valor: string;
  detalhe: string;
  badge?: string;
  barraPct?: number;
  nivel: NivelMetrica;
  icone: IconeMetrica;
}

export interface CenarioEducativoConfig {
  id: CenarioId;
  ordem: "01" | "02" | "03";
  tituloCurto: string;
  subtituloCurto: string;
  tagStatus: string;
  tagCor: string;
  imagem: string;
  altImagem: string;
  resumoMorador: string;
  explicacaoFisica: string;
  metricas: [MetricaCard, MetricaCard, MetricaCard, MetricaCard];
  hotspots: Record<string, HotspotDetalhe>;
}

export interface FichaTecnicaConfig {
  subtitulo: string;
  colunasTabela: string[];
  linhasTabela: Array<{
    cenarioId: CenarioId;
    celulas: Array<{ texto: string; destaque?: boolean }>;
  }>;
  tituloErros: string;
  erros: Array<{ titulo: string; texto: string }>;
  tituloChecklist: string;
  checklist: Array<{ titulo: string; texto: string }>;
  premissas: string;
  normas: string;
}

export interface CasoEducativoConfig {
  id: CasoEducativoId;
  numero: string;
  tituloCurtoNav: string;
  subtituloNav: string;
  badge: string;
  subtituloTecnico: string;
  headline: string;
  intro: string;
  introDestaque: string;
  labelRaioX: string;
  hotspotsPos: HotspotPos[];
  cenarios: Record<CenarioId, CenarioEducativoConfig>;
  fichaTecnica: FichaTecnicaConfig;
  ponteLab: {
    eyebrow: string;
    descricao: string;
    ctaLabel: string;
    destinoTipo: DestinoPonteLab;
  };
}

export const CASOS_EDUCATIVOS: CasoEducativoConfig[] = [
  /* ═══════════════════════════════════════════════════════════════════════
   * CASO 01 — LIVING PANORÂMICO OESTE (16h)
   * ═══════════════════════════════════════════════════════════════════════ */
  {
    id: "living-oeste",
    numero: "01",
    tituloCurtoNav: "Living Oeste",
    subtituloNav: "Sol & Vidro · 16h",
    badge: "Estudo de Caso 01 · Referência · Fachada Oeste (16h)",
    subtituloTecnico: "Cenário didático · Living 52 m² · 12 m² de vidro a Oeste",
    headline: "Quando a pele de vidro panorâmica transforma o living numa estufa às 16h",
    intro:
      "Um dos problemas mais frequentes em apartamentos e casas de alto padrão: a vista é espetacular, mas à tarde o sol entra sem barreira, o sofá fica desconfortável mesmo com o ar-condicionado ligado e o reflexo apaga a TV.",
    introDestaque: "Alterne as decisões abaixo e veja na cena real o que realmente resolve.",
    labelRaioX: "Raio-X Térmico",
    hotspotsPos: [
      { id: "fachada", x: 22, y: 40, labelCurto: "Fachada" },
      { id: "sofa", x: 40, y: 74, labelCurto: "Sofá & piso" },
      { id: "tv", x: 74, y: 49, labelCurto: "Tela da TV" },
      { id: "obra", x: 91, y: 47, labelCurto: "Obra de arte" },
    ],
    cenarios: {
      base: {
        id: "base",
        ordem: "01",
        tituloCurto: "Pele de vidro comum",
        subtituloCurto: "Sem proteção externa",
        tagStatus: "Problema real · 16h",
        tagCor: "bg-rose-600 text-white",
        imagem: "/images/educativo/living-oeste-base.webp",
        altImagem:
          "Living panorâmico de alto padrão voltado a Oeste às 16h, com sol intenso atravessando a pele de vidro sem proteção, causando ofuscamento severo na TV e superaquecimento no sofá e piso de travertino.",
        resumoMorador:
          "Mesmo com o ar-condicionado no máximo, ninguém consegue ficar no sofá perto do vidro às 16h: o calor irradia direto na pele, o reflexo apaga a TV e o sol queima o tecido e a obra de arte.",
        explicacaoFisica:
          "A radiação solar de onda curta atravessa quase sem barreira o vidro incolor (85% entra). Ao atingir o sofá, o travertino e a marcenaria, transforma-se em calor radiante — que o ar-condicionado não consegue eliminar sozinho.",
        metricas: [
          {
            label: "Sensação no sofá",
            valor: "46 °C no piso",
            detalhe: "Calor radiante forte mesmo com AC a 23 °C",
            nivel: "critico",
            icone: "termometro",
          },
          {
            label: "Vista & Conforto Visual",
            valor: "TV ilegível",
            detalhe: "Vista livre, mas ofuscamento severo na tela",
            nivel: "critico",
            icone: "olho",
          },
          {
            label: "Calor solar entrando",
            valor: "6.940 W",
            detalhe: "Radiação direta atravessando o vidro incolor",
            badge: "Referência (100%)",
            barraPct: 100,
            nivel: "critico",
            icone: "sol",
          },
          {
            label: "Esforço do ar-condic.",
            valor: "~31.000 BTU/h",
            detalhe: "Ar-condicionado no limite · ~R$ 280/mês*",
            nivel: "critico",
            icone: "vento",
          },
        ],
        hotspots: {
          fachada: {
            titulo: "Pele de vidro incolor (FS 0,85)",
            valor: "680 W/m² de sol no vidro",
            texto:
              "Às 16h o sol está baixo no horizonte Oeste e incide quase perpendicular ao vidro. 85% do calor solar atravessa a fachada sem resistência.",
            severidade: "critico",
          },
          sofa: {
            titulo: "Sofá bouclé & piso de travertino",
            valor: "Superfície a ~46 °C",
            texto:
              "Mesmo com o ar da sala frio, superfícies quentes irradiam calor direto para o corpo (temperatura radiante média alta). Por isso a sala 'parece quente' com o AC ligado.",
            severidade: "critico",
          },
          tv: {
            titulo: "Tela da TV (ofuscamento severo)",
            valor: "Contraste perdido",
            texto:
              "A luminância direta do sol Oeste ultrapassa em muitas vezes o brilho da tela OLED/QLED, inviabilizando o uso da sala no fim da tarde.",
            severidade: "critico",
          },
          obra: {
            titulo: "Obra de arte, tecidos & marcenaria",
            valor: "Alto risco de desbotamento",
            texto:
              "Radiação solar direta (UV + luz visível intensa + infravermelho) acelera o desbotamento de obras de arte, tapetes naturais, couros e lâminas de madeira.",
            severidade: "critico",
          },
        },
      },
      paliativo: {
        id: "paliativo",
        ordem: "02",
        tituloCurto: "Só cortina interna",
        subtituloCurto: "O erro mais comum",
        tagStatus: "Alívio enganoso · Efeito estufa",
        tagCor: "bg-amber-600 text-white",
        imagem: "/images/educativo/living-oeste-cortina.webp",
        altImagem:
          "Mesmo living com cortina interna translúcida fechada: a vista panorâmica é perdida, a cortina brilha intensamente aquecida pelo sol da tarde e irradia calor para dentro do ambiente.",
        resumoMorador:
          "A reação natural é fechar a cortina. O sol para de bater direto no rosto, mas você perde a vista panorâmica pela qual pagou — e a sala continua abafada porque o tecido vira um aquecedor gigante.",
        explicacaoFisica:
          "Quando o sol já atravessou o vidro, é tarde demais: a cortina interna absorve a energia solar, aquece a mais de 40 °C e irradia calor para dentro da sala, criando um bolsão de ar superaquecido atrás do tecido. O ganho solar cai apenas ~27%.",
        metricas: [
          {
            label: "Sensação no sofá",
            valor: "42 °C na cortina",
            detalhe: "Tecido irradia calor para o sofá (abafado)",
            nivel: "alerta",
            icone: "termometro",
          },
          {
            label: "Vista & Conforto Visual",
            valor: "Vista perdida",
            detalhe: "Sala fechada à tarde + reflexo difuso na TV",
            nivel: "alerta",
            icone: "olho",
          },
          {
            label: "Calor solar entrando",
            valor: "5.060 W",
            detalhe: "Calor fica preso no bolsão entre vidro e tecido",
            badge: "−27% apenas",
            barraPct: 73,
            nivel: "alerta",
            icone: "sol",
          },
          {
            label: "Esforço do ar-condic.",
            valor: "~24.300 BTU/h",
            detalhe: "AC segue sobrecarregado · ~R$ 220/mês*",
            nivel: "alerta",
            icone: "vento",
          },
        ],
        hotspots: {
          fachada: {
            titulo: "Bolsão de calor entre vidro e cortina",
            valor: "Ar preso a ~52 °C",
            texto:
              "O sol entra pelo vidro, bate na cortina e fica aprisionado (efeito estufa). O tecido aquecido reirradia infravermelho para dentro e exige muito mais do ar-condicionado.",
            severidade: "alerta",
          },
          sofa: {
            titulo: "Sofá próximo à cortina aquecida",
            valor: "Calor radiante difuso",
            texto:
              "Mesmo sem o facho direto de sol, quem senta no sofá sente o 'bafo quente' vindo da cortina a 42 °C e da atmosfera alaranjada e abafada.",
            severidade: "alerta",
          },
          tv: {
            titulo: "Tela da TV ainda com reflexo",
            valor: "Clarão difuso na parede",
            texto:
              "A cortina clara retroiluminada funciona como um grande painel luminoso de frente para a TV, reduzindo o contraste — a menos que se use blackout total (escuridão às 16h).",
            severidade: "alerta",
          },
          obra: {
            titulo: "Vista bloqueada & calor acumulado",
            valor: "Perda do ativo do imóvel",
            texto:
              "O cliente investiu numa fachada panorâmica de alto padrão para ter vista e integração, mas acaba vivendo de cortina fechada todas as tardes.",
            severidade: "alerta",
          },
        },
      },
      solucao: {
        id: "solucao",
        ordem: "03",
        tituloCurto: "Vidro seletivo + Brise",
        subtituloCurto: "Proteção antes do vidro",
        tagStatus: "Conforto real · Solução bioclimática",
        tagCor: "bg-[#255841] text-white",
        imagem: "/images/educativo/living-oeste-solucao.webp",
        altImagem:
          "Mesmo living com brise arquitetônico externo e vidro espectro-seletivo: a vista panorâmica permanece aberta, o ofuscamento na TV desaparece, a obra de arte fica protegida e a luz natural é suave e confortável.",
        resumoMorador:
          "A vista panorâmica continua aberta o dia inteiro, a luz fica calma e natural, a TV funciona perfeitamente às 16h e o ar-condicionado trabalha silencioso em baixa rotação.",
        explicacaoFisica:
          "O brise externo intercepta o sol baixo da tarde ANTES que ele toque a fachada, enquanto o vidro espectro-seletivo deixa passar alta luz natural (64%) bloqueando o infravermelho térmico (FS 0,36). O calor solar cai 85%.",
        metricas: [
          {
            label: "Sensação no sofá",
            valor: "25 °C no piso",
            detalhe: "Superfícies neutras · conforto térmico real",
            nivel: "ideal",
            icone: "termometro",
          },
          {
            label: "Vista & Conforto Visual",
            valor: "Vista + TV limpas",
            detalhe: "Zero ofuscamento e paisagem preservada",
            nivel: "ideal",
            icone: "olho",
          },
          {
            label: "Calor solar entrando",
            valor: "1.030 W",
            detalhe: "Barreira física externa + seletividade espectral",
            badge: "−85% calor solar",
            barraPct: 15,
            nivel: "ideal",
            icone: "sol",
          },
          {
            label: "Esforço do ar-condic.",
            valor: "~9.100 BTU/h",
            detalhe: "Equipamento menor e silencioso · ~R$ 85/mês*",
            nivel: "ideal",
            icone: "vento",
          },
        ],
        hotspots: {
          fachada: {
            titulo: "Brise externo + Vidro espectro-seletivo",
            valor: "−85% de calor solar",
            texto:
              "A barreira física externa bloqueia o sol baixo de Oeste antes do vidro; o vidro seletivo (FS 0,36 · TL 0,64) filtra o calor residual mantendo transparência e fidelidade de cor.",
            severidade: "ideal",
          },
          sofa: {
            titulo: "Sofá & piso em equilíbrio térmico",
            valor: "Superfície a ~25 °C",
            texto:
              "Sem radiação solar direta aquecendo o piso e o tecido, a temperatura operativa fica estável e confortável em qualquer assento do living.",
            severidade: "ideal",
          },
          tv: {
            titulo: "Tela da TV limpa e legível às 16h",
            valor: "Zero ofuscamento",
            texto:
              "Com o ângulo de insolação controlada pelo brise, a luz entra de forma difusa e homogênea — você assiste TV com as cortinas abertas e vista para a cidade.",
            severidade: "ideal",
          },
          obra: {
            titulo: "Proteção patrimonial de arte e tecidos",
            valor: "> 99% UV bloqueado",
            texto:
              "Vidros laminados espectro-seletivos + sombreamento externo protegem obras de arte, tapetes, couros e marcenaria natural contra desbotamento e ressecamento.",
            severidade: "ideal",
          },
        },
      },
    },
    fichaTecnica: {
      subtitulo:
        "Especificação de fachada (FS, TL, U), comparativo numérico e erros clássicos de executivo",
      colunasTabela: [
        "Cenário",
        "Fator Solar (FS)",
        "Luz Natural (TL)",
        "U vidro (W/m²·K)",
        "Ganho solar (16h)",
        "Carga pico total*",
      ],
      linhasTabela: [
        {
          cenarioId: "base",
          celulas: [
            { texto: "01. Pele de vidro incolor", destaque: true },
            { texto: "0,85", destaque: true },
            { texto: "88%" },
            { texto: "5,7" },
            { texto: "6.940 W", destaque: true },
            { texto: "~9.090 W (31k BTU/h)" },
          ],
        },
        {
          cenarioId: "paliativo",
          celulas: [
            { texto: "02. Vidro incolor + cortina interna", destaque: true },
            { texto: "~0,62 efetivo", destaque: true },
            { texto: "~15% (fechada)" },
            { texto: "5,0" },
            { texto: "5.060 W (−27%)", destaque: true },
            { texto: "~7.120 W (24,3k BTU/h)" },
          ],
        },
        {
          cenarioId: "solucao",
          celulas: [
            { texto: "03. Vidro seletivo duplo + brise externo", destaque: true },
            { texto: "0,36 (+ −65% brise)", destaque: true },
            { texto: "64% (LSG 1,78)", destaque: true },
            { texto: "1,8", destaque: true },
            { texto: "1.030 W (−85%)", destaque: true },
            { texto: "~2.670 W (9,1k BTU/h)", destaque: true },
          ],
        },
      ],
      tituloErros: "3 erros clássicos em projetos de alto padrão",
      erros: [
        {
          titulo: '1. Especificar "vidro temperado/laminado 10 mm" sem ficha:',
          texto:
            "sem exigir Fator Solar (FS) e Transmissão Luminosa (TL) em norma EN 410 / NFRC, a obra recebe vidro de alto ganho térmico.",
        },
        {
          titulo: "2. Prometer conforto com cortina screen interna:",
          texto:
            "screen melhora o ofuscamento, mas retém o calor dentro do ambiente e obriga a superdimensionar o VRF.",
        },
        {
          titulo: "3. Omitir o Norte geográfico na prancha de interiores:",
          texto:
            "impede prever o ângulo de incidência Oeste e compatibilizar layout de TV, obras de arte e climatização.",
        },
      ],
      tituloChecklist: "O que exigir no executivo (Checklist)",
      checklist: [
        {
          titulo: "Vidro espectro-seletivo (LSG ≥ 1,6):",
          texto:
            'busque FS ≤ 0,38 com TL ≥ 0,60 — barra calor sem escurecer ou "espelhar" a arquitetura.',
        },
        {
          titulo: "Sombreamento externo em face Oeste:",
          texto:
            "brises móveis/fixos, cobogós ou sacada profunda reduzem a radiação antes do vidro (em prédio sem alteração de fachada, priorize vidro duplo seletivo + película espectro-seletiva de alta transparência).",
        },
        {
          titulo: "Integração com HVAC:",
          texto:
            "reduzir a carga solar permite máquinas menores, dutos mais compactos, menos ruído no living e menor consumo de pico.",
        },
      ],
      premissas:
        "*Estudo de caso ilustrativo (modelagem de referência): living 52 m², 12 m² de vidro a Oeste (680 W/m² às 16h), 34 °C externo, alvo 23 °C, 1.400 W de cargas internas/paredes, 6 h/dia de AC com fator de carga médio 0,60 (COP 3,2 · R$ 0,92/kWh, tarifa de exemplo; o relatório da casa usa a tarifa local quando ela está cadastrada). Resultados reais variam conforme clima local e projeto.",
      normas: "Ref.: ABNT NBR 15575 · NBR 15220 · EN 410 · WELL v2",
    },
    ponteLab: {
      eyebrow: "Do caso real para o laboratório",
      descricao:
        "Teste outras combinações de vidro, brise e área envidraçada em uma fachada Oeste panorâmica com cálculo térmico em tempo real.",
      ctaLabel: "Simular sala panorâmica",
      destinoTipo: "missao-sala",
    },
  },

  /* ═══════════════════════════════════════════════════════════════════════
   * CASO 02 — SUÍTE MASTER & CLOSET SUL (MOFO E CONDENSAÇÃO · 7h)
   * ═══════════════════════════════════════════════════════════════════════ */
  {
    id: "suite-mofo",
    numero: "02",
    tituloCurtoNav: "Suíte & Mofo",
    subtituloNav: "Condensação Sul · 7h",
    badge: "Estudo de Caso 02 · Inverno · Parede Sul & Closet (7h)",
    subtituloTecnico: "Cenário didático · Suíte + closet 28 m² · Fachada Sul",
    headline: "A parede não tem infiltração — ela está suando e mofando o closet por dentro",
    intro:
      "Em suítes voltadas para o Sul ou com pilares/vigas de concreto aparente, basta uma semana fria para o vidro amanhecer escorrendo água e o mofo surgir no canto do teto e atrás dos armários — mesmo sem nenhum vazamento.",
    introDestaque:
      "Compare os 3 cenários e veja por que repintar nunca resolve o mofo de condensação.",
    labelRaioX: "Raio-X de Umidade",
    hotspotsPos: [
      { id: "vidro", x: 19, y: 45, labelCurto: "Vidro & Esquadria" },
      { id: "parede", x: 38, y: 26, labelCurto: "Ponte térmica" },
      { id: "cama", x: 58, y: 68, labelCurto: "Clima do sono" },
      { id: "closet", x: 85, y: 46, labelCurto: "Closet & roupas" },
    ],
    cenarios: {
      base: {
        id: "base",
        ordem: "01",
        tituloCurto: "Parede fria sem isolante",
        subtituloCurto: "Vidro simples + ar preso",
        tagStatus: "Condensação ativa · 7h",
        tagCor: "bg-rose-600 text-white",
        imagem: "/images/educativo/suite-mofo-base.webp",
        altImagem:
          "Suíte master de alto padrão em manhã fria de inverno: vidro da fachada Sul completamente embaçado por condensação e manchas escuras de mofo no canto frio de concreto junto ao teto e closet.",
        resumoMorador:
          "Você acorda com cheiro de guardado no closet, roupas e bolsas de couro úmidas, vidro pingando na soleira e manchas escuras voltando no canto do quarto todo inverno.",
        explicacaoFisica:
          "Duas pessoas dormindo liberam ~720 a 800 ml de vapor de água por noite (além do banho na suíte). Em um quarto fechado com canto de concreto frio a 11,0 °C — abaixo do ponto de orvalho do ar interno (14,9 °C, fórmula de Magnus) — o vapor vira água líquida na parede e alimenta fungos.",
        metricas: [
          {
            label: "Temp. do canto Sul",
            valor: "11,0 °C",
            detalhe: "Abaixo do ponto de orvalho (14,9 °C) · condensa",
            nivel: "critico",
            icone: "termometro",
          },
          {
            label: "Umidade relativa (7h)",
            valor: "82% UR",
            detalhe: "Faixa crítica para fungos e ácaros (> 65%)",
            badge: "Risco alto de mofo",
            barraPct: 92,
            nivel: "critico",
            icone: "gota",
          },
          {
            label: "Vidro & esquadria",
            valor: "Escorrendo água",
            detalhe: "Vidro simples (~9,8 °C) embaça e mancha o piso",
            nivel: "critico",
            icone: "olho",
          },
          {
            label: "Saúde respiratória",
            valor: "Crítico",
            detalhe: "Esporos de mofo + cheiro de umidade no closet",
            nivel: "critico",
            icone: "vento",
          },
        ],
        hotspots: {
          vidro: {
            titulo: "Vidro monolítico + perfil sem ruptura térmica",
            valor: "Superfície a ~9,8 °C",
            texto:
              "O vidro simples conduz o frio externo para dentro. Ao amanhecer, o vapor do quarto condensa em gotículas que escorrem para a esquadria e estufam o piso de madeira.",
            severidade: "critico",
          },
          parede: {
            titulo: "Ponte térmica no encontro viga/parede Sul",
            valor: "11,0 °C < Orvalho 14,9 °C",
            texto:
              "Concreto maciço tem alta condutividade (U = 3,7 W/m²·K). Sem isolamento, o canto (Rsi = 0,25 pela ISO 13788) fica gelado como um copo saindo da geladeira e cria o foco clássico de mofo negro.",
            severidade: "critico",
          },
          cama: {
            titulo: "Vapor acumulado durante 8h de sono",
            valor: "+800 ml/noite + banho",
            texto:
              "Com janela fechada para não passar frio, a umidade relativa sobe de 55% para mais de 80% durante a madrugada, elevando o ponto de orvalho.",
            severidade: "critico",
          },
          closet: {
            titulo: "Microclima estagnado no closet",
            valor: "UR local > 85%",
            texto:
              "Atrás e dentro de marcenaria encostada em parede externa fria o ar não circula — é onde surgem primeiro mofo em sapatos, couros, linho e fundo de MDF.",
            severidade: "critico",
          },
        },
      },
      paliativo: {
        id: "paliativo",
        ordem: "02",
        tituloCurto: "Só tinta antimofo",
        subtituloCurto: "Maquiagem temporária",
        tagStatus: "Sintoma volta em 60–90 dias",
        tagCor: "bg-amber-600 text-white",
        imagem: "/images/educativo/suite-mofo-paliativo.webp",
        altImagem:
          "Mesma suíte após repintura com tinta antimofo: a parede parece limpa por alguns meses, mas o vidro segue intensamente embaçado e a umidade continua presa na esquadria e no rodapé.",
        resumoMorador:
          "Chama o pintor, passa água sanitária e tinta antimofo cara. O quarto fica bonito por dois meses — até a próxima frente fria trazer a umidade, o cheiro no closet e as manchas de volta.",
        explicacaoFisica:
          "Tinta antimofo não altera a temperatura da parede nem remove o vapor do ar. Como o canto continua abaixo do ponto de orvalho (11,0 °C < 14,1 °C) e a umidade segue alta (78%), a condensação persiste e o fungo volta assim que o biocida superficial se esgota.",
        metricas: [
          {
            label: "Temp. do canto Sul",
            valor: "11,0 °C",
            detalhe: "Inalterada — ponte térmica continua fria",
            nivel: "alerta",
            icone: "termometro",
          },
          {
            label: "Umidade relativa (7h)",
            valor: "78% UR",
            detalhe: "Sem exaustão nem renovação contínua do ar",
            badge: "Mofo retorna",
            barraPct: 80,
            nivel: "alerta",
            icone: "gota",
          },
          {
            label: "Vidro & esquadria",
            valor: "Segue embaçado",
            detalhe: "Condensação visível todas as manhãs frias",
            nivel: "alerta",
            icone: "olho",
          },
          {
            label: "Custo recorrente",
            valor: "Retrabalho anual",
            detalhe: "Pintura + limpeza + danos a roupas e MDF",
            nivel: "alerta",
            icone: "vento",
          },
        ],
        hotspots: {
          vidro: {
            titulo: "Condensação no vidro denuncia o problema",
            valor: "Umidade ainda condensando",
            texto:
              "Mesmo após repintar a parede, o vidro molhado pela manhã prova que o ponto de orvalho continua sendo atingido dentro da suíte.",
            severidade: "alerta",
          },
          parede: {
            titulo: "Película de tinta não isola calor",
            valor: "Espessura < 0,2 mm",
            texto:
              "Nenhuma tinta convencional eleva a temperatura superficial da alvenaria/concreto. O mofo volta exatamente nos mesmos cantos frios.",
            severidade: "alerta",
          },
          cama: {
            titulo: "Cheiro residual + ar carregado",
            valor: "UR > 75% ao acordar",
            texto:
              "Sem controle higrotérmico (renovação ou desumidificação), a sensação térmica parece mais fria e úmida do que o termômetro marca.",
            severidade: "alerta",
          },
          closet: {
            titulo: "Risco oculto atrás do MDF",
            valor: "Bolor invisível",
            texto:
              "Mesmo quando a parede aparente é repintada, a face traseira do armário continua em contato com a parede fria e úmida.",
            severidade: "alerta",
          },
        },
      },
      solucao: {
        id: "solucao",
        ordem: "03",
        tituloCurto: "Isolamento + Ar renovado",
        subtituloCurto: "Física resolvida na raiz",
        tagStatus: "Ambiente seco · Zero mofo",
        tagCor: "bg-[#255841] text-white",
        imagem: "/images/educativo/suite-mofo-solucao.webp",
        altImagem:
          "Mesma suíte solucionada com revestimento isolante térmico interno na parede Sul, vidro duplo insulado cristalino sem condensação e renovação controlada de ar: ambiente seco, luminoso e saudável.",
        resumoMorador:
          "Acordar no inverno com o vidro cristalino, parede agradável ao toque, closet impecável com cheiro de casa limpa e conforto térmico real — sem nunca mais precisar repintar mofo.",
        explicacaoFisica:
          "O isolamento térmico interno na parede Sul (5 cm de lã mineral/PET em drywall, U = 0,78) eleva a face interna do canto de 11,0 °C para 17,7 °C — bem acima do ponto de orvalho (9,9 °C). Somado ao vidro duplo (U 1,8) e à exaustão/renovação de ar (UR ~52%), a condensação torna-se fisicamente improvável.",
        metricas: [
          {
            label: "Temp. do canto Sul",
            valor: "17,7 °C",
            detalhe: "+7,8 °C acima do ponto de orvalho (9,9 °C)",
            nivel: "ideal",
            icone: "termometro",
          },
          {
            label: "Umidade relativa (7h)",
            valor: "52% UR",
            detalhe: "Faixa ótima WELL / ASHRAE (40% a 60%)",
            badge: "Zero condensação",
            barraPct: 35,
            nivel: "ideal",
            icone: "gota",
          },
          {
            label: "Vidro & esquadria",
            valor: "100% cristalino",
            detalhe: "Vidro duplo insulado mantém face interna seca",
            nivel: "ideal",
            icone: "olho",
          },
          {
            label: "Saúde & patrimônio",
            valor: "Proteção total",
            detalhe: "Closet, couros, marcenaria e sono saudáveis",
            nivel: "ideal",
            icone: "vento",
          },
        ],
        hotspots: {
          vidro: {
            titulo: "Vidro duplo insulado (U = 1,8 W/m²·K)",
            valor: "Face interna a ~17,0 °C",
            texto:
              "A câmara selada de ar/argônio entre as lâminas impede o resfriamento da face interna — zero embaçamento e excelente isolamento acústico extra.",
            severidade: "ideal",
          },
          parede: {
            titulo: "Parede Sul isolada (U = 0,78 W/m²·K)",
            valor: "Canto a 17,7 °C (parede 18,7 °C)",
            texto:
              "Camada interna de 5 cm de lã de PET/mineral + placa de gesso elimina a ponte térmica da viga/pilar e mantém a superfície morna e seca o ano inteiro.",
            severidade: "ideal",
          },
          cama: {
            titulo: "Conforto higrotérmico ideal para o sono",
            valor: "20 °C · 52% UR",
            texto:
              "Sem paredes geladas 'roubando' calor do corpo por radiação, o quarto fica muito mais aconchegante com menos uso de aquecedor.",
            severidade: "ideal",
          },
          closet: {
            titulo: "Closet ventilado & afastado da parede fria",
            valor: "Zero bolor ou odor",
            texto:
              "Exaustão temporizada no banho + renovação suave de ar + marcenaria com fundo ventilado preservam roupas finas, sapatos e bolsas.",
            severidade: "ideal",
          },
        },
      },
    },
    fichaTecnica: {
      subtitulo:
        "Cálculo de ponto de orvalho, transmitância térmica (U) e controle higrotérmico em fachadas Sul",
      colunasTabela: [
        "Cenário",
        "U parede (W/m²·K)",
        "Temp. canto Sul",
        "UR interna (7h)",
        "Ponto de orvalho",
        "Condensação?",
      ],
      linhasTabela: [
        {
          cenarioId: "base",
          celulas: [
            { texto: "01. Concreto/alvenaria sem isolante", destaque: true },
            { texto: "3,70", destaque: true },
            { texto: "11,0 °C", destaque: true },
            { texto: "82%" },
            { texto: "14,9 °C" },
            { texto: "SIM (ativa)", destaque: true },
          ],
        },
        {
          cenarioId: "paliativo",
          celulas: [
            { texto: "02. Mesma parede + tinta antimofo", destaque: true },
            { texto: "3,70" },
            { texto: "11,0 °C", destaque: true },
            { texto: "78%" },
            { texto: "14,1 °C" },
            { texto: "SIM (reincide)", destaque: true },
          ],
        },
        {
          cenarioId: "solucao",
          celulas: [
            { texto: "03. Isolamento 5 cm + vidro duplo + ERV", destaque: true },
            { texto: "0,78", destaque: true },
            { texto: "17,7 °C", destaque: true },
            { texto: "52%", destaque: true },
            { texto: "9,9 °C", destaque: true },
            { texto: "NÃO (+7,8 °C margem)", destaque: true },
          ],
        },
      ],
      tituloErros: "3 erros clássicos que fazem o mofo voltar",
      erros: [
        {
          titulo: "1. Confundir condensação com infiltração:",
          texto:
            "quebrar fachada ou reaplicar impermeabilizante externo não resolve quando a água nasce do vapor interno condensando na parede fria.",
        },
        {
          titulo: "2. Encostar closet fechado diretamente em parede Sul sem isolamento:",
          texto:
            "o móvel bloqueia o ar quente do quarto, derrubando ainda mais a temperatura da parede atrás do MDF.",
        },
        {
          titulo: "3. Banheiro da suíte sem exaustor com timer pós-banho:",
          texto:
            "o vapor quente do chuveiro migra direto para o quarto e o closet, disparando a umidade relativa acima de 80%.",
        },
      ],
      tituloChecklist: "O que exigir no executivo (Checklist)",
      checklist: [
        {
          titulo: "Quebrar pontes térmicas na fachada Sul:",
          texto:
            "revestir pilares, vigas e paredes frias com 3 a 5 cm de isolante térmico (lã de PET/rocha ou EPS/XPS) + barreira de vapor quando aplicável.",
        },
        {
          titulo: "Controlar umidade na fonte (UR entre 40% e 60%):",
          texto:
            "exaustor silencioso no banho com timer de 15 min + renovação de ar (ERV) ou desumidificador automático em regiões úmidas (Sul/Serra).",
        },
        {
          titulo: "Esquadria com vidro duplo:",
          texto:
            "elimina o 'suor' nos vidros no inverno e ainda entrega alto ganho acústico para o sono.",
        },
      ],
      premissas:
        "*Estudo de caso ilustrativo (cálculo de ponto de orvalho por Magnus / ISO 13788 com Rsi = 0,25 m²·K/W em canto): suíte + closet 28 m², manhã de inverno 7 °C externo, ar interno 18 °C (base/paliativo) e 20 °C (solução). Valores reais variam por região climática e uso.",
      normas: "Ref.: ISO 13788 (Condensação) · ABNT NBR 15220 · ASHRAE 62.1 · WELL v2",
    },
    ponteLab: {
      eyebrow: "Entenda a física do ponto de orvalho",
      descricao:
        "Abra a animação interativa de condensação e teste como ventilação, desumidificador e isolamento alteram o mofo na parede.",
      ctaLabel: "Abrir Física: Por que dá mofo?",
      destinoTipo: "fisica-mofo",
    },
  },

  /* ═══════════════════════════════════════════════════════════════════════
   * CASO 03 — SUÍTE ÀS 22h (PAREDE QUENTE & INÉRCIA TÉRMICA)
   * ═══════════════════════════════════════════════════════════════════════ */
  {
    id: "suite-noite",
    numero: "03",
    tituloCurtoNav: "Parede à Noite",
    subtituloNav: "Inércia Térmica · 22h",
    badge: "Estudo de Caso 03 · Noite de Verão · Parede & Laje Oeste (22h)",
    subtituloTecnico: "Cenário didático · Suíte cobertura 24 m² · Parede Oeste + laje",
    headline: "Já são 22h e esfriou lá fora — por que o quarto continua um forno?",
    intro:
      "Mesmo horas depois do pôr do sol, com 25 °C na rua, muita gente não consegue dormir sem o ar-condicionado no talo: a parede externa e a laje passaram a tarde estocando calor e agora irradiam direto para a cama.",
    introDestaque:
      "Veja na cena das 22h a diferença entre forçar o ar-condicionado e bloquear o calor na envoltória.",
    labelRaioX: "Raio-X de Calor Noturno",
    hotspotsPos: [
      { id: "parede", x: 18, y: 46, labelCurto: "Parede Oeste" },
      { id: "laje", x: 52, y: 18, labelCurto: "Laje / Forro" },
      { id: "cama", x: 48, y: 70, labelCurto: "Cama & Sono" },
      { id: "ac", x: 82, y: 26, labelCurto: "Ar-condic." },
    ],
    cenarios: {
      base: {
        id: "base",
        ordem: "01",
        tituloCurto: "Parede escura sem isolante",
        subtituloCurto: "Calor estocado desde 16h",
        tagStatus: "Irradiação noturna · 22h",
        tagCor: "bg-rose-600 text-white",
        imagem: "/images/educativo/suite-noite-base.webp",
        altImagem:
          "Suíte de cobertura às 22h com atmosfera quente e abafada: parede Oeste e laje sem isolamento irradiam o calor absorvido à tarde enquanto a noite lá fora já está fresca.",
        resumoMorador:
          "Lá fora faz 25 °C e sopra uma brisa agradável, mas dentro do quarto parece um forno: encostar a mão na parede Oeste às 22h dá para sentir ela morna, e o quarto fica abafado até de madrugada.",
        explicacaoFisica:
          "Fachadas escuras (absortância α = 0,85) e lajes sem isolante chegam a 60 °C sob o sol da tarde. A massa do concreto atrasa a passagem do calor em 2 a 3 horas: a face interna atinge o pico por volta das 19h e às 22h ainda está mais de 7 °C mais quente que o ar do quarto.",
        metricas: [
          {
            label: "Face interna da parede",
            valor: "33,4 °C às 22h",
            detalhe: "Irradiando calor contínuo para quem dorme",
            nivel: "critico",
            icone: "termometro",
          },
          {
            label: "Parede × ar do quarto",
            valor: "+7,4 °C",
            detalhe: "Parede a 33,4 °C com o ar do quarto a 26 °C",
            badge: "Sono prejudicado",
            barraPct: 95,
            nivel: "critico",
            icone: "lua",
          },
          {
            label: "Fluxo térmico noturno",
            valor: "1.440 W",
            detalhe: "Parede Oeste + laje liberando energia estocada",
            badge: "Referência",
            barraPct: 59,
            nivel: "critico",
            icone: "sol",
          },
          {
            label: "Qualidade do sono",
            valor: "Agitado",
            detalhe: "Corpo não reduz temperatura basal para sono REM",
            nivel: "critico",
            icone: "vento",
          },
        ],
        hotspots: {
          parede: {
            titulo: "Parede Oeste escura (α = 0,85 · U = 3,7)",
            valor: "Face interna a 33,4 °C",
            texto:
              "A tinta grafite absorveu 85% da radiação solar da tarde. Como o concreto de 10 cm rebocado isola pouco, o calor atravessa e irradia dentro do quarto às 22h.",
            severidade: "critico",
          },
          laje: {
            titulo: "Laje de cobertura sem isolamento térmico",
            valor: "Teto a ~31,3 °C às 22h",
            texto:
              "O teto recebe sol o dia inteiro (até 1.080 W/m²) e chega a 39 °C por volta das 17h. Sem manta refletiva ou isolante sobre a laje, às 22h ele ainda aquece a cama.",
            severidade: "critico",
          },
          cama: {
            titulo: "Sensação térmica real na cama",
            valor: "Mais quente que o ar",
            texto:
              "A sensação humana é a média entre a temperatura do ar e a das paredes ao redor. Parede e teto acima de 31 °C atrapalham a qualidade do sono profundo.",
            severidade: "critico",
          },
          ac: {
            titulo: "Quarto fechado sem resfriamento passivo",
            valor: "Calor preso até 02h",
            texto:
              "Sem escoar o calor nem isolar a fonte, o quarto precisa de horas de climatização pesada todas as noites de verão.",
            severidade: "critico",
          },
        },
      },
      paliativo: {
        id: "paliativo",
        ordem: "02",
        tituloCurto: "Só AC no máximo (18 °C)",
        subtituloCurto: "Jato gelado + parede quente",
        tagStatus: "Desconforto + conta alta",
        tagCor: "bg-amber-600 text-white",
        imagem: "/images/educativo/suite-noite-paliativo.webp",
        altImagem:
          "Mesma suíte às 22h com ar-condicionado trabalhando no máximo a 18 graus: ar gelado e seco resfriando o centro do quarto, enquanto a parede Oeste e o teto seguem irradiando calor, criando desconforto e ruído.",
        resumoMorador:
          "Você liga o ar em 18 °C no turbo para compensar o abafamento. O vento gelado resseca a garganta e faz barulho a noite toda, mas assim que o compressor desliga, o quarto esquenta de novo em minutos.",
        explicacaoFisica:
          "O ar-condicionado resfria apenas o AR, não bloqueia o infravermelho vindo da parede e da laje quentes (que seguem perto de 28 e 29 °C, até 11 °C acima do ar). Para baixar a sensação térmica, o morador despenca o setpoint para 18 °C — gerando assimetria térmica, ar seco e desperdício de energia.",
        metricas: [
          {
            label: "Face interna da parede",
            valor: "29,3 °C às 22h",
            detalhe: "Ainda quente apesar do ar a 18 °C",
            nivel: "alerta",
            icone: "termometro",
          },
          {
            label: "Assimetria térmica",
            valor: "Ar 18° × Parede 29°",
            detalhe: "Jato frio + garganta seca + ruído contínuo",
            badge: "Desconforto radiante",
            barraPct: 70,
            nivel: "alerta",
            icone: "lua",
          },
          {
            label: "Fluxo térmico noturno",
            valor: "2.430 W",
            detalhe: "Quanto mais frio o ar, mais calor a parede e a laje soltam",
            badge: "1,7× a referência",
            barraPct: 100,
            nivel: "alerta",
            icone: "sol",
          },
          {
            label: "Custo & ruído (AC)",
            valor: "44 dB · ~R$ 166/mês*",
            detalhe: "Compressor em alta rotação (~180 kWh/mês)",
            nivel: "alerta",
            icone: "vento",
          },
        ],
        hotspots: {
          parede: {
            titulo: "Parede continua irradiando calor",
            valor: "29,3 °C sob AC a 18 °C",
            texto:
              "O calor acumulado na massa de concreto continua fluindo para dentro, forçando o ar-condicionado a operar no pico por horas seguidas.",
            severidade: "alerta",
          },
          laje: {
            titulo: "Teto ainda aquece o topo do ambiente",
            valor: "Estratificação térmica",
            texto:
              "A laje quente forma um bolsão térmico no forro, reduzindo a eficiência do ciclo do evaporador.",
            severidade: "alerta",
          },
          cama: {
            titulo: "Vento gelado de um lado, radiação do outro",
            valor: "Assimetria desconfortável",
            texto:
              "É o clássico 'acordar com frio e garganta seca, mas se desligar o ar passa calor'. Sinal típico de envoltória sem isolamento.",
            severidade: "alerta",
          },
          ac: {
            titulo: "Split sobrecarregado a noite toda",
            valor: "~180 kWh/mês só 1 quarto",
            texto:
              "Aumenta ruído acústico no sono, resseca a umidade relativa abaixo de 35% e multiplica a conta de energia ao longo do verão.",
            severidade: "alerta",
          },
        },
      },
      solucao: {
        id: "solucao",
        ordem: "03",
        tituloCurto: "Cor clara + Isolamento",
        subtituloCurto: "Envoltória fria + brisa",
        tagStatus: "Conforto passivo · Sono profundo",
        tagCor: "bg-[#255841] text-white",
        imagem: "/images/educativo/suite-noite-solucao.webp",
        altImagem:
          "Mesma suíte às 22h em pleno conforto térmico: parede Oeste com isolamento térmico e acabamento arquitetônico neutro, teto isolado, janela entreaberta para ventilação noturna suave e clima sereno para dormir.",
        resumoMorador:
          "Às 22h as paredes estão neutras e frescas (24,9 °C). Em muitas noites basta a ventilação cruzada suave — e nos dias extremos, o ar-condicionado em 24 °C no modo silêncio mantém o sono perfeito gastando quase nada.",
        explicacaoFisica:
          "Fachada externa clara (α = 0,25) reflete 75% do sol da tarde, e 5 cm de isolamento térmico na parede Oeste e na laje (U 0,78 e 0,64) seguram quase todo o restante. O fluxo de calor noturno cai 89% e a parede fica a menos de 1 °C do ar do quarto.",
        metricas: [
          {
            label: "Face interna da parede",
            valor: "24,9 °C às 22h",
            detalhe: "Equilíbrio térmico total com o ambiente",
            nivel: "ideal",
            icone: "termometro",
          },
          {
            label: "Parede × ar do quarto",
            valor: "+0,9 °C",
            detalhe: "Ar a 24 °C, sem choque frio",
            badge: "Conforto natural",
            barraPct: 24,
            nivel: "ideal",
            icone: "lua",
          },
          {
            label: "Fluxo térmico noturno",
            valor: "160 W",
            detalhe: "Parede clara + isolante na envoltória e laje",
            badge: "−89% frente à referência",
            barraPct: 7,
            nivel: "ideal",
            icone: "sol",
          },
          {
            label: "Custo & ruído (AC)",
            valor: "22 dB · ~R$ 33/mês*",
            detalhe: "Dispensa AC em noites amenas · ~36 kWh/mês",
            nivel: "ideal",
            icone: "vento",
          },
        ],
        hotspots: {
          parede: {
            titulo: "Fachada clara (α 0,25) + Isolante 5 cm",
            valor: "−89% de calor noturno",
            texto:
              "Pintura/revestimento claro externo evita que a parede aqueça à tarde; o isolante térmico impede que qualquer calor residual alcance o quarto à noite.",
            severidade: "ideal",
          },
          laje: {
            titulo: "Laje isolada (EPS/XPS ou cobertura fria)",
            valor: "Forro estável a ~24,5 °C",
            texto:
              "Isolar a cobertura (ou aplicar manta refletiva + lã mineral sobre o forro) elimina o 'efeito estufa de cima para baixo' em coberturas e casas.",
            severidade: "ideal",
          },
          cama: {
            titulo: "Temperatura radiante neutra para sono REM",
            valor: "Ar a 24 °C, parede a 24,9 °C",
            texto:
              "Sem superfícies quentes irradiando nem vento gelado na cara, o corpo entra em sono profundo mais rápido e acorda descansado.",
            severidade: "ideal",
          },
          ac: {
            titulo: "Ventilação noturna + AC em modo eco/silêncio",
            valor: "−80% consumo elétrico",
            texto:
              "Quando a noite está fresca lá fora, a ventilação natural resfria o quarto de graça; em ondas de calor, um split inverter pequeno em 24 °C sobra.",
            severidade: "ideal",
          },
        },
      },
    },
    fichaTecnica: {
      subtitulo:
        "Absortância solar (α), transmitância (U), atraso térmico (φ) e impacto na carga noturna",
      colunasTabela: [
        "Cenário",
        "Cor externa (α)",
        "U parede / laje",
        "Parede por dentro 22h",
        "Fluxo noturno",
        "Consumo AC*",
      ],
      linhasTabela: [
        {
          cenarioId: "base",
          celulas: [
            { texto: "01. Concreto/alvenaria escuro, sem isolante", destaque: true },
            { texto: "0,85 (grafite)", destaque: true },
            { texto: "3,70 / 3,31" },
            { texto: "33,4 °C", destaque: true },
            { texto: "1.440 W" },
            { texto: "Sem AC" },
          ],
        },
        {
          cenarioId: "paliativo",
          celulas: [
            { texto: "02. Mesma envoltória + AC a 18 °C", destaque: true },
            { texto: "0,85 (grafite)" },
            { texto: "3,70 / 3,31" },
            { texto: "29,3 °C", destaque: true },
            { texto: "2.430 W" },
            { texto: "~R$ 166/mês", destaque: true },
          ],
        },
        {
          cenarioId: "solucao",
          celulas: [
            { texto: "03. Acabamento claro + isolante 5 cm", destaque: true },
            { texto: "0,25 (claro)", destaque: true },
            { texto: "0,78 / 0,64", destaque: true },
            { texto: "24,9 °C", destaque: true },
            { texto: "160 W (−89%)", destaque: true },
            { texto: "~R$ 33/mês", destaque: true },
          ],
        },
      ],
      tituloErros: "3 erros clássicos em fachadas Oeste e coberturas",
      erros: [
        {
          titulo: "1. Pintar fachada Oeste em cinza grafite ou preto sem isolante:",
          texto:
            "eleva a temperatura superficial externa em cerca de 21 °C frente ao branco no pico da tarde (efeito temperatura sol-ar).",
        },
        {
          titulo: "2. Esquecer o isolamento da laje de cobertura:",
          texto:
            "em casas e últimos andares, a cobertura representa frequentemente mais de 40% de todo o calor que entra no imóvel.",
        },
        {
          titulo: "3. Compensar erro de envoltória superdimensionando BTU/h:",
          texto:
            "máquina gigante gela o ar, mas não elimina a radiação da parede quente nem o ruído noturno.",
        },
      ],
      tituloChecklist: "O que exigir no executivo (Checklist)",
      checklist: [
        {
          titulo: "Absortância baixa em paredes/coberturas expostas (α ≤ 0,40):",
          texto:
            "cores claras ou revestimentos frios refletem a maior parte do sol antes que vire calor acumulado.",
        },
        {
          titulo: "Isolamento térmico contínuo (U ≤ 0,85 W/m²·K):",
          texto:
            "em obra nova, fachada ventilada ou EIFS externo; em reforma interna de apartamento, drywall com 5 cm de lã mineral/PET resolve sem alterar fachada.",
        },
        {
          titulo: "Ventilação cruzada noturna (Night Flush):",
          texto:
            "venezianas ou janelas oscilo-batentes com tela permitem aproveitar o ar fresco da noite com segurança.",
        },
      ],
      premissas:
        "*Estudo de caso ilustrativo: suíte cobertura 24 m², 12 m² de parede Oeste + 24 m² de laje exposta, sol de um dia limpo de janeiro em Porto Alegre, até 820 W/m² na parede e 1.080 W/m² na laje (α 0,70), ar externo de 21 a 33 °C no dia e 25 °C às 22h, ar do quarto a 26, 18 e 24 °C nos três cenários; mesma conta do laboratório de física, 8 h/noite (240 h/mês, COP 3,2 · carga média noturna 2,4 kW no paliativo vs 0,48 kW na solução; R$ 0,92/kWh, tarifa de exemplo; o relatório da casa usa a tarifa local quando ela está cadastrada).",
      normas: "Ref.: ABNT NBR 15220-2 · NBR 15575 · ASHRAE 55 (Conforto Radiante)",
    },
    ponteLab: {
      eyebrow: "Veja a onda de calor atravessando a parede",
      descricao:
        "Explore a animação de inércia térmica e teste a diferença entre concreto, bloco cerâmico e parede isolada.",
      ctaLabel: "Abrir Física: Parede quente à noite",
      destinoTipo: "fisica-parede",
    },
  },

  /* ═══════════════════════════════════════════════════════════════════════
   * CASO 04 — HOME OFFICE (AR VICIADO CO₂/VOCs & LUZ CIRCADIANA)
   * ═══════════════════════════════════════════════════════════════════════ */
  {
    id: "office-ar-luz",
    numero: "04",
    tituloCurtoNav: "Home Office",
    subtituloNav: "CO₂, VOCs & Luz",
    badge: "Estudo de Caso 04 · Bem-Estar & Foco · Home Office (17h30)",
    subtituloTecnico: "Cenário didático · Home office 16 m² (44 m³) · 2 ocupantes",
    headline: "Sono às 16h, dor de cabeça e vista cansada: o inimigo invisível no home office",
    intro:
      "Muita gente culpa o excesso de trabalho pelo cansaço mental no fim do dia, quando o problema está no ambiente: ar-condicionado split não renova o oxigênio (CO₂ dispara), marcenaria nova libera VOCs e luz fria dura no teto destrói o foco visual.",
    introDestaque:
      "Compare os 3 cenários e veja como ar renovado e luz em camadas transformam produtividade e saúde.",
    labelRaioX: "Raio-X Ar & Luz",
    hotspotsPos: [
      { id: "ar", x: 78, y: 18, labelCurto: "Ar & CO₂" },
      { id: "tela", x: 48, y: 50, labelCurto: "Tela & Reflexo" },
      { id: "luz", x: 52, y: 14, labelCurto: "Iluminação" },
      { id: "marcenaria", x: 86, y: 58, labelCurto: "Marcenaria & VOCs" },
    ],
    cenarios: {
      base: {
        id: "base",
        ordem: "01",
        tituloCurto: "Sala lacrada + Luz 6500K",
        subtituloCurto: "Split recircula + glare",
        tagStatus: "Fadiga cognitiva & visual",
        tagCor: "bg-rose-600 text-white",
        imagem: "/images/educativo/office-ar-luz-base.webp",
        altImagem:
          "Home office executivo fechado com ar-condicionado split recirculando o ar, iluminação fria 6500K dura no teto causando forte reflexo no monitor e ambiente estéril e cansativo.",
        resumoMorador:
          "Após 2 horas de reunião com a porta fechada, bate sono inexplicável, ardência nos olhos, dor de cabeça leve e o cheiro de 'móvel novo' continua pairando no ar.",
        explicacaoFisica:
          "Split comum apenas resfria e recircula o MESMO ar interno: em 16 m² (44 m³) fechados com 2 pessoas em reunião, o CO₂ chega a ~1.780 ppm em 2 horas (balanço de massa com 17,3 L/h por adulto). Estudos como o Harvard COGfx associam níveis acima de 1.000–1.400 ppm a queda mensurável de desempenho cognitivo; somado a LEDs 6500K e UGR alto, gera fadiga visual.",
        metricas: [
          {
            label: "CO₂ após 2h (2 pessoas)",
            valor: "1.780 ppm",
            detalhe: "Acima de 1.000 ppm já cai foco e tomada de decisão",
            badge: "Ar viciado",
            barraPct: 94,
            nivel: "critico",
            icone: "vento",
          },
          {
            label: "Conforto visual (Luz)",
            valor: "6500K · UGR 24",
            detalhe: "Luz fria dura + ofuscamento direto no monitor",
            nivel: "critico",
            icone: "olho",
          },
          {
            label: "VOCs (marcenaria nova)",
            valor: "920 µg/m³",
            detalhe: "Formaldeído e solventes acumulados sem troca de ar",
            nivel: "critico",
            icone: "sparkles",
          },
          {
            label: "Foco & energia (18h)",
            valor: "−30% foco*",
            detalhe: "Sonolência, fadiga ocular e queda de melatonina",
            nivel: "critico",
            icone: "lua",
          },
        ],
        hotspots: {
          ar: {
            titulo: "Split comum = 0% de renovação de ar",
            valor: "CO₂ sobe para ~1.780 ppm",
            texto:
              "O ar-condicionado split apenas troca calor — ele não puxa ar externo. Com porta e janela fechadas em reunião (2 pessoas), o CO₂ exalado se acumula rapidamente e causa sonolência.",
            severidade: "critico",
          },
          tela: {
            titulo: "Ofuscamento (glare) no monitor",
            valor: "UGR > 22 · Contraste ruim",
            texto:
              "Spots diretos no teto acima da cabeça refletem na tela e obrigam a pupila a se reajustar o tempo todo, causando ardência ocular e cefaleia.",
            severidade: "critico",
          },
          luz: {
            titulo: "Luz fria 6500K dura no fim da tarde",
            valor: "IRC 80 · Pico azul alto",
            texto:
              "Além de deixar a madeira e o travertino sem vida, luz fria intensa após as 17h atrasa a liberação natural de melatonina e prejudica o sono à noite.",
            severidade: "critico",
          },
          marcenaria: {
            titulo: "Emissão de VOCs em sala estanque",
            valor: "TVOC ~920 µg/m³",
            texto:
              "Lacas, colas e MDF padrão E2 liberam compostos orgânicos voláteis por meses. Sem renovação de ar, a concentração fica muito acima do limite WELL (≤ 500 µg/m³).",
            severidade: "critico",
          },
        },
      },
      paliativo: {
        id: "paliativo",
        ordem: "02",
        tituloCurto: "Só fresta & dimmer comum",
        subtituloCurto: "Meia solução instável",
        tagStatus: "Parcial · Sombra & ruído",
        tagCor: "bg-amber-600 text-white",
        imagem: "/images/educativo/office-ar-luz-paliativo.webp",
        altImagem:
          "Mesmo home office com janela entreaberta e luzes frias apenas dimerizadas: o ambiente fica mal iluminado com alto contraste entre a tela brilhante e paredes escuras, e a ventilação unilateral pouco dilui o CO2.",
        resumoMorador:
          "Você diminui a luz do teto para aliviar o reflexo e abre uma fresta na janela. O monitor vira um holofote no escuro cansando ainda mais a vista, entra barulho da rua nas chamadas e o ar quase não circula.",
        explicacaoFisica:
          "Apenas dimerizar luz fria cria excesso de contraste entre a tela (brilhante) e o fundo (escuro), agravando a fadiga ocular. Já uma única fresta sem ventilação cruzada renova pouco ar (< 1 ACH) e traz ruído e poeira urbana (PM2.5) sem filtragem.",
        metricas: [
          {
            label: "CO₂ após 2h",
            valor: "1.340 ppm",
            detalhe: "Fresta unilateral sem fluxo cruzado dilui pouco",
            badge: "Ainda elevado",
            barraPct: 68,
            nivel: "alerta",
            icone: "vento",
          },
          {
            label: "Conforto visual (Luz)",
            valor: "Contraste alto",
            detalhe: "Fundo escuro + tela brilhante cansa a pupila",
            nivel: "alerta",
            icone: "olho",
          },
          {
            label: "VOCs & poeira (PM2.5)",
            valor: "580 µg/m³",
            detalhe: "Sem filtragem entra poeira/ruído urbano",
            nivel: "alerta",
            icone: "sparkles",
          },
          {
            label: "Conforto em reuniões",
            valor: "Ruído + fadiga",
            detalhe: "Interferência externa nas calls e vista cansada",
            nivel: "alerta",
            icone: "lua",
          },
        ],
        hotspots: {
          ar: {
            titulo: "Fresta unilateral sem pressão diferencial",
            valor: "CO₂ ainda em 1.340 ppm",
            texto:
              "Sem outra abertura oposta ou ventilação mecânica, a troca de ar é errática — e você acaba fechando a janela toda vez que entra em reunião por causa do ruído.",
            severidade: "alerta",
          },
          tela: {
            titulo: "Alto contraste tela × fundo escuro",
            valor: "Fadiga ocular em 40 min",
            texto:
              "Trabalhar olhando para um monitor luminoso com a parede atrás escura (razão > 10:1) gera desconforto visual rápido.",
            severidade: "alerta",
          },
          luz: {
            titulo: "Dimmer sem mudar espectro nem direção",
            valor: "Sombra dura na mesa",
            texto:
              "Apenas baixar o brilho de spots diretos deixa o ambiente lúgubre sem oferecer luz indireta equilibrada para o campo visual.",
            severidade: "alerta",
          },
          marcenaria: {
            titulo: "Diluição insuficiente de VOCs",
            valor: "TVOC ~580 µg/m³",
            texto:
              "Os compostos voláteis continuam acima da faixa recomendada para longas jornadas diárias.",
            severidade: "alerta",
          },
        },
      },
      solucao: {
        id: "solucao",
        ordem: "03",
        tituloCurto: "ERV filtrado + Luz em camadas",
        subtituloCurto: "Ar puro & conforto visual",
        tagStatus: "Padrão WELL · Alta clareza mental",
        tagCor: "bg-[#255841] text-white",
        imagem: "/images/educativo/office-ar-luz-solucao.webp",
        altImagem:
          "Mesmo home office transformado com iluminação arquitetônica quente 3000K indireta em camadas sem reflexo no monitor, difusor linear discreto de renovação de ar ERV no teto, toque biofílico e atmosfera serena e produtiva.",
        resumoMorador:
          "Cabeça leve e foco estável até o final do expediente, tela cristalina sem nenhum reflexo, silêncio acústico nas reuniões, ar sempre fresco e transição suave de luz para dormir bem à noite.",
        explicacaoFisica:
          "Um renovador de ar com trocador de calor (ERV 100 m³/h + filtro MERV 13/F7) injeta ar externo filtrado continuamente mantendo o CO₂ em ~760 ppm mesmo com 2 pessoas (~590 ppm com 1 pessoa) e diluindo VOCs em −79% sem desperdiçar o frio do AC. A luz em camadas (sanca indireta + tarefa 3000K IRC > 95 · UGR < 16) elimina o glare e respeita o ciclo circadiano.",
        metricas: [
          {
            label: "CO₂ estabilizado (ERV)",
            valor: "760 ppm",
            detalhe: "ERV 100 m³/h (2 pessoas · abaixo de 800 ppm)",
            badge: "Ar puro · −57%",
            barraPct: 28,
            nivel: "ideal",
            icone: "vento",
          },
          {
            label: "Conforto visual (Luz)",
            valor: "3000K · IRC 97 · UGR 15",
            detalhe: "Luz indireta + tarefa sem reflexo na tela",
            nivel: "ideal",
            icone: "olho",
          },
          {
            label: "VOCs (low-VOC + ERV)",
            valor: "190 µg/m³",
            detalhe: "Marcenaria E0/laca base água + diluição ativa",
            nivel: "ideal",
            icone: "sparkles",
          },
          {
            label: "Foco & sono noturno",
            valor: "Alta performance",
            detalhe: "Zero fadiga ocular + ritmo circadiano preservado",
            nivel: "ideal",
            icone: "lua",
          },
        ],
        hotspots: {
          ar: {
            titulo: "Difusor de Renovação de Ar (ERV 100 m³/h + F7)",
            valor: "CO₂ em ~760 ppm (2 pess.)",
            texto:
              "Renova o ar continuamente com janela fechada, filtra poluição urbana (PM2.5) e recupera até 75% da energia térmica do ar-condicionado (~590 ppm com 1 ocupante).",
            severidade: "ideal",
          },
          tela: {
            titulo: "Monitor 100% legível e sem reflexo",
            valor: "UGR < 16 · Razão 3:1",
            texto:
              "Com luz indireta lavando suavemente a parede de fundo e luminária de tarefa direcionada, o contraste entre tela e entorno fica perfeito para os olhos.",
            severidade: "ideal",
          },
          luz: {
            titulo: "Iluminação circadiana em 3 camadas",
            valor: "4000K dia → 2700K/3000K noite",
            texto:
              "Alta fidelidade de cor (IRC ≥ 95) valoriza a madeira e o travertino, evita ofuscamento e acompanha o relógio biológico ao cair da tarde.",
            severidade: "ideal",
          },
          marcenaria: {
            titulo: "Materiais Low-VOC + Biofilia",
            valor: "TVOC 190 µg/m³ (−79%)",
            texto:
              "MDF baixa emissão (E0/CARB2), tintas e vernizes base água + troca de ar contínua garantem ar limpo desde o primeiro dia pós-obra.",
            severidade: "ideal",
          },
        },
      },
    },
    fichaTecnica: {
      subtitulo:
        "Qualidade do Ar Interior (IAQ · CO₂ / TVOC), iluminação circadiana (CCT / IRC / UGR) e padrão WELL v2",
      colunasTabela: [
        "Cenário",
        "CO₂ (2h)",
        "TVOC (µg/m³)",
        "Luz (CCT / IRC)",
        "Ofuscamento (UGR)",
        "Filtro PM2.5",
      ],
      linhasTabela: [
        {
          cenarioId: "base",
          celulas: [
            { texto: "01. Sala fechada + split + 6500K", destaque: true },
            { texto: "1.780 ppm", destaque: true },
            { texto: "920", destaque: true },
            { texto: "6500K / IRC 80" },
            { texto: "UGR 24 (alto)", destaque: true },
            { texto: "Não" },
          ],
        },
        {
          cenarioId: "paliativo",
          celulas: [
            { texto: "02. Fresta unilateral + dimmer", destaque: true },
            { texto: "1.340 ppm", destaque: true },
            { texto: "580" },
            { texto: "6500K dim / IRC 80" },
            { texto: "Contraste > 10:1", destaque: true },
            { texto: "Não (ruído)" },
          ],
        },
        {
          cenarioId: "solucao",
          celulas: [
            { texto: "03. ERV 100 m³/h F7 + Luz 3000K", destaque: true },
            { texto: "760 ppm", destaque: true },
            { texto: "190 (−79%)", destaque: true },
            { texto: "3000K / IRC 97", destaque: true },
            { texto: "UGR 15 (conforto)", destaque: true },
            { texto: "Sim (MERV 13)", destaque: true },
          ],
        },
      ],
      tituloErros: "3 erros clássicos em home offices de alto padrão",
      erros: [
        {
          titulo: "1. Achar que ar-condicionado split renova o ar:",
          texto:
            "em salas pequenas e vedadas acusticamente, o CO₂ passa de 1.500 ppm em pouco mais de uma hora e meia.",
        },
        {
          titulo: "2. Iluminar tudo com downlights frios (6000K–6500K) no teto:",
          texto:
            "cria ofuscamento em telas, sombras duras em reuniões de vídeo e suprime melatonina no fim da tarde.",
        },
        {
          titulo: "3. Ignorar emissão de VOCs em marcenaria e tintas:",
          texto:
            "vernizes PU solvente e chapas convencionais elevam TVOC por meses após a entrega da obra.",
        },
      ],
      tituloChecklist: "O que exigir no executivo (Checklist)",
      checklist: [
        {
          titulo:
            "Renovação mecânica dedicada (~50 m³/h por pessoa para ficar até 800 ppm):",
          texto:
            "trocador de calor ERV compacto (~100 m³/h para 2 pessoas) com filtro MERV 13/F7 integrado ao forro mantém CO₂ < 800 ppm em silêncio.",
        },
        {
          titulo: "Iluminação em camadas (NBR ISO/CIE 8995-1):",
          texto:
            "300–500 lux na mesa com luz indireta no fundo, luminária de tarefa articulada, IRC ≥ 90–95, UGR ≤ 19 e cena quente (2700K–3000K) após 17h.",
        },
        {
          titulo: "Especificação Low-VOC:",
          texto:
            "exigir tintas, adesivos e lacas base água (certificação GREENGUARD / selo Low-VOC) + purga pós-obra antes da ocupação.",
        },
      ],
      premissas:
        "*Estudo de caso ilustrativo (balanço de massa CO₂ · 17,3 L/h por adulto, baseline externo 420 ppm): home office 16 m² (44 m³), 2 ocupantes por 2 h (0,15 troca de ar por hora no base, 0,6 com a fresta e ERV de 100 m³/h na solução). Ref. cognitiva: estudo Harvard COGfx (Allen et al., 2016).",
      normas: "Ref.: WELL v2 (Air & Light) · ASHRAE 62.1 · ABNT NBR ISO/CIE 8995-1",
    },
    ponteLab: {
      eyebrow: "Simule CO₂, VOCs e Luz com seus próprios números",
      descricao:
        "Abra a Trilha Wellness com os 3 simuladores interativos dedicados para calcular taxa de renovação, diluição de VOCs e luminância.",
      ctaLabel: "Abrir Trilha Wellness (Ar, VOCs & Luz)",
      destinoTipo: "wellness",
    },
  },
];
