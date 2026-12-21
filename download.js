// Downloads LLVM, checks it and unpacks it. Clang is only needed for C files; the compiler gets it itself, with setup.sh
// or setup.cmd, the first time a program needs it.
const crypto = require("crypto");
const fs = require("fs");
const https = require("https");
const path = require("path");
const { promisify } = require("util");
const inflate = promisify(require("zlib").inflateRaw);

const SERVER = "https://files.pythonhosted.org/packages/";

// For each system: the file to download, its checksum, and the LLVM library inside it
const DOWNLOADS = {
  "windows-x64": {
    library: "llvmlite.dll",
    llvm: ["d1/af/b2e5f9ee84f05a794e62626d83a934e6fccc7a83740918a90cec85df2d6f/llvmlite-0.50.0-cp314-cp314-win_amd64.whl",
      "7ae211012c6849528a5f7cd17a78d8b2421a2813c7b4184d6c0b2ffa89a7d296"]
  },
  "linux-x64": {
    library: "libllvmlite.so",
    llvm: ["5c/ed/54107648386edf3da7def03d42721c72279f6bc2e17b5274c18955dc5833/llvmlite-0.50.0-cp314-cp314-manylinux_2_27_x86_64.manylinux_2_28_x86_64.whl",
      "33ddf12b1e12d7e551e1c1e6ca8087d0aacc931f480019eb33ef2ab77681da4d"]
  },
  "linux-arm64": {
    library: "libllvmlite.so",
    llvm: ["9a/96/011ae57fb82e326a79da1c4767b8206502dbac041068b37f1fbe73893a55/llvmlite-0.50.0-cp314-cp314-manylinux_2_27_aarch64.manylinux_2_28_aarch64.whl",
      "987600ce6f7bd6d808f4bb0ea61a8eff2fd17cf32355691e801eb0a65a7304f0"]
  },
  "mac-arm64": {
    library: "libllvmlite.dylib",
    llvm: ["b8/08/eecfccb51bc016de4c1fb69da815738076a186158fa61d3cae1458b8f44a/llvmlite-0.50.0-cp314-cp314-macosx_12_0_arm64.whl",
      "ecdc9fae295da8ac793578a27020515e24d970513143efa227e696582aeb16e6"]
  }
};

// progress is called with the size of each piece that arrives
function download([address, checksum], progress, cancelled) {
  return new Promise((resolve, reject) => {
    const request = https.get(SERVER + address, response => {
      if (response.statusCode !== 200) {
        response.resume();
        return reject(new Error(`the server answered ${response.statusCode}`));
      }
      const total = Number(response.headers["content-length"]);
      const pieces = [];
      response.on("data", piece => {
        pieces.push(piece);
        progress(piece.length, total);
      });
      response.on("error", reject);
      response.on("end", () => {
        const data = Buffer.concat(pieces);
        const found = crypto.createHash("sha256").update(data).digest("hex");
        if (found === checksum) resolve(data);
        else reject(new Error("a downloaded file is not the expected one, so it was not used"));
      });
    });
    request.setTimeout(60000, () => request.destroy(new Error("the server stopped answering")));
    request.on("error", reject);
    cancelled(() => request.destroy(new Error("cancelled")));
  });
}

// Unpacks a zip file. place(name) gives the path for each file, or nothing to leave it out.
async function unpack(zip, place) {
  const end = zip.lastIndexOf(Buffer.from("PK\x05\x06", "latin1"));
  let entry = zip.readUInt32LE(end + 16);
  const files = [];
  for (let i = zip.readUInt16LE(end + 10); i > 0; i--) {
    const nameLength = zip.readUInt16LE(entry + 28);
    const name = zip.toString("utf8", entry + 46, entry + 46 + nameLength);
    const target = name.endsWith("/") ? undefined : place(name);
    if (target) {
      const start = zip.readUInt32LE(entry + 42);
      const from = start + 30 + zip.readUInt16LE(start + 26) + zip.readUInt16LE(start + 28);
      const data = zip.subarray(from, from + zip.readUInt32LE(entry + 20));
      files.push({ target, data, compressed: zip.readUInt16LE(entry + 10) === 8 });
    }
    entry += 46 + nameLength + zip.readUInt16LE(entry + 30) + zip.readUInt16LE(entry + 32);
  }
  for (const folder of new Set(files.map(file => path.dirname(file.target)))) fs.mkdirSync(folder, { recursive: true });
  const worker = async () => {
    for (let file = files.pop(); file; file = files.pop()) {
      await fs.promises.writeFile(file.target, file.compressed ? await inflate(file.data) : file.data);
    }
  };
  await Promise.all(Array.from({ length: 16 }, worker));
}

// The file that shows a finished download. Its contents change when a new version is needed.
const ready = (home, system) => {
  const mark = path.join(home, "tools", "ready");
  return fs.existsSync(mark) && fs.readFileSync(mark, "utf8").startsWith(DOWNLOADS[system].llvm[1]) &&
    fs.existsSync(path.join(home, "tools", "llvm", DOWNLOADS[system].library));
};

// report(message, percent) shows how far it is. cancelled(stop) keeps a function that stops the download.
async function install(home, system, report, cancelled) {
  const { library, llvm } = DOWNLOADS[system];
  const tools = path.join(home, "tools");
  let shown = 0, received = 0;
  const progress = (size, total) => {
    received += size;
    const percent = total ? Math.floor(received / total * 90) : 0;
    if (percent > shown) report(`downloading, ${Math.round(received / 1e6)} MB`, percent - shown);
    shown = Math.max(shown, percent);
  };
  const llvmZip = await download(llvm, progress, cancelled);
  report("unpacking", 0);
  fs.rmSync(path.join(tools, "llvm"), { recursive: true, force: true });   // Clang, in tools/zig, stays
  await unpack(llvmZip, name => {
    if (name === `llvmlite/binding/${library}` || name.startsWith("llvmlite.libs/")) return path.join(tools, "llvm", path.basename(name));
  });
  fs.writeFileSync(path.join(tools, "ready"), llvm[1]);
}

module.exports = { install, ready, systems: Object.keys(DOWNLOADS), libraries: system => DOWNLOADS[system].library };
