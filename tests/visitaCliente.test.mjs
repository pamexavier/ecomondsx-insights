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
    const alvo = spec.replace(/^@\//, "src/");
    if (alvo.endsWith(".json")) return JSON.parse(fs.readFileSync(path.join(ROOT, alvo), "utf8"));
    if (spec.startsWith("@/")) return loadTsModule(`${alvo}.ts`);
    throw new Error(`Unexpected require in test: ${spec}`);
  };
  new vm.Script(`(function(exports, require, module) {\n${outputText}\n})`, {
    filename: fullPath,
  }).runInThisContext()(mod.exports, customRequire, mod);
  cache.set(relPath, mod.exports);
  return mod.exports;
}

const alertas = loadTsModule("src/lib/inmet-alertas.ts");
const telegram = loadTsModule("src/lib/alertas-rs-telegram.ts");
const clima = loadTsModule("src/lib/climaBrasil.ts");
const totais = loadTsModule("src/data/clima/totais.ts");

// Terça-feira, 29/12/2026, 09h30 em Brasília.
const PUBLICADO = new Date("2026-12-29T12:30:00Z");
const prazo = (texto, publicado = PUBLICADO) =>
  alertas.prazoEscritoDefesaCivil(texto, publicado)?.toISOString() ?? null;

test("prazo escrito no aviso da Defesa Civil é lido no horário de Brasília", () => {
  assert.equal(
    prazo("Válido até as 10h da quarta-feira . Emergência 190"),
    "2026-12-30T13:00:00.000Z",
  );
  assert.equal(prazo("Válido até às 18h30 de hoje."), "2026-12-29T21:30:00.000Z");
  assert.equal(prazo("Válido até 6h de amanhã"), "2026-12-30T09:00:00.000Z");
  assert.equal(prazo("Válido até 02/01 às 10h"), "2027-01-02T13:00:00.000Z");
  assert.equal(prazo("Válido até as 7h"), "2026-12-30T10:00:00.000Z");
  assert.equal(prazo("Válido até as 8h da terça-feira"), "2027-01-05T11:00:00.000Z");
});

test("sem prazo legível, o aviso não ganha um fim inventado", () => {
  assert.equal(prazo("Inundação do rio Santa Maria. Risco MUITO ALTO"), null);
  assert.equal(prazo("Válido até novo comunicado"), null);
  assert.equal(prazo("Válido até as 8h de hoje"), null);
});

const pagina = `
  <h1 class="artigo__titulo">Alerta de chuva pontualmente forte</h1>
  <meta name="description" content="Granizo e vento forte. Válido até as 10h da quarta-feira .">
  <span>Publicação: 29/12/2026 às 09h30min</span>
  <span>29/12/2026 - 08h00min</span>
  <h3 class="media-heading"><a href="/rio">Risco MUITO ALTO em Rosário do Sul</a></h3>`;

test("a página da Defesa Civil vira avisos com o prazo certo", () => {
  const lidos = alertas.parsearAlertasDefesaCivilRs(pagina, new Date("2026-12-29T15:00:00Z"));
  assert.deepEqual(
    lidos.map((a) => a.fim),
    ["2026-12-30T13:00:00.000Z", null],
  );
  // Mais de 12 h depois, e antes das 10h de quarta, os dois continuam.
  assert.equal(
    alertas.parsearAlertasDefesaCivilRs(pagina, new Date("2026-12-30T10:00:00Z")).length,
    2,
  );
  // Depois das 10h saem o que venceu e o que passou de 24 h sem prazo.
  assert.equal(
    alertas.parsearAlertasDefesaCivilRs(pagina, new Date("2026-12-30T13:01:00Z")).length,
    0,
  );

  const formato = (v) => v;
  assert.match(alertas.textoVigencia(lidos[1], formato).texto, /não informa até quando vale/);
  assert.match(
    telegram.formatarMensagemAlerta(lidos[1], "Sudoeste Rio-grandense", PUBLICADO),
    /Publicado em: .*não informa até quando vale/,
  );
});

test("a busca mostra primeiro a cidade que começa com o que foi digitado", () => {
  const nomes = (termo) => clima.buscarMunicipios({ termo, limite: 6 }).map((m) => m.nome);
  assert.ok(nomes("bento").slice(0, 2).includes("Bento Gonçalves"));
  assert.equal(nomes("sao paulo")[0], "São Paulo");
  assert.equal(nomes("porto alegre rs")[0], "Porto Alegre");
  assert.equal(nomes("rio")[0].startsWith("Rio"), true);
  assert.deepEqual(nomes("xyzabc"), []);
});

test("os números e nomes copiados para a abertura batem com a base", () => {
  assert.equal(totais.TOTAL_ESTACOES_INMET, clima.ESTACOES_INMET.length);
  assert.equal(totais.TOTAL_MUNICIPIOS, clima.MUNICIPIOS_BRASIL.length);
  for (const { slug, nome } of totais.CAPITAIS_HOME) {
    assert.equal(clima.buscarMunicipioPorSlug(slug)?.nome, nome);
  }
});

test("as rotas não levam a base de cidades para o pacote de todas as páginas", () => {
  for (const rota of ["clima.$slug", "clima.estado.$uf", "clima.zona.$codigo"]) {
    const fonte = fs.readFileSync(path.join(ROOT, `src/routes/${rota}.tsx`), "utf8");
    const opcoes = fonte.slice(fonte.indexOf("createFileRoute("), fonte.indexOf("\n});"));
    assert.match(opcoes, /await import\("@\/lib\/climaBrasil"\)|import\("@\/lib\/climaBrasil"\),/);
    assert.doesNotMatch(
      opcoes,
      /\b(buscarMunicipioPorSlug|MUNICIPIOS_BRASIL|NOMES_UFS)\b(?<!clima\.\w+)/,
    );
  }
});

test("a página de não encontrado é separada, para a página inteira não ir no pacote comum", () => {
  for (const rota of ["clima.$slug", "clima.estado.$uf", "clima.zona.$codigo", "guias.$slug"]) {
    const fonte = fs.readFileSync(path.join(ROOT, `src/routes/${rota}.tsx`), "utf8");
    const componente = /\n  component: (\w+),/.exec(fonte)[1];
    const naoEncontrado = /\n  notFoundComponent: (\w+),/.exec(fonte)[1];
    assert.notEqual(componente, naoEncontrado);
    assert.match(fonte, /throw notFound\(\)/);
  }
});
