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

test("simulador do educativo não dá sol antes de ele nascer em março", () => {
  const { fatorInicioDaManha, NASCER_DO_SOL_MARCO_H } = carregar("src/utils/nascerDoSolMarco.ts");
  const { calcularPosicaoSolarNOAA } = carregar("src/utils/duracaoSolar.ts");
  const elevacao = (horaCivil) =>
    calcularPosicaoSolarNOAA({
      ano: 2027,
      mes: 3,
      dia: 20,
      horaCivil,
      lat: -30.03,
      lng: -51.22,
      tzOffsetHoras: -3,
    }).elevacao;
  assert.ok(Math.abs(elevacao(NASCER_DO_SOL_MARCO_H)) < 1);
  assert.equal(fatorInicioDaManha(6), 0);
  assert.equal(fatorInicioDaManha(6.5), 0);
  assert.ok(fatorInicioDaManha(7) > 0.5 && fatorInicioDaManha(7) < 0.65);
  // Das 8h em diante nada muda
  for (let h = 8; h <= 18; h += 0.5) assert.equal(fatorInicioDaManha(h), 1);
  assert.match(
    fs.readFileSync("src/routes/educativo.tsx", "utf8"),
    /fatorInicioDaManha\(horaAtual\)/,
  );
});
