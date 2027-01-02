import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const ler = (rel) => fs.readFileSync(rel, "utf8");
function carregar(rel) {
  const { outputText } = ts.transpileModule(ler(rel), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const mod = { exports: {} };
  new vm.Script(`(function(exports, module) {\n${outputText}\n})`).runInThisContext()(
    mod.exports,
    mod,
  );
  return mod.exports;
}
const perto = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} longe de ${b}`);

test("a página inicial repete o resultado do caso da parede à noite", () => {
  assert.ok(ler("src/data/casosEducativo.ts").includes("−86%"));
  const home = ler("src/components/VitrineEstudosHome.tsx");
  assert.ok(home.includes("−86% calor noturno") && !home.includes("−82%"));
});

test("trocas de ar saem da equação de vazão, com as premissas da tela", () => {
  const { trocasDeArPorHora } = carregar("src/lib/ventilacaoNatural.ts");
  // 0,6 · 0,424 m² · 2 m/s · √0,6 · 3600 / 45
  perto(trocasDeArPorHora("cruzada", 2, 4), 31.5, 0.1);
  perto(trocasDeArPorHora("chamine", 2, 4), 18.0, 0.1);
  perto(trocasDeArPorHora("unilateral", 2, 4), 3.8, 0.1);
  // com vento forte e sem diferença de calor, vale a parcela do vento: 0,025 · A · v
  perto(trocasDeArPorHora("unilateral", 4, 0), 4.8, 0.01);
  assert.equal(trocasDeArPorHora("chamine", 4, 0), 0);
});

test("o Leste de manhã recebe o mesmo sol que o Oeste à tarde", () => {
  const { PICO_SOL_FACHADA_MARCO: pico } = carregar("src/data/solFachadaMarco.ts");
  assert.equal(pico.L.wm2, pico.O.wm2);
  // As duas horas ficam à mesma distância do meio-dia do sol, perto de 12h30 em março
  perto((pico.L.hora + pico.O.hora) / 2, 12.5, 0.01);
  for (const rel of ["src/routes/educativo.tsx", "src/utils/analiseComparativaMateriais.ts"]) {
    assert.match(ler(rel), /from "@\/data\/solFachadaMarco"/);
  }
});

test("acústica usa o valor contra trânsito e os limites da NBR 10152", () => {
  const src = ler("src/components/educativo/fisica/FisicaAcusticaLab.tsx");
  const pares = [
    ...src.matchAll(/sub: "Rw (\d+) · contra trânsito, (\d+) dB",\s+transitoDb: (\d+)/g),
  ];
  assert.deepEqual(
    pares.map((m) => m.slice(1).map(Number)),
    [
      [29, 26, 26],
      [37, 35, 35],
      [46, 40, 40],
    ],
  );
  assert.ok(src.includes("ruidoInternoDb <= 35") && src.includes("ruidoInternoDb <= 40"));
});

test("vidro fumê tem valores de catálogo e o texto acompanha", () => {
  const src = ler("src/components/PlantaDemoEducativo.tsx");
  const [, fs_, tl] = src.match(/Fumê cinza 6 mm', fs: ([\d.]+), tl: ([\d.]+)/);
  const pct = (v) => Math.round(Number(v) * 100);
  assert.ok(src.includes(`LSG = ${(tl / fs_).toFixed(2).replace(".", ",")}`));
  assert.ok(
    src.includes(
      `corta ${100 - pct(tl)}% da luz natural, mas ainda deixa entrar ${pct(fs_)}% do calor`,
    ),
  );
});

test("o que não deu para conferir tem aviso ao lado", () => {
  const avisos = {
    "src/routes/comparador-materiais.tsx": "{AVISO_FAIXA_CUSTO}",
    "src/routes/educativo.tsx": "Sol calculado para Porto Alegre em 20 de março, com céu limpo",
    "src/components/PlantaDemoEducativo.tsx": "O sol é um valor arredondado de céu limpo",
    "src/components/wellness/SimuladoAr.tsx": "consultado em resumos publicados",
    "src/routes/referencias.tsx": "Não conseguimos abrir a página da CAIXA",
  };
  for (const [arquivo, aviso] of Object.entries(avisos)) assert.ok(ler(arquivo).includes(aviso), arquivo);
});

test("certificações seguem as regras em vigor", () => {
  const src = ler("src/routes/referencias.tsx");
  assert.ok(!src.includes("14 categorias"), "AQUA-HQE residencial mudou na versão 2024");
  assert.ok(src.includes("WELL Bronze · 40 a 49 pontos"));
  assert.ok(src.includes("Produção Sustentável, Desenvolvimento Social e Inovação"));
});
