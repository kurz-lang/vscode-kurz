// Tests the colours: node colours.js [file.kurz ...] (needs the packages vscode-textmate and vscode-oniguruma)
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const oniguruma = require("vscode-oniguruma");
const { Registry, INITIAL, parseRawGrammar } = require("vscode-textmate");

(async () => {
  await oniguruma.loadWASM(fs.readFileSync(path.join(path.dirname(require.resolve("vscode-oniguruma")), "onig.wasm")));
  const file = path.join(__dirname, "..", "grammar.json");
  const registry = new Registry({
    onigLib: Promise.resolve({ createOnigScanner: x => new oniguruma.OnigScanner(x), createOnigString: x => new oniguruma.OnigString(x) }),
    loadGrammar: async () => parseRawGrammar(fs.readFileSync(file, "utf8"), file)
  });
  const grammar = await registry.loadGrammar("source.kurz");
  // Each part of a program with its innermost colour
  const colours = source => {
    let state = INITIAL;
    const parts = [];
    for (const line of source.split(/\r?\n/)) {
      const read = grammar.tokenizeLine(line, state);
      state = read.ruleStack;
      for (const token of read.tokens) parts.push([line.slice(token.startIndex, token.endIndex).trim(), token.scopes[token.scopes.length - 1]]);
    }
    return { parts, open: state.depth > 1 };
  };
  const is = (source, part, colour) => {
    const hit = colours(source).parts.find(x => x[0] === part);
    assert(hit && hit[1].startsWith(colour), `${part} in ${source}: ${hit ? hit[1] : JSON.stringify(colours(source).parts)}`);
  };
  is("match shape:", "match", "keyword.control");
  is("size := match n:", "match", "keyword.control");
  is("match := 5", "match", "source.kurz");
  is("elif x:", "elif", "keyword.control");
  is("if x is Circle:", "is", "keyword.operator.word");
  is("items.where(it > 2)", "it", "variable.language");
  is("items.length", "length", "variable.other.property");
  is("items.sort()", "sort", "support.function");
  is("model Light: Red, Green", "model", "storage.type");
  is("add(a, b) = a + b", "add", "entity.name.function");
  is("x := \"\"\"say \"hi\" {name}\"\"\" + 5", "name", "meta.embedded");
  is("x := \"\"\"say \"hi\" {name}\"\"\" + 5", "5", "constant.numeric");
  for (const width of ["<8", ">7.2f", "+.2f", "02", ".2f", "^7", "06.2f"]) is(`print("{name:${width}} rest")`, "rest", "string.quoted");
  is("x := 5 # note", "# note", "comment");
  is("LIMIT :: 5", "LIMIT", "constant.other");
  // whole programs end outside of any text
  for (const name of process.argv.slice(2)) assert(!colours(fs.readFileSync(name, "utf8")).open, `${name} ends inside something`);
  console.log(`The colours work${process.argv.length > 2 ? ` in ${process.argv.length - 2} programs` : ""}`);
})().catch(problem => { console.error(problem.message); process.exit(1); });
