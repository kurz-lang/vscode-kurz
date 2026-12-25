// Adds the buttons for .kurz files; help.js adds suggestions and shows mistakes. The Kurz language comes with the extension and is kept up to date from
// GitHub; LLVM is downloaded the first time.
const vscode = require("vscode");
const fs = require("fs");
const path = require("path");
const { install, ready, systems, libraries } = require("./download.js");
const { useNewest, checkForUpdates, readVersion, program } = require("./language.js");
const help = require("./help.js");

const WINDOWS = process.platform === "win32";
const SYSTEM = `${{ win32: "windows", darwin: "mac" }[process.platform] || process.platform}-${process.arch}`;
const PROGRAM = WINDOWS ? "kurz.exe" : "kurz";

// The nearest Kurz folder that is ready to use: above the file, among the open folders or on the PATH
function findCompiler(file) {
  if (!systems.includes(SYSTEM)) return undefined;
  const folders = [];
  for (let folder = path.dirname(file); ; folder = path.dirname(folder)) {
    folders.push(folder);
    if (folder === path.dirname(folder)) break;
  }
  for (const open of vscode.workspace.workspaceFolders || []) folders.push(open.uri.fsPath);
  folders.push(...(process.env.PATH || "").split(path.delimiter).filter(Boolean));
  const isReady = folder => fs.existsSync(path.join(folder, PROGRAM)) &&
    fs.existsSync(path.join(folder, "tools", "llvm", libraries(SYSTEM))) && fs.existsSync(path.join(folder, "lib"));
  const found = folders.find(isReady);
  return found && path.join(found, PROGRAM);
}

const bundled = context => path.join(context.extensionPath, "kurz");
const home = context => context.globalStorageUri.fsPath;
const updatesWanted = () => vscode.workspace.getConfiguration("kurz").get("updates") !== false;

// Whether a Kurz program is running, so that the compiler must not be replaced now
const busy = () => vscode.tasks.taskExecutions.some(running => running.task.source === "Kurz");

let downloading;

// The compiler that comes with this extension, or a newer one from GitHub
async function ownCompiler(context) {
  if (!systems.includes(SYSTEM)) {
    throw new Error(`Kurz does not support this computer yet (${SYSTEM}). It supports ${systems.join(", ")}.`);
  }
  fs.mkdirSync(home(context), { recursive: true });
  if (!ready(home(context), SYSTEM)) {
    downloading ||= vscode.window.withProgress({
      location: vscode.ProgressLocation.Notification,
      title: "Setting up Kurz (about 50 MB, only once)",
      cancellable: true
    }, (progress, token) => install(home(context), SYSTEM,
      (message, increment) => progress.report({ message, increment }),
      stop => token.onCancellationRequested(stop))
    ).then(() => { downloading = undefined; }, problem => {
      downloading = undefined;
      throw new Error(`Kurz could not be set up: ${problem.message}. Press play to try again.`);
    });
    await downloading;
  }
  useNewest(bundled(context), home(context), SYSTEM, busy());
  return { compiler: program(home(context), SYSTEM), home: home(context) };
}

async function start(context, command, name, uri) {
  uri = uri || vscode.window.activeTextEditor?.document.uri;
  if (!uri || uri.scheme !== "file") {
    vscode.window.showErrorMessage("Save the Kurz program as a file first.");
    return;
  }
  const open = vscode.workspace.textDocuments.find(document => document.uri.toString() === uri.toString());
  if (open?.isDirty && !(await open.save())) return;
  let compiler = vscode.workspace.getConfiguration("kurz").get("path") || findCompiler(uri.fsPath);
  let env;
  if (!compiler) {
    try {
      const own = await ownCompiler(context);
      compiler = own.compiler;
      env = { KURZ_HOME: own.home };
    } catch (problem) {
      vscode.window.showErrorMessage(problem.message);
      return;
    }
  } else if (!fs.existsSync(compiler)) {
    vscode.window.showErrorMessage(`There is no Kurz compiler at ${compiler}. Check "kurz.path" in the settings, or clear it.`);
    return;
  }
  const folder = vscode.workspace.getWorkspaceFolder(uri);
  const run = new vscode.ProcessExecution(compiler, [command, uri.fsPath], {
    cwd: folder ? folder.uri.fsPath : path.dirname(uri.fsPath), env
  });
  const task = new vscode.Task({ type: "kurz", command }, folder || vscode.TaskScope.Workspace, name, "Kurz", run);
  task.presentationOptions = { focus: true, clear: true, echo: false, panel: vscode.TaskPanelKind.Shared };
  return vscode.tasks.executeTask(task);
}

// The compiler for checking a program while it is written: nothing is downloaded or replaced for that
function compilerForChecks(context, file) {
  const chosen = vscode.workspace.getConfiguration("kurz").get("path") || findCompiler(file);
  if (chosen) return fs.existsSync(chosen) ? { compiler: chosen } : undefined;
  if (!systems.includes(SYSTEM) || !ready(home(context), SYSTEM) || !fs.existsSync(program(home(context), SYSTEM))) return undefined;
  return { compiler: program(home(context), SYSTEM), env: { KURZ_HOME: home(context) } };
}

// The command "Kurz: Get the Newest Version": checks GitHub now, instead of once a day
async function updateNow(context) {
  if (!systems.includes(SYSTEM)) {
    vscode.window.showErrorMessage(`Kurz does not support this computer yet (${SYSTEM}).`);
    return;
  }
  try {
    const found = await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: "Checking for a new Kurz" },
      () => checkForUpdates(bundled(context), home(context), SYSTEM, true));
    if (found && !busy()) useNewest(bundled(context), home(context), SYSTEM, false);
    const now = readVersion(home(context)) || readVersion(bundled(context));
    const when = now ? ` from ${now.date.slice(0, 10)} (${now.commit.slice(0, 7)})` : "";
    vscode.window.showInformationMessage(found ? `Kurz is now the newest version${when}.` : `Kurz is up to date: the version${when}.`);
  } catch (problem) {
    vscode.window.showErrorMessage(`Could not check for a new Kurz: ${problem.message}`);
  }
}

exports.activate = context => {
  context.subscriptions.push(
    vscode.commands.registerCommand("kurz.run", uri => start(context, "run", "Run", uri)),
    vscode.commands.registerCommand("kurz.build", uri => start(context, "build", "Build", uri)),
    vscode.commands.registerCommand("kurz.test", uri => start(context, "test", "Test", uri)),
    vscode.commands.registerCommand("kurz.update", () => updateNow(context)),
    ...help.start(file => compilerForChecks(context, file))
  );
  // In the background; the new version is used from the next time a program starts
  if (updatesWanted() && systems.includes(SYSTEM)) checkForUpdates(bundled(context), home(context), SYSTEM, false);
};
