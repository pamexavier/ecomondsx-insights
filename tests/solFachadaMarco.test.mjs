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

const { solNaFachadaMarcoWm2: sol, PICO_SOL_FACHADA_MARCO: pico } = carregar(
  "src/data/solFachadaMarco.ts",
);
const { calcularPosicaoSolarNOAA } = carregar("src/utils/duracaoSolar.ts");
const RAD = Math.PI / 180;
const AZ = { N: 0, L: 90, S: 180, O: 270 };

test("sem sol antes de nascer nem depois de se pôr, e picos iguais aos da curva", () => {
  for (const o of Object.keys(AZ)) {
    for (const h of [0, 5, 6, 6.5, 18.5, 19, 21, 24]) assert.equal(sol(h, o), 0, `${o} ${h}h`);
    const curva = Array.from({ length: 49 }, (_, i) => sol(i / 2, o));
    assert.equal(Math.max(...curva), pico[o].wm2);
    assert.equal(sol(pico[o].hora, o), pico[o].wm2);
  }
  assert.equal(sol(15.25, "N"), (sol(15, "N") + sol(15.5, "N")) / 2);
});

test("as quatro curvas batem com um segundo cálculo (NOAA + Meinel) em todas as meias horas", () => {
  for (let h = 6.5; h <= 18.5; h += 0.5) {
    const p = calcularPosicaoSolarNOAA({
      ano: 2027,
      mes: 3,
      dia: 20,
      horaCivil: h,
      lat: -30.03,
      lng: -51.22,
      tzOffsetHoras: -3,
    });
    const alt = Math.max(0, Math.sin(p.elevacao * RAD));
    const am = alt > 0 ? 1 / (alt + 0.50572 * (p.elevacao + 6.07995) ** -1.6364) : 40;
    const direto = alt > 0 ? 1361 * 0.7 ** (am ** 0.678) : 0;
    for (const [o, az] of Object.entries(AZ)) {
      const frente = Math.max(0, Math.cos(p.elevacao * RAD) * Math.cos((p.azimute - az) * RAD));
      // Céu e chão juntos: no máximo cerca de 150 W/m², caindo com a altura do sol.
      // Com o sol a menos de 15° as duas contas de céu limpo divergem mais: o Meinel ignora a névoa.
      const ref = direto * frente + 150 * Math.min(1, (alt / 0.87) ** 0.75);
      assert.ok(
        Math.abs(sol(h, o) - ref) <= (p.elevacao < 15 ? 150 : 100),
        `${o} ${h}h: ${sol(h, o)} x ${Math.round(ref)}`,
      );
    }
  }
});
