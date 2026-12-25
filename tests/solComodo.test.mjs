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

test("Etapa 2 · Penetração 3D em 21/12 (162°, topo 2,10 m): 7h ~3,4 m, 8h ~1,6 m, 9h ~0,8 m e recorte pelas paredes", () => {
  const analise = solComodo.calcularAnaliseSolComodo({
    lat: LAT_POA,
    lng: LNG_POA,
    uf: "RS",
    azimuteFachada: 162,
    perfilHorizonte: PERFIL_C4AC,
    dimensoes: {
      comprimentoM: 4.0,
      larguraM: 3.2,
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

  // Com HSA ~55°..68°, o desvio lateral supera o alcance perpendicular e bate na parede lateral
  assert.ok(Math.abs(h7.hsaGraus) >= 50);
  assert.equal(h7.atingeParedeLateral, true);
  assert.ok(h7.alcanceRealPisoM < h7.alcancePerpendicularSemRecorteM, "Recorte pelas paredes deve reduzir o alcance no piso às 7h");

  // Recomendações numéricas (beiral ~2 m e aletas verticais 1:1)
  assert.ok(analise.recomendacoes.some((r) => /Beiral horizontal exigiria ~2/i.test(r.titulo)));
  assert.ok(analise.recomendacoes.some((r) => /Aletas verticais/i.test(r.titulo)));
});

test("Etapa 2 · Fachada sul com sol no verão em avaliarOfuscamentoQualitativo + PDF bloqueado sem cômodo + sem autonomia/NBR 15575", () => {
  const ofusc = wellnessLib.avaliarOfuscamentoQualitativo({
    orientacao: "S",
    percentualVidro: 25,
    reducaoSolarBrise: 0,
    posicaoJanelas: "centro",
    tvVidro: 0.88,
    horasSolDiretoMaxDia: 5.3,
  });
  assert.notEqual(ofusc.nivel, "Baixo", "Fachada sul com 5,3 h de sol direto no verão não deve ter risco Baixo de ofuscamento");

  const wellnessRoute = fs.readFileSync(path.join(ROOT, "src/routes/wellness-analise-solar.tsx"), "utf8");
  assert.match(wellnessRoute, /Configure e inclua pelo menos 1 cômodo/);
  assert.match(wellnessRoute, /useState\(true\)/); // incluirAnexoTecnico marcado por padrão

  const relatorio = fs.readFileSync(path.join(ROOT, "src/components/laudo/RelatorioLaudo.tsx"), "utf8");
  assert.doesNotMatch(relatorio, /Autonomia natural/);
  assert.doesNotMatch(relatorio, /"Nível na NBR 15575"/);
  assert.match(relatorio, /Medidas de referência supostas/);
});
