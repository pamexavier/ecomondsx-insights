import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";

const ROOT = process.cwd();
const { jsPDF } = createRequire(import.meta.url)("jspdf");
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
    if (spec === "jspdf") return { jsPDF };
    if (spec === "@/components/FloatingContact")
      return { CONTACT_EMAIL: "contato@exemplo.com", CONTACT_WHATSAPP_DISPLAY: "(51) 90000-0000" };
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

const clima = loadTsModule("src/lib/climaBrasil.ts");
const { gerarFichaClimaticaPDF } = loadTsModule("src/utils/geradorFichaClimaticaPDF.ts");

let textos = [];
let maiorDireita = 0;
jsPDF.API.events.push([
  "initialized",
  function () {
    const original = this.text;
    this.text = (t, x, y, o) => {
      for (const bloco of [t].flat()) {
        const linhas = o?.maxWidth ? this.splitTextToSize(bloco, o.maxWidth) : [bloco];
        for (const l of linhas) {
          const largura = this.getTextWidth(l);
          const direita =
            o?.align === "center" ? x + largura / 2 : o?.align === "right" ? x : x + largura;
          maiorDireita = Math.max(maiorDireita, direita);
        }
      }
      textos.push([t].flat().join(" "));
      return original.call(this, t, x, y, o);
    };
    this.save = () => this;
  },
]);

function ficha(slug) {
  textos = [];
  maiorDireita = 0;
  gerarFichaClimaticaPDF(clima.buscarMunicipioPorSlug(slug));
  return textos.join("\n");
}

test("mínima e máxima do quadro são corrigidas pela altitude da cidade", () => {
  const t = ficha("castelo-es");
  assert.match(t, /14,8 \/ 33,2 °C/);
  assert.match(t, /MÍN\. × MÁX\. ESTIMADAS/);
  assert.match(t, /614 m abaixo da estação/);
  assert.match(ficha("belo-horizonte-mg"), /15,2 \/ 29,1 °C/);
});

test("temperaturas de estação automática não são atribuídas à normal de 30 anos", () => {
  const m = clima.buscarMunicipioPorSlug("rio-branco-ac");
  const est = clima.obterEstacaoDoMunicipio(m);
  assert.equal(est.normal9120.temperatura, false);
  assert.match(ficha("rio-branco-ac"), new RegExp(`\\(INMET .*${est.codigoWmo}\\)`));
});

test("a chuva é a do próprio município, não a do lugar da estação", () => {
  const chuva = (slug) =>
    clima.obterEstacaoDoMunicipio(clima.buscarMunicipioPorSlug(slug)).chuvaAnualMm;
  // A estação mais próxima de São Tomé-RN fica a 97 km, no litoral chuvoso (1.691 mm).
  assert.ok(chuva("sao-tome-rn") < 600);
  // Normal INMET 1991-2020 de Pirenópolis-GO: 1.667 mm.
  assert.ok(Math.abs(chuva("pirenopolis-go") - 1667) < 2);
  const texto = ficha("sao-tome-rn").replace(/\s+/g, " ");
  assert.match(texto, /município de São Tomé/);
  assert.match(texto, /até 18% de diferença/);
  assert.match(texto, /confirme no texto da NBR/);
});

test("avisa quando a medição do INMET na cidade difere da base da norma", () => {
  const aviso = (slug) => {
    const m = clima.buscarMunicipioPorSlug(slug);
    return clima.avisoMedicaoDiferenteDaBase(clima.obterEstacaoDoMunicipio(m), m);
  };
  assert.match(aviso("guaramiranga-ce"), /20,9 °C, e não 24,6 °C/);
  assert.equal(aviso("belo-horizonte-mg"), null);
  assert.match(ficha("guaramiranga-ce").replace(/\s+/g, " "), /prefira a medição/);
});

test("as diretrizes não são creditadas à NBR 15220-3, que só define as zonas", () => {
  for (const codigo of clima.CODIGOS_ZONA_ORDENADOS) {
    const { fontes } = clima.obterDiretrizesDaSubzona(codigo);
    assert.ok(fontes.length > 0);
    assert.doesNotMatch(fontes.join(" "), /15220/);
  }
});

test("Novo Aripuanã usa a estação da própria cidade", () => {
  // O arquivo histórico do INMET traz a latitude errada (-8,09); o cadastro atual traz -5,14.
  const m = clima.buscarMunicipioPorSlug("novo-aripuana-am");
  assert.equal(clima.obterEstacaoDoMunicipio(m).codigoWmo, "A144");
  assert.ok(m.distanciaEstacaoKm < 5);
});

test("nenhum texto passa da margem e nenhuma diretriz é omitida", () => {
  // Os quatro primeiros têm os nomes de estação mais longos.
  const slugs = ["conquista-d-oeste-mt", "santa-rosa-de-lima-sc", "jordao-ac", "urubici-sc"];
  const amostra = clima.MUNICIPIOS_BRASIL.filter((_, i) => i % 97 === 0).map((m) => m.slug);
  for (const slug of [...slugs, ...amostra]) {
    const t = ficha(slug);
    assert.ok(maiorDireita <= 196.5, `${slug}: ${maiorDireita}`);
    assert.doesNotMatch(t, /\+ \d+ ite|!=|>=|<=|NaN|undefined/, slug);
  }
});
