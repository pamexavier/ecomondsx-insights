import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createServer } from "vite";

const ler = (p) => fs.readFileSync(p, "utf8");
const vite = await createServer({
  configFile: false,
  logLevel: "error",
  server: { middlewareMode: true },
  appType: "custom",
  optimizeDeps: { noDiscovery: true },
  resolve: { alias: { "@": new URL("../src", import.meta.url).pathname } },
});
test.after(() => vite.close());
const clima = await vite.ssrLoadModule("/src/lib/climaBrasil.ts");
const texto = await vite.ssrLoadModule("/src/lib/textoCidade.ts");

test("título e descrição das 5.570 cidades: começam por 'Clima de', cabem na busca e não se repetem", () => {
  const titulos = new Set();
  const descricoes = new Set();
  for (const m of clima.MUNICIPIOS_BRASIL) {
    const t = texto.tituloCidade(m);
    const d = texto.descricaoCidade(m);
    assert.ok(t.startsWith(`Clima de ${m.nome}-${m.uf}: climograma`), t);
    assert.ok(t.length <= 65, `${t.length} ${t}`);
    assert.ok(d.startsWith(`Clima de ${m.nome}-${m.uf} mês a mês`), d);
    assert.ok(d.includes(`Zona Bioclimática ${m.zonaCodigo}`), d);
    assert.ok(d.length <= 155, `${d.length} ${d}`);
    assert.doesNotMatch(d, /NaN|undefined|null|—/, d);
    titulos.add(t);
    descricoes.add(d);
  }
  assert.equal(titulos.size, 5570);
  assert.equal(descricoes.size, 5570);
});

test("nome do estado com a preposição certa", () => {
  assert.equal(clima.doEstado("CE"), "do Ceará");
  assert.equal(clima.doEstado("BA"), "da Bahia");
  assert.equal(clima.doEstado("MG"), "de Minas Gerais");
  assert.equal(clima.noEstado("PB"), "na Paraíba");
  assert.equal(clima.noEstado("SP"), "em São Paulo");
  assert.equal(clima.noEstado("RS"), "no Rio Grande do Sul");
});

test("páginas de clima levam aos quatro guias, e cada endereço existe", () => {
  const links = ler("src/components/clima/GuiasRelacionados.tsx");
  const slugs = [...links.matchAll(/slug: "([^"]+)"/g)].map((x) => x[1]);
  const guias = [...ler("src/data/guiasSeo.ts").matchAll(/^ {4}slug: "([^"]+)"/gm)].map(
    (x) => x[1],
  );
  assert.deepEqual([...slugs].sort(), [...guias].sort());
  assert.doesNotMatch(links, /from "@\/data\/guiasSeo"/);
  for (const r of ["$slug", "estado.$uf", "zona.$codigo", "index"])
    assert.match(ler(`src/routes/clima.${r}.tsx`), /<GuiasRelacionados \/>/);
});
