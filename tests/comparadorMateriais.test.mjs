import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

function carregar(rel, mocks = {}) {
  const arquivo = path.join(process.cwd(), rel);
  const { outputText } = ts.transpileModule(fs.readFileSync(arquivo, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const mod = { exports: {} };
  const req = (spec) => {
    if (spec in mocks) return mocks[spec];
    const alvo = spec.replace(/^@\//, "src/");
    return alvo.endsWith(".json")
      ? JSON.parse(fs.readFileSync(alvo, "utf8"))
      : carregar(`${alvo}.ts`, mocks);
  };
  vm.runInThisContext(`(function(require,module,exports){${outputText}\n})`)(req, mod, mod.exports);
  return mod.exports;
}

const { gerarDossieComparativo, paredeSoInterna, exigenciaDoClima } = carregar(
  "src/utils/analiseComparativaMateriais.ts",
  { jspdf: { jsPDF: class {} } },
);

const parede = (nome, composicao, u, ct) => ({
  id: nome,
  categoria: "Paredes",
  nome_simples: nome,
  composicao_exata: composicao,
  u_w_m2k: u,
  ct_kj_m2k: ct,
});
const bloco = parede(
  "Bloco",
  "Argamassa 2,5 cm + Bloco Cerâmico 14 cm + Argamassa 2,5 cm",
  1.73,
  161,
);
const drywall = parede(
  "Drywall",
  "Chapa Gesso 12,5 mm + Lã de Vidro 75 mm + Chapa Gesso 12,5 mm",
  0.48,
  19,
);
const drywall2 = parede(
  "Drywall 100",
  "Chapa de gesso 12,5 mm + Lã de vidro 100 mm + Chapa de gesso 12,5 mm",
  0.37,
  19.6,
);
const cimenticia = parede(
  "Cimentícia",
  "Placa de gesso 1,25 cm + Lã de rocha 9 cm + Placa cimentícia 1 cm",
  0.41,
  33,
);
const poa = { id: 1, nome: "Porto Alegre", uf: "RS", zona: 2, subzona: "R" };

test("só gesso nas duas faces conta como parede interna", () => {
  assert.equal(paredeSoInterna(drywall), true);
  assert.equal(paredeSoInterna(drywall2), true);
  assert.equal(paredeSoInterna(cimenticia), false);
  assert.equal(paredeSoInterna(bloco), false);
});

test("drywall não vence como fachada nem recebe conta de sol ou limite de parede externa", () => {
  const d = gerarDossieComparativo(bloco, drywall, poa, "", []);
  assert.equal(d.vencedorGeral, "empate");
  assert.match(d.tituloVeredito, /só serve: Bloco/);
  assert.ok(d.avisoParedeInterna);
  assert.equal(d.impactosFisicos.length, 0);
  assert.ok(d.conformidade.length > 0);
  for (const linha of d.conformidade) {
    assert.equal(linha.statusA, "Atende");
    assert.equal(linha.statusB, "N/A");
  }
});

test("dois drywalls: sem limite de parede externa", () => {
  const d = gerarDossieComparativo(drywall, drywall2, poa, "", []);
  assert.equal(d.conformidade.length, 0);
  assert.equal(d.impactosFisicos.length, 0);
});

test("parede com face externa cimentícia segue como fachada", () => {
  const d = gerarDossieComparativo(bloco, cimenticia, poa, "", []);
  assert.equal(d.avisoParedeInterna, null);
  assert.equal(d.impactosFisicos.length, 2);
});

test("a nota de telhado muda com a zona e é menor onde o clima exige mais", () => {
  const telhado = (nome, u, ct) => ({ ...parede(nome, nome, u, ct), categoria: "Coberturas" });
  const comum = telhado("Laje + telhado cerâmico", 1.64, 185);
  const isolado = telhado("Telha sanduíche PUR", 0.59, 230);
  const nota = (zona, subzona) => {
    const cidade = { id: 0, nome: "Cidade sem cadastro", uf: "XX", zona, subzona };
    const d = gerarDossieComparativo(comum, isolado, cidade, "", []);
    assert.equal(d.vencedorGeral, "B");
    assert.equal(d.scoreB, 10);
    return d.scoreA;
  };
  const amena = nota(3, "A");
  assert.ok(amena - nota(1, "R") > 1, "zona fria deve pesar mais que a amena");
  assert.ok(amena - nota(6, "B") > 1, "zona muito quente deve pesar mais que a amena");
  assert.notEqual(nota(1, "R"), nota(2, "M"));
});

test("exigência do clima fica entre 0 e 1", () => {
  assert.equal(exigenciaDoClima(20, 24), 0);
  assert.equal(exigenciaDoClima(-5, 45), 1);
});

test("concreto sem isolamento não passa na frente da parede isolada em zona amena", () => {
  const concreto = parede("Concreto", "Concreto maciço 10 cm", 4.68, 240);
  const cidade = { id: 0, nome: "Cidade sem cadastro", uf: "XX", zona: 3, subzona: "B" };
  assert.equal(gerarDossieComparativo(concreto, cimenticia, cidade, "", []).vencedorGeral, "B");
});

test("vencedor que passa do limite da norma recebe aviso", () => {
  const concreto9 = parede("Concreto 9", "Argamassa + Bloco de concreto + Argamassa", 2.72, 209);
  const semReboco = parede("Sem reboco", "Bloco cerâmico 9x9x24 cm", 2.7, 42);
  const d = gerarDossieComparativo(concreto9, semReboco, poa, "", []);
  assert.equal(d.vencedorGeral, "A");
  assert.match(d.tituloVeredito, /passa do limite da norma/);
  assert.match(d.avisoNorma, /NBR 15575 para a Zona 2R/);
  assert.doesNotMatch(gerarDossieComparativo(bloco, semReboco, poa, "", []).tituloVeredito, /limite/);
});

test("as contas usam a temperatura real da cidade", () => {
  const cidade = (nome, uf, zona, subzona) => ({ id: 0, nome, uf, zona, subzona });
  const serra = gerarDossieComparativo(bloco, cimenticia, cidade("São Joaquim", "SC", 1, "R"), "", []);
  assert.match(serra.impactosFisicos[0].subtitulo, /22,8 °C/);
  const litoral = gerarDossieComparativo(bloco, cimenticia, cidade("Rio de Janeiro", "RJ", 4, "A"), "", []);
  assert.equal(litoral.impactosFisicos[1].id, "temperatura-superficie-calor");
});
