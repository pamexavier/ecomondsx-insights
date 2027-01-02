import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

const ler = (rel) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");

function carregar(rel) {
  const { outputText } = ts.transpileModule(ler(rel), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const mod = { exports: {} };
  new vm.Script(`(function(exports, module) {\n${outputText}\n})`).runInThisContext()(
    mod.exports,
    mod,
  );
  return mod.exports;
}

const parede = carregar("src/lib/paredeNoite.ts");
const br = (n, casas = 1) => n.toFixed(casas).replace(".", ",");
const perto = (a, b, tolerancia) => assert.ok(Math.abs(a - b) <= tolerancia, `${a} longe de ${b}`);

test("as paredes dos educativos têm a transmitância do comparador", () => {
  perto(parede.uDaParede("concreto"), 3.7, 0.01);
  perto(parede.uDaParede("ceramica"), 1.73, 0.005);
  perto(parede.uDaParede("isolada"), 0.55, 0.005);
  perto(parede.uDaParede("concretoIsolado"), 0.78, 0.005);
  const simulador = ler("src/routes/educativo.tsx");
  const mofo = ler("src/components/educativo/fisica/FisicaCondensacaoLab.tsx");
  for (const u of ["u: 3.7,", "u: 1.73,", "u: 0.55,"]) {
    assert.ok(simulador.includes(u) && mofo.includes(u), u);
  }
});

test("às 22h, quanto mais isolada a parede, mais fresca por dentro, em qualquer cor", () => {
  for (const alpha of [0.2, 0.55, 0.85]) {
    const [c, b, i] = ["concreto", "ceramica", "isolada"].map(
      (id) => parede.faceInternaPorHora(id, alpha)[22],
    );
    assert.ok(c > b && b > i, `${alpha}: ${c} ${b} ${i}`);
  }
});

test("em regime constante a conta da parede bate com U × ΔT", () => {
  // Média do dia: o calor que entra é U × (média do sol-ar − quarto), sem depender da massa.
  const horas = Array.from({ length: 24 }, (_, h) => h);
  const media = (v) => v.reduce((a, b) => a + b, 0) / 24;
  const solAr = media(horas.map((h) => parede.tempSolAr(h, 0.55)));
  for (const id of ["concreto", "ceramica", "isolada"]) {
    const calor = media(horas.map((h) => parede.calorParaQuarto(id, 0.55, h, 26)));
    perto(calor, parede.uDaParede(id) * (solAr - 26), 0.1);
  }
});

test("o estudo de caso 03 mostra os números da mesma conta do laboratório", () => {
  const { CASOS_EDUCATIVO, default: padrao, ...resto } = carregar("src/data/casosEducativo.ts");
  const lista = CASOS_EDUCATIVO ?? padrao ?? Object.values(resto).find(Array.isArray);
  const caso = lista.find((c) => c.id === "suite-noite");
  const cenarios = {
    base: ["concreto", 0.85, "laje", 0.7, 26],
    paliativo: ["concreto", 0.85, "laje", 0.7, 18],
    solucao: ["concretoIsolado", 0.25, "lajeIsolada", 0.25, 24],
  };
  for (const [id, [p, aP, l, aL, tQuarto]] of Object.entries(cenarios)) {
    const metricas = caso.cenarios[id].metricas.map((m) => m.valor).join(" | ");
    const face = parede.faceInternaPorHora(p, aP, tQuarto)[22];
    assert.ok(metricas.includes(`${br(face)} °C às 22h`), `${id}: ${br(face)} em ${metricas}`);
    const watts =
      12 * parede.calorParaQuarto(p, aP, 22, tQuarto) +
      24 * parede.calorParaQuarto(l, aL, 22, tQuarto);
    const texto = metricas.match(/([\d.]+) W\b/)[1].replace(".", "");
    perto(Number(texto), watts, 10);
  }
});

test("uma só tarifa nos educativos", () => {
  assert.equal(carregar("src/data/estudoLiving.ts").TARIFA_KWH_RS, 0.92);
  assert.ok(!ler("src/routes/educativo.tsx").includes("PREMISSAS_SOLAR"));
});

test("CO₂ do estudo de caso 04 sai do balanço de massa da premissa", () => {
  const caso = ler("src/data/casosEducativo.ts");
  const co2 = (ach) => 420 + ((2 * 17.3) / (ach * 44)) * 1000 * (1 - Math.exp(-ach * 2));
  for (const [ach, texto, valor] of [
    [0.15, "1.780 ppm", 1780],
    [0.6, "1.340 ppm", 1340],
    [100 / 44, "760 ppm", 760],
  ]) {
    assert.ok(caso.includes(texto));
    perto(co2(ach), valor, 20);
  }
});

test("o laboratório da parede usa o sol de verão do dia que descreve", () => {
  const horas = Array.from({ length: 48 }, (_, i) => i / 2);
  const pico = horas.reduce((a, h) =>
    parede.irradianciaOesteHora(h) > parede.irradianciaOesteHora(a) ? h : a,
  );
  assert.equal(parede.irradianciaOesteHora(pico), 820);
  assert.equal(pico, 16.5);
  assert.equal(parede.irradianciaOesteHora(5), 0);
  assert.equal(parede.irradianciaOesteHora(21), 0);
});
