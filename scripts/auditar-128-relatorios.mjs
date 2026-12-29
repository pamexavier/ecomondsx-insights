/**
 * Auditoria automática de 128 relatórios renderizados (texto final do RelatorioLaudo):
 * 8 fachadas (N, NE, L, SE, S, SO, O, NO) × casa/apartamento × com/sem vizinhos × com/sem cômodo × Porto Alegre/Fortaleza.
 *
 * Uso: node scripts/auditar-128-relatorios.mjs
 */
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();
const req = createRequire(path.join(ROOT, "package.json"));
const React = req("react");
const { renderToStaticMarkup } = req("react-dom/server");
const { createServer } = await import(
  pathToFileURL(path.join(ROOT, "node_modules/vite/dist/node/index.js")).href
);

const FACHADAS = [
  ["Norte", 0],
  ["Nordeste", 45],
  ["Leste", 90],
  ["Sudeste", 135],
  ["Sul", 180],
  ["Sudoeste", 225],
  ["Oeste", 270],
  ["Noroeste", 315],
];

const CIDADES = [
  { nome: "Porto Alegre", uf: "RS", lat: -30.0346, lng: -51.2177, zona: "2", subzona: "R", codigo: "2R" },
  { nome: "Fortaleza", uf: "CE", lat: -3.7319, lng: -38.5267, zona: "6", subzona: "L", codigo: "6L" },
];

const DIRETRIZES_CONFORTO_EXEMPLO = [
  {
    diretriz: "Ventilação cruzada controlada",
    detalhamento:
      "Aberturas em fachadas opostas ou adjacentes com esquadrias estanques que permitam ventilação ampla no verão e fechamento hermético no inverno.",
  },
  {
    diretriz: "Aproveitamento do ganho solar de inverno com sombreamento seletivo de verão",
    detalhamento:
      "Dimensionar beirais e brises horizontais pelo ângulo de perfil para bloquear o sol alto de verão (dezembro a fevereiro) e permitir o sol baixo de inverno.",
  },
  {
    diretriz: "Isolamento térmico na cobertura e envoltória com inércia térmica moderada a alta",
    detalhamento:
      "A combinação de resistência térmica e capacidade térmica amortece tanto o pico de calor das tardes de verão quanto o resfriamento noturno no inverno.",
  },
];

const DIRETRIZES_RESILIENCIA_EXEMPLO = [
  {
    diretriz: "Coberturas metálicas ancoradas com sistema anti-arrancamento",
    detalhamento:
      "Fixação reforçada de telhas metálicas e calhas conforme isopletas da ABNT NBR 6123 para rajadas severas.",
  },
  {
    diretriz: "Implementação de fechamento emergencial",
    detalhamento:
      "Sistemas de persianas integradas ou venezianas externas robustas capazes de proteger os panos de vidro durante tempestades severas.",
  },
  {
    diretriz: "Estanqueidade das esquadrias e vedações",
    detalhamento:
      "Perfis com vedação perimetral dupla para impedir infiltração de água de chuva sob pressão de vento.",
  },
];

const diffAng = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

function htmlParaTexto(html) {
  return html
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extrairPaginas(html) {
  const paginas = [];
  const re = /<section\s+id="([^"]+)"\s+class="pdf-page[^"]*">/gi;
  const matches = [...html.matchAll(re)];
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index;
    const end = i + 1 < matches.length ? matches[i + 1].index : html.length;
    const chunk = html.slice(start, end);
    paginas.push({ id: matches[i][1], html: chunk, texto: htmlParaTexto(chunk) });
  }
  return paginas;
}

const server = await createServer({
  root: ROOT,
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
});

try {
  const climaMod = await server.ssrLoadModule("/src/lib/climaBrasil.ts");
  const fictMod = await server.ssrLoadModule("/src/data/exemploImovelFicticio.ts");
  const solMod = await server.ssrLoadModule("/src/utils/solComodo.ts");
  const durMod = await server.ssrLoadModule("/src/utils/duracaoSolar.ts");
  const wellMod = await server.ssrLoadModule("/src/components/laudo/PaginaWellnessInterno.tsx");
  const relMod = await server.ssrLoadModule("/src/components/laudo/RelatorioLaudo.tsx");

  const RelatorioLaudo = relMod.default;
  const { listarPaginasLaudo } = relMod;

  const perfilComViz = fictMod.calcularPerfilQuarteiraoFicticio(fictMod.QUARTEIRAO_FICTICIO, 2);
  const perfilSemViz = [];

  const ambienteTeste = {
    id: "sala-1",
    nome: "Sala de estar",
    config: {
      ...wellMod.criarConfigWellnessPadrao("sala", true),
      modoBase: "projeto",
      larguraM: 4.0,
      comprimentoM: 3.2,
      peDireitoM: 2.7,
      larguraJanelaM: 1.5,
      peitorilM: 0.9,
      topoJanelaM: 2.1,
      posicaoJanela: "centro",
      confirmacaoMedidas: {
        larguraM: true,
        comprimentoM: true,
        peDireitoM: true,
        larguraJanelaM: true,
        peitorilM: true,
        topoJanelaM: true,
      },
      tipoVidro: "comum",
      ventilacao: "fechado",
      paleta: "media",
      ocupantes: 2,
    },
  };

  const climaPorCidade = {};
  for (const c of CIDADES) {
    const res = climaMod.resolverClimaParaEndereco({
      municipio: c.nome,
      uf: c.uf,
      lat: c.lat,
      lng: c.lng,
    });
    const risco = climaMod.calcularRiscoCondensacao(res.estacao, res.municipioMatch?.altitude);
    const extremos = climaMod.extremosMediosEstacao(res.estacao);
    climaPorCidade[c.nome] = { clima: res, risco, extremos };
  }

  let total = 0;
  let passaram = 0;
  const falhasPorRegra = new Map();
  const exemplosFalha = [];

  const registrar = (regra, combo, detalhe) => {
    falhasPorRegra.set(regra, (falhasPorRegra.get(regra) || 0) + 1);
    if (exemplosFalha.filter((e) => e.regra === regra).length < 6) {
      exemplosFalha.push({ regra, combo, detalhe });
    }
  };

  for (const cidade of CIDADES) {
    const { clima, risco, extremos } = climaPorCidade[cidade.nome];
    for (const [nomeFachada, az] of FACHADAS) {
      for (const ehApto of [false, true]) {
        for (const comViz of [false, true]) {
          for (const comComodo of [false, true]) {
            total++;
            const combo = `${cidade.nome}|${nomeFachada}(${az}°)|${ehApto ? "apto" : "casa"}|${comViz ? "comViz" : "semViz"}|${comComodo ? "comComodo" : "semComodo"}`;
            const perfil = comViz ? perfilComViz : perfilSemViz;
            const ambientes = comComodo ? [ambienteTeste] : [];

            const duracoes = durMod.calcularDuracaoSolarEstacoes({
              lat: cidade.lat,
              lng: cidade.lng,
              uf: cidade.uf,
              azimuteFachada: az,
              perfilHorizonte: perfil,
              passoMin: 1,
            });

            const setores = FACHADAS.map(([direcao, azAlvo]) => {
              const pts = perfil.filter(
                (pt) => !pt.referenciaNaoEncontrada && pt.anguloObstrucaoGraus > 0 && diffAng(pt.azimute, azAlvo) <= 22.5,
              );
              const pico = pts.reduce(
                (m, pt) => (!m || pt.anguloObstrucaoGraus > m.anguloObstrucaoGraus ? pt : m),
                null,
              );
              const atras = diffAng(azAlvo, az) > 90;
              return { direcao, pico, afetaFachada: !atras && Boolean(pico), atrasDaFachada: atras, bloqueio: null };
            });

            const paginas = listarPaginasLaudo({
              temClima: Boolean(clima),
              temEntorno: comViz,
              temVista3D: false,
              ambientes,
              telhadoCompartilhado: ehApto,
              incluirPotencialCondominio: false,
            });

            const dados = {
              zona: cidade.zona,
              subzona: cidade.subzona,
              codigo_zona: cidade.codigo,
              municipio: cidade.nome,
              uf: cidade.uf,
              caracteristica: ehApto ? "Apartamento" : "Casa",
              resumo_climatico: "Clima regional de referência para auditoria de relatório.",
              desafio_inverno: "Atenção ao conforto térmico nos meses mais frios.",
              desafio_verao: "Atenção ao ganho térmico nos meses mais quentes.",
              diretrizes_conforto_detalhadas: DIRETRIZES_CONFORTO_EXEMPLO,
              diretrizes_resiliencia_detalhadas: DIRETRIZES_RESILIENCIA_EXEMPLO,
            };

            const html = renderToStaticMarkup(
              React.createElement(RelatorioLaudo, {
                containerRef: { current: null },
                modoA4: true,
                paginas,
                nomeProjeto: `Teste ${combo}`,
                endereco: `${cidade.nome}, ${cidade.uf}`,
                cidade: cidade.nome,
                uf: cidade.uf,
                codigoLaudo: "TST-128",
                dados,
                zona: cidade.zona,
                zonaCodigo: cidade.codigo,
                fachadaInformada: nomeFachada,
                rotuloFachada: `${nomeFachada} (${az}°)`,
                azimuteFachada: az,
                azimuteInformado: az,
                andar: ehApto ? 3 : 1,
                alturaJanelaM: ehApto ? 10.5 : 1.5,
                entornoPlanta: null,
                clima,
                risco,
                extremos,
                calculoSolar: {},
                percentualSol: null,
                relevoReal: comViz,
                perfil,
                setores,
                obstrucao: null,
                mapaAereo: null,
                mapaBruto: null,
                raioEntornoM: 60,
                lat: cidade.lat,
                lng: cidade.lng,
                anoRelevo: comViz ? 2024 : null,
                relevoAntigo: false,
                prediosSimulados: [],
                vista3D: null,
                ambientes,
                telhadoCompartilhado: ehApto,
                incluirPotencialCondominio: false,
                areaTelhado: { areaM2: 120, origem: "referencia" },
                chuvaMm: clima.estacao?.chuvaAnualMm ?? 1500,
                radiacaoDiariaWhM2: 4600,
                fotovoltaico: null,
                economiaSolar: null,
                economiaAgua: null,
                fluxoSolar: null,
                exemploFicticio: false,
              }),
            );

            const pags = extrairPaginas(html);
            if (pags.length < 8) {
              throw new Error(`Parser extraiu apenas ${pags.length} páginas em ${combo}`);
            }
            let comboOk = true;
            const fail = (regra, det) => {
              comboOk = false;
              registrar(regra, combo, det);
            };

            // Regra 4: palavras proibidas em qualquer página
            const reProib = /\b(garante|elimina|zero|saud[áa]vel|comprovado|undefined|NaN|null)\b/gi;
            for (const pg of pags) {
              const hits = pg.texto.match(reProib);
              if (hits) {
                const idx = pg.texto.search(reProib);
                fail("R4_palavra_proibida", `[${pg.id}] ${[...new Set(hits)].join(",")} -> "...${pg.texto.slice(Math.max(0, idx - 30), idx + 50)}..."`);
              }
            }

            // Regra 8 (Recado 29): nenhuma reticência "…" cortando frase em qualquer página
            for (const pg of pags) {
              if (pg.texto.includes("…")) {
                const idx = pg.texto.indexOf("…");
                fail("R8_reticencias", `[${pg.id}] "...${pg.texto.slice(Math.max(0, idx - 35), idx + 25)}..."`);
              }
            }

            // Regra 7: siglas proibidas na capa
            const capa = pags.find((p) => p.id === "relatorio-capa");
            if (capa) {
              const reSigla = /\b(U|UR|FLD|HSA|VSA|ERV)\b/g;
              const hits = capa.texto.match(reSigla);
              if (hits) {
                const idx = capa.texto.search(reSigla);
                fail("R7_sigla_capa", `${[...new Set(hits)].join(",")} -> "...${capa.texto.slice(Math.max(0, idx - 30), idx + 45)}..."`);
              }
            }

            // Regra 3: apartamento não pode citar cobertura, telhado, caixa d'água, energia ou chuva como tarefa do morador
            if (ehApto) {
              const paginasTarefa = pags.filter((p) =>
                ["relatorio-capa", "relatorio-zona", "relatorio-comodos", "relatorio-plano", "relatorio-recursos"].includes(p.id),
              );
              const reApto = /\b(coberturas?|telhados?|caixas?\s*d['’]?\s*[áa]gua|fotovoltaic\w*|pain[ée]is?\s+solar\w*|capta[çc][ãa]o\s+de\s+[áa]gua|aproveitamento\s+de\s+[áa]gua|cisterna|energia\s+solar|economia\s+de\s+energia|economia\s+de\s+[áa]gua)\b/gi;
              for (const pg of paginasTarefa) {
                const hits = pg.texto.match(reApto);
                if (hits) {
                  const idx = pg.texto.search(reApto);
                  fail("R3_apto_tarefa_proibida", `[${pg.id}] ${[...new Set(hits)].join(",")} -> "...${pg.texto.slice(Math.max(0, idx - 35), idx + 55)}..."`);
                }
              }
            }

            // Regra 1 + 9: frase não pode juntar períodos separados nem chamar período que acaba antes de 12h de "começo da tarde"
            for (const pg of pags) {
              const reRange = /(\d{2})h(\d{2})\s*(?:a|–|-|até|e)\s*(\d{2})h(\d{2})/g;
              let rm;
              while ((rm = reRange.exec(pg.texto)) !== null) {
                const ini = Number(rm[1]) * 60 + Number(rm[2]);
                const fim = Number(rm[3]) * 60 + Number(rm[4]);
                if (fim - ini > 480 && duracoes.Verao.intervalosComVizinhos.length >= 2) {
                  const ivs = duracoes.Verao.intervalosComVizinhos;
                  if (Math.abs(ini - ivs[0].inicioMin) <= 10 && Math.abs(fim - ivs[ivs.length - 1].fimMin) <= 10) {
                    fail("R1_juntou_periodos", `[${pg.id}] "${rm[0]}" juntou blocos separados`);
                  }
                }
              }
              const reTardeManha = /come[çc]o\s+da\s+tarde\s*\((\d{2})h(\d{2})\s*(?:a|–|-)\s*(\d{2})h(\d{2})\)/gi;
              let tm;
              while ((tm = reTardeManha.exec(pg.texto)) !== null) {
                const fim = Number(tm[3]) * 60 + Number(tm[4]);
                if (fim <= 12 * 60) {
                  fail("R9_manha_chamada_tarde", `[${pg.id}] "${tm[0]}" termina antes do meio-dia`);
                }
              }
            }

            // Regra 2 (fortalecida pelo Recado 29): comparar o andar analisado em relatorio-andares com a CAPA e com duracoes
            const pgAndares = pags.find((p) => p.id === "relatorio-andares");
            if (pgAndares && capa) {
              const verEsp = durMod.formatarDuracaoHorasBr(duracoes.Verao.horasSolComVizinhos);
              const invEsp = durMod.formatarDuracaoHorasBr(duracoes.Inverno.horasSolComVizinhos);
              if (!pgAndares.texto.includes(verEsp) || !pgAndares.texto.includes(invEsp)) {
                fail("R2_numero_diferente_andares", `esperado ver=${verEsp} inv=${invEsp}`);
              }
            }

            // Regra 10 (Recado 31): a capa cobre as 4 datas-chave e o dia 15 dos 12 meses
            const mensal = solMod.calcularSolMensalDia15({
              lat: cidade.lat,
              lng: cidade.lng,
              uf: cidade.uf,
              azimuteFachada: az,
              perfilHorizonte: perfil,
              passoMin: 1,
            });
            const dias = [...Object.values(duracoes), ...mensal.meses];
            const maxAno = Math.max(...dias.map((d) => d.horasSolComVizinhos));
            const minAno = Math.min(...dias.map((d) => d.horasSolComVizinhos));
            if (capa && maxAno >= 0.1) {
              const f1 = (v) => (Math.round(v * 10) / 10).toFixed(1).replace(".", ",");
              const maxFmt = durMod.formatarDuracaoHorasBr(maxAno);
              const faixa = maxAno - minAno < 0.15 ? maxFmt : `${minAno < 0.05 ? "0" : f1(minAno)} a ${maxFmt}`;
              if (!capa.texto.includes(faixa)) fail("R10_faixa_capa", `esperado "${faixa}"`);

              // Nenhum horário mensal (>= 5 min) fora do que a página "Quando o sol entra" anuncia
              const lead = pags.find((p) => p.id === "relatorio-horas")?.html.match(/class="lead">([^<]*)</)?.[1] ?? "";
              const ditos = [...lead.matchAll(/(\d{2})h(\d{2})/g)].map((m) => Number(m[1]) * 60 + Number(m[2]));
              const ivs = dias.flatMap((d) => d.intervalosComVizinhos).filter((iv) => iv.fimMin - iv.inicioMin >= 5);
              if (
                ditos.length &&
                ivs.length &&
                (Math.min(...ivs.map((i) => i.inicioMin)) < Math.min(...ditos) ||
                  Math.max(...ivs.map((i) => i.fimMin)) > Math.max(...ditos))
              ) {
                fail("R10_horario_fora", `lead "${lead}"`);
              }
              // Regra 12: não falar em sombra no meio do dia se há sol entre 12h e 13h em alguma época
              if (ivs.some((i) => i.inicioMin < 13 * 60 && i.fimMin > 12 * 60)) {
                const pg = pags.find((p) => /sombra no meio do dia/.test(p.texto));
                if (pg) fail("R12_sombra_meio_dia", `[${pg.id}] há sol entre 12h e 13h`);
              }
              if (/vários períodos do dia/.test(capa.texto)) fail("R11_manchete_vaga", "manchete genérica");
              const manchete = capa.texto.match(/Sol direto (da manhã[^,]*?),/)?.[1];
              const bloco = capa.texto.match(/Sol (da manhã[^(]*?) \(/)?.[1];
              if (manchete && bloco && manchete !== bloco) fail("R11_manchete_diverge", `"${manchete}" x "${bloco}"`);
            }

            // Regra 5: "verão" com data fora de dez-fev ou "inverno" fora de jun-ago
            for (const pg of pags) {
              const reVerData = /ver[ãa]o[^.]{0,40}\b(\d{2})\/(\d{2})\b/gi;
              let vm;
              while ((vm = reVerData.exec(pg.texto)) !== null) {
                if (![12, 1, 2].includes(Number(vm[2]))) {
                  fail("R5_verao_fora_mes", `[${pg.id}] "${vm[0]}"`);
                }
              }
              const reInvData = /inverno[^.]{0,40}\b(\d{2})\/(\d{2})\b/gi;
              let im;
              while ((im = reInvData.exec(pg.texto)) !== null) {
                if (![6, 7, 8].includes(Number(im[2]))) {
                  fail("R5_inverno_fora_mes", `[${pg.id}] "${im[0]}"`);
                }
              }
            }

            // Regra 6: soma piso + paredes = 100%
            for (const pg of pags.filter((p) => p.id.startsWith("relatorio-sol-comodo-"))) {
              // Cada horário da frase de abertura ("às 08h, 79% ... e 21% ...") precisa somar 100%
              const lead = pg.html.match(/class="lead">([^<]*)</)?.[1] ?? "";
              for (const trecho of lead.split(";")) {
                const partes = [...trecho.matchAll(/(\d+)%/g)].map((m) => Number(m[1]));
                const soma = partes.reduce((x, y) => x + y, 0);
                if (partes.length && soma !== 100) {
                  fail("R6_soma_diferente_100", `[${pg.id}] "${trecho}" soma=${soma}%`);
                }
              }
            }

            if (comboOk) passaram++;
          }
        }
      }
    }
  }

  console.log(`\n=== AUDITORIA 128 RELATÓRIOS ===`);
  console.log(`Total: ${total} | Passaram: ${passaram} | Com falha: ${total - passaram}`);
  console.log("Falhas por regra:", Object.fromEntries(falhasPorRegra));
  if (exemplosFalha.length > 0) {
    console.log("\nAmostra de falhas:");
    for (const e of exemplosFalha) {
      console.log(`  [${e.regra}] (${e.combo}) => ${e.detalhe}`);
    }
    process.exitCode = 1;
  }
} finally {
  await server.close();
}
