import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function carregar(rel) {
  const { outputText } = ts.transpileModule(fs.readFileSync(rel, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const mod = { exports: {} };
  new vm.Script(`(function(exports, module){${outputText}\n})`).runInThisContext()(
    mod.exports,
    mod,
  );
  return mod.exports;
}

const { solNaFachadaEmMarco } = carregar("src/utils/solMarcoComodo.ts");
const { calcularPosicaoSolarNOAA } = carregar("src/utils/duracaoSolar.ts");
const AZ = { N: 0, L: 90, S: 180, O: 270 };
const RAD = Math.PI / 180;

test("sol do desenho bate com o cálculo NOAA de 20 de março em Porto Alegre", () => {
  for (let hora = 7; hora <= 18; hora += 0.5) {
    const ref = calcularPosicaoSolarNOAA({
      ano: 2027,
      mes: 3,
      dia: 20,
      horaCivil: hora,
      lat: -30.03,
      lng: -51.22,
      tzOffsetHoras: -3,
    });
    for (const o of Object.keys(AZ)) {
      const s = solNaFachadaEmMarco(hora, o);
      const dAz = (ref.azimute - AZ[o]) * RAD;
      const ce = Math.cos(ref.elevacao * RAD);
      assert.ok(
        Math.abs(s.elevacaoGraus - ref.elevacao) < 1,
        `${hora}h elevação ${s.elevacaoGraus} x ${ref.elevacao}`,
      );
      assert.ok(Math.abs(s.fora - ce * Math.cos(dAz)) < 0.02, `${hora}h ${o} fora`);
      // De frente para a fachada, a direita fica a -90° da direção para onde ela olha.
      assert.ok(Math.abs(s.direita + ce * Math.sin(dAz)) < 0.02, `${hora}h ${o} direita`);
    }
  }
});

test("leste só pega sol de manhã, oeste só à tarde e sul não pega", () => {
  const bate = (h, o) => solNaFachadaEmMarco(h, o).bateNaFachada;
  assert.deepEqual([bate(9, "L"), bate(15, "L")], [true, false]);
  assert.deepEqual([bate(9, "O"), bate(15, "O")], [false, true]);
  for (let h = 0; h <= 24; h += 0.5) assert.equal(bate(h, "S"), false);
});

test("as camadas desenhadas somam a espessura que o simulador informa", () => {
  const { CAMADAS_PAREDE } = carregar("src/components/educativo/comodo3d/camadasParede.ts");
  const soma = (k) => CAMADAS_PAREDE[k].reduce((s, c) => s + c.cm, 0);
  assert.deepEqual(["concreto", "ceramica", "termica"].map(soma), [15, 19, 24.5]);
});
