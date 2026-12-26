// Shows suggestions, explanations, the outline and mistakes in VS Code. What they say comes from suggest.js.
const vscode = require("vscode");
const { spawn, execFile } = require("child_process");
const fsp = require("fs/promises");
const os = require("os");
const fs = require("fs");
const path = require("path");
const { scan, suggestions, meanings, mistakes } = require("./suggest.js");

const KINDS = {
  keyword: vscode.CompletionItemKind.Keyword, function: vscode.CompletionItemKind.Function, method: vscode.CompletionItemKind.Method,
  field: vscode.CompletionItemKind.Field, model: vscode.CompletionItemKind.Class, case: vscode.CompletionItemKind.EnumMember,
  constant: vscode.CompletionItemKind.Constant, variable: vscode.CompletionItemKind.Variable, type: vscode.CompletionItemKind.TypeParameter
};
const SYMBOLS = {
  function: vscode.SymbolKind.Function, method: vscode.SymbolKind.Method, field: vscode.SymbolKind.Field,
  model: vscode.SymbolKind.Class, case: vscode.SymbolKind.EnumMember, constant: vscode.SymbolKind.Constant
};

const explained = word => {
  const text = new vscode.MarkdownString().appendCodeblock(word.form, "kurz");
  if (word.about) text.appendText(word.about);
  return text;
};

const complete = (document, position) => suggestions(document.getText(), position.line, position.character).map(word => {
  const item = new vscode.CompletionItem(word.name, KINDS[word.kind]);
  item.detail = word.form;
  if (word.about) item.documentation = new vscode.MarkdownString().appendText(word.about);
  // the names of this program first, then the words of the language
  item.sortText = `${word.about === undefined ? 0 : word.kind === "keyword" ? 2 : 1}${word.name}`;
  return item;
});

const hover = (document, position) => {
  const { name, start, found } = meanings(document.getText(), position.line, position.character);
  if (!found.length) return undefined;
  return new vscode.Hover(found.slice(0, 3).map(explained), new vscode.Range(position.line, start, position.line, start + name.length));
};

const place = (document, word) => new vscode.Range(word.line, word.column, word.line, word.column + word.name.length);

const define = (document, position) => {
  const { name, found } = meanings(document.getText(), position.line, position.character);
  const own = found.filter(x => x.line !== undefined);
  const all = own.length ? own : scan(document.getText()).filter(x => x.name === name);
  return all.map(x => new vscode.Location(document.uri, place(document, x)));
};

const outline = document => {
  const names = scan(document.getText()).filter(x => SYMBOLS[x.kind] !== undefined);
  const symbol = x => new vscode.DocumentSymbol(x.name, "", SYMBOLS[x.kind], document.lineAt(x.line).range, place(document, x));
  const top = [];
  const models = new Map();
  for (const word of names) {
    const made = symbol(word);
    if (word.kind === "model") models.set(word.name, made);
    const owner = word.model && models.get(word.model);
    if (owner) {
      owner.children.push(made);
      owner.range = owner.range.union(made.range);
    } else top.push(made);
  }
  return top;
};

// Compiles a program without running it, and shows its mistake at its line. compiler() gives { compiler, env }, or
// nothing as long as Kurz is not set up.
function checker(compiler) {
  const shown = vscode.languages.createDiagnosticCollection("kurz");
  const running = new Map();
  const clear = key => {
    running.get(key)?.kill();
    running.delete(key);
  };
  const check = document => {
    const key = document.uri.toString();
    clear(key);
    if (document.languageId !== "kurz" || document.uri.scheme !== "file") return;
    if (vscode.workspace.getConfiguration("kurz").get("check") === false) return shown.delete(document.uri);
    const own = compiler(document.uri.fsPath);
    if (!own) return;
    const folder = path.dirname(document.uri.fsPath);
    const made = spawn(own.compiler, ["llvm", document.uri.fsPath], { cwd: folder, env: { ...process.env, ...own.env }, stdio: ["ignore", "ignore", "pipe"], windowsHide: true });
    running.set(key, made);
    let output = "";
    made.stderr.on("data", piece => { output += piece; });
    made.on("error", () => running.delete(key));
    made.on("close", () => {
      if (running.get(key) !== made) return;   // a newer check took its place
      running.delete(key);
      shown.delete(document.uri);
      for (const { file, line, message } of mistakes(output)) {
        // the mistake can be in another file that this one uses
        const there = path.join(folder, file);
        const mine = file === path.basename(document.uri.fsPath) || !fs.existsSync(there);
        const at = mine ? Math.min(line, document.lineCount - 1) : line;
        const range = mine ? document.lineAt(at).range.with(new vscode.Position(at, document.lineAt(at).firstNonWhitespaceCharacterIndex)) : new vscode.Range(at, 0, at, 1000);
        const problem = new vscode.Diagnostic(range, message, vscode.DiagnosticSeverity.Error);
        problem.source = "kurz";
        shown.set(mine ? document.uri : vscode.Uri.file(there), [problem]);
      }
    });
  };
  return {
    check,
    parts: [shown, vscode.workspace.onDidSaveTextDocument(check), vscode.workspace.onDidOpenTextDocument(check),
      vscode.workspace.onDidCloseTextDocument(document => {
        clear(document.uri.toString());
        shown.delete(document.uri);
      }), { dispose: () => [...running.keys()].forEach(clear) }]
  };
}

// Format Document, with kurz format. It works on a copy, so changes that are not saved are formatted too. A program with
// a mistake in its layout stays as it is.
async function format(compiler, document) {
  const own = compiler(document.uri.fsPath);
  if (!own) return [];
  const folder = await fsp.mkdtemp(path.join(os.tmpdir(), "kurz-"));
  const copy = path.join(folder, "program.kurz");
  const old = document.getText();
  try {
    await fsp.writeFile(copy, old);
    await new Promise((resolve, reject) => execFile(own.compiler, ["format", copy], { env: { ...process.env, ...own.env }, windowsHide: true }, problem => problem ? reject(problem) : resolve()));
    const made = await fsp.readFile(copy, "utf8");
    return made === old ? [] : [vscode.TextEdit.replace(new vscode.Range(document.positionAt(0), document.positionAt(old.length)), made)];
  } catch {
    return [];
  } finally {
    await fsp.rm(folder, { recursive: true, force: true });
  }
}

function start(compiler) {
  const { check, parts } = checker(compiler);
  vscode.workspace.textDocuments.forEach(check);
  return [
    ...parts,
    vscode.languages.registerCompletionItemProvider("kurz", { provideCompletionItems: complete }, "."),
    vscode.languages.registerHoverProvider("kurz", { provideHover: hover }),
    vscode.languages.registerDefinitionProvider("kurz", { provideDefinition: define }),
    vscode.languages.registerDocumentSymbolProvider("kurz", { provideDocumentSymbols: outline }),
    vscode.languages.registerDocumentFormattingEditProvider("kurz", { provideDocumentFormattingEdits: document => format(compiler, document) })
  ];
}

module.exports = { start };
