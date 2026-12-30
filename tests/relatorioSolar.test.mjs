import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

const ROOT = process.cwd();
const cache = new Map();
function carregar(rel, mocks = {}) {
  if (cache.has(rel)) return cache.get(rel);
  const { outputText } = ts.transpileModule(fs.readFileSync(path.join(ROOT, rel), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const mod = { exports: {} };
  const req = (spec) => {
    if (spec in mocks) return mocks[spec];
    if (spec.startsWith("@/")) return carregar(`${spec.replace("@/", "src/")}.ts`, mocks);
    throw new Error(`Import inesperado: ${spec}`);
  };
  new vm.Script(`(function(exports, require, module) {${outputText}\n})`).runInThisContext()(mod.exports, req, mod);
  cache.set(rel, mod.exports);
  return mod.exports;
}
const dur = carregar("src/utils/duracaoSolar.ts");
const sol = carregar("src/utils/solComodo.ts");
const andares = carregar("src/utils/comparacaoAndares.ts");
const conteudo = carregar("src/components/laudo/conteudoLaudo.ts", {
  "@/utils/calculosBioclimaticos": { formatarMoeda: String, formatarNumero: String },
});

const POA = { lat: -30.05, lng: -51.2, uf: "RS" };
const perfilDe = (az, angulo) =>
  Array.from({ length: 19 }, (_, i) => {
    const a = (az - 90 + i * 10 + 360) % 360;
    return { azimute: a, anguloObstrucaoGraus: angulo(a, i), distanciaObstaculoMetros: 10, alturaObstaculoAcimaDoSoloMetros: 10 };
  });

test("sol vindo de direção sem leitura é contado à parte, sem mudar a duração", () => {
  // Caso real: fachada norte, azimutes 268° a 318° sem dado
  const perfil = perfilDe(358, (a) => (a >= 268 && a <= 318 ? null : 0));
  const base = { ...POA, azimuteFachada: 358, perfilHorizonte: perfil };
  const outono = dur.calcularSolSemLeitura(base).find((e) => e.chave === "Outono");
  assert.ok(Math.abs(outono.horas - 4.07) < 0.1, `obtido ${outono.horas}`);
  assert.equal(outono.intervalos.at(-1).fimTexto, dur.calcularDuracaoSolarEstacoes(base).Outono.intervalosComVizinhos.at(-1).fimTexto);
  const completo = dur.calcularSolSemLeitura({ ...base, perfilHorizonte: perfilDe(358, () => 0) });
  assert.ok(completo.every((e) => e.horas === 0));
});

test("ano com dois períodos de sol mostra os dois", () => {
  const angulos = [46, 76, 17, 68, 3, 65, 3, 62, 15, 36, 48, 9, 61, 44, 58, 81, 77, 24, 20];
  const p = sol.calcularSolMensalDia15({
    ...POA,
    azimuteFachada: 240,
    perfilHorizonte: perfilDe(240, (_, i) => angulos[i]),
  }).periodoAnual;
  assert.equal(p.periodos.length, 2);
  assert.match(p.resumoTexto, /em 2 períodos do ano: de .*03 a .*10 e de .*10 a .*02/);
});

test("sol de menos de uma hora entre duas horas cheias não vira 'não há sol'", () => {
  const dimensoes = { larguraM: 4, comprimentoM: 3.2, peDireitoM: 2.7, larguraJanelaM: 1.5, peitorilM: 0.9, topoJanelaM: 2.1, posicaoJanela: "centro" };
  const base = { ...POA, azimuteFachada: 0, dimensoes, mesReferencia: 6 };
  const pos = (h) => dur.calcularPosicaoSolarNOAA({ ano: 2026, mes: 6, dia: 21, horaCivil: h, lat: POA.lat, lng: POA.lng, tzOffsetHoras: -3 });
  // Só o meio do dia passa por cima dos vizinhos: teto entre a altura do sol às 12h e a máxima do dia
  const maxima = Math.max(...Array.from({ length: 60 }, (_, i) => pos(12 + i / 60).elevacao));
  const teto = (Math.max(pos(12).elevacao, pos(13).elevacao) + maxima) / 2;
  const r = sol.calcularAnaliseSolComodo({ ...base, perfilHorizonte: perfilDe(0, () => teto) });
  assert.ok(r.horariosTodos.length > 0);
  assert.match(r.horariosDestaque[0].horaLabel, /^12h\d\d$/);
});

test("comparação por andar: casa compara térreo e 1º andar; térreo não vira 1º andar", () => {
  const base = { ...POA, azimuteFachada: 78, perfilHorizonte: perfilDe(78, () => 30) };
  const casa = andares.calcularComparacaoAndares({ ...base, andarAtual: 0, alturaJanelaM: 1.5, tipo: andares.tipoComparacaoAndares("Casa") });
  assert.deepEqual(casa.linhasAndares.map((l) => l.rotulo), ["Térreo", "1º andar"]);
  assert.equal(casa.linhasAndares[0].analisado, true);
  assert.equal(casa.linhasAndares[1].alturaJanelaM, 4.5);
  const cob = andares.calcularComparacaoAndares({ ...base, andarAtual: 8, alturaJanelaM: 25.5, tipo: andares.tipoComparacaoAndares("Cobertura exclusiva") });
  assert.equal(cob.linhasAndares.at(-1).andar, 8);
  const apto = andares.calcularComparacaoAndares({ ...base, andarAtual: 2, alturaJanelaM: 7.5 });
  assert.deepEqual(apto.linhasAndares.map((l) => l.andar), [1, 2, 3, 4]);
});

test("fachada sem sol direto não recebe conselho de brise", () => {
  const texto = JSON.stringify([
    conteudo.montarMateriais({ zona: 2 }, 0, { semSolDireto: true }),
    conteudo.montarPlanoAcao({ azimute: 0, rotuloFachada: "norte", zona: "2R", risco: null, telhadoCompartilhado: true, semSolDireto: true }),
  ]);
  assert.doesNotMatch(texto, /Brise horizontal|horários de sol direto/);
});

test("beiral para sol de lado informa quanto precisa passar da janela", () => {
  const dimensoes = { larguraM: 4, comprimentoM: 3.2, peDireitoM: 2.7, larguraJanelaM: 1.5, peitorilM: 0.9, topoJanelaM: 2.1, posicaoJanela: "centro" };
  const r = sol.calcularAnaliseSolComodo({ ...POA, azimuteFachada: 358, perfilHorizonte: null, dimensoes, mesReferencia: 9 });
  assert.match(r.recomendacoes[0].detalhe, /para o lado da janela/);
});

test("obstáculo colado à janela: diz quanto o sol depende dele", () => {
  const perfil = perfilDe(79, (_, i) => (i <= 4 ? 58 : 10)).map((x, i) => ({
    ...x,
    distanciaObstaculoMetros: i <= 4 ? 1.5 : 25,
  }));
  const e = dur.calcularEfeitoObstaculoPerto({ ...POA, azimuteFachada: 79, perfilHorizonte: perfil });
  assert.equal(e.estacao, "Inverno");
  assert.ok(e.horasSem - e.horasCom >= 1);
  assert.deepEqual(e.direcoes, ["Norte", "Nordeste"]);
  const longe = perfil.map((x) => ({ ...x, distanciaObstaculoMetros: 25 }));
  assert.equal(
    dur.calcularEfeitoObstaculoPerto({ ...POA, azimuteFachada: 79, perfilHorizonte: longe }),
    null,
  );
});

test("botão Leste usa a parede detectada desse lado, não 90° exatos", () => {
  const paredes = [
    { azimute: 78, comprimentoMetros: 6.7 },
    { azimute: 168, comprimentoMetros: 9 },
    { azimute: 348, comprimentoMetros: 8 },
  ];
  assert.equal(dur.paredeDaFachadaEscolhida(paredes, 90).azimute, 78);
  assert.equal(dur.paredeDaFachadaEscolhida(paredes, 0).azimute, 348);
  assert.equal(dur.paredeDaFachadaEscolhida(paredes, 270), null);
});

const predios = carregar("src/utils/prediosSimulados.ts");
const estado = carregar("src/utils/estadoBloqueioSolar.ts");
const inserir = (extra) => ({
  id: "x", tipo: "predio", nome: "Teste", azimuteGraus: 85, distanciaMetros: 20, alturaMetros: 36,
  larguraMetros: 4, profundidadeMetros: 10, ativo: true, ...extra,
});

test("item inserido tapa o sol só na largura que ele tem", () => {
  const base = perfilDe(79, () => 0);
  const conta = (perfilHorizonte) =>
    dur.calcularDuracaoSolarEstacoes({ ...POA, lat: -30.013, lng: -51.165, azimuteFachada: 79, perfilHorizonte, passoMin: 1 });
  const livre = conta(base).Verao.horasSolComVizinhos;
  const com = conta(predios.mesclarPerfilComPredios(base, [inserir()], 1.5)).Verao;
  // pvlib: o sol de 21/dez passa atrás dele das 9h32 às 10h10
  assert.ok(Math.abs(livre - com.horasSolComVizinhos - 39 / 60) < 0.05);
  // Entre duas direções do mapa, o item estreito não pode sumir
  const estreito = predios.mesclarPerfilComPredios(base, [inserir({ azimuteGraus: 84, larguraMetros: 2 })], 1.5);
  assert.ok(conta(estreito).Verao.horasSolComVizinhos < livre);
});

test("sem mapa, inserir um prédio não vira leitura dos outros lados", () => {
  const perfil = predios.mesclarPerfilComPredios([], [inserir()], 1.5);
  assert.ok(perfil.every((p) => dur.ehItemInserido(p)));
  assert.equal(dur.calcularSolSemLeitura({ ...POA, azimuteFachada: 90, perfilHorizonte: perfil }).length, 0);
  const media = sol.calcularAnguloObstrucaoMedioFachada(perfil, 85).anguloMedioGraus;
  assert.ok(media > 0 && media < 15);
});

test("prédio inserido mais baixo que a janela aparece nos andares de baixo", () => {
  const base = perfilDe(90, () => 0);
  const baixo = inserir({ azimuteGraus: 90, alturaMetros: 9, larguraMetros: 60, distanciaMetros: 8 });
  const { linhasAndares } = andares.calcularComparacaoAndares({
    ...POA, azimuteFachada: 90, andarAtual: 4, alturaJanelaM: 13.5,
    perfilHorizonte: predios.mesclarPerfilComPredios(base, [baixo], 13.5),
  });
  const de = (a) => linhasAndares.find((l) => l.andar === a).equinocioH;
  assert.ok(de(2) < de(4) - 0.2, JSON.stringify(linhasAndares));
});

test("trocar a fachada depois da análise refaz as horas", () => {
  const horas = {};
  for (let h = 6; h <= 18; h++) {
    const s = dur.calcularPosicaoSolarNOAA({ ano: 2026, mes: 12, dia: 21, horaCivil: h, lat: POA.lat, lng: POA.lng, tzOffsetHoras: -3 });
    horas[`${h}h`] = { azimute: s.azimute, elevacao: s.elevacao, status: "Sombra", incidenciaFachada: false };
  }
  const ler = (az) => {
    const r = estado.recalcularSolarParaFachada({ Verao: horas }, perfilDe(az, () => 0), az);
    return { percentual: r.percentual, sol: Object.entries(r.calculo.Verao).filter(([, d]) => /Sol|Meia/.test(d.status)).map(([h]) => parseInt(h)) };
  };
  assert.ok(ler(90).sol.length >= 5 && ler(90).sol.every((h) => h <= 12));
  assert.ok(ler(270).sol.length >= 4 && ler(270).sol.every((h) => h >= 13));
  assert.ok(ler(90).percentual > 30 && ler(90).percentual < 60);
});

test("fachada oeste no Nordeste recebe sol à tarde, mesmo com o sol chegando às 11h25", () => {
  const { classificarPeriodosSol } = conteudo;
  assert.equal(classificarPeriodosSol([{ inicioMin: 685, fimMin: 1062 }]).periodo, "tarde");
  assert.equal(classificarPeriodosSol([{ inicioMin: 540, fimMin: 1062 }]).periodo, "manha_fim_tarde");
  assert.equal(classificarPeriodosSol([{ inicioMin: 665, fimMin: 725 }]).periodo, "manha");
});

test("luz do cômodo: tela, páginas do cômodo e plano de ação partem da mesma obstrução média", () => {
  // Um obstáculo alto só de lado não pode valer para a janela inteira
  const perfil = perfilDe(79, (_a, i) => (i <= 1 ? 60 : 10));
  const ctx = sol.contextoLuzFachada({ ...POA, azimuteFachada: 79, perfilHorizonte: perfil, anguloObstrucaoPrincipal: 60 });
  assert.equal(ctx.diagnostico.anguloObstrucaoDsmGraus, 10);
  const relatorio = fs.readFileSync(path.join(ROOT, "src/components/laudo/RelatorioLaudo.tsx"), "utf8");
  const tela = fs.readFileSync(path.join(ROOT, "src/routes/wellness-analise-solar.tsx"), "utf8");
  assert.match(relatorio, /juntarResumosWellness\(resumosComodos\)/);
  assert.match(tela, /contextoLuz=\{contextoLuzComodo\}/);
});
