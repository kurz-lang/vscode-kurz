// Collects the Kurz language for each system before the extension is packed, in the layout that language.js
// expects. To pack it: npx @vscode/vsce package -o kurz.vsix
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const { systems } = require("./download.js");

const root = path.join(__dirname, "..");
const folder = path.join(__dirname, "kurz");
const copy = (from, to) => {
  fs.mkdirSync(path.dirname(path.join(folder, to)), { recursive: true });
  fs.copyFileSync(path.join(root, from), path.join(folder, to));
};

fs.rmSync(folder, { recursive: true, force: true });
fs.mkdirSync(folder);
for (const system of systems) {
  copy(system === "windows-x64" ? "kurz.exe" : path.join("bin", `kurz-${system}`), `kurz-${system}${system === "windows-x64" ? ".exe" : ""}`);
  for (const part of ["runtime", "extras"]) copy(path.join("compiler", "support", `${system}-${part}.ll`), path.join("support", `${system}-${part}.ll`));
}
for (const name of fs.readdirSync(path.join(root, "lib"))) {
  if (name.endsWith(".kurz")) copy(path.join("lib", name), path.join("lib", name));
}
copy(path.join("compiler", "runtime.c"), "runtime.c");
copy("setup.sh", "setup.sh");
copy("setup.cmd", "setup.cmd");
fs.copyFileSync(path.join(root, "LICENSE"), path.join(__dirname, "LICENSE"));

// The version: the git commit, and its time. With changes that are not committed yet, it is newer than the commit.
const git = (...words) => execFileSync("git", words, { cwd: root, encoding: "utf8" }).trim();
const changed = git("status", "--porcelain", "--", "kurz.exe", "bin", "lib", "compiler", "setup.sh", "setup.cmd") !== "";
const commit = git("rev-parse", "HEAD");
const version = changed ? { commit: `${commit}+changes`, date: new Date().toISOString() } : { commit, date: git("log", "-1", "--format=%cI") };
fs.writeFileSync(path.join(folder, "version.json"), JSON.stringify(version));
console.log(`Kurz ${version.commit} from ${version.date}`);
