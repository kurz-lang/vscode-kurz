// Adds the play button for .aipl files. The compiler comes with the extension; LLVM and Clang are downloaded
// the first time.
const vscode = require("vscode");
const fs = require("fs");
const path = require("path");
const { install, ready, systems } = require("./download.js");

const WINDOWS = process.platform === "win32";
const SYSTEM = `${{ win32: "windows", darwin: "mac" }[process.platform] || process.platform}-${process.arch}`;
const PROGRAM = WINDOWS ? "aipl.exe" : "aipl";

// The nearest AIPL folder that is ready to use: above the file, among the open folders or on the PATH
function findCompiler(file) {
  const folders = [];
  for (let folder = path.dirname(file); ; folder = path.dirname(folder)) {
    folders.push(folder);
    if (folder === path.dirname(folder)) break;
  }
  for (const open of vscode.workspace.workspaceFolders || []) folders.push(open.uri.fsPath);
  folders.push(...(process.env.PATH || "").split(path.delimiter).filter(Boolean));
  const isReady = folder => fs.existsSync(path.join(folder, PROGRAM)) &&
    fs.existsSync(path.join(folder, "tools", "zig", WINDOWS ? "zig.exe" : "zig"));
  const found = folders.find(isReady);
  return found && path.join(found, PROGRAM);
}

let downloading;

// The compiler that comes with this extension
async function ownCompiler(context) {
  if (!systems.includes(SYSTEM)) {
    throw new Error(`AIPL does not support this computer yet (${SYSTEM}). It supports ${systems.join(", ")}.`);
  }
  const home = context.globalStorageUri.fsPath;
  const compiler = path.join(context.extensionPath, "aipl", `aipl-${SYSTEM}${WINDOWS ? ".exe" : ""}`);
  fs.mkdirSync(home, { recursive: true });
  const support = fs.readFileSync(path.join(context.extensionPath, "aipl", "runtime.c"));
  const copy = path.join(home, "runtime.c");
  if (!fs.existsSync(copy) || !fs.readFileSync(copy).equals(support)) fs.writeFileSync(copy, support);
  if (!WINDOWS) fs.chmodSync(compiler, 0o755);
  if (!ready(home, SYSTEM)) {
    downloading ||= vscode.window.withProgress({
      location: vscode.ProgressLocation.Notification,
      title: "Setting up AIPL (about 150 MB, only once)",
      cancellable: true
    }, (progress, token) => install(home, SYSTEM,
      (message, increment) => progress.report({ message, increment }),
      stop => token.onCancellationRequested(stop))
    ).then(() => { downloading = undefined; }, problem => {
      downloading = undefined;
      throw new Error(`AIPL could not be set up: ${problem.message}. Press play to try again.`);
    });
    await downloading;
  }
  return { compiler, home };
}

async function start(context, command, name, uri) {
  uri = uri || vscode.window.activeTextEditor?.document.uri;
  if (!uri || uri.scheme !== "file") {
    vscode.window.showErrorMessage("Save the AIPL program as a file first.");
    return;
  }
  const open = vscode.workspace.textDocuments.find(document => document.uri.toString() === uri.toString());
  if (open?.isDirty && !(await open.save())) return;
  let compiler = vscode.workspace.getConfiguration("aipl").get("path") || findCompiler(uri.fsPath);
  let env;
  if (!compiler) {
    try {
      const own = await ownCompiler(context);
      compiler = own.compiler;
      env = { AIPL_HOME: own.home };
    } catch (problem) {
      vscode.window.showErrorMessage(problem.message);
      return;
    }
  } else if (!fs.existsSync(compiler)) {
    vscode.window.showErrorMessage(`There is no AIPL compiler at ${compiler}. Check "aipl.path" in the settings, or clear it.`);
    return;
  }
  const folder = vscode.workspace.getWorkspaceFolder(uri);
  const run = new vscode.ProcessExecution(compiler, [command, uri.fsPath], {
    cwd: folder ? folder.uri.fsPath : path.dirname(uri.fsPath), env
  });
  const task = new vscode.Task({ type: "aipl", command }, folder || vscode.TaskScope.Workspace, name, "AIPL", run);
  task.presentationOptions = { focus: true, clear: true, echo: false, panel: vscode.TaskPanelKind.Shared };
  return vscode.tasks.executeTask(task);
}

exports.activate = context => {
  context.subscriptions.push(
    vscode.commands.registerCommand("aipl.run", uri => start(context, "run", "Run", uri)),
    vscode.commands.registerCommand("aipl.build", uri => start(context, "build", "Build", uri))
  );
};
