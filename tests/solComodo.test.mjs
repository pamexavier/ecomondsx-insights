import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

const ROOT = process.cwd();

function loadTsModule(relPath, mocks = {}) {
  const fullPath = path.join(ROOT, relPath);
  const source = fs.readFileSync(fullPath, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: fullPath,
  });
  const mod = { exports: {} };
  const customRequire = (spec) => {
    if (spec in mocks) return mocks[spec];
    if (spec.startsWith("@/")) {
      const rel = spec.replace(/^@\//, "src/");
      if (rel.endsWith(".json") && fs.existsSync(path.join(ROOT, rel))) {
        return JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
      }
      const target = rel + ".ts";
      if (fs.existsSync(path.join(ROOT, target))) return loadTsModule(target, mocks);
    }
    throw new Error(`Unexpected require in test: ${spec}`);
  };
  const fn = new vm.Script(
    `(function(exports, require, module) {\n${outputText}\n})`,
    { filename: fullPath },
  ).runInThisContext();
  fn(mod.exports, customRequire, mod);
  return mod.exports;
}

const duracaoSolar = loadTsModule("src/utils/duracaoSolar.ts");
const solComodo = loadTsModule("src/utils/solComodo.ts", {
  "@/utils/duracaoSolar": duracaoSolar,
});
const wellnessLib = loadTsModule("src/lib/wellness.ts", {
  "@/data/wellness": {
    CONSTANTES_AR: { co2ExternoPpm: { valor: 420 } },
    CONSTANTES_LUZ: {
      anguloCeuPadraoGraus: { valor: 65 },
      refletanciaMediaInterna: { valor: 0.5 },
      fatorManutencaoEsquadria: { valor: 0.8 },
      iluminanciaExternaCeuEncobertoLux: { valor: 10000 },
    },
  },
});

// Coordenadas aproximadas de Porto Alegre e perfil DSM do caso c4ac2d05 (fachada Sul 162°)
const LAT_POA = -30.02;
const LNG_POA = -51.18;
const PERFIL_C4AC = [
  { azimute: 72, anguloObstrucaoGraus: 21.9 },
  { azimute: 82, anguloObstrucaoGraus: 13.9 },
  { azimute: 92, anguloObstrucaoGraus: 0 },
  { azimute: 102, anguloObstrucaoGraus: 0 },
  { azimute: 112, anguloObstrucaoGraus: 0 },
  { azimute: 122, anguloObstrucaoGraus: 0 },
  { azimute: 132, anguloObstrucaoGraus: 0 },
  { azimute: 142, anguloObstrucaoGraus: 3.7 },
  { azimute: 152, anguloObstrucaoGraus: 4.6 },
  { azimute: 162, anguloObstrucaoGraus: 9.2 },
  { azimute: 172, anguloObstrucaoGraus: 0.5 },
  { azimute: 182, anguloObstrucaoGraus: 0 },
  { azimute: 192, anguloObstrucaoGraus: 0 },
  { azimute: 202, anguloObstrucaoGraus: 8.2 },
  { azimute: 212, anguloObstrucaoGraus: 0 },
  { azimute: 222, anguloObstrucaoGraus: 0 },
  { azimute: 232, anguloObstrucaoGraus: 0 },
  { azimute: 242, anguloObstrucaoGraus: 1.1 },
  { azimute: 252, anguloObstrucaoGraus: 3.3 },
];

test("Etapa 2 · Sol mensal dia 15 para c4ac2d05 (162°) bate com pvlib dentro de 0,1 h", () => {
  const refPvlib = [4.6, 3.3, 0.9, 0, 0, 0, 0, 0, 0, 2.8, 4.2, 5.2];
  const res = solComodo.calcularSolMensalDia15({
    lat: LAT_POA,
    lng: LNG_POA,
    uf: "RS",
    azimuteFachada: 162,
    perfilHorizonte: PERFIL_C4AC,
    passoMin: 1,
  });
  assert.ok(res);
  assert.equal(res.meses.length, 12);
  for (let i = 0; i < 12; i++) {
    const obt = res.meses[i].horasSolComVizinhos;
    const esp = refPvlib[i];
    const diff = Math.abs(obt - esp);
    assert.ok(
      diff <= 0.1,
      `Mês ${i + 1} (${res.meses[i].mesCurto}): obtido ${obt}h vs ref ${esp}h (diff ${diff.toFixed(2)}h)`,
    );
  }
  assert.equal(res.periodoAnual.temSolNoAno, true);
  assert.equal(res.periodoAnual.anoTodo, false);
  assert.match(res.periodoAnual.resumoTexto, /09 a .*03/);
});

test("Etapa 2 · Penetração 3D em 21/12 (162°, topo 2,10 m): 7h ~3,4 m (4% piso), 8h ~1,6 m (42% piso), 9h ~0,8 m (85% piso) e mancha na parede", () => {
  const analise = solComodo.calcularAnaliseSolComodo({
    lat: LAT_POA,
    lng: LNG_POA,
    uf: "RS",
    azimuteFachada: 162,
    perfilHorizonte: PERFIL_C4AC,
    dimensoes: {
      larguraM: 4.0,
      comprimentoM: 3.2,
      peDireitoM: 2.7,
      larguraJanelaM: 1.5,
      peitorilM: 0.9,
      topoJanelaM: 2.1,
      posicaoJanela: "centro",
    },
    mesReferencia: 12,
    diaReferencia: 21,
  });
  assert.ok(analise);
  assert.equal(analise.horariosDestaque.length, 3);

  const h7 = analise.horariosDestaque.find((h) => h.hora === 7);
  const h8 = analise.horariosDestaque.find((h) => h.hora === 8);
  const h9 = analise.horariosDestaque.find((h) => h.hora === 9);
  assert.ok(h7 && h8 && h9, `Esperados 7h, 8h, 9h; obtidos: ${analise.horariosDestaque.map((h) => h.horaLabel).join(", ")}`);

  assert.ok(Math.abs(h7.alcancePerpendicularSemRecorteM - 3.4) <= 0.25, `7h esperado ~3,4 m, obtido ${h7.alcancePerpendicularSemRecorteM} m`);
  assert.ok(Math.abs(h8.alcancePerpendicularSemRecorteM - 1.6) <= 0.2, `8h esperado ~1,6 m, obtido ${h8.alcancePerpendicularSemRecorteM} m`);
  assert.ok(Math.abs(h9.alcancePerpendicularSemRecorteM - 0.8) <= 0.2, `9h esperado ~0,8 m, obtido ${h9.alcancePerpendicularSemRecorteM} m`);

  // Fração no piso vs parede direita (de quem olha para fora)
  assert.equal(h7.atingeParedeLateral, true);
  assert.equal(h7.ladoParedeLateral, "direita");
  assert.ok(h7.percentualNoPiso >= 2 && h7.percentualNoPiso <= 8, `7h piso esperado ~4%, obtido ${h7.percentualNoPiso}%`);
  assert.ok(h8.percentualNoPiso >= 35 && h8.percentualNoPiso <= 50, `8h piso esperado ~42%, obtido ${h8.percentualNoPiso}%`);
  assert.ok(h9.percentualNoPiso >= 78 && h9.percentualNoPiso <= 92, `9h piso esperado ~85%, obtido ${h9.percentualNoPiso}%`);
  assert.ok(h7.poligonoParede.length >= 3, "Deve calcular polígono da mancha na parede lateral às 7h");
  assert.ok(h7.alcanceRealPisoM < h7.alcancePerpendicularSemRecorteM, "Parede lateral deve limitar o alcance no piso às 7h");

  // Recomendações numéricas (beiral ~2 m e aletas verticais 1:1) sem jargão HSA/VSA no texto principal
  assert.ok(analise.recomendacoes.some((r) => /Beiral horizontal exigiria ~2/i.test(r.titulo)));
  assert.ok(analise.recomendacoes.some((r) => /Aletas verticais/i.test(r.titulo)));
  for (const r of analise.recomendacoes) {
    assert.doesNotMatch(r.detalhe, /\bHSA\b|\bVSA\b/);
  }
});

test("Recado 17 · Relatório completo preservado (com e sem cômodo), sem bloqueio de PDF, sem rótulo Anexo, sem 420 fixo e confirmação de todas as 6 medidas", () => {
  const ofusc = wellnessLib.avaliarOfuscamentoQualitativo({
    orientacao: "S",
    percentualVidro: 25,
    reducaoSolarBrise: 0,
    posicaoJanelas: "centro",
    tvVidro: 0.88,
    horasSolDiretoMaxDia: 5.3,
  });
  assert.notEqual(ofusc.nivel, "Baixo", "Fachada sul com 5,3 h de sol direto no verão não deve ter risco Baixo de ofuscamento");
  assert.doesNotMatch(ofusc.resumo, /Leste\/Oeste/);

  // Irradiância de pico na fachada calculada (Meinel + difusa), sem constante 420 arbitrária
  const irr = solComodo.calcularIrradianciaPicoFachadaWm2({
    lat: LAT_POA,
    lng: LNG_POA,
    uf: "RS",
    azimuteFachada: 162,
    perfilHorizonte: PERFIL_C4AC,
  });
  assert.ok(irr.picoWm2 > 250 && irr.picoWm2 < 700, `Irradiância de pico calculada inesperada: ${irr.picoWm2}`);
  assert.match(irr.fonte, /Meinel/i);

  const wellnessRoute = fs.readFileSync(path.join(ROOT, "src/routes/wellness-analise-solar.tsx"), "utf8");
  assert.doesNotMatch(wellnessRoute, /Configure e inclua pelo menos 1 cômodo/);
  assert.doesNotMatch(wellnessRoute, /incluirAnexoTecnico/);

  const paginaWell = fs.readFileSync(path.join(ROOT, "src/components/laudo/PaginaWellnessInterno.tsx"), "utf8");
  assert.doesNotMatch(paginaWell, /\?\s*420\s*:/);
  assert.match(paginaWell, /todasMedidasConfirmadas/);

  const relatorio = fs.readFileSync(path.join(ROOT, "src/components/laudo/RelatorioLaudo.tsx"), "utf8");
  assert.doesNotMatch(relatorio, /Autonomia natural/);
  assert.doesNotMatch(relatorio, /"Nível na NBR 15575"/);
  assert.doesNotMatch(relatorio, /Anexo:/);
  assert.doesNotMatch(relatorio, /incluirAnexoTecnico/);

  // Toda página que existia em 486ad7c continua existindo em listarPaginasLaudo (com e sem cômodo)
  const ids486 = [
    "relatorio-capa",
    "relatorio-zona",
    "relatorio-ano",
    "relatorio-umidade",
    "relatorio-carta",
    "relatorio-horas",
    "relatorio-entorno",
    "relatorio-3d",
    "relatorio-comodos",
    "relatorio-recursos",
    "relatorio-plano",
    "relatorio-normas",
  ];
  for (const id of ids486) {
    assert.ok(relatorio.includes(`id: "${id}"`), `listarPaginasLaudo deve manter a página ${id}`);
  }
  // E a nova página mensal + ordem do cômodo (sol -> luz -> vidro e ar)
  assert.ok(relatorio.includes('id: "relatorio-sol-mensal"'));
  const idxSol = relatorio.indexOf("relatorio-sol-comodo-${a.id}");
  const idxLuz = relatorio.indexOf("relatorio-luz-${a.id}");
  const idxAr = relatorio.indexOf("relatorio-ar-${a.id}");
  assert.ok(idxSol > 0 && idxLuz > idxSol && idxAr > idxLuz, "Ordem do cômodo deve ser sol no cômodo -> luz natural -> vidro e ar");

  // Recado 19: sem 9.700 lux numérico (0,22), meta dupla para Quarto/Home Office e premissa de 110 W/m²
  assert.doesNotMatch(relatorio, /Cerca de \$\{n0\(luz\.luxSolDiretoPico\)\}/);
  assert.doesNotMatch(paginaWell, /luxSolDiretoPico\.toLocaleString/);
  assert.match(relatorio, /Quando o sol bate na mesa ou na tela, ofusca/);
  assert.match(relatorio, /usoDuploEscritorio/);
  assert.match(irr.fonte, /premissa adotada de 110 W\/m²/i);
});

test("Recado 19 · Quarteirão fictício gera perfil fino (2° = 180 direções) e classificação solar a partir dos volumes 3D", () => {
  const fict = loadTsModule("src/data/exemploImovelFicticio.ts");
  const perfil = fict.calcularPerfilQuarteiraoFicticio();
  assert.equal(perfil.length, 180);
  // Torre Norte girada 40° (cx=10.34, cy=27.88, h=26m) a ~20°..30° gera obstrução > 30° acima da janela (10,5m)
  const pFrente = perfil.find((p) => p.azimute === 30);
  assert.ok(pFrente && pFrente.anguloObstrucaoGraus > 30 && pFrente.distanciaObstaculoMetros < 25);
  // Árvore da calçada / vizinhos à frente no quadrante Leste/NE
  const pDir = perfil.find((p) => p.azimute === 100);
  assert.ok(pDir && pDir.anguloObstrucaoGraus > 10 && pDir.distanciaObstaculoMetros < 25);

  const { classificacao, percentualIluminacao } = fict.calcularClassificacaoQuarteiraoFicticio(
    fict.QUARTEIRAO_FICTICIO,
    perfil,
  );
  assert.ok(classificacao.Verao && classificacao.Inverno && classificacao.Outono && classificacao.Primavera);
  assert.ok(percentualIluminacao > 10 && percentualIluminacao < 80);

  // A3: média ponderada de obstrução em frente à janela (±60° de 40°) é menor que o pico isolado (38,2° ao Norte)
  const obsMedia = solComodo.calcularAnguloObstrucaoMedioFachada(perfil, 40);
  assert.ok(obsMedia.anguloMedioGraus != null && obsMedia.anguloMedioGraus < 30 && obsMedia.anguloMedioGraus > 10);
});

test("Recado 21 e 23 · A1 (5 fachadas verão vs anual + temp compatível), A2 (média mensal vs noite fria), 21.1 (sem contradição) e 21.2 (parede do fundo)", () => {
  // A1: 5 fachadas em Porto Alegre sem obstáculos — pico de verão usa só dez–fev, não junho
  const poaLat = -30.0346;
  const poaLng = -51.2177;
  const n0 = solComodo.calcularIrradianciaPicoFachadaWm2({ lat: poaLat, lng: poaLng, uf: "RS", azimuteFachada: 0 });
  const ne40 = solComodo.calcularIrradianciaPicoFachadaWm2({ lat: poaLat, lng: poaLng, uf: "RS", azimuteFachada: 40 });
  const no315 = solComodo.calcularIrradianciaPicoFachadaWm2({ lat: poaLat, lng: poaLng, uf: "RS", azimuteFachada: 315 });
  const l90 = solComodo.calcularIrradianciaPicoFachadaWm2({ lat: poaLat, lng: poaLng, uf: "RS", azimuteFachada: 90 });
  const s162 = solComodo.calcularIrradianciaPicoFachadaWm2({ lat: poaLat, lng: poaLng, uf: "RS", azimuteFachada: 162 });

  assert.ok(n0.picoWm2 < 460 && n0.picoAnualWm2 > 700, `Norte 0°: verão=${n0.picoWm2}, anual=${n0.picoAnualWm2}`);
  assert.ok(ne40.picoWm2 < 650 && ne40.picoAnualWm2 > 700, `NE 40°: verão=${ne40.picoWm2}, anual=${ne40.picoAnualWm2}`);
  assert.ok(no315.picoWm2 < 650 && no315.picoAnualWm2 > 700, `NO 315°: verão=${no315.picoWm2}, anual=${no315.picoAnualWm2}`);
  assert.ok(l90.picoWm2 > 700, `Leste 90°: verão=${l90.picoWm2}`);
  assert.ok(s162.picoWm2 > 420 && s162.picoWm2 < 490, `Sul 162°: verão=${s162.picoWm2}`);

  // Temperatura externa compatível com a hora (7h15 não soma 31 °C)
  const t715 = solComodo.estimarTemperaturaExternaNaHora(7.25, 20.5, 31.0);
  assert.ok(t715 < 24, `Temperatura às 7h15 deveria ser < 24 °C, obtida ${t715} °C`);
  const t15 = solComodo.estimarTemperaturaExternaNaHora(15, 20.5, 31.0);
  assert.equal(t15, 31.0);

  // A2: média mensal vs noite fria em Porto Alegre
  const climaBrasil = loadTsModule("src/lib/climaBrasil.ts");
  const poa = climaBrasil.resolverClimaParaEndereco({ municipio: "Porto Alegre", uf: "RS" });
  const mofo = climaBrasil.calcularRiscoCondensacaoRelatorio(poa.estacao, poa.municipioMatch?.altitude);
  assert.equal(mofo.mediaMensal.concreto72.mesesRiscoMofo, 5);
  assert.equal(mofo.mediaMensal.blocoCeramico72.mesesRiscoMofo, 3);
  assert.equal(mofo.mediaMensal.concreto60.mesesRiscoMofo, 0);
  assert.ok(mofo.mediaMensal.concreto72.tempCantoFrioC > mofo.mediaMensal.concreto72.pontoOrvalhoC);
  assert.equal(mofo.noiteFria.concreto72.mesesRiscoMofo, 8);
  assert.equal(mofo.noiteFria.blocoCeramico72.mesesRiscoMofo, 6);
  assert.equal(mofo.noiteFria.concreto60.mesesRiscoMofo, 3);

  // 21.1: sem frases contraditórias nem "saudável" em conteudoLaudo.ts
  const conteudo = fs.readFileSync(path.join(ROOT, "src/components/laudo/conteudoLaudo.ts"), "utf8");
  assert.doesNotMatch(conteudo, /sombra fresca à tarde|perde radiação direta após o meio-dia|6h às 9h|saudável/i);

  // 21.2: parede do fundo somada no percentual total (100%)
  const penFundo = solComodo.calcularPenetracaoHorario({
    hora: 10,
    elevacaoGraus: 25,
    azimuteSolarGraus: 40,
    azimuteFachada: 40,
    dimensoes: { larguraM: 4.0, comprimentoM: 3.2, peDireitoM: 2.7, larguraJanelaM: 1.5, peitorilM: 0.9, topoJanelaM: 2.1, posicaoJanela: "centro" },
  });
  assert.ok(penFundo && penFundo.percentualNaParedeFundo > 0 && penFundo.percentualNaParedeLateral === 0);
  assert.equal(penFundo.percentualNoPiso + penFundo.percentualNaParedeLateral + penFundo.percentualNaParedeFundo, 100);

  // Recado 25.2: fachada sul com manhã + fim de tarde mantém períodos separados (nunca "05h25 a 19h04")
  const conteudoMod = loadTsModule("src/components/laudo/conteudoLaudo.ts", {
    "@/utils/calculosBioclimaticos": {
      formatarMoeda: (v) => String(v),
      formatarNumero: (v, c = 1) => Number(v).toFixed(c).replace(".", ","),
    },
  });
  const descSul = conteudoMod.descreverPerfilSolarPorIntervalos({
    azimute: 162,
    estacoes: [
      {
        chave: "Verao",
        nome: "Verão",
        duracaoHoras: 5.3,
        intervalos: [
          { inicioMin: 5 * 60 + 25, fimMin: 10 * 60 + 25, inicioTexto: "05h25", fimTexto: "10h25" },
          { inicioMin: 18 * 60 + 45, fimMin: 19 * 60 + 4, inicioTexto: "18h45", fimTexto: "19h04" },
        ],
      },
      { chave: "Inverno", nome: "Inverno", duracaoHoras: 0, intervalos: [] },
    ],
  });
  assert.doesNotMatch(descSul.motivoRessalva, /05h25 a 19h04/);
  assert.match(descSul.motivoRessalva, /05h25–10h25 e 18h45–19h04/);
  assert.match(descSul.resumoSolTexto, /05h25–10h25 e 18h45–19h04/);
  assert.match(descSul.motivoIdeais, /05h25–10h25 e 18h45–19h04/);
});

test("Recado 27 (Fechamento V1): quarteirão girado 40°, comparação por andar idêntica ao relatório e conservação 100% piso+paredes", () => {
  const exemplo = loadTsModule("src/data/exemploImovelFicticio.ts");
  const duracaoSolar = loadTsModule("src/utils/duracaoSolar.ts");
  const compAndares = loadTsModule("src/utils/comparacaoAndares.ts");
  const solComodo = loadTsModule("src/utils/solComodo.ts");

  // 1) Todos os prédios vizinhos do quarteirão fictício estão girados a 40° (alinhados com a fachada NE)
  for (const pr of exemplo.QUARTEIRAO_FICTICIO.prediosVizinhos) {
    assert.equal(pr.rotacaoGraus, 40, `Prédio ${pr.id} fora do ângulo do quarteirão`);
  }

  // 2) Comparação por andar: andar analisado (3º) bate exatamente com calcularDuracaoSolarEstacoes
  const perfilFict = exemplo.calcularPerfilQuarteiraoFicticio(exemplo.QUARTEIRAO_FICTICIO);
  const durFict = duracaoSolar.calcularDuracaoSolarEstacoes({
    lat: exemplo.QUARTEIRAO_FICTICIO.lat,
    lng: exemplo.QUARTEIRAO_FICTICIO.lng,
    uf: exemplo.QUARTEIRAO_FICTICIO.uf,
    azimuteFachada: exemplo.QUARTEIRAO_FICTICIO.azimuteFachada,
    perfilHorizonte: perfilFict,
    passoMin: 1,
  });
  const compFict = compAndares.calcularComparacaoAndares({
    lat: exemplo.QUARTEIRAO_FICTICIO.lat,
    lng: exemplo.QUARTEIRAO_FICTICIO.lng,
    uf: exemplo.QUARTEIRAO_FICTICIO.uf,
    azimuteFachada: exemplo.QUARTEIRAO_FICTICIO.azimuteFachada,
    andarAtual: exemplo.QUARTEIRAO_FICTICIO.andar,
    alturaJanelaM: exemplo.QUARTEIRAO_FICTICIO.alturaJanelaM,
    perfilHorizonte: perfilFict,
    exemploFicticio: true,
  });
  assert.equal(compFict.ehEstimativa, false);
  const linhaAnalisada = compFict.linhasAndares.find((l) => l.analisado);
  assert.ok(linhaAnalisada);
  assert.equal(linhaAnalisada.veraoH, durFict.Verao.horasSolComVizinhos);
  assert.equal(linhaAnalisada.equinocioH, durFict.Outono.horasSolComVizinhos);
  assert.equal(linhaAnalisada.invernoH, durFict.Inverno.horasSolComVizinhos);

  // Recado 29.2: tabela de andares do exemplo fictício bate com leitura exata (tolerância <= 0,2 h)
  const metasAndares = [
    [1, 3.5, 6.5, 3.2],
    [2, 4.3, 6.5, 4.1],
    [3, 5.5, 6.7, 5.7],
    [4, 7.0, 7.0, 7.1],
    [5, 7.0, 7.3, 8.1],
  ];
  for (const [andar, mVer, mEqu, mInv] of metasAndares) {
    const l = compFict.linhasAndares.find((x) => x.andar === andar);
    assert.ok(l, `Falta andar ${andar}`);
    assert.ok(Math.abs(l.veraoH - mVer) <= 0.2, `Andar ${andar} verão: ${l.veraoH} vs ${mVer}`);
    assert.ok(Math.abs(l.equinocioH - mEqu) <= 0.2, `Andar ${andar} equinócio: ${l.equinocioH} vs ${mEqu}`);
    assert.ok(Math.abs(l.invernoH - mInv) <= 0.2, `Andar ${andar} inverno: ${l.invernoH} vs ${mInv}`);
  }

  // Recado 29.3: período que acaba antes de 12h nunca diz "começo da tarde"
  const conteudoMod = loadTsModule("src/components/laudo/conteudoLaudo.ts", {
    "@/utils/calculosBioclimaticos": {
      formatarMoeda: (v) => String(v),
      formatarNumero: (v, c = 1) => Number(v).toFixed(c).replace(".", ","),
    },
  });
  const descManha = conteudoMod.descreverPerfilSolarPorIntervalos({
    azimute: 90,
    estacoes: [
      {
        chave: "Verao",
        nome: "Verão",
        duracaoHoras: 5.0,
        intervalos: [{ inicioMin: 6 * 60 + 12, fimMin: 11 * 60 + 22, inicioTexto: "06h12", fimTexto: "11h22" }],
      },
      {
        chave: "Inverno",
        nome: "Inverno",
        duracaoHoras: 4.5,
        intervalos: [{ inicioMin: 6 * 60 + 40, fimMin: 11 * 60 + 10, inicioTexto: "06h40", fimTexto: "11h10" }],
      },
    ],
  });
  assert.doesNotMatch(descManha.perfilTexto, /come[çc]o da tarde/i);
  assert.match(descManha.perfilTexto, /pela manh[ãa]/i);

  // 3) Em endereço real com perfil só na fachada analisada (19 pts), os outros 3 lados marcam semLeitura
  const perfilSoSul = Array.from({ length: 19 }, (_, i) => ({
    azimute: (162 - 90 + i * 10 + 360) % 360,
    anguloObstrucaoGraus: 15,
    distanciaObstaculoMetros: 20,
    alturaObstaculoAcimaDoSoloMetros: 12,
  }));
  const compReal = compAndares.calcularComparacaoAndares({
    lat: -30.03,
    lng: -51.22,
    uf: "RS",
    azimuteFachada: 162,
    andarAtual: 2,
    alturaJanelaM: 7.5,
    perfilHorizonte: perfilSoSul,
    exemploFicticio: false,
  });
  assert.equal(compReal.ehEstimativa, true);

  // 4) Conservação exata de 100% em piso + parede lateral + parede do fundo mesmo em ângulos rasantes/baixos
  for (const [elev, azSol] of [[6, 55], [8, 12], [15, 70], [45, 45]]) {
    const pen = solComodo.calcularPenetracaoHorario({
      hora: 8,
      elevacaoGraus: elev,
      azimuteSolarGraus: azSol,
      azimuteFachada: 45,
      dimensoes: {
        larguraM: 4.0,
        comprimentoM: 3.2,
        peDireitoM: 2.7,
        larguraJanelaM: 1.5,
        peitorilM: 0.9,
        topoJanelaM: 2.1,
        posicaoJanela: "centro",
      },
    });
    assert.ok(pen);
    assert.equal(
      pen.percentualNoPiso + pen.percentualNaParedeLateral + pen.percentualNaParedeFundo,
      100,
      `Soma != 100% em elev=${elev} az=${azSol}`,
    );
  }
});

test("27: divisão do sol no cômodo segue o primeiro obstáculo de cada raio", () => {
  const solComodo = loadTsModule("src/utils/solComodo.ts");
  const dimensoes = {
    larguraM: 4.0,
    comprimentoM: 3.2,
    peDireitoM: 2.7,
    larguraJanelaM: 1.5,
    peitorilM: 0.9,
    topoJanelaM: 2.1,
    posicaoJanela: "centro",
  };
  // [elevação, azimute do sol, piso, lateral, fundo, lado]
  for (const [elev, az, piso, lateral, fundo, lado] of [
    [11.7, 66.1, 0, 21, 79, "esquerda"],
    [41.1, 29.3, 100, 0, 0, null],
    [40.9, 330.3, 73, 27, 0, "direita"],
  ]) {
    const pen = solComodo.calcularPenetracaoHorario({
      hora: 8,
      elevacaoGraus: elev,
      azimuteSolarGraus: az,
      azimuteFachada: 40,
      dimensoes,
    });
    assert.ok(Math.abs(pen.percentualNoPiso - piso) <= 1, `piso ${pen.percentualNoPiso}`);
    assert.ok(Math.abs(pen.percentualNaParedeLateral - lateral) <= 1, `lateral ${pen.percentualNaParedeLateral}`);
    assert.ok(Math.abs(pen.percentualNaParedeFundo - fundo) <= 1, `fundo ${pen.percentualNaParedeFundo}`);
    assert.equal(pen.ladoParedeLateral, lado);
  }
});

test("28: inverno com pouco sol é dito como pouco, e a maior interrupção é a citada", () => {
  const { descreverPerfilSolarPorIntervalos } = loadTsModule("src/components/laudo/conteudoLaudo.ts", {
    "@/utils/calculosBioclimaticos": {
      formatarMoeda: (v) => String(v),
      formatarNumero: (v, c = 1) => Number(v).toFixed(c).replace(".", ","),
    },
  });
  const iv = (a, b) => {
    const f = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}h${String(m % 60).padStart(2, "0")}`;
    return { inicioMin: a, fimMin: b, inicioTexto: f(a), fimTexto: f(b) };
  };
  const texto = (horas, intervalos) =>
    descreverPerfilSolarPorIntervalos({
      azimute: 78,
      estacoes: [
        { chave: "Verao", nome: "Verão", duracaoHoras: 4, intervalos: [iv(485, 727)] },
        { chave: "Inverno", nome: "Inverno", duracaoHoras: horas, intervalos },
      ],
    }).perfilTexto;
  assert.match(texto(0.9, [iv(484, 491), iv(508, 553)]), /No inverno, é pouco: cerca de 0,9 h por dia, até 09h13\./);
  assert.match(texto(3, [iv(480, 490), iv(500, 560), iv(640, 720)]), /entre 09h20 e 10h40/);
});

test("29: tarifas de Porto Alegre entram na conta e as outras cidades ficam na referência", () => {
  const c = loadTsModule("src/utils/calculosBioclimaticos.ts");
  const poa = c.tarifasDoMunicipio("Porto Alegre", "RS");
  const solar = c.calcularEconomiaSolar(8102, null, poa);
  assert.ok(Math.abs(solar.economiaAnualEstimada - 4800 * 1.0 * 0.85) < 0.01);
  const agua = c.calcularEconomiaAgua(1495, 62, poa);
  assert.ok(Math.abs(agua.economiaAnualEstimada - 54.75 * 5.5) < 0.01);
  assert.equal(c.tarifasDoMunicipio("Canoas", "RS"), undefined);
  assert.match(c.calcularEconomiaSolar(8102, null, undefined).premissas.join(" "), /valor de referência/);
});

test("30: a cobertura só aparece nos materiais quando o telhado é do imóvel", () => {
  const { montarMateriais } = loadTsModule("src/components/laudo/conteudoLaudo.ts", {
    "@/utils/calculosBioclimaticos": { formatarMoeda: String, formatarNumero: String },
  });
  const nomes = (o) => montarMateriais({ zona: 2 }, 78, o).map((m) => m.categoria);
  assert.ok(nomes({ comTelhado: true }).includes("Cobertura"));
  assert.ok(!nomes({ comTelhado: false }).includes("Cobertura"));
});

test("31: sem obstáculo medido, a página de andares não fala em bloqueio nem garante os andares de baixo", () => {
  const { calcularComparacaoAndares } = loadTsModule("src/utils/comparacaoAndares.ts");
  const perfil = Array.from({ length: 36 }, (_, i) => ({
    azimute: i * 10,
    anguloObstrucaoGraus: 0,
    distanciaObstaculoMetros: null,
    alturaObstaculoAcimaDoSoloMetros: null,
  }));
  const base = { lat: -30.0125, lng: -51.1646, uf: "RS", azimuteFachada: 356, andarAtual: 5, alturaJanelaM: 16.5 };
  const livre = calcularComparacaoAndares({ ...base, perfilHorizonte: perfil });
  const textos = livre.linhasAndares.map((l) => l.observacao);
  assert.ok(textos.every((t) => !/bloqueio/.test(t)));
  assert.match(textos[0], /não medida/);
  assert.match(livre.frasePrincipal, /nada do que foi medido tapa o sol/);
  // Obstáculo com ângulo e sem altura não é céu livre
  const comObst = perfil.map((p, i) => (i < 3 ? { ...p, anguloObstrucaoGraus: 30 } : p));
  assert.doesNotMatch(calcularComparacaoAndares({ ...base, perfilHorizonte: comObst }).frasePrincipal, /tapa/);
});
