// Tests how the extension chooses and puts in place a version of Kurz, without VS Code or the internet:
// node language.js (after packing, so that ../kurz holds the version that comes with the extension)
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { useNewest, readVersion, program } = require("../language.js");
const { systems } = require("../download.js");

const bundled = path.join(__dirname, "..", "kurz");
const system = `${{ win32: "windows", darwin: "mac" }[process.platform] || process.platform}-${process.arch}`;
assert(systems.includes(system), `no Kurz for ${system}`);
const work = fs.mkdtempSync(path.join(os.tmpdir(), "kurz-language-"));
const home = path.join(work, "home");
const shipped = readVersion(bundled);
assert(shipped, "the extension has no version.json; pack it first");

// A version like the one in the extension, with another date and a mark in its library
function waiting(date, mark) {
  const next = path.join(home, "next");
  fs.cpSync(bundled, next, { recursive: true });
  fs.writeFileSync(path.join(next, "lib", "time.kurz"), `# ${mark}\n`);
  fs.writeFileSync(path.join(next, "version.json"), JSON.stringify({ commit: mark, date }));
}
const library = () => fs.readFileSync(path.join(home, "lib", "time.kurz"), "utf8");

console.log("the first time, the version in the extension");
assert.strictEqual(useNewest(bundled, home, system, false).commit, shipped.commit);
assert(fs.existsSync(program(home, system)));
for (const name of ["lib/web.kurz", "compiler/runtime.c", `compiler/support/${system}-extras.ll`, "setup.sh", "setup.cmd"]) {
  assert(fs.existsSync(path.join(home, name)), `${name} is missing`);
}

console.log("a newer one from GitHub");
waiting("2999-01-01T00:00:00Z", "newer");
assert.strictEqual(useNewest(bundled, home, system, true).commit, shipped.commit, "it must wait while a program runs");
assert.strictEqual(useNewest(bundled, home, system, false).commit, "newer");
assert.strictEqual(library(), "# newer\n");
assert(!fs.existsSync(path.join(home, "next")));

console.log("an older one is not used");
waiting("2000-01-01T00:00:00Z", "older");
assert.strictEqual(useNewest(bundled, home, system, false).commit, "newer");
assert.strictEqual(library(), "# newer\n");

console.log("a version that was only partly put in place is put there again");
fs.rmSync(path.join(home, "next"), { recursive: true, force: true });
fs.rmSync(program(home, system));
assert.strictEqual(useNewest(bundled, home, system, false).commit, shipped.commit);
assert(fs.existsSync(program(home, system)));

fs.rmSync(work, { recursive: true, force: true });
console.log("Choosing versions works");
