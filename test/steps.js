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
  console.log("The extension works");
};
