// Runs inside VS Code: plays and builds a program the way the buttons do.
const assert = require("assert");
const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const vscode = require("vscode");

async function press(command, uri) {
  let stop;
  const ended = new Promise(resolve => { stop = vscode.tasks.onDidEndTaskProcess(event => resolve(event.exitCode)); });
  const started = await vscode.commands.executeCommand(command, uri);
  assert(started, `${command} did not start`);
  const code = await ended;
  stop.dispose();
  return code;
}

exports.run = async () => {
  const folder = vscode.workspace.workspaceFolders[0].uri.fsPath;
  const uri = vscode.Uri.file(path.join(folder, "try me.kurz"));
  fs.writeFileSync(uri.fsPath, "print(1)\n");
  const document = await vscode.workspace.openTextDocument(uri);
  assert.strictEqual(document.languageId, "kurz");
  await vscode.window.showTextDocument(document);
  const edit = new vscode.WorkspaceEdit();
  edit.replace(uri, new vscode.Range(0, 0, 1, 0), 'write("result.txt", "héllo {6 * 7}")\nprint("built")\n');
  await vscode.workspace.applyEdit(edit);

  console.log("run, with unsaved changes and nothing downloaded");
  assert.strictEqual(await press("kurz.run", uri), 0);
  const result = path.join(folder, "result.txt");
  assert.strictEqual(fs.readFileSync(result, "utf8"), "héllo 42");

  console.log("run again");
  fs.rmSync(result);
  const before = Date.now();
  assert.strictEqual(await press("kurz.run", uri), 0);
  console.log(`took ${Date.now() - before} ms`);
  assert(fs.existsSync(result));

  console.log("the standard library, from the extension");
  const library = vscode.Uri.file(path.join(folder, "library.kurz"));
  fs.writeFileSync(library.fsPath, [
    'greet(name, greeting = "Hello") = "{greeting}, {name}"',
    'ages := {Ana = 30}',
    'write("library.txt", "{greet("é")} {sqrt(16)} {today().year > 2000} {ages}")'
  ].join("\n") + "\n");
  assert.strictEqual(await press("kurz.run", library), 0);
  assert.strictEqual(fs.readFileSync(path.join(folder, "library.txt"), "utf8"), "Hello, é 4.0 true {Ana = 30}");

  console.log("build");
  assert.strictEqual(await press("kurz.build", uri), 0);
  const program = path.join(folder, process.platform === "win32" ? "try me.exe" : "try me");
  assert.strictEqual(spawnSync(program, { cwd: folder, encoding: "utf8" }).stdout.trim(), "built");

  console.log("a program with a mistake");
  fs.writeFileSync(path.join(folder, "wrong.kurz"), "print(missing)\n");
  assert.strictEqual(await press("kurz.run", vscode.Uri.file(path.join(folder, "wrong.kurz"))), 1);

  console.log("suggestions, explanations, places and the outline");
  const names = vscode.Uri.file(path.join(folder, "names.kurz"));
  fs.writeFileSync(names.fsPath, 'model Item(name, price):\n    total() = price * 2\nitems := [Item("tea", 2)]\nitems.\nprint(items)\n');
  await vscode.window.showTextDocument(await vscode.workspace.openTextDocument(names));
  const labels = async (line, column) => (await vscode.commands.executeCommand("vscode.executeCompletionItemProvider", names, new vscode.Position(line, column))).items.map(x => x.label);
  const members = await labels(3, 6);
  for (const name of ["add", "sort", "heap_push"]) assert(members.includes(name), name);
  const plain = await labels(4, 2);
  for (const name of ["print", "items", "Item", "while"]) assert(plain.includes(name), name);
  const about = await vscode.commands.executeCommand("vscode.executeHoverProvider", names, new vscode.Position(4, 2));
  assert(about.length > 0 && about[0].contents.some(x => x.value.includes("print")));
  const places = await vscode.commands.executeCommand("vscode.executeDefinitionProvider", names, new vscode.Position(4, 8));
  assert.strictEqual(places[0].range.start.line, 2);
  const symbols = await vscode.commands.executeCommand("vscode.executeDocumentSymbolProvider", names);
  assert.strictEqual(symbols[0].name, "Item");
  assert.deepStrictEqual(symbols[0].children.map(x => x.name), ["name", "price", "total"]);

  console.log("a mistake is underlined, and goes away again");
  const mistake = vscode.Uri.file(path.join(folder, "wrong.kurz"));
  const wrong = await vscode.workspace.openTextDocument(mistake);
  const wait = async done => {
    for (let i = 0; i < 300 && !done(); i++) await new Promise(resolve => setTimeout(resolve, 100));
    assert(done());
  };
  await wait(() => vscode.languages.getDiagnostics(mistake).length === 1);
  assert(vscode.languages.getDiagnostics(mistake)[0].message.includes("missing"));
  const better = new vscode.WorkspaceEdit();
  better.replace(mistake, new vscode.Range(0, 0, 1, 0), "print(1)\n");
  await vscode.workspace.applyEdit(better);
  await wrong.save();
  await wait(() => vscode.languages.getDiagnostics(mistake).length === 0);

  console.log("Format Document gives the usual layout");
  const messy = vscode.Uri.file(path.join(folder, "messy.kurz"));
  fs.writeFileSync(messy.fsPath, "x:=1\nif x==1:\n  print( x,2 )\n");
  await vscode.workspace.openTextDocument(messy);
  const changes = await vscode.commands.executeCommand("vscode.executeFormatDocumentProvider", messy, { tabSize: 4, insertSpaces: true });
  const tidy = new vscode.WorkspaceEdit();
  tidy.set(messy, changes);
  await vscode.workspace.applyEdit(tidy);
  assert.strictEqual((await vscode.workspace.openTextDocument(messy)).getText().replace(/\r/g, ""), "x := 1\nif x == 1:\n    print(x, 2)\n");

  console.log("tests in a program");
  const tested = vscode.Uri.file(path.join(folder, "tested.kurz"));
  fs.writeFileSync(tested.fsPath, 'test "adds": check(1 + 1 == 2)\n');
  assert.strictEqual(await press("kurz.test", tested), 0);
  fs.writeFileSync(tested.fsPath, 'test "adds": check(1 + 1 == 3)\n');
  assert.strictEqual(await press("kurz.test", tested), 1);
  console.log("The extension works");
};
