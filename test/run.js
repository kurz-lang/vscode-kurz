// Tests the packed extension in a real VS Code: node run.js kurz.vsix (needs the package @vscode/test-electron)
const { downloadAndUnzipVSCode, resolveCliArgsFromVSCodeExecutablePath, runTests } = require("@vscode/test-electron");
const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

(async () => {
  let code = await downloadAndUnzipVSCode();
  const windows = process.platform === "win32";
  // short, because VS Code on a Mac cannot use a long path
  const work = fs.mkdtempSync(path.join(windows ? os.tmpdir() : "/tmp", "kurz-"));
  const folders = [`--user-data-dir=${path.join(work, "user")}`, `--extensions-dir=${path.join(work, "extensions")}`];
  // The test uses the Kurz that comes with the extension, not a newer one from GitHub
  fs.mkdirSync(path.join(work, "user", "User"), { recursive: true });
  fs.writeFileSync(path.join(work, "user", "User", "settings.json"), JSON.stringify({ "kurz.updates": false }));
  const [cli, ...given] = resolveCliArgsFromVSCodeExecutablePath(code, { reuseMachineInstall: true });
  const quote = text => windows ? `"${text}"` : text;
  const result = spawnSync(quote(cli), [...given, ...folders, "--install-extension", path.resolve(process.argv[2])].map(quote),
    { stdio: "inherit", shell: windows });
  if (result.status !== 0) throw new Error("the extension could not be installed");
  // On a Mac, the name of VS Code's program file depends on its version
  if (!fs.existsSync(code)) {
    const names = fs.readdirSync(path.dirname(code));
    console.log(`${path.basename(code)} is not there, only ${names}`);
    code = path.join(path.dirname(code), names[0]);
  }
  const programs = path.join(work, "my programs");
  fs.mkdirSync(programs);
  await runTests({
    vscodeExecutablePath: code,
    reuseMachineInstall: true,
    extensionDevelopmentPath: path.join(__dirname, "empty"),
    extensionTestsPath: path.join(__dirname, "steps.js"),
    launchArgs: [quote(programs), ...folders, "--disable-workspace-trust"]
  });
})().catch(problem => {
  console.error(problem);
  process.exit(1);
});
