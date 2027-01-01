import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const ler = (p) => fs.readFileSync(p, "utf8");
const mod = { exports: {} };
vm.runInThisContext(
  `(function(exports, module) {\n${
    ts.transpileModule(ler("src/lib/diaTipico.ts"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText
  }\n})`,
)(mod.exports, mod);
const { agruparPeriodos, calcularDiaTipico, descreverDiaTipico, faixaDeConforto } = mod.exports;

const PASTA = "public/dados/dia-tipico";
const estacoes = JSON.parse(ler("src/data/clima/estacoesNormais.json"));
const dados = new Map(estacoes.map((e) => [e.c, JSON.parse(ler(`${PASTA}/${e.c}.json`))]));
const media = (v) => v.reduce((a, b) => a + b, 0) / v.length;

test("cada estação do site tem seu arquivo, pequeno e completo", () => {
  assert.equal(fs.readdirSync(PASTA).length, estacoes.length);
  for (const [codigo, d] of dados) {
    assert.ok(fs.statSync(`${PASTA}/${codigo}.json`).size < 2500, codigo);
    assert.equal(d.t.length, 12);
    d.t.forEach((curva, i) => {
      assert.equal(curva == null, d.anos[i] === 0, `${codigo} ${i + 1}`);
      if (curva) assert.ok(curva.length === 24 && curva.every((v) => v > -5 && v < 45), codigo);
    });
  }
});

test("a média das 24 horas bate com a média do mês já publicada (estações sem normal 1991-2020)", () => {
  let n = 0;
  for (const e of estacoes) {
    if (e.nf?.v.includes("t")) continue;
    e.m.forEach((m, i) => {
      const curva = dados.get(e.c).t[i];
      if (!curva || m[0] == null) return;
      n++;
      assert.ok(Math.abs(media(curva) - m[0]) < 0.11, `${e.c} mês ${i + 1}`);
    });
  }
  assert.ok(n > 5000);
});

test("faixa de conforto segue o modelo adaptativo da ASHRAE 55 (80%)", () => {
  assert.deepEqual(faixaDeConforto(20), { min: 20.5, max: 27.5 });
  assert.deepEqual(faixaDeConforto(5), faixaDeConforto(10));
});

test("os períodos do dia somam 24 horas em todas as estações e meses", () => {
  for (const { t } of dados.values()) {
    for (const curva of t) {
      if (!curva) continue;
      const dia = calcularDiaTipico(curva);
      assert.equal(
        dia.periodos.reduce((a, p) => a + p.horas, 0),
        24,
      );
      // Em mês frio demais para o modelo, nenhuma hora pode aparecer como confortável por engano
      if (media(curva) < 10) assert.ok(dia.horas.calor === 0);
    }
  }
});

test("texto atravessa a meia-noite e usa a preposição certa", () => {
  const sensacoes = Array.from({ length: 24 }, (_, h) =>
    h >= 10 && h < 20 ? "calor" : "conforto",
  );
  const periodos = agruparPeriodos(sensacoes);
  assert.deepEqual(
    periodos.map((p) => [p.sensacao, p.inicio, p.fim, p.horas]),
    [
      ["calor", 10, 20, 10],
      ["conforto", 20, 10, 14],
    ],
  );
  assert.equal(
    descreverDiaTipico(
      { periodos, horas: { frio: 0, fresco: 0, conforto: 14, calor: 10 } },
      "Janeiro",
    ),
    "Em janeiro, a temperatura lá fora é confortável das 20h às 10h (14 horas). Faz calor das 10h às 20h (10 horas).",
  );
});

test("a página não consulta o banco para mostrar o dia típico", () => {
  const fonte = ler("src/components/clima/DiaTipico.tsx") + ler("src/lib/diaTipico.ts");
  assert.doesNotMatch(fonte, /supabase/i);
  assert.match(fonte, /\/dados\/dia-tipico\//);
});

test("noite de verão abaixo da faixa é fresca, não fria; abaixo de 18 °C é fria", () => {
  const poaJaneiro = calcularDiaTipico(dados.get("A801").t[0]);
  assert.equal(poaJaneiro.horas.frio, 0);
  assert.ok(poaJaneiro.horas.fresco > 0);
  assert.ok(calcularDiaTipico(dados.get("A801").t[6]).horas.frio > 12);
});
