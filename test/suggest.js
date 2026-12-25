// Tests the suggestions, without VS Code: node suggest.js
const assert = require("assert");
const { scan, suggestions, meanings, mistakes } = require("../suggest.js");
const program = `LIMIT :: 5   # not_this := 1
model Item(name, price, count = 1):
    total() = price * count
model Shape:
    Circle(radius)
    Empty
model User:
    email: text
    age: int = 0
    greet(other: text) = "hi {other}"
items := [Item("tea", 2.5)]
tea := Item("tea", 2)
ages := {Ana = 3}
word := "hello world"
low, high := 1, 2
half(x: float): float = x / 2
long := """
fake := 1
"""
for i, (a, b) in zip(items, items): print(i)
try: fail("no")
catch problem: print(problem)
due := now().add_days(3)
size := items.length
`;
const names = (kind, model = "") => scan(program).filter(x => x.kind === kind && x.model === model).map(x => x.name).join(" ");
assert.equal(names("model"), "Item Shape User");
assert.equal(names("field", "Item"), "name price count");
assert.equal(names("method", "Item"), "total");
assert.equal(names("case", "Shape"), "Circle Empty");
assert.equal(names("field", "User"), "email age");
assert.equal(names("method", "User"), "greet");
assert.equal(names("function"), "half");
assert.equal(names("constant"), "LIMIT");
for (const name of ["items", "tea", "ages", "word", "low", "high", "x", "long", "i", "a", "b", "problem", "due", "size", "other"]) assert(names("variable").split(" ").includes(name), name);
for (const name of ["fake", "not_this", "print", "if"]) assert(!names("variable").split(" ").includes(name), name);

const after = line => {
  const source = program + line;
  const lines = source.split("\n");
  return suggestions(source, lines.length - 1, line.length).map(x => x.name);
};
const has = (line, yes, no = "") => {
  const found = after(line);
  for (const name of yes.split(" ").filter(Boolean)) assert(found.includes(name), `${line} should suggest ${name}`);
  for (const name of no.split(" ").filter(Boolean)) assert(!found.includes(name), `${line} should not suggest ${name}`);
};
has("pr", "print items half LIMIT Item Circle while true match PI serve read_csv", "total price starts_with");
has("word.", "starts_with upper length find_all", "add keys total");
has("items.", "add sort heap_push length", "upper keys total");
has("ages.", "keys get remove", "upper add_all");
has("tea.", "name price count total", "upper keys email");
has("tea.to", "total");
has("due.", "add_days weekday year", "upper keys");
has("\"abc\".", "upper", "keys");
has("mystery.", "upper keys total email add");
has("screen().", "rows box list", "upper");
has("print(\"{wor", "word print");
has("print(\"{word.", "upper", "keys");
has("word.split(\",\").", "add join", "upper");
has("f(x: ", "int text Item User", "print items");
for (const line of ["print(\"wor", "# wor", "x := 3.", "model Ne"]) assert.deepEqual(after(line), [], line);
assert.equal(meanings(program, 10, 11).found[0].kind, "model");
assert.equal(meanings("items := [1]\nitems.sort()", 1, 8).found[0].form, ".sort()");
assert.deepEqual(mistakes("a b.kurz, line 3: this is wrong\n    x = 1\n"), [{ file: "a b.kurz", line: 2, message: "this is wrong" }]);
console.log("Suggestions work");
