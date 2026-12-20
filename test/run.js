// Tests the packed extension in a real VS Code: node run.js aipl.vsix (needs the package @vscode/test-electron)
const { downloadAndUnzipVSCode, resolveCliArgsFromVSCodeExecutablePath, runTests } = require("@vscode/test-electron");
const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

(async () => {
  const code = await downloadAndUnzipVSCode();
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "aipl "));
  const folders = [`--user-data-dir=${path.join(work, "user")}`, `--extensions-dir=${path.join(work, "extensions")}`];
  const [cli, ...given] = resolveCliArgsFromVSCodeExecutablePath(code, { reuseMachineInstall: true });
  const windows = process.platform === "win32";
  const quote = text => windows ? `"${text}"` : text;
  const result = spawnSync(quote(cli), [...given, ...folders, "--install-extension", path.resolve(process.argv[2])].map(quote),
    { stdio: "inherit", shell: windows });
  if (result.status !== 0) throw new Error("the extension could not be installed");
  const programs = path.join(work, "my programs");
  fs.mkdirSync(programs);
  await runTests({
    vscodeExecutablePath: code,
    reuseMachineInstall: true,
    extensionDevelopmentPath: path.join(__dirname, "empty"),
    extensionTestsPath: path.join(__dirname, "steps.js"),
    launchArgs: [programs, ...folders, "--disable-workspace-trust"]
  });
})().catch(problem => {
  console.error(problem);
  process.exit(1);
});
