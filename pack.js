// Collects the compiler for each system before the extension is packed. To pack it: npx @vscode/vsce package
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const folder = path.join(__dirname, "aipl");
fs.rmSync(folder, { recursive: true, force: true });
fs.mkdirSync(folder);
for (const name of fs.readdirSync(path.join(root, "bin"))) fs.copyFileSync(path.join(root, "bin", name), path.join(folder, name));
fs.copyFileSync(path.join(root, "aipl.exe"), path.join(folder, "aipl-windows-x64.exe"));
fs.copyFileSync(path.join(root, "compiler", "runtime.c"), path.join(folder, "runtime.c"));
fs.copyFileSync(path.join(root, "LICENSE"), path.join(__dirname, "LICENSE"));
