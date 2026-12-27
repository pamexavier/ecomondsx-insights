import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

const ROOT = process.cwd();
const cache = new Map();

function loadTsModule(relPath) {
  if (cache.has(relPath)) return cache.get(relPath);
  const fullPath = path.join(ROOT, relPath);
  const { outputText } = ts.transpileModule(fs.readFileSync(fullPath, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: fullPath,
  });
  const mod = { exports: {} };
  const customRequire = (spec) => {
    if (spec.startsWith("@/")) return loadTsModule(spec.replace(/^@\//, "src/") + ".ts");
    throw new Error(`Unexpected require in test: ${spec}`);
  };
  new vm.Script(`(function(exports, require, module) {\n${outputText}\n})`, {
    filename: fullPath,
  }).runInThisContext()(mod.exports, customRequire, mod);
  cache.set(relPath, mod.exports);
  return mod.exports;
}

const rem = loadTsModule("src/utils/remocoesEntorno.ts");
const sim = loadTsModule("src/utils/prediosSimulados.ts");
const entorno = loadTsModule("src/utils/entornoMaquete.ts");

const JANELA_M = 4.5;
const FACHADA = 0; // Norte
const LAT = -30;
const LNG = -51;

/** Grade de 1 m: prédio de 20 m a 10 m da janela e outro de 30 m logo atrás, a 40 m. */
function criarModelo(inclinacao = 0) {
  const R = 60;
  const N = 121;
  const elevacoesDecimetros = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const x = c - R;
      const y = R - r;
      let h = 0;
      if (Math.abs(x) <= 8 && y >= 10 && y <= 20) h = 20;
      if (Math.abs(x) <= 8 && y >= 40 && y <= 50) h = 30;
      if (Math.abs(x) <= 6 && y >= -12 && y <= 0) h = 12;
      elevacoesDecimetros.push(Math.round((h + inclinacao * x) * 10));
    }
  }
  return { largura: N, altura: N, raioMetros: R, passoMetros: 1, elevacoesDecimetros };
}

const graus = (h, d) => (Math.atan2(h - JANELA_M, d) * 180) / Math.PI;
const perfilBase = () => [
  {
    azimute: 0,
    anguloObstrucaoGraus: Math.round(graus(20, 10) * 10) / 10,
    distanciaObstaculoMetros: 10,
    alturaObstaculoAcimaDoSoloMetros: 20,
    ponto: { x: 0, y: 10, mascara: 1 },
  },
  { azimute: 90, anguloObstrucaoGraus: 0, distanciaObstaculoMetros: null, ponto: null },
];

const remocaoDaFrente = {
  id: "p",
  tipo: "predio",
  nome: "Prédio de 20 m, a 10 m",
  anel: [
    [-8, 10],
    [8, 10],
    [8, 20],
    [-8, 20],
  ],
  alturaM: 20,
  distanciaM: 10,
  ativo: true,
};

const params = () => ({
  modelo3D: criarModelo(),
  alturaJanelaM: JANELA_M,
  azimuteFachada: FACHADA,
  poligonoImovelXY: [
    [-6, 0],
    [6, 0],
    [6, -12],
    [-6, -12],
  ],
});

test("Retirar o prédio da frente revela o que está atrás dele, sem mexer nas outras direções", () => {
  const antes = perfilBase();
  const depois = rem.aplicarRemocoesNoPerfil(antes, [remocaoDaFrente], params());
  assert.ok(
    Math.abs(depois[0].anguloObstrucaoGraus - graus(30, 40)) < 1,
    `esperado ~${graus(30, 40).toFixed(1)}°, obtido ${depois[0].anguloObstrucaoGraus}°`,
  );
  assert.ok(Math.abs(depois[0].distanciaObstaculoMetros - 40) <= 1);
  assert.equal(depois[1], antes[1]);
});

test("Devolver o prédio (ou não ter satélite) mantém o perfil original", () => {
  const antes = perfilBase();
  const inativa = { ...remocaoDaFrente, ativo: false };
  assert.equal(rem.aplicarRemocoesNoPerfil(antes, [inativa], params()), antes);
  assert.equal(
    rem.aplicarRemocoesNoPerfil(antes, [remocaoDaFrente], { ...params(), modelo3D: null }),
    antes,
  );
  assert.equal(rem.podeRetirarDoEntorno(null), false);
  assert.equal(rem.podeRetirarDoEntorno(criarModelo()), true);
});

test("Só ganham sol as horas que estavam bloqueadas pelo que foi retirado", () => {
  const bloqueada = { azimute: 0, status: "Sombra (obstruida - dado real)", obstruidoReal: true };
  const calculo = {
    Inverno: {
      "11h": { ...bloqueada, elevacao: 50 },
      "12h": { ...bloqueada, elevacao: 20 },
      "17h": { azimute: 200, elevacao: 10, status: "Sombra", obstruidoReal: false },
    },
  };
  const antes = perfilBase();
  const depois = rem.aplicarRemocoesNoPerfil(antes, [remocaoDaFrente], params());
  const r = rem.recalcularSolarComRemocoes(calculo, antes, depois, FACHADA, 0);
  assert.equal(r.calculo.Inverno["11h"].obstruidoReal, false);
  assert.equal(r.calculo.Inverno["12h"].obstruidoReal, true, "o prédio de trás ainda faz sombra");
  assert.equal(r.calculo.Inverno["17h"].status, "Sombra");
  assert.equal(r.horasGanhas.Inverno, 1);
  assert.equal(r.percentual, 33);
  assert.equal(calculo.Inverno["11h"].obstruidoReal, true, "não altera o cálculo original");
});

test("O prédio retirado some da maquete e os outros ficam", () => {
  const mLon = entorno.metrosPorGrauLon(LAT);
  const ll = ([x, y]) => [LNG + x / mLon, LAT + y / entorno.M_LAT];
  const predio = (id, anel) => ({ id, anel: anel.map(ll), furos: [], alturaM: 20, tipo: "yes" });
  const frente = predio(1, remocaoDaFrente.anel);
  const outro = predio(
    2,
    remocaoDaFrente.anel.map(([x, y]) => [x, y + 30]),
  );
  const criada = rem.criarRemocao({ tipo: "predio", item: frente }, LAT, LNG, { x: 0, y: 0 });
  assert.equal(criada.nome, "Prédio de 20 m, a 10 m");
  const r = rem.filtrarEntornoRetirado(
    { predios: [frente, outro], arvores: [] },
    [criada],
    LAT,
    LNG,
  );
  assert.deepEqual(
    r.predios.map((p) => p.id),
    [2],
  );
});

test("Altura do imóvel vem do satélite e o desnível só aparece em terreno inclinado", () => {
  assert.equal(rem.alturaDoImovelNoModelo(criarModelo(), params().poligonoImovelXY), 12);
  assert.equal(rem.desnivelDoTerreno(criarModelo()), 0);
  assert.ok(rem.desnivelDoTerreno(criarModelo(0.1)) >= 4);
});

test("Árvore inserida bloqueia como vegetação e só quando passa da altura da janela", () => {
  const arvore = {
    id: "a",
    tipo: "arvore",
    nome: "Árvore",
    azimuteGraus: 90,
    distanciaMetros: 8,
    alturaMetros: 12,
    larguraMetros: 6,
    profundidadeMetros: 6,
    ativo: true,
  };
  const alta = sim.mesclarPerfilComPredios(perfilBase(), [arvore], JANELA_M);
  assert.ok(alta[1].anguloObstrucaoGraus > 30);
  assert.equal(alta[1].ponto.mascara, 0);
  const baixa = sim.mesclarPerfilComPredios(
    perfilBase(),
    [{ ...arvore, alturaMetros: 4 }],
    JANELA_M,
  );
  assert.equal(baixa[1].anguloObstrucaoGraus, 0);
});
