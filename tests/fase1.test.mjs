import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const estacoes = JSON.parse(
  fs.readFileSync(path.join(ROOT, "src/data/clima/estacoesNormais.json"), "utf8"),
);
const municipios = JSON.parse(
  fs.readFileSync(path.join(ROOT, "src/data/clima/municipiosBrasil.json"), "utf8"),
);

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a))) * 10) / 10;
}

test("Fase 1 · Porto Alegre: estações 83967 (Normal 1991–2020) e A801 (2021–2025) têm coordenadas e distância 4,3 km", () => {
  const poa = municipios.find((m) => m[0] === "porto-alegre-rs");
  assert.ok(poa, "Município porto-alegre-rs deve existir");
  const est = estacoes[poa[13]];
  assert.equal(est.c, "A801");
  assert.ok(est.nf, "A801 deve referenciar Normal 1991–2020");
  assert.equal(est.nf.c, "83967");
  assert.equal(typeof est.nf.la, "number");
  assert.equal(typeof est.nf.lo, "number");

  const distAuto = haversineKm(poa[5], poa[6], est.la, est.lo);
  const distNormal = haversineKm(poa[5], poa[6], est.nf.la, est.nf.lo);
  assert.equal(distAuto, 4.3);
  assert.equal(distNormal, 4.3);

  const chuvaAnual = Math.round(est.m.reduce((acc, m) => acc + (m[4] ?? 0), 0) * 10) / 10;
  assert.equal(chuvaAnual, 1494.6);
});

test("Fase 1 · Todas as estações com normal9120 possuem coordenadas próprias (la, lo)", () => {
  const comNormal = estacoes.filter((e) => e.nf);
  assert.ok(comNormal.length >= 120);
  for (const e of comNormal) {
    assert.equal(typeof e.nf.la, "number", `Estação ${e.c} sem nf.la`);
    assert.equal(typeof e.nf.lo, "number", `Estação ${e.c} sem nf.lo`);
  }
});

test("Fase 1 · Canela (/cases): chuva 1.750 mm/ano (1991–2020), 277 m³/ano, 3,8× e pico de 183 mm em outubro", () => {
  const canela = municipios.find((m) => m[0] === "canela-rs");
  assert.ok(canela, "Município canela-rs deve existir");
  const est = estacoes[canela[13]];
  assert.equal(est.c, "A879");

  const chuvaAnual = Math.round(est.m.reduce((acc, m) => acc + (m[4] ?? 0), 0) * 10) / 10;
  assert.equal(Math.round(chuvaAnual), 1750);

  const captavelM3 = (220 * chuvaAnual * 0.8 * 0.9) / 1000;
  assert.equal(Math.round(captavelM3), 277);
  assert.equal(Number((captavelM3 / 73).toFixed(1)), 3.8);

  const picoOutubro = est.m[9][4];
  assert.equal(Math.round(picoOutubro), 183);
  const maxMensal = Math.max(...est.m.map((m) => m[4] ?? 0));
  assert.equal(picoOutubro, maxMensal);
});

test("Fase 1 · Canela (/cases): umidade mensal INMET (média 82,6%, >80% em 11/12 meses) e mofo no limite (+0,04 °C)", () => {
  const canela = municipios.find((m) => m[0] === "canela-rs");
  const est = estacoes[canela[13]];

  const urs = est.m.map((m) => m[3]).filter((u) => typeof u === "number");
  assert.equal(urs.length, 12);
  const mediaUr = urs.reduce((a, b) => a + b, 0) / urs.length;
  assert.equal(Number(mediaUr.toFixed(1)), 82.6);
  assert.equal(urs.filter((u) => u > 80).length, 11);

  const minJul = est.m[6][2];
  assert.equal(minJul, 8.2);

  // ISO 13788: parede isolada U=0,60 W/m²K, Rsi=0,25 m²K/W, quarto 20 °C / 72% UR
  const rTotIsolada = 1 / 0.6 - 0.13 + 0.25;
  const tCantoJul = 20 - (0.25 / rTotIsolada) * (20 - minJul);
  const a = 17.625;
  const b = 243.04;
  const gMofo = Math.log(0.72 / 0.8) + (a * 20) / (b + 20);
  const tCritMofo = (b * gMofo) / (a - gMofo);

  assert.equal(Number(tCantoJul.toFixed(2)), 18.35);
  assert.equal(Number(tCritMofo.toFixed(2)), 18.31);
  assert.equal(Number((tCantoJul - tCritMofo).toFixed(2)), 0.04);
});

test("Fase 1 · Regressão de textos corrigidos (frase quebrada, 0 soluções, Comparações sugeridas, rodapé)", () => {
  const cidadeTsx = fs.readFileSync(path.join(ROOT, "src/routes/clima.$slug.tsx"), "utf8");
  assert.ok(!cidadeTsx.includes("definem ajudam"), "Frase quebrada não deve existir em clima.$slug.tsx");
  assert.ok(
    cidadeTsx.includes("estimada com o modelo de\n                superfície DSM") ||
      cidadeTsx.includes("estimada com o modelo de superfície DSM"),
  );

  const casesTsx = fs.readFileSync(path.join(ROOT, "src/routes/cases.tsx"), "utf8");
  assert.ok(casesTsx.includes("Estudo\n          ilustrativo, simulado com dados climáticos de Canela (RS)") || casesTsx.includes("Estudo ilustrativo, simulado com dados climáticos de Canela (RS)"));
  assert.ok(!casesTsx.includes("Ambientes auditados"));
  assert.ok(casesTsx.includes("Ambientes simulados"));
  assert.ok(casesTsx.includes("0/12 no cenário simulado, no limite e sem margem de segurança"));

  const compTsx = fs.readFileSync(path.join(ROOT, "src/routes/comparador-materiais.tsx"), "utf8");
  assert.ok(!compTsx.includes("Comparações mais procuradas"));
  assert.ok(compTsx.includes("Comparações sugeridas"));
  assert.ok(compTsx.includes("Como calculamos a nota de 0 a 10?"));
  assert.ok(compTsx.includes("Alvenaria de bloco cerâmico 14 cm vs Parede dupla + lã de rocha 40 mm"));

  const footerTsx = fs.readFileSync(path.join(ROOT, "src/components/GlobalFooter.tsx"), "utf8");
  assert.ok(footerTsx.includes("Privacidade e Termos de Uso"));

  const backBarTsx = fs.readFileSync(path.join(ROOT, "src/components/PageBackBar.tsx"), "utf8");
  assert.ok(backBarTsx.includes('prefixo: "/guias"'));
  assert.ok(backBarTsx.includes("ehPaginaGuiaDetalhe"));
});

test("Fase 1 · classificarUsoParede: 'Vedações Verticais Externas e Internas' (id 133) é externo e interno", () => {
  const analiseTs = fs.readFileSync(
    path.join(ROOT, "src/utils/analiseComparativaMateriais.ts"),
    "utf8",
  );
  assert.ok(
    analiseTs.includes("if (temInterna && !temExterna) return \"interna\";"),
    "Regra de classificação deve exigir ausência de 'externa' para marcar como interna exclusiva",
  );
  assert.ok(
    analiseTs.includes("Vedação externa e interna"),
    "Rótulo deve identificar sistemas de uso externo e interno",
  );

  // Replica exatamente a lógica de classificarUsoParede sobre casos reais (id 133, id 135, id 138, id 167)
  function classificar(aplicacao, sub, nome, comp) {
    const ap = aplicacao.toLowerCase();
    const s = sub.toLowerCase();
    const n = nome.toLowerCase();
    const c = comp.toLowerCase();
    const temExt = /\bexternas?\b|\bfachadas?\b/.test(ap);
    const temInt = /\binternas?\b|divis[oó]ria/.test(ap);
    if (temInt && !temExt) return "interna";
    if ((/\bdrywall\b/.test(s) || /\bdrywall\b/.test(n)) && !/ciment[ií]cia/.test(n) && !/ciment[ií]cia/.test(c)) {
      return "interna";
    }
    return "externa";
  }

  assert.equal(
    classificar("Vedações Verticais Externas e Internas", "Alvenaria", "Bloco cerâmico", "Bloco"),
    "externa",
    "id 133 (Externas e Internas) não deve ser classificado como interna exclusiva",
  );
  assert.equal(
    classificar("Vedações Verticais Internas / Divisórias Leves", "Drywall Insulado", "Drywall com lã de vidro 75 mm", "Chapa Gesso"),
    "interna",
    "id 138 (Drywall interno) deve ser classificado como interna",
  );
  assert.equal(
    classificar("Vedações Verticais", "Placa Cimentícia Insulada", "Placa cimentícia + lã de rocha 90 mm + gesso", "Placa cimentícia"),
    "externa",
    "id 167 (Placa cimentícia) deve ser classificado como externa",
  );
});
