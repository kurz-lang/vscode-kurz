// Makes words.json, the suggestions of the extension with their explanations, from the tables in the documentation of
// Kurz: node make_words.js (from inside a Kurz folder, as in CONTRIBUTING.md). It stops if a built-in name is missing.
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const read = name => fs.readFileSync(path.join(root, name), "utf8").replace(/\r\n/g, "\n");
const page = read("docs/index.html");

const plain = html => html.replace(/<[^>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&amp;/g, "&").trim();
const words = [];
const seen = new Set();
const add = (name, kind, of, form, about) => {
  const key = `${kind} ${of} ${name}`;
  if (seen.has(key)) return;
  seen.add(key);
  words.push({ name, kind, of, form, about });
};

// What the examples in the documentation call the things that have these methods
const OWNERS = { ages: "map", seen: "map", users: "table", ui: "controls", answer: "response" };

// What the documentation explains in its text, and not in a table
const MORE = [
  ["keyword", "", [
    ["if", "if x > 5:", "Does the block when the condition is true; also x := if a: b else: c"], ["else", "else:", "What happens when no condition before it was true"],
    ["elif", "elif x > 2:", "The next choice, short for else if"], ["for", "for item in items:", "Goes through a list, a map, text or a range; for i, item in items counts as well"],
    ["in", "x in items", "Whether something is in a list, a map, a text or a range; also in for"], ["while", "while x < 10:", "Repeats the block as long as the condition is true"],
    ["return", "return x", "Ends the function and gives the value back"], ["and", "a and b", "True when both are true"], ["or", "a or b", "True when one of them is true"],
    ["not", "not a", "True when it is false"], ["model", "model Item(name, price):", "A kind of item with its own fields and functions"],
    ["use", "use \"file.kurz\"", "Uses another file or a package"], ["try", "try: ... catch problem: ...", "Goes on after an error"], ["catch", "catch problem:", "What happens after an error in try"],
    ["fail", "fail(\"why\")", "Stops with an error, which catch can get"], ["break", "break", "Ends the loop"], ["continue", "continue", "Goes on with the next round of the loop"],
    ["match", "match shape:", "Chooses by a value, a range or the kind of a model"], ["is", "shape is Circle", "Whether it is this kind of a model"], ["by", "10..0 by -2", "The step of a range"],
    ["test", "test \"adds\":", "A test, which kurz test runs"], ["keep", "keep count := 0", "A variable of a function that keeps its value"], ["type", "type Point = (int, int)", "A name for a type"],
    ["self", "self", "The item itself, inside a model"], ["it", "items.where(it > 2)", "Each item, inside a call such as where, map or count"]]],
  ["constant", "", [["true", "true", "True"], ["false", "false", "False"], ["nothing", "nothing", "No item, for a field that can be missing"]]],
  ["function", "", [
    ["zip", "zip(a, b)", "Two lists together: for (x, y) in zip(xs, ys)"], ["screen_text", "screen_text()", "What is on the screen, for tests"],
    ["hash_password", "hash_password(password)", "A safe form of a password to keep"], ["check_password", "check_password(password, saved)", "Whether a password belongs to the saved form"],
    ["secret", "secret()", "A long random text, such as for a login cookie"], ["sha256", "sha256(text)", "The SHA-256 checksum of a text"], ["hmac", "hmac(key, text)", "Signs a text with a key (HMAC-SHA256)"],
    ["environment", "environment(\"KEY\", other = \"\")", "An environment variable, or other if it is not set"], ["wait", "wait(0.5)", "Waits for this many seconds"], ["char", "char(65)", "The character with this number in Unicode"],
    ["now", "now()", "The time now; now(\"Asia/Tokyo\") in another time zone"], ["today", "today()", "The start of today"], ["parse_time", "parse_time(\"2026-12-21 14:30\")", "Reads a time"],
    ["to_json", "to_json(value)", "The value as JSON"], ["from_json", "from_json(text, [User])", "Reads JSON into a type"],
    ["serve", "serve(8000, \\{\"GET /\" = home})", "Starts a web server"], ["allow_origin", "allow_origin(\"https://example.com\")", "Lets web pages from this address use the server"],
    ["use_https", "use_https(certificate, key)", "Serves over HTTPS with these files"], ["log_requests", "log_requests(true)", "Prints each request to the server"],
    ["escape_html", "escape_html(text)", "Makes text safe to put into a web page"], ["fetch", "fetch(url)", "Gets a web address: .status and .text"], ["start_fetch", "start_fetch(url)", "Gets a web address without waiting: .is_done() and .answer()"],
    ["start_send", "start_send(\"POST\", url, text)", "Sends text without waiting: .is_done() and .answer()"], ["is_held", "is_held(\"left\")", "Whether this key is down now, for games"], ["use_theme", "use_theme(Theme(accent = \"#ff8800\"))", "The colours of the whole program"], ["send", "send(\"POST\", url, text)", "Sends text to a web address: .status and .text"],
    ["int", "int(\"4\")", "A whole number from text or a decimal"], ["float", "float(\"2.5\")", "A decimal number from text or a whole number"]]],
  ["model", "", [
    ["Time", "Time(2026, 12, 21)", "A date and time: year, month, day, hour, minute, second"], ["Request", "Request", "What a web server gets"], ["Upload", "Upload", "A file that a form sent"],
    ["Area", "Area", "A part of the screen"], ["Drawing", "Drawing", "A canvas of small dots, made by area.drawing"], ["Controls", "Controls()", "Buttons, fields and lists that work together"],
    ["Theme", "Theme(accent = \"green\")", "Colours with a meaning, for use_theme"], ["TextBox", "TextBox(\"start\")", "Several lines of text to edit"], ["ScrollView", "ScrollView()", "Remembers how far something is scrolled"],
    ["TreeItem", "TreeItem(\"fruit\", [TreeItem(\"apple\")])", "An item in a tree"], ["TreeView", "TreeView(items)", "A tree with items to open and close"]]],
  ["method", "time", [["convert", ".convert(\"Europe/Oslo\", \"UTC\")", "What clocks in the second zone show at this time in the first"]]],
  ["field", "time", ["year", "month", "day", "hour", "minute", "second"].map(name => [name, `.${name}`, `The ${name} of the time`])],
  ["model", "", [["Loading", "Loading", "A request that start_fetch or start_send began"]]],
  ["method", "loading", [["is_done", ".is_done()", "Whether the answer is there"], ["answer", ".answer()", "The answer; waits for it if it has to"]]],
  ["field", "response", [["status", ".status", "The status of an answer, such as 200"]]],
  ["method", "list", [["remove_at", ".remove_at(position)", "Takes the item at a position out"], ["remove_last", ".remove_last()", "Takes the last item out"]]],
  ["method", "area", [
    ["write_at", ".write_at(column, line, text)", "Text in one place"], ["write_parts", ".write_parts([(\"Hi \", \"\"), (\"Ana\", \"bold\")])", "Text with a look for each part"],
    ["part", ".part(column, line, width, height)", "A part of the area"], ["shown", ".shown()", "What the area shows, for tests"], ["is_clicked", ".is_clicked()", "Whether the mouse clicked in it"],
    ["mouse_row", ".mouse_row()", "The line of the mouse in it"], ["mouse_column", ".mouse_column()", "The column of the mouse in it"], ["clicked_item", ".clicked_item(first, count)", "Which item of a list was clicked"],
    ["show_field", ".show_field(field)", "Shows a TextField"], ["show_box", ".show_box(box)", "Shows a TextBox"], ["show_tree", ".show_tree(tree)", "Shows a TreeView"], ["cursor_at", ".cursor_at(column, line)", "Puts the cursor there"]]],
  ["method", "drawing", [["dot", ".dot(x, y)", "A dot"], ["line", ".line(x1, y1, x2, y2)", "A line"], ["box", ".box(...)", "A rectangle"], ["circle", ".circle(x, y, radius)", "A circle"], ["points", ".points(list)", "A dot for each point"], ["write", ".write(...)", "Text on the canvas"]]],
  ["method", "controls", [["checkbox", ".checkbox(area, \"News\", on)", "A box to tick"], ["select", ".select(area, items, size)", "One of several in one line"]]],
  ["field", "controls", [["key", ".key", "The key that was pressed, or \"\" if a control used it"]]],
  ["method", "field", [["press", ".press(key)", "Changes it as this key does"]]],
  ["method", "tree", [["item", ".item()", "The chosen item"]]]
];

let title = "", first = "";
for (const [, , heading, row] of page.matchAll(/<h([23])[^>]*>(.*?)<\/h\1>|<tr>(.*?)<\/tr>/gs)) {
  if (heading !== undefined) {
    title = plain(heading);
    continue;
  }
  const heads = [...row.matchAll(/<th>(.*?)<\/th>/gs)].map(x => plain(x[1]));
  if (heads.length) {
    first = heads[0];
    continue;
  }
  const cells = [...row.matchAll(/<td>(.*?)<\/td>/gs)].map(x => x[1]);
  if (cells.length < 2 || ["File", "Command", "Language", "Kurz type"].includes(first)) continue;
  if (first === "Program" && title !== "Programs in the terminal") continue;
  const about = plain(cells[1]);
  for (const [, code] of cells[0].matchAll(/<code>(.*?)<\/code>/gs)) {
    const form = plain(code);
    let found;
    if ((found = /^(?:\w+ = )?(?:(\w+))?\.(\w+)(\(.*\))?$/s.exec(form))) {
      const of = found[1] || first.replace(/^On an? /, "").toLowerCase();
      if (of === "ages" && !found[3]) continue;   // ages.Ana, an example of a key
      add(found[2], found[3] ? "method" : "field", OWNERS[of] || of, form, about);
    } else if (title === "Dates and times" && (found = /^(\w+)\(.*\)$/.exec(form))) add(found[1], "method", "time", `.${form}`, about);
    else if ((found = /^(?:\w+(?:, \w+)* :?= )?(\w+)\(.*\)$/s.exec(form))) {
      add(found[1], /^[A-Z]/.test(found[1]) ? "model" : "function", "", form, about);
    } else if (title === "Values and variables" && /^[a-z]+$/.test(form)) add(form, "type", "", form, about);
    else if (/^[A-Z]+$/.test(form)) add(form, "constant", "", form, about);
  }
}
for (const [kind, of, list] of MORE) for (const [name, form, about] of list) add(name, kind, of, form.replace("\\{", "{"), about);
module.exports = words;
if (require.main === module) {
  // The names the compiler and the standard library know
  const compiler = read("compiler/kurz.kurz");
  const names = block => [...new RegExp(`^${block} := \\{([\\s\\S]*?)^\\}`, "m").exec(compiler)[1].matchAll(/^ {4}"(\w+)" =/gm)].map(x => x[1]);
  const wanted = [];
  for (const [block, kind] of [["FUNCTIONS", "function"], ["TEXT_METHODS", "method"], ["TABLE_METHODS", "method"]]) wanted.push(...names(block).map(name => [name, kind]));
  for (const [, name] of /^MAP_METHODS := \{(.*)\}/m.exec(compiler)[1].matchAll(/"(\w+)" =/g)) wanted.push([name, "method"]);
  for (const name of /is_list\(type\): known = "([^"]*)"/.exec(compiler)[1].split(" ")) wanted.push([name, "method"]);
  for (const name of /^KEYWORDS := "([^"]*)"/m.exec(compiler)[1].split(" ")) wanted.push([name, "keyword"]);
  for (const file of fs.readdirSync(path.join(root, "lib"))) {
    let model = "";
    for (const line of read(`lib/${file}`).split("\n")) {
      const top = /^(?:model (\w+)|([a-z]\w*)\(.*(?:=|:.*=)( |$))/.exec(line);
      if (top) model = top[1] || "";
      if (top && top[1]) wanted.push([top[1], "model"]);
      if (top && top[2] && !top[2].startsWith("kurz_")) wanted.push([top[2], "function"]);
      const method = model && /^ {4}([a-z]\w*)\(.*\).*=/.exec(line);
      if (method && !method[1].startsWith("kurz_")) wanted.push([method[1], "method"]);
    }
  }
  const missing = wanted.filter(([name, kind]) => !words.some(word => word.name === name && (word.kind === kind || kind !== "keyword")));
  fs.writeFileSync(path.join(__dirname, "words.json"), `[\n${words.map(word => `  ${JSON.stringify(word)}`).join(",\n")}\n]\n`);
  console.log(`${words.length} words`);
  if (missing.length) {
    console.log(`not in the documentation's tables: ${[...new Set(missing.map(x => x.join(" ")))].join(", ")}`);
    if (require.main === module && !process.argv.includes("--loose")) process.exit(1);
  }
}
