// Adds the play button for .aipl files.
const vscode = require("vscode");
const fs = require("fs");
const path = require("path");

const PROGRAM = process.platform === "win32" ? "aipl.exe" : "aipl";

// The chosen compiler, or the nearest one in the folders above the file, the open folders or the PATH
function findCompiler(file) {
  const chosen = vscode.workspace.getConfiguration("aipl").get("path");
  if (chosen) return chosen;
  const folders = [];
  for (let folder = path.dirname(file); ; folder = path.dirname(folder)) {
    folders.push(folder);
    if (folder === path.dirname(folder)) break;
  }
  for (const open of vscode.workspace.workspaceFolders || []) folders.push(open.uri.fsPath);
  folders.push(...(process.env.PATH || "").split(path.delimiter).filter(Boolean));
  return folders.map(folder => path.join(folder, PROGRAM)).find(file => fs.existsSync(file));
}

async function start(command, name, uri) {
  uri = uri || vscode.window.activeTextEditor?.document.uri;
  if (!uri || uri.scheme !== "file") {
    vscode.window.showErrorMessage("Save the AIPL program as a file first.");
    return;
  }
  const open = vscode.workspace.textDocuments.find(document => document.uri.toString() === uri.toString());
  if (open?.isDirty && !(await open.save())) return;
  const compiler = findCompiler(uri.fsPath);
  if (!compiler || !fs.existsSync(compiler)) {
    vscode.window.showErrorMessage("Cannot find aipl.exe. Open the AIPL folder, or set \"aipl.path\" in the settings.");
    return;
  }
  const folder = vscode.workspace.getWorkspaceFolder(uri);
  const run = new vscode.ProcessExecution(compiler, [command, uri.fsPath], {
    cwd: folder ? folder.uri.fsPath : path.dirname(uri.fsPath)
  });
  const task = new vscode.Task({ type: "aipl", command }, folder || vscode.TaskScope.Workspace, name, "AIPL", run);
  task.presentationOptions = { focus: true, clear: true, echo: false, panel: vscode.TaskPanelKind.Shared };
  return vscode.tasks.executeTask(task);
}

exports.activate = context => {
  context.subscriptions.push(
    vscode.commands.registerCommand("aipl.run", uri => start("run", "Run", uri)),
    vscode.commands.registerCommand("aipl.build", uri => start("build", "Build", uri))
  );
};
