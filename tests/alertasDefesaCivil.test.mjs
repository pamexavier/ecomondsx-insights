import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

const ROOT = process.cwd();

function loadTsModule(relPath) {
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
    const alvo = spec.replace(/^@\//, "src/");
    if (alvo.endsWith(".json")) return JSON.parse(fs.readFileSync(path.join(ROOT, alvo), "utf8"));
    return loadTsModule(`${alvo}.ts`);
  };
  new vm.Script(`(function(exports, require, module) {\n${outputText}\n})`, {
    filename: fullPath,
  }).runInThisContext()(mod.exports, customRequire, mod);
  return mod.exports;
}

const { detectarMunicipiosNoTexto } = loadTsModule("src/lib/inmet-alertas.ts");
const { formatarMensagemAlerta, orientacoesDoAviso } = loadTsModule(
  "src/lib/alertas-rs-telegram.ts",
);
const { notaDe0a100 } = loadTsModule("src/lib/noticiasLista.ts");
const cidades = (texto) =>
  detectarMunicipiosNoTexto(texto)
    .map((m) => m.nome)
    .sort();

test("nome de rio não vira cidade de outra região", () => {
  const casos = [
    ["Inundação do Rio Santa Maria: risco muito alto em Rosário do Sul", ["Rosário do Sul"]],
    ["Inundação do Rio Pardo: risco muito alto em Candelária", ["Candelária"]],
    ["Inundação do Rio Passo Fundo: risco muito alto em Passo Fundo", ["Passo Fundo"]],
    ["Inundação do Rio Jacuí: risco muito alto em Rio Pardo", ["Rio Pardo"]],
    ["Elevação dos rios Taquari e Caí: risco alto em Lajeado", ["Lajeado"]],
    ["Inundação do Rio Quaraí - risco muito alto em Quaraí", ["Quaraí"]],
    [
      "Elevação do Rio Uruguai: risco alto entre Barra do Guarita e São Borja",
      ["Barra do Guarita", "São Borja"],
    ],
    ["Inundação do Rio Pelotas", []],
  ];
  for (const [texto, esperado] of casos) assert.deepEqual(cidades(texto), esperado, texto);
});

test("nome do estado e nomes maiores não viram outra cidade", () => {
  assert.deepEqual(cidades("Chuva forte em todo o Rio Grande do Sul"), []);
  assert.deepEqual(cidades("Tempestade nas proximidades de Rio Grande"), ["Rio Grande"]);
  assert.deepEqual(cidades("Tempestade nas proximidades de Santa Maria do Herval"), [
    "Santa Maria do Herval",
  ]);
  assert.deepEqual(cidades("Tempestade nas proximidades de Santa Maria e São Pedro do Sul"), [
    "Santa Maria",
    "São Pedro do Sul",
  ]);
});

test("todos os 497 municípios são reconhecidos pelo próprio nome", () => {
  const municipios = JSON.parse(
    fs.readFileSync(path.join(ROOT, "src/data/municipios-rs.json"), "utf8"),
  );
  assert.equal(municipios.length, 497);
  for (const { nome } of municipios)
    assert.deepEqual(cidades(`Alerta para tempestade que atua nas proximidades de ${nome}`), [
      nome,
    ]);
});

const aviso = (evento, extra = {}) => ({
  id: "dcrs-x",
  evento: `[Defesa Civil RS] ${evento}`,
  severidade: "Grande Perigo",
  nivel: 3,
  inicio: "2027-01-01T20:00:00Z",
  fim: null,
  descricao: evento,
  areas: ["Centro Oriental Rio-grandense"],
  link: "https://www.defesacivil.rs.gov.br/aviso-x",
  ...extra,
});

test("aviso de enchente no Telegram orienta a sair, com a fonte certa", () => {
  const texto = formatarMensagemAlerta(
    aviso("Inundação do Rio Jacuí: risco muito alto em Cachoeira do Sul"),
    "Centro Oriental Rio-grandense",
    new Date("2027-01-01T21:00:00Z"),
  );
  assert.match(texto, /Não atravesse áreas alagadas/);
  assert.doesNotMatch(texto, /construção sólida|Inmet/);
  assert.match(
    texto,
    /href="https:\/\/www\.defesacivil\.rs\.gov\.br\/aviso-x">Ver aviso na Defesa Civil RS/,
  );
});

test("cada perigo leva a sua orientação, e o desconhecido fica com a de abrigo", () => {
  const de = (evento) => orientacoesDoAviso({ evento, descricao: "" }).join(" ");
  assert.match(de("Tempestade com vento e granizo"), /construção sólida/);
  assert.match(de("Chuvas Intensas"), /construção sólida/);
  assert.match(de("Chuva forte e inundação"), /alagadas.*construção sólida/);
  assert.match(de("Onda de Calor"), /água/);
  assert.doesNotMatch(de("Onda de Calor"), /construção sólida/);
  assert.match(de("Movimento de Massa"), /encosta/);
  assert.match(de("Onda de Frio"), /Agasalhe-se/);
  assert.match(de("Aviso novo"), /construção sólida/);
});

test("notas das notícias saem todas de 0 a 100", () => {
  assert.deepEqual([8.8, "9.2", 75, 100, null, 0].map(notaDe0a100), [88, 92, 75, 100, 0, 0]);
});
