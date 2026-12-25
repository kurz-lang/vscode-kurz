// What the extension knows about a program without running it: the names in it, and what fits at a place.
// Nothing here needs VS Code, so it can be tested with node. The words of the language are in words.json.
const words = require("./words.json");

const NAME = "[^\\W\\d]\\w*";
const named = new RegExp(`${NAME}`, "g");

// The line up to a column, with text and comments blanked out, but not the code inside "{...}". state is how the line
// before it ended. Gives back the code, whether the end is inside text or a comment, and the new state.
function codeOf(line, state = { long: false }) {
  const stack = state.long ? ["\"\"\""] : [];
  let code = "";
  for (let i = 0; i < line.length; i++) {
    const top = stack[stack.length - 1];
    if (top === "\"" || top === "\"\"\"") {
      if (line[i] === "\\") {
        code += "  ";
        i++;
      } else if (line.startsWith(top, i)) {
        stack.pop();
        code += "\"".padEnd(top.length);
        i += top.length - 1;
      } else if (line[i] === "{") {
        stack.push("{");
        code += " ";
      } else code += " ";
    } else if (line[i] === "\"") {
      const mark = line.startsWith("\"\"\"", i) ? "\"\"\"" : "\"";
      stack.push(mark);
      code += "\"".padEnd(mark.length);
      i += mark.length - 1;
    } else if (line[i] === "#") {
      return { code: code.padEnd(line.length), inside: "comment", state: { long: stack[0] === "\"\"\"" } };
    } else {
      if (line[i] === "{") stack.push("(");
      if (line[i] === "}" && stack.length) stack.pop();
      code += line[i] === "}" && top === "{" ? " " : line[i];
    }
  }
  const top = stack[stack.length - 1];
  return { code, inside: top === "\"" || top === "\"\"\"" ? "text" : "", state: { long: stack[0] === "\"\"\"" } };
}

const inputNames = inputs => inputs.split(",").map(x => /^\s*(\w+)/.exec(x)).filter(Boolean).map(x => x[1]);

// The name and the inputs of a function, if this line starts one: name(inputs) = or name(inputs): type =
function headOf(code) {
  const start = new RegExp(`^\\s*(${NAME})\\(`).exec(code);
  if (!start) return undefined;
  let depth = 1, end = start[0].length;
  for (; end < code.length && depth > 0; end++) depth += code[end] === "(" ? 1 : code[end] === ")" ? -1 : 0;
  const rest = code.slice(end);
  return depth === 0 && /^\s*(?::\s*[^=]+?)?\s*=(?!=|>)/.test(rest) ? [start[0], start[1], code.slice(start[0].length, end - 1)] : undefined;
}

// The models, functions and variables of a program
function scan(source) {
  const found = [];
  const add = (name, kind, line, column, form, model = "") => {
    if (name && name !== "_" && !found.some(x => x.name === name && x.kind === kind && x.model === model)) found.push({ name, kind, line, column, form, model });
  };
  let state, model = "", inner = 0;
  source.split(/\r?\n/).forEach((whole, line) => {
    const read = codeOf(whole, state);
    state = read.state;
    const code = read.code.replace(/^(\s*)keep /, "$1     ");
    if (!code.trim()) return;
    const indent = code.length - code.trimStart().length;
    if (indent === 0) model = "";
    let hit = new RegExp(`^model (${NAME})(?:\\((.*)\\))?\\s*:?(.*)$`).exec(code);
    if (hit) {
      model = hit[1];
      inner = 0;
      add(model, "model", line, 6, whole.trim());
      for (const name of inputNames(hit[2] || "")) add(name, "field", line, code.indexOf(name, 6 + model.length), whole.trim(), model);
      if (!hit[2]) for (const name of hit[3].match(named) || []) if (/^[A-Z]/.test(name)) add(name, "case", line, code.lastIndexOf(name), whole.trim(), model);
      return;
    }
    inner ||= indent;
    const direct = model && indent === inner;
    hit = headOf(code);
    if (hit) {
      add(hit[1], direct ? "method" : "function", line, indent, whole.trim(), direct ? model : "");
      for (const name of inputNames(hit[2])) add(name, "variable", line, code.indexOf(name, indent + hit[1].length), whole.trim());
      return;
    }
    if (direct && (hit = new RegExp(`^\\s*(${NAME})(\\(.*\\))?\\s*(:|=(?!=)|$)`).exec(code))) {
      if (/^[A-Z]/.test(hit[1])) add(hit[1], "case", line, indent, whole.trim(), model);
      else add(hit[1], "field", line, indent, whole.trim(), model);
      return;
    }
    if ((hit = new RegExp(`^\\s*(${NAME}(?:\\s*,\\s*${NAME})*)\\s*(?::[^=:]*)?::?(?==|\\s)`).exec(code)) && /^\s*[\w\s,]+(:[^=:]*)?(:=|::)/.test(code)) {
      const constant = /^\s*[\w\s,]+(:[^=:]*)?::/.test(code);
      for (const name of hit[1].match(named)) add(name, constant ? "constant" : "variable", line, code.indexOf(name), whole.trim());
    } else if ((hit = new RegExp(`^\\s*(${NAME})\\s*:[^=:]+(=|: )`).exec(code)) && !words.some(x => x.kind === "keyword" && x.name === hit[1])) {
      add(hit[1], "variable", line, indent, whole.trim());
    }
    if ((hit = new RegExp(`^\\s*type (${NAME})\\s*=`).exec(code))) add(hit[1], "model", line, code.indexOf(hit[1]), whole.trim());
    for (const loop of code.matchAll(/\bfor\s+([\w\s,()[\]]+?)\s+in\b/g)) for (const name of loop[1].match(named)) add(name, "variable", line, code.indexOf(name, loop.index + 4), whole.trim());
    if ((hit = new RegExp(`\\bcatch (${NAME})\\s*:`).exec(code))) add(hit[1], "variable", line, code.indexOf(hit[1], hit.index + 5), whole.trim());
  });
  return found;
}

// What the thing before a dot probably is: text, list, map, time, a model of the program, or "" if that is not clear
function kindOf(before, lines, names, depth = 0) {
  const code = before.trimEnd();
  if (code.endsWith("\"")) return "text";
  if (/(^|[^\w\])"])\[[^[\]]*\]$/.test(code)) return "list";
  const call = /(?:^|[^.\w])([A-Za-z_]\w*)\([^()]*\)$/.exec(code);
  if (call) {
    if (names.some(x => x.kind === "model" && x.name === call[1])) return call[1];
    return { now: "time", today: "time", parse_time: "time", Time: "time", screen: "area", read: "text", ask: "text", text: "text", table: "table", Controls: "controls", fetch: "response", send: "response", Response: "response", TextField: "field", TextBox: "field", ScrollView: "field", TreeView: "tree", read_csv: "list", arguments: "list" }[call[1]] || "";
  }
  const method = /\.(\w+)(?:\([^()]*\))?$/.exec(code);
  if (method) {
    return { trim: "text", lower: "text", upper: "text", title: "text", replace: "text", replace_all: "text", join: "text", split: "list", lines: "list", words: "list", characters: "list", keys: "list", values: "list", map: "list", where: "list", sort: "list", unique: "list", find_all: "list", add_days: "time", add_hours: "time", add_minutes: "time", add_seconds: "time", add_months: "time", add_years: "time", convert: "time", drawing: "drawing" }[method[1]] || "";
  }
  const name = /(?:^|[^.\w])([A-Za-z_]\w*)$/.exec(code)?.[1];
  if (!name || depth > 3) return "";
  if (name === "request") return "request";
  const start = new RegExp(`(?:^|[^.\\w])${name}\\s*(?::\\s*([^=:]+?))?\\s*:?=\\s*(.+)$`);
  const typed = new RegExp(`[(,]\\s*${name}:\\s*([\\w[{][^,)=]*)`);
  for (let i = lines.length - 1; i >= 0; i--) {
    const given = typed.exec(lines[i]);
    const hit = start.exec(lines[i]);
    const type = (given?.[1] || hit?.[1] || "").trim().replace(/ or nothing$/, "");
    if (type) {
      if (type === "text" || type.startsWith("[") || type.startsWith("{")) return { t: "text", "[": "list", "{": "map" }[type[0]];
      return type === "Time" ? "time" : type === "Area" ? "area" : type === "Request" ? "request" : names.some(x => x.kind === "model" && x.name === type) ? type : "";
    }
    if (hit && !hit[2].startsWith("=")) {
      const value = hit[2].trim();
      if (/^\[.*(\]|[^\])])$/.test(value) && !/\]\s*[.[]/.test(value)) return "list";
      if (/^\{.*(\}|[^})])$/.test(value) && !/\}\s*[.[]/.test(value)) return "map";
      return kindOf(value, lines.slice(0, i), names, depth + 1);
    }
  }
  return "";
}

const ofModel = (names, model) => names.filter(x => x.model === model && (x.kind === "field" || x.kind === "method"));

// The suggestions at a place in a program: [{ name, kind, form, about }]
function suggestions(source, line, column, names = scan(source)) {
  const lines = source.split(/\r?\n/);
  let state;
  const codes = [];
  for (let i = 0; i < line; i++) {
    const read = codeOf(lines[i], state);
    state = read.state;
    codes.push(lines[i].slice(0, read.code.trimEnd().length));
  }
  const here = codeOf((lines[line] || "").slice(0, column), state);
  if (here.inside) return [];
  const before = here.code.replace(/\w*$/, "");
  if (/\d$/.test(before.replace(/\.$/, "")) && before.endsWith(".")) return [];
  if (/\.\.<?\s*$/.test(before)) return plainWords(names);
  if (before.endsWith(".")) {
    const kind = kindOf(before.slice(0, -1), codes, names);
    const known = words.filter(x => x.of && x.of === kind);
    if (known.length) return known;
    const own = ofModel(names, kind);
    if (own.length) return [...own, ...words.filter(x => x.name === "copy" && x.of === "list")];
    const all = new Map();
    for (const word of [...names.filter(x => x.model && x.kind !== "case"), ...words.filter(x => x.of)]) if (!all.has(word.name)) all.set(word.name, word);
    return [...all.values()];
  }
  if (/(^|[^:]):\s*\[?$/.test(before) && /[(,]\s*\w+\s*:\s*\[?$|^\s+\w+\s*:\s*\[?$/.test(before)) {
    return [...words.filter(x => x.kind === "type" || x.name === "Time"), ...names.filter(x => x.kind === "model")];
  }
  // a name that is just being made up needs no suggestions
  if (/^\s*(model|type|for|catch)\s+$/.test(before)) return [];
  return plainWords(names);
}

function plainWords(names) {
  const own = names.filter(x => !x.model || x.kind === "case");
  return [...own, ...words.filter(x => !x.of && !own.some(y => y.name === x.name))];
}

// What a word at a place means: a list of the entries that fit, the most likely first
function meanings(source, line, column) {
  const text = source.split(/\r?\n/)[line] || "";
  const start = column - /\w*$/.exec(text.slice(0, column))[0].length;
  const name = /^\w*/.exec(text.slice(start))[0];
  if (!name) return { name, start, found: [] };
  const names = scan(source);
  const found = suggestions(source, line, start, names).filter(x => x.name === name);
  return { name, start, found };
}

// The mistakes that the compiler wrote: [{ file, line, message }]
function mistakes(output) {
  return [...output.matchAll(/^(.+?\.kurz), line (\d+): (.*)$/gm)].map(([, file, line, message]) => ({ file, line: Number(line) - 1, message: message.trim() }));
}

module.exports = { scan, suggestions, meanings, mistakes, codeOf };
