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

const jan = loadTsModule("src/utils/janelaParede.ts");
const rem = loadTsModule("src/utils/remocoesEntorno.ts");
const entorno = loadTsModule("src/utils/entornoMaquete.ts");
const solar = loadTsModule("src/utils/duracaoSolar.ts");

// Casa fictícia: parede leste de 8 m e, a nordeste, uma copa de 6 m quase encostada nela.
const POLIGONO = [
  [-6, -4],
  [0, -4],
  [0, 4],
  [-6, 4],
];
const naCopa = (x, y) => Math.hypot(x - 1, y - 7) <= 3;

function criarModelo({ copa = true, semMedida = () => false } = {}) {
  const R = 60;
  const N = 161;
  const passo = (2 * R) / (N - 1);
  const elevacoesDecimetros = [];
  const mascaraEdificios = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const x = -R + c * passo;
      const y = R - r * passo;
      const casa = x >= -6 && x <= 0 && y >= -4 && y <= 4;
      const h = casa ? 3 : copa && naCopa(x, y) ? 6 : 0;
      elevacoesDecimetros.push(semMedida(x, y) ? -32768 : h * 10);
      mascaraEdificios.push(casa ? 1 : 0);
    }
  }
  return {
    largura: N,
    altura: N,
    raioMetros: R,
    passoMetros: passo,
    elevacoesDecimetros,
    mascaraEdificios,
  };
}

const params = (modelo3D = criarModelo(), observador = null) => ({
  modelo3D,
  poligonoXY: POLIGONO,
  parede: jan.paredeDaFachada(POLIGONO, 90, observador),
  azimuteFachada: 90,
  alturaJanelaM: 1.5,
  lat: -30,
  lng: -51,
  uf: "RS",
});
const inverno = (perfil) =>
  solar.calcularDuracaoSolarEstacoes({
    lat: -30,
    lng: -51,
    uf: "RS",
    azimuteFachada: 90,
    perfilHorizonte: perfil,
  }).Inverno.horasSolComVizinhos;

test("A parede da fachada sai do contorno, com as pontas nomeadas", () => {
  const { parede } = params();
  assert.equal(parede.comprimentoM, 8);
  assert.equal(Math.round(parede.azimute), 90);
  assert.deepEqual([parede.ladoA, parede.ladoB].sort(), ["Norte", "Sul"]);
  // O sentido do contorno não muda o lado de fora
  const invertido = jan.paredeDaFachada([...POLIGONO].reverse(), 90);
  assert.equal(Math.round(invertido.azimute), 90);
  assert.equal(jan.paredeDaFachada(null, 90), null);
});

test("O ponto padrão é o do pino, e a leitura na janela é a cada 2°", () => {
  // O pino é a origem; aqui ele fica 0,5 m fora da parede, a 6 m da ponta sul
  const deslocar = (dx, dy) => POLIGONO.map(([x, y]) => [x + dx, y + dy]);
  const perto = jan.paredeDaFachada(deslocar(-0.5, -2), 90);
  const p = jan.pinoNaParede(perto);
  assert.equal(p.naParede, true);
  const doSul = perto.ladoA === "Sul" ? p.posicao : 1 - p.posicao;
  assert.ok(Math.abs(doSul - 0.75) < 0.01);
  // No meio do telhado ou além da ponta, não dá para saber qual é a janela
  assert.equal(jan.pinoNaParede(jan.paredeDaFachada(deslocar(3, 0), 90)).naParede, false);
  assert.equal(jan.pinoNaParede(jan.paredeDaFachada(deslocar(0, 6), 90)).naParede, false);

  const leitura = jan.lerEntornoNaJanela(params(), 0.5);
  assert.equal(leitura.perfil.length, 91);
  assert.equal(solar.detectarPassoPerfil(leitura.perfil), 2);
});

test("Sol muito diferente ao longo da parede vira faixa; parede livre não vira", () => {
  const comCopa = jan.faixaDeSolNaParede(params()).find((e) => e.chave === "Inverno");
  assert.equal(comCopa.variaMuito, true);
  assert.ok(comCopa.maxHoras > comCopa.minHoras);
  const livre = jan.faixaDeSolNaParede(params(criarModelo({ copa: false })));
  assert.ok(livre.every((e) => !e.variaMuito));
});

test("Pergunta sobre a copa perto da janela e, sem ela, devolve o sol de inverno", () => {
  const p = params();
  const { perfil } = jan.lerEntornoNaJanela(p, 0.7);
  const semEle = (r) =>
    rem.aplicarRemocoesNoPerfil(perfil, [r], {
      modelo3D: p.modelo3D,
      alturaJanelaM: 1.5,
      azimuteFachada: 90,
      poligonoImovelXY: POLIGONO,
    });
  const achado = jan.obstaculoPertoDaJanela(p, perfil, semEle);
  assert.ok(achado);
  assert.equal(achado.remocao.alturaM, 6);
  assert.match(achado.direcao, /Norte|Nordeste/);
  // Confirmado que ele existe, a pergunta não se repete
  assert.equal(jan.obstaculoPertoDaJanela(p, perfil, semEle, [achado.remocao.id]), null);
  const livre = jan.lerEntornoNaJanela(params(criarModelo({ copa: false })), 0.7).perfil;
  assert.ok(inverno(perfil) < inverno(livre) - 0.5);
  assert.ok(Math.abs(inverno(semEle(achado.remocao)) - inverno(livre)) < 0.1);

  assert.equal(
    jan.obstaculoPertoDaJanela(params(criarModelo({ copa: false })), livre, () => livre),
    null,
  );
});

test("Direção sem medida não vira céu livre: fica sem dado e gera aviso", () => {
  const modelo = criarModelo({ copa: false, semMedida: (x, y) => x > 3 && Math.abs(y) < x * 0.4 });
  const { perfil } = jan.lerEntornoNaJanela(params(modelo), 0.5);
  assert.equal(perfil.find((i) => i.azimute === 90).anguloObstrucaoGraus, null);
  assert.equal(perfil.find((i) => i.azimute === 40).anguloObstrucaoGraus, 0);
  const cobertura = solar.verificarCoberturaAngularPerfil(perfil, 90);
  assert.equal(cobertura.completa, false);
  assert.match(cobertura.aviso, /menos sol do que o mostrado/);
  // Um muro baixo antes da falha não esconde que falta medida atrás dele
  const parcial = perfil.map((i) =>
    i.anguloObstrucaoGraus === null ? { ...i, anguloObstrucaoGraus: 5, medidaIncompleta: true } : i,
  );
  assert.equal(solar.verificarCoberturaAngularPerfil(parcial, 90).completa, false);
  const semNada = perfil.map((i) => ({ ...i, anguloObstrucaoGraus: null }));
  assert.equal(solar.verificarCoberturaAngularPerfil(semNada, 90).completa, false);
});

test("As horas do serviço são refeitas com o entorno lido na janela", () => {
  const calculo = {
    Inverno: {
      "9h": { azimute: 50, elevacao: 20, status: "Pleno Sol" },
      "10h": { azimute: 60, elevacao: 40, status: "Obstruído", obstruidoReal: true },
      "15h": { azimute: 300, elevacao: 25, status: "Pleno Sol" },
    },
  };
  const perfil = [40, 42, 44, 46, 48, 50, 52, 54, 56, 58, 60, 62].map((azimute) => ({
    azimute,
    anguloObstrucaoGraus: 30,
  }));
  const r = jan.recalcularSolarNaJanela(calculo, perfil, 90);
  assert.equal(r.calculo.Inverno["9h"].obstruidoReal, true);
  assert.match(r.calculo.Inverno["10h"].status, /Sol|Sombra/);
  assert.equal(r.calculo.Inverno["10h"].obstruidoReal, false);
  assert.equal(r.calculo.Inverno["15h"].incidenciaFachada, false);
  assert.equal(r.percentual, 33.3);
});

test("Clicar em uma copa comprida encostada na casa retira a copa inteira, e não o telhado", () => {
  // Copa de 9 m por 3 m: um círculo com a mesma área deixaria as pontas fazendo sombra
  const modelo = criarModelo({ copa: false });
  const { largura: N, passoMetros: passo } = modelo;
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const x = -60 + c * passo;
      const y = 60 - r * passo;
      if (x >= -3 && x <= 6 && y >= 6 && y <= 9) modelo.elevacoesDecimetros[r * N + c] = 60;
      if (x >= -3 && x <= 6 && y > 9 && y <= 12) {
        modelo.elevacoesDecimetros[r * N + c] = 40;
        modelo.mascaraEdificios[r * N + c] = 1;
      }
    }
  }
  const { perfil } = jan.lerEntornoNaJanela(params(modelo), 0.7);
  const cena = entorno.acrescentarVegetacaoDSM(
    entorno.extrairEntornoDoModelo3D(modelo, -30, -51, POLIGONO),
    perfil,
    -30,
    -51,
  );
  assert.equal(cena.arvores.length, 1);
  const remocao = rem.criarRemocao({ tipo: "arvore", item: cena.arvores[0] }, -30, -51);
  const depois = rem.aplicarRemocoesNoPerfil(perfil, [remocao], {
    modelo3D: modelo,
    alturaJanelaM: 1.5,
    azimuteFachada: 90,
    poligonoImovelXY: POLIGONO,
  });
  const comPonto = depois.filter((i) => i.ponto);
  assert.ok(perfil.some((i) => i.ponto && i.ponto.mascara !== 1));
  assert.ok(comPonto.length > 0);
  assert.ok(comPonto.every((i) => i.ponto.mascara === 1));
  assert.equal(rem.filtrarEntornoRetirado(cena, [remocao], -30, -51).arvores.length, 0);
});
