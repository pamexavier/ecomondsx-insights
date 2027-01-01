import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

const ROOT = process.cwd();
const ler = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

function carregar(rel) {
  const { outputText } = ts.transpileModule(ler(rel), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const mod = { exports: {} };
  const req = (spec) => {
    if (spec === "@/lib/acesso-servidor")
      return { limparEnv: (v) => String(v ?? "").trim().replace(/^["']|["']$/g, "") };
    if (spec.endsWith(".json")) return JSON.parse(ler(spec.replace("@/", "src/")));
    if (spec.startsWith("@/")) return carregar(`${spec.replace("@/", "src/")}.ts`);
    throw new Error(spec);
  };
  new vm.Script(`(function(exports, require, module) {\n${outputText}\n})`)
    .runInThisContext()(mod.exports, req, mod);
  return mod.exports;
}

const { paginaCombinada, termoDeBusca } = carregar("src/lib/noticiasLista.ts");
const { avisarEquipe, linkWhatsappDoContato } = carregar("src/lib/aviso-whatsapp.ts");

const nota = (id, minuto) => ({ id, atualizado_em: new Date(minuto * 60000).toISOString() });

test("a lista geral de notícias não perde nem repete nenhuma ao passar de página", () => {
  const a = Array.from({ length: 33 }, (_, i) => nota(`a${i}`, 1000 - i));
  const b = Array.from({ length: 12 }, (_, i) => nota(`b${i}`, 990.5 - i * 7));
  const vistos = [];
  for (let p = 0; p < 3; p++) {
    const ate = (p + 1) * 20;
    vistos.push(...paginaCombinada(a.slice(0, ate), b.slice(0, ate), p, 20).map((n) => n.id));
  }
  assert.equal(vistos.length, 45);
  assert.equal(new Set(vistos).size, 45);
});

test("a busca de notícias não deixa passar sinais que mudam o filtro do banco", () => {
  assert.equal(termoDeBusca("  madeira,  (CLT) "), "madeira CLT");
  assert.equal(termoDeBusca("a%"), "");
  assert.doesNotMatch(termoDeBusca('x".eq.1,id.gt.0)'), /[,()."%]/);
});

test("notícias descartadas ficam fora de todas as listas e contagens", () => {
  const codigo = ler("src/routes/-noticias.tsx");
  const consultas = codigo.match(/\.select\((colunas|"atualizado_em"|"categoria")/g) ?? [];
  const filtros = codigo.match(/\.not\("descartado", "is", true\)/g) ?? [];
  assert.equal(consultas.length, 7);
  assert.equal(filtros.length, consultas.length);
});

test("link de WhatsApp do contato só sai com telefone completo", () => {
  assert.equal(linkWhatsappDoContato("(51) 99999-0000"), "https://wa.me/5551999990000");
  assert.equal(linkWhatsappDoContato("+55 51 99999-0000"), "https://wa.me/5551999990000");
  assert.equal(linkWhatsappDoContato("51999990000 · a@b.com"), "https://wa.me/5551999990000");
  assert.equal(linkWhatsappDoContato("a@b.com"), null);
  assert.equal(linkWhatsappDoContato("9999-0000"), null);
});

test("falha no aviso de novo contato não derruba o pedido", async (t) => {
  t.mock.method(console, "error", () => {});
  const env = { EVOLUTION_API_KEY: "x" };
  const caiu = await avisarEquipe(env, ["oi"], "t", async () => {
    throw new Error("sem rede");
  });
  assert.deepEqual(caiu, { notificado: false, motivoAviso: "sem_conexao" });
  assert.equal((await avisarEquipe({}, ["oi"], "t")).motivoAviso, "sem_chave");
  let corpo;
  const ok = await avisarEquipe(env, ["a", null, "b"], "t", async (_u, o) => {
    corpo = JSON.parse(o.body);
    return new Response("{}", { status: 201 });
  });
  assert.equal(ok.notificado, true);
  assert.equal(corpo.text, "a\nb");
});

test("as cidades do alarme na página são as que o robô vigia", () => {
  const { CIDADES_ALARME_RS, TOPICOS_NTFY_RS } = carregar("src/lib/alertas-rs-telegram.ts");
  const { cidades } = JSON.parse(ler("workers/nowcast_config.json"));
  for (const [regiao, topico] of Object.entries(TOPICOS_NTFY_RS)) {
    const vigiadas = cidades.filter((c) => c.ntfy_topic === topico).map((c) => c.nome);
    assert.equal(CIDADES_ALARME_RS[regiao], vigiadas.join(" e "), regiao);
  }
  const pagina = ler("src/routes/alertas-rs.tsx").replace(/\s+/g, " ");
  const lista = cidades.map((c) => c.nome);
  assert.ok(pagina.includes(`${lista.slice(0, -1).join(", ")} e ${lista.at(-1)}`));
});

test("páginas de serviço estão no mapa do site e no llms.txt", () => {
  for (const arquivo of ["public/sitemap.xml", "public/llms.txt"])
    for (const rota of ["wellness-analise-solar", "comparador-materiais", "cases", "noticias"])
      assert.ok(ler(arquivo).includes(`ecomindsx.com.br/${rota}`), `${arquivo}: ${rota}`);
});
