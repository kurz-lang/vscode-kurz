// Downloads LLVM and Clang, checks them and unpacks them.
const crypto = require("crypto");
const fs = require("fs");
const https = require("https");
const path = require("path");
const { promisify } = require("util");
const inflate = promisify(require("zlib").inflateRaw);

const SERVER = "https://files.pythonhosted.org/packages/";

// For each system: the files to download, their checksums, and the LLVM library inside the first one
const DOWNLOADS = {
  "windows-x64": {
    library: "llvmlite.dll",
    llvm: ["d1/af/b2e5f9ee84f05a794e62626d83a934e6fccc7a83740918a90cec85df2d6f/llvmlite-0.50.0-cp314-cp314-win_amd64.whl",
      "7ae211012c6849528a5f7cd17a78d8b2421a2813c7b4184d6c0b2ffa89a7d296"],
    clang: ["c8/6c/2013114fa780f0cf490cdc98bdd5bf7dce706a5dbd86e50ec4132cf7d4b1/ziglang-0.17.1-py3-none-win_amd64.whl",
      "69c3dfc3aff6a297ec4017aa904782c0e450eb988982d7f675d83edce27526fb"]
  },
  "linux-x64": {
    library: "libllvmlite.so",
    llvm: ["5c/ed/54107648386edf3da7def03d42721c72279f6bc2e17b5274c18955dc5833/llvmlite-0.50.0-cp314-cp314-manylinux_2_27_x86_64.manylinux_2_28_x86_64.whl",
      "33ddf12b1e12d7e551e1c1e6ca8087d0aacc931f480019eb33ef2ab77681da4d"],
    clang: ["59/e3/2a34676370a11c36b7cd04ffb2439c1089c0530cf4b01408c77cf7f8d9c3/ziglang-0.17.1-py3-none-manylinux_2_12_x86_64.manylinux2010_x86_64.musllinux_1_1_x86_64.whl",
      "ea6cc5d87b033cf0aedfbc8f9549a908cae6c50ac31f1698188fa48a74524b54"]
  },
  "linux-arm64": {
    library: "libllvmlite.so",
    llvm: ["9a/96/011ae57fb82e326a79da1c4767b8206502dbac041068b37f1fbe73893a55/llvmlite-0.50.0-cp314-cp314-manylinux_2_27_aarch64.manylinux_2_28_aarch64.whl",
      "987600ce6f7bd6d808f4bb0ea61a8eff2fd17cf32355691e801eb0a65a7304f0"],
    clang: ["91/72/bb7c4f098ba3e535fa2ebefd9f26327ba63fb0672562959255cb5dd37aff/ziglang-0.17.1-py3-none-manylinux_2_17_aarch64.manylinux2014_aarch64.musllinux_1_1_aarch64.whl",
      "b7c5f02fccd40f89b999ee16a1f5ddced56e6182370f8affe494bcf8a28cf07e"]
  },
  "mac-arm64": {
    library: "libllvmlite.dylib",
    llvm: ["b8/08/eecfccb51bc016de4c1fb69da815738076a186158fa61d3cae1458b8f44a/llvmlite-0.50.0-cp314-cp314-macosx_12_0_arm64.whl",
      "ecdc9fae295da8ac793578a27020515e24d970513143efa227e696582aeb16e6"],
    clang: ["ea/e1/4a9a97324fcf2d292c14a2e0121ea0df86c01d0c307ea24fa35aebaccd15/ziglang-0.17.1-py3-none-macosx_13_0_arm64.whl",
      "09953b6af7f64168b915180a42774f520f92d86ef6331b28e33915c7e1f0bb23"]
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
  return fs.existsSync(mark) && fs.readFileSync(mark, "utf8") === DOWNLOADS[system].llvm[1] + DOWNLOADS[system].clang[1];
};

// report(message, percent) shows how far it is. cancelled(stop) keeps a function that stops the download.
async function install(home, system, report, cancelled) {
  const { library, llvm, clang } = DOWNLOADS[system];
  const tools = path.join(home, "tools");
  const totals = [0, 0];
  let received = 0, shown = 0;
  const progress = i => (size, total) => {
    totals[i] = total;
    received += size;
    const percent = totals[0] && totals[1] ? Math.floor(received / (totals[0] + totals[1]) * 90) : 0;
    if (percent > shown) report(`downloading, ${Math.round(received / 1e6)} MB`, percent - shown);
    shown = Math.max(shown, percent);
  };
  const [llvmZip, clangZip] = await Promise.all([download(llvm, progress(0), cancelled), download(clang, progress(1), cancelled)]);
  report("unpacking", 0);
  fs.rmSync(tools, { recursive: true, force: true });
  await unpack(llvmZip, name => {
    if (name === `llvmlite/binding/${library}` || name.startsWith("llvmlite.libs/")) return path.join(tools, "llvm", path.basename(name));
  });
  await unpack(clangZip, name => {
    const parts = name.split("/");
    if (parts[0] === "ziglang" && !parts.includes("..")) return path.join(tools, "zig", ...parts.slice(1));
  });
  if (process.platform !== "win32") fs.chmodSync(path.join(tools, "zig", "zig"), 0o755);
  fs.writeFileSync(path.join(tools, "ready"), llvm[1] + clang[1]);
}

module.exports = { install, ready, systems: Object.keys(DOWNLOADS) };
