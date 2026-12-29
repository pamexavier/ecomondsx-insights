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
      const target = spec.replace(/^@\//, "src/") + ".ts";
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
const calculos = loadTsModule("src/utils/calculosBioclimaticos.ts");
const conteudoLaudo = loadTsModule("src/components/laudo/conteudoLaudo.ts", {
  "@/utils/calculosBioclimaticos": calculos,
});

const LAT_POA = -30.0124561;
const LNG_POA = -51.17066;

test("Prioridade 1 · Item 3: 21/dez 14h em Porto Alegre (elev ~67.38°, theta ~85.76°, sol rasante)", () => {
  const pos = duracaoSolar.calcularPosicaoSolarNOAA({
    ano: 2026,
    mes: 12,
    dia: 21,
    horaCivil: 14,
    lat: LAT_POA,
    lng: LNG_POA,
    tzOffsetHoras: -3,
  });
  assert.ok(Math.abs(pos.elevacao - 67.38) <= 0.15, `elevacao esperada ~67.38°, obtida ${pos.elevacao}`);
  assert.ok(Math.abs(pos.azimute - 281.08) <= 0.2, `azimute esperado ~281.08°, obtido ${pos.azimute}`);

  const inc = duracaoSolar.calcularIncidenciaFachada(pos.elevacao, pos.azimute, 0);
  assert.ok(Math.abs(inc.theta3D - 85.76) <= 0.15, `theta3D esperado ~85.76°, obtido ${inc.theta3D}`);
  assert.equal(inc.atrasDaFachada, false);
  assert.equal(inc.rasante, true);
  assert.equal(inc.direto, false);
});

test("Prioridade 1 · Item 3: duração contínua (passo padrão 1 min) bate com pvlib 0.16.2 (<= 0,05 h) e roda rápido", () => {
  const t0 = performance.now();
  const pvlibAz0 = { Verao: 2.65, Outono: 10.67, Inverno: 10.07, Primavera: 10.70 };
  const resAz0 = duracaoSolar.calcularDuracaoSolarEstacoes({
    lat: LAT_POA,
    lng: LNG_POA,
    uf: "RS",
    azimuteFachada: 0,
    perfilHorizonte: null,
  });
  for (const r of Object.values(resAz0)) {
    const diff = Math.abs(r.horasSolSemVizinhos - pvlibAz0[r.chave]);
    assert.ok(
      diff <= 0.05,
      `Az 0° ${r.chave}: obtido ${r.horasSolSemVizinhos}h vs pvlib ${pvlibAz0[r.chave]}h (diff ${diff.toFixed(2)}h)`,
    );
  }

  const pvlibAz347 = { Verao: 4.08, Outono: 9.73, Inverno: 10.07, Primavera: 9.77 };
  const resAz347 = duracaoSolar.calcularDuracaoSolarEstacoes({
    lat: LAT_POA,
    lng: LNG_POA,
    uf: "RS",
    azimuteFachada: 347.2,
    perfilHorizonte: null,
  });
  for (const r of Object.values(resAz347)) {
    const diff = Math.abs(r.horasSolSemVizinhos - pvlibAz347[r.chave]);
    assert.ok(
      diff <= 0.05,
      `Az 347.2° ${r.chave}: obtido ${r.horasSolSemVizinhos}h vs pvlib ${pvlibAz347[r.chave]}h (diff ${diff.toFixed(2)}h)`,
    );
  }
  const dtMs = performance.now() - t0;
  assert.ok(dtMs < 500, `Passo de 1 min deve ser rápido (< 500 ms), levou ${dtMs.toFixed(1)} ms`);
});

test("Prioridade 1 · Item 3: com obstrução a NE (az 50°, 32.5°), inverno cai para ~7,8 h (bloqueando 8h e 9h)", () => {
  const perfilDsm = [
    { azimute: 40, anguloObstrucaoGraus: 15 },
    { azimute: 50, anguloObstrucaoGraus: 32.5 },
    { azimute: 60, anguloObstrucaoGraus: 20 },
  ];
  const res = duracaoSolar.calcularDuracaoSolarEstacoes({
    lat: LAT_POA,
    lng: LNG_POA,
    uf: "RS",
    azimuteFachada: 0,
    perfilHorizonte: perfilDsm,
    passoMin: 10,
  });
  const inverno = res.Inverno;
  assert.ok(inverno);
  assert.ok(
    inverno.horasSolComVizinhos >= 7.5 && inverno.horasSolComVizinhos <= 8.2,
    `Inverno com bloqueio 8h-9h esperado ~7.8h, obtido ${inverno.horasSolComVizinhos}h`,
  );
  assert.ok(inverno.horasBloqueado >= 1.8, `Esperado >= 1.8h bloqueadas, obtido ${inverno.horasBloqueado}h`);
});

test("Prioridade 1 · Item 2: sugerirBordaRealDoPoligono sugere ~347.2° sem aplicar automaticamente", () => {
  const angCCW = (12.8 * Math.PI) / 180;
  const rotCCW = (x, y) => [
    x * Math.cos(angCCW) - y * Math.sin(angCCW),
    x * Math.sin(angCCW) + y * Math.cos(angCCW),
  ];
  const poly = [rotCCW(-10, -5), rotCCW(10, -5), rotCCW(10, 5), rotCCW(-10, 5)];
  const sug = duracaoSolar.sugerirBordaRealDoPoligono(poly, 0);
  assert.ok(sug, "Deve sugerir borda real para diferença de 12.8°");
  assert.ok(Math.abs(sug.azimuteSugerido - 347.2) <= 0.5, `Esperado ~347.2°, obtido ${sug.azimuteSugerido}`);
  assert.ok(Math.abs(sug.desvioGraus - 12.8) <= 0.5, `Diferença esperada ~12.8°, obtida ${sug.desvioGraus}`);

  // Se o usuário já confirmou 347.2°, não deve sugerir novamente
  const semSug = duracaoSolar.sugerirBordaRealDoPoligono(poly, 347.2);
  assert.equal(semSug, null);
});

test("Prioridade 1 · Item 5: telhadoEhCompartilhado e trava de escala de área de telhado (23.524 m²)", () => {
  assert.equal(calculos.telhadoEhCompartilhado("Apartamento", 1), true);
  assert.equal(calculos.telhadoEhCompartilhado("", 1), true);
  assert.equal(calculos.telhadoEhCompartilhado("Casa", 1), false);
  assert.equal(calculos.telhadoEhCompartilhado("Cobertura exclusiva", 8), false);
  assert.equal(calculos.telhadoEhCompartilhado("Prédio / Condomínio", 4), false);

  // Polígono gigante (150 x 157 m ≈ 23.550 m²) vs maxArrayAreaMeters2 = 137.4 m² (sem wholeRoofStats)
  const polyGigante = [
    [0, 0],
    [150, 0],
    [150, 157],
    [0, 157],
  ];
  const resSemWholeRoof = calculos.obterAreaTelhadoComOrigem(
    null,
    { maxArrayAreaMeters2: 137.4 },
    { mapa: { poligonoXY: polyGigante } },
    { tipoImovel: "Casa" },
  );
  assert.ok(resSemWholeRoof.alertaEscala, "Deve alertar quando polígono gigante é muito maior que Solar API");
  assert.equal(resSemWholeRoof.areaM2, 100);
  assert.equal(resSemWholeRoof.origem, "referencia");

  // Com wholeRoofStats.areaMeters2 = 420 m², prefere a área total do telhado da Solar API
  const resComWholeRoof = calculos.obterAreaTelhadoComOrigem(
    null,
    { wholeRoofStats: { areaMeters2: 420.4 }, maxArrayAreaMeters2: 137.4 },
    { mapa: { poligonoXY: polyGigante } },
    { tipoImovel: "Casa" },
  );
  assert.equal(resComWholeRoof.areaM2, 420);
  assert.equal(resComWholeRoof.origem, "medida");
  assert.equal(resComWholeRoof.alertaEscala, null);

  // Área manual sempre prevalece
  const resManual = calculos.obterAreaTelhadoComOrigem(
    null,
    { maxArrayAreaMeters2: 137.4 },
    { mapa: { poligonoXY: polyGigante } },
    { tipoImovel: "Casa", areaManualM2: 185 },
  );
  assert.equal(resManual.areaM2, 185);
  assert.equal(resManual.origem, "manual");
  assert.equal(resManual.alertaEscala, null);
});

test("Prioridade 1 · Item 5 e 6: plano de ação em Apartamento omite energia/água e sem textos contraditórios", () => {
  const acoesApto = conteudoLaudo.montarPlanoAcao({
    azimute: 0,
    rotuloFachada: "norte (0°)",
    zona: "2R",
    percentualInsolacao: 63.8,
    risco: null,
    potencialFotovoltaico: { potenciaInstaladaKwp: 25 },
    telhadoCompartilhado: true,
    economiaSolar: { economiaAnualEstimada: 3470 },
    economiaAgua: { m3Ano: 55, economiaAnualEstimada: 465 },
  });
  assert.equal(acoesApto.length, 2, "Apartamento não deve incluir prioridade de energia/água da cobertura");
  assert.equal(acoesApto[0].titulo, "Controle de ofuscamento e calor nos horários de sol direto");
  assert.ok(
    !acoesApto.some((a) => /energia|chuva|cobertura|condom[ií]nio/i.test(a.titulo)),
    "Nenhuma prioridade de cobertura deve aparecer na capa/plano de ação de apartamento",
  );

  const materiais = conteudoLaudo.montarMateriais(null, 0);
  const vidro = materiais.find((m) => /vidro/i.test(m.categoria));
  assert.ok(vidro);
  assert.ok(!/\bgarante\b/i.test(vidro.beneficio), "Não deve usar 'garante' no benefício do vidro");
  assert.match(vidro.beneficio, /vidro duplo \(insulado\)/i);
});

test("Prioridade 1 · Auditoria de texto: sem 'garante', sem 'corte físico', sem 'Em 10 anos:', sem Nota 6,5, sem 'higieniza'", () => {
  const relatorio = fs.readFileSync(path.join(ROOT, "src/components/laudo/RelatorioLaudo.tsx"), "utf8");
  const conteudo = fs.readFileSync(path.join(ROOT, "src/components/laudo/conteudoLaudo.ts"), "utf8");
  const wellness = fs.readFileSync(path.join(ROOT, "src/routes/wellness-analise-solar.tsx"), "utf8");
  const interno = fs.readFileSync(path.join(ROOT, "src/components/laudo/PaginaWellnessInterno.tsx"), "utf8");
  const parecer = fs.readFileSync(path.join(ROOT, "src/components/laudo/PaginaParecerFinal.tsx"), "utf8");

  assert.doesNotMatch(relatorio, /Nota bioclimática/);
  assert.doesNotMatch(relatorio, /Em 10 anos:/);
  assert.doesNotMatch(relatorio, /corte físico/i);
  assert.doesNotMatch(relatorio, /Vegetação ou entorno/);
  assert.doesNotMatch(relatorio, /Apoiamos projeto executivo/);
  assert.match(relatorio, /critério adotado pelo Vector-X/);
  assert.match(relatorio, /Sol rasante/);
  assert.match(relatorio, /Potencial do condomínio \(área comum\)/);
  assert.match(relatorio, /LabEEE\/UFSC/);
  assert.match(relatorio, /classificarOrigemObstaculo/);
  assert.match(relatorio, /Obstáculos analisados até/);
  assert.match(relatorio, /Prédios altos além dessa distância podem não aparecer/);
  assert.match(relatorio, /Quer aprofundar o estudo\?/);
  assert.match(relatorio, /Projeto e responsabilidade técnica devem ser feitos por\s+profissional habilitado/);

  assert.doesNotMatch(conteudo, /Sombreamento horizontal para inverno e verão/);
  assert.doesNotMatch(conteudo, /garante isolamento termoacústico/i);
  assert.doesNotMatch(conteudo, /higieniza/i);
  assert.doesNotMatch(wellness, /garante isolamento termoacústico/i);
  assert.doesNotMatch(interno, /garante alto desempenho/i);
  assert.doesNotMatch(parecer, /projeto executivo, simulação térmica/i);
  assert.match(parecer, /Quer aprofundar o estudo\? Fale com a EcomindsX/);
});

test("Prioridade 1 · Revisão 07: obstáculo dentro do polígono nunca aparece como 'Vizinho'", () => {
  const poly = [
    [-10, -10],
    [70, -10],
    [70, 40],
    [-10, 40],
  ];
  // Ponto interno (ex.: Nordeste 31.8, 26.7) mesmo com mascara=1
  const interno = duracaoSolar.classificarOrigemObstaculo({ x: 31.8, y: 26.7, mascara: 1 }, poly, 1);
  assert.equal(interno.codigo, "proprio_predio");
  assert.equal(interno.rotulo, "Próprio prédio ou conjunto");
  assert.notEqual(interno.rotulo, "Vizinho");

  // Ponto junto à borda (65.8, 23.9 está dentro; 70.5, 23.9 está a 0.5m da borda)
  const borda = duracaoSolar.classificarOrigemObstaculo({ x: 70.5, y: 23.9, mascara: 1 }, poly, 1);
  assert.equal(borda.codigo, "proprio_predio");

  // Ponto externo com mascara=1 -> Vizinho
  const vizinho = duracaoSolar.classificarOrigemObstaculo({ x: -43, y: 0, mascara: 1 }, poly, 1);
  assert.equal(vizinho.codigo, "vizinho");
  assert.equal(vizinho.rotulo, "Vizinho");

  // Ponto externo sem classificação (mascara=0) -> Não identificado
  const semClass = duracaoSolar.classificarOrigemObstaculo({ x: -43, y: 0, mascara: 0 }, poly, 0);
  assert.equal(semClass.codigo, "nao_identificado");
  assert.equal(semClass.rotulo, "Não identificado");
});

test("Prioridade 1 · Revisão 10: cobertura angular ±85° sem falso aviso em 0° e 347,2° e com aviso quando faltar leitura real", () => {
  // Perfil salvo de cc947684 cobrindo 270°..80° (90° = null)
  const perfil = [];
  for (let az = 270; az < 360; az += 10) perfil.push({ azimute: az, anguloObstrucaoGraus: 5 });
  for (let az = 0; az <= 80; az += 10) perfil.push({ azimute: az, anguloObstrucaoGraus: 5 });

  // Em 0° (extremos 275° e 85°) e em 347.2° (extremos 262.2° e 72.2°), tolerância 8.5° cobre tudo -> sem falso aviso!
  const cob0 = duracaoSolar.verificarCoberturaAngularPerfil(perfil, 0);
  assert.equal(cob0.completa, true);
  assert.equal(cob0.aviso, null);

  const cob347 = duracaoSolar.verificarCoberturaAngularPerfil(perfil, 347.2);
  assert.equal(cob347.completa, true);
  assert.equal(cob347.aviso, null);

  // Quando faltar leitura real dentro de ±85° (ex.: sem 270° nem 280° em 347.2°), deve avisar!
  const perfilComBuraco = perfil.filter((p) => p.azimute !== 270 && p.azimute !== 280);
  const cobBuraco = duracaoSolar.verificarCoberturaAngularPerfil(perfilComBuraco, 347.2);
  assert.equal(cobBuraco.completa, false);
  assert.ok(cobBuraco.azimutesFaltantes.length > 0);
  assert.match(cobBuraco.aviso, /Parte do campo de visão não tem leitura de obstáculos/);

  // Nenhuma direção medida também é falta de leitura, e não céu livre
  const semLeitura = perfil.map((p) => ({ ...p, anguloObstrucaoGraus: null }));
  const cobVazia = duracaoSolar.verificarCoberturaAngularPerfil(semLeitura, 347.2);
  assert.equal(cobVazia.completa, false);
  assert.match(cobVazia.aviso, /menos sol do que o mostrado/);
});

test("Prioridade 1 · Revisão 10: perda atribuída ao ponto do perfil que bloqueia (252° -> Oeste, não Sudoeste)", () => {
  // Cenário c4ac2d05: fachada Sul 162°, ponto em 252° (3.3° -> Oeste) e ponto em 242° (1.1° -> Sudoeste)
  const perfilSul = [
    { azimute: 242, anguloObstrucaoGraus: 1.1 },
    { azimute: 252, anguloObstrucaoGraus: 3.3 },
  ];
  const perdas = duracaoSolar.calcularPerdaPorSetor({
    lat: LAT_POA,
    lng: LNG_POA,
    uf: "RS",
    azimuteFachada: 162,
    perfilHorizonte: perfilSul,
    passoMin: 1,
  });
  // Entre 19h05 e 19h14 (elev 3,1°..1,3°), quem bloqueia é 252° (Oeste), não 242° (Sudoeste)
  assert.ok(perdas.Oeste && perdas.Oeste.totalMinutos >= 9, `Esperado >= 9 min em Oeste (ponto 252°), obtido ${JSON.stringify(perdas)}`);
  // Com 242° zerado, todo o bloqueio fica em Oeste e Sudoeste não aparece
  const perdasSo252 = duracaoSolar.calcularPerdaPorSetor({
    lat: LAT_POA,
    lng: LNG_POA,
    uf: "RS",
    azimuteFachada: 162,
    perfilHorizonte: [
      { azimute: 242, anguloObstrucaoGraus: 0 },
      { azimute: 252, anguloObstrucaoGraus: 3.3 },
    ],
    passoMin: 1,
  });
  assert.ok(perdasSo252.Oeste && perdasSo252.Oeste.totalMinutos >= 9);
  assert.equal(perdasSo252.Sudoeste, undefined);
});

test("Prioridade 1 · Revisão 10: fachada sul com sol no verão adapta proteção solar e não usa texto de luz difusa o dia inteiro", () => {
  const matsSemSol = conteudoLaudo.montarMateriais(null, 162, { temSolVerao: false });
  const matsComSol = conteudoLaudo.montarMateriais(null, 162, { temSolVerao: true });
  const protSem = matsSemSol.find((m) => /proteção solar/i.test(m.categoria));
  const protCom = matsComSol.find((m) => /proteção solar/i.test(m.categoria));
  assert.ok(protSem && protCom);
  assert.notEqual(protCom.nome, protSem.nome);
  assert.match(protCom.beneficio, /manhãs de verão/i);

  const relatorio = fs.readFileSync(path.join(ROOT, "src/components/laudo/RelatorioLaudo.tsx"), "utf8");
  assert.match(relatorio, /const sulComSolVerao/);
  assert.match(relatorio, /dois períodos, de manhã/);
});

test("Prioridade 1 · Revisão 07: perda por setor detecta Oeste em 347,2° e soma das categorias fecha o total", () => {
  const perfilComOeste = [
    { azimute: 270, anguloObstrucaoGraus: 9.9 },
    { azimute: 280, anguloObstrucaoGraus: 0 },
    { azimute: 50, anguloObstrucaoGraus: 32.5 },
  ];
  const perdas = duracaoSolar.calcularPerdaPorSetor({
    lat: LAT_POA,
    lng: LNG_POA,
    uf: "RS",
    azimuteFachada: 347.2,
    perfilHorizonte: perfilComOeste,
    passoMin: 1,
  });
  assert.ok(perdas.Oeste, "Oeste deve registrar perda de duração em az 347.2°");
  assert.ok(
    perdas.Oeste.totalMinutos >= 80,
    `Perda acumulada em Oeste esperada >= 80 min (outono + primavera), obtida ${perdas.Oeste.totalMinutos}`,
  );
  assert.ok(perdas.Nordeste && perdas.Nordeste.totalMinutos >= 90, "Nordeste deve registrar bloqueio de inverno");

  // Verifica que soma das categorias (afetam + livres) é sempre igual ao total de direções com leitura
  const lidos = ["Norte", "Nordeste", "Leste", "Oeste", "Noroeste"].map((direcao) => ({
    direcao,
    afetaReal: Boolean(perdas[direcao] && perdas[direcao].totalMinutos >= 1),
  }));
  const afetam = lidos.filter((s) => s.afetaReal).length;
  const livres = lidos.length - afetam;
  assert.equal(afetam + livres, lidos.length);
  assert.equal(afetam, 2); // Nordeste e Oeste
  assert.equal(livres, 3);
});

test("Prioridade 1 · Revisão 12: fachada sul define período (162° manhãs, 180° manhãs e fins de tarde, 205° tardes) e equinócio > 1 h", () => {
  const d162 = duracaoSolar.calcularDuracaoSolarEstacoes({
    lat: LAT_POA,
    lng: LNG_POA,
    uf: "RS",
    azimuteFachada: 162,
    perfilHorizonte: null,
  });
  const desc162 = duracaoSolar.descreverSolSulVerao(d162);
  assert.equal(desc162.periodo, "manhãs");
  assert.match(desc162.resumoCompleto, /nas manhãs de verão/i);

  const d180 = duracaoSolar.calcularDuracaoSolarEstacoes({
    lat: LAT_POA,
    lng: LNG_POA,
    uf: "RS",
    azimuteFachada: 180,
    perfilHorizonte: null,
  });
  const desc180 = duracaoSolar.descreverSolSulVerao(d180);
  assert.equal(desc180.periodo, "manhãs e fins de tarde");
  assert.match(desc180.resumoCompleto, /nas manhãs e fins de tarde de verão/i);

  const d205 = duracaoSolar.calcularDuracaoSolarEstacoes({
    lat: LAT_POA,
    lng: LNG_POA,
    uf: "RS",
    azimuteFachada: 205,
    perfilHorizonte: null,
  });
  const desc205 = duracaoSolar.descreverSolSulVerao(d205);
  assert.equal(desc205.periodo, "tardes");
  assert.match(desc205.resumoCompleto, /nas tardes de verão/i);
  // Em 205°, março tem > 1 h (~2,3 h): não pode dizer "quase nenhum nos equinócios"
  assert.ok(d205.Outono.horasSolSemVizinhos > 1.5);
  assert.doesNotMatch(desc205.fraseEquinocios, /quase nenhum|nenhum/i);

  // montarMateriais respeita o período "tardes"
  const mats205 = conteudoLaudo.montarMateriais(null, 205, {
    temSolVerao: true,
    periodoSolVerao: desc205.periodo,
  });
  const prot205 = mats205.find((m) => /proteção solar/i.test(m.categoria));
  assert.match(prot205.beneficio, /nas tardes de verão/i);
});

test("Prioridade 1 · Revisão 12: apartamento sem energia/água omite tarifa/água/solar na capa e Pág. 10; casa mantém", () => {
  const relatorio = fs.readFileSync(path.join(ROOT, "src/components/laudo/RelatorioLaudo.tsx"), "utf8");
  assert.match(relatorio, /const temRecursos = tem\("relatorio-recursos"\)/);
  assert.match(relatorio, /temRecursos\s*\?\s*"Estudo preliminar[^"]*premissas tarifárias/s);
  assert.match(relatorio, /temRecursos\s*\?\s*"Evidências iniciais[^"]*Gestão Eficiente da Água/s);
  assert.match(relatorio, /temRecursos\s*\?\s*"Insumos preliminares de envoltória, solar e água/s);
});
