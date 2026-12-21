// The AIPL language itself: the compiler, the standard library in lib/ and the support code. One version comes with
// the extension. Newer ones come from GitHub: only versions that passed all of AIPL's tests there, checked once a day.
//
// A version is a folder with the same files as the folder "aipl" in the extension:
//   aipl-<system>[.exe]  lib/*.aipl  runtime.c  support/<system>-runtime.ll  support/<system>-extras.ll
//   setup.sh  setup.cmd  version.json ({ commit, date })
// It is put into the extension's storage folder, which the compiler uses as its home (AIPL_HOME).
const crypto = require("crypto");
const fs = require("fs");
const https = require("https");
const path = require("path");

const REPOSITORY = "theabdullahsaleem/AIPL";
const DAY = 24 * 60 * 60 * 1000;

const executable = system => system.startsWith("windows") ? ".exe" : "";
const program = (home, system) => path.join(home, `aipl${executable(system)}`);

function readVersion(folder) {
  try {
    const version = JSON.parse(fs.readFileSync(path.join(folder, "version.json"), "utf8"));
    return version.commit && !Number.isNaN(Date.parse(version.date)) ? version : undefined;
  } catch {
    return undefined;
  }
}

const newer = (a, b) => a && (!b || (a.commit !== b.commit && Date.parse(a.date) > Date.parse(b.date)));

// Copies a file so that the old one is replaced in one step
function place(from, to, mode) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  const fresh = `${to}.new`;
  fs.copyFileSync(from, fresh);
  if (mode) fs.chmodSync(fresh, mode);
  fs.renameSync(fresh, to);
}

// Puts a version into the home folder. The version.json comes last, so a version that was only partly put
// there is put there again next time.
function putInPlace(folder, home, system) {
  // A compiler that is running cannot be replaced on Windows, but it can be moved out of the way
  const compiler = program(home, system);
  if (fs.existsSync(compiler) && executable(system)) {
    const old = `${compiler}.old`;
    try {
      fs.rmSync(old, { force: true });
    } catch {
      // still running from before; it is replaced next time
    }
    fs.renameSync(compiler, fs.existsSync(old) ? `${compiler}.${Date.now()}.old` : old);
  }
  place(path.join(folder, `aipl-${system}${executable(system)}`), compiler, 0o755);
  fs.rmSync(path.join(home, "lib"), { recursive: true, force: true });
  for (const name of fs.readdirSync(path.join(folder, "lib"))) {
    if (name.endsWith(".aipl")) place(path.join(folder, "lib", name), path.join(home, "lib", name));
  }
  place(path.join(folder, "runtime.c"), path.join(home, "compiler", "runtime.c"));
  for (const part of ["runtime", "extras"]) {
    const name = `${system}-${part}.ll`;
    place(path.join(folder, "support", name), path.join(home, "compiler", "support", name));
  }
  for (const name of ["setup.sh", "setup.cmd"]) place(path.join(folder, name), path.join(home, name), 0o755);
  place(path.join(folder, "version.json"), path.join(home, "version.json"));
}

// Makes sure that the newest version there is, from the extension or from GitHub, is in the home folder.
// busy: whether an AIPL program is running, so that the compiler must not change now.
function useNewest(bundled, home, system, busy) {
  const now = readVersion(home);
  const waiting = path.join(home, "next");
  const choices = [bundled, waiting].map(folder => ({ folder, version: readVersion(folder) })).filter(x => x.version);
  choices.sort((a, b) => Date.parse(b.version.date) - Date.parse(a.version.date));
  const best = choices[0];
  if (best && fs.existsSync(program(home, system)) && !newer(best.version, now)) return now;
  if (now && busy) return now;
  if (!best) throw new Error("the AIPL compiler is missing from the extension");
  putInPlace(best.folder, home, system);
  fs.rmSync(waiting, { recursive: true, force: true });
  return best.version;
}

// GET with a few redirects; gives back a Buffer
function get(address, json, redirects = 5) {
  return new Promise((resolve, reject) => {
    const headers = { "User-Agent": "aipl-vscode", Accept: json ? "application/vnd.github+json" : "*/*" };
    const request = https.get(address, { headers }, response => {
      if ([301, 302, 307, 308].includes(response.statusCode) && response.headers.location && redirects > 0) {
        response.resume();
        return resolve(get(new URL(response.headers.location, address).toString(), json, redirects - 1));
      }
      if (response.statusCode !== 200) {
        response.resume();
        return reject(new Error(`${address} answered ${response.statusCode}`));
      }
      const pieces = [];
      response.on("data", piece => pieces.push(piece));
      response.on("error", reject);
      response.on("end", () => resolve(Buffer.concat(pieces)));
    });
    request.setTimeout(60000, () => request.destroy(new Error("the server stopped answering")));
    request.on("error", reject);
  });
}

const api = async route => JSON.parse((await get(`https://api.github.com/repos/${REPOSITORY}/${route}`, true)).toString("utf8"));

// The checksum that git gives a file
const gitHash = data => crypto.createHash("sha1").update(`blob ${data.length}\0`).update(data).digest("hex");

// Downloads the newest version that passed the tests on GitHub into home/next, if it is newer than what is there.
// Gives back the new version, or nothing.
async function download(bundled, home, system) {
  const passed = await api("actions/workflows/test.yml/runs?branch=main&event=push&status=success&per_page=1");
  const run = passed.workflow_runs && passed.workflow_runs[0];
  if (!run) return undefined;
  const found = { commit: run.head_sha, date: run.head_commit.timestamp };
  for (const folder of [home, bundled, path.join(home, "next")]) {
    const version = readVersion(folder);
    if (version && !newer(found, version)) return undefined;
  }
  const tree = await api(`git/trees/${found.commit}?recursive=1`);
  const files = new Map(tree.tree.filter(x => x.type === "blob").map(x => [x.path, x.sha]));
  const wanted = new Map([
    [system.startsWith("windows") ? "aipl.exe" : `bin/aipl-${system}`, `aipl-${system}${executable(system)}`],
    ["compiler/runtime.c", "runtime.c"],
    [`compiler/support/${system}-runtime.ll`, `support/${system}-runtime.ll`],
    [`compiler/support/${system}-extras.ll`, `support/${system}-extras.ll`],
    ["setup.sh", "setup.sh"],
    ["setup.cmd", "setup.cmd"]
  ]);
  for (const name of files.keys()) {
    if (/^lib\/[^/]+\.aipl$/.test(name)) wanted.set(name, name);
  }
  for (const name of wanted.keys()) {
    if (!files.has(name)) return undefined;   // this version does not have everything for this computer
  }
  const getting = path.join(home, "next-download");
  fs.rmSync(getting, { recursive: true, force: true });
  for (const [name, target] of wanted) {
    const data = await get(`https://raw.githubusercontent.com/${REPOSITORY}/${found.commit}/${name}`, false);
    if (gitHash(data) !== files.get(name)) throw new Error(`the downloaded ${name} is not the expected file`);
    fs.mkdirSync(path.dirname(path.join(getting, target)), { recursive: true });
    fs.writeFileSync(path.join(getting, target), data);
  }
  fs.writeFileSync(path.join(getting, "version.json"), JSON.stringify(found));
  fs.rmSync(path.join(home, "next"), { recursive: true, force: true });
  fs.renameSync(getting, path.join(home, "next"));
  return found;
}

// At most once a day. Problems, such as no internet, only mean that it tries again the next day.
async function checkForUpdates(bundled, home, system, force) {
  const mark = path.join(home, "checked");
  try {
    if (!force && fs.existsSync(mark) && Date.now() - fs.statSync(mark).mtimeMs < DAY) return undefined;
    fs.mkdirSync(home, { recursive: true });
    fs.writeFileSync(mark, new Date().toISOString());
    return await download(bundled, home, system);
  } catch (problem) {
    if (force) throw problem;
    return undefined;
  }
}

module.exports = { useNewest, checkForUpdates, readVersion, program };
