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
  new vm.Script(`(function(exports, require, module) {\n${outputText}\n})`).runInThisContext()(
    mod.exports,
    () => ({ limparEnv: (v) => v }),
    mod,
  );
  return mod.exports;
}
const { lerContato } = carregar("src/lib/contato.ts");
const { linhasDoContato } = carregar("src/lib/aviso-whatsapp.ts");

test("sem a caixinha, o telefone não é guardado nem vira link, mesmo que seja enviado", () => {
  const c = lerContato({ email: "ana@exemplo.com", whatsapp: "(51) 99999-0000" });
  assert.deepEqual({ ...c }, { texto: "ana@exemplo.com", whatsapp: null });
  assert.match(linhasDoContato(c).join("\n"), /Não autorizou WhatsApp/);
  assert.doesNotMatch(linhasDoContato(c).join("\n"), /wa\.me/);
});

test("com a caixinha, guarda a autorização e o aviso traz o link", () => {
  const c = lerContato({ email: "ana@exemplo.com", aceitaWhatsapp: true, whatsapp: "51999990000" });
  assert.equal(c.texto, "ana@exemplo.com · (51) 99999-0000 (autorizou WhatsApp)");
  assert.match(
    linhasDoContato(c).join("\n"),
    /Autorizou WhatsApp:\* https:\/\/wa\.me\/5551999990000/,
  );
});

test("o e-mail é obrigatório e o telefone só vale completo", () => {
  assert.equal(lerContato({ email: "51999990000" }), null);
  assert.equal(lerContato({ email: "a@b.com", aceitaWhatsapp: true, whatsapp: "9999" }), null);
  assert.equal(lerContato({}), null);
});

test("página antiga ainda aberta não perde o contato, mas não conta como autorização", () => {
  const c = lerContato({ contato: "(51) 99999-0000" });
  assert.deepEqual({ ...c }, { texto: "(51) 99999-0000", whatsapp: null });
});
