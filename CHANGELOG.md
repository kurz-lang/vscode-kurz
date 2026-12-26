# Changes

## 0.0.3

- **Format Document** gives a program the usual layout, like the new `kurz format`.
- Suggestions and explanations for what is new in Kurz: themes, gauges, big text and `is_held` for terminal programs, `start_fetch` for loading in the background, and `list_files`.
- Colours for numbers such as `0xFF`.
- Comes with the newest Kurz: lists, bytes and whole libraries for C files, `kurz format`, and faster maps.

## 0.0.2

- **Suggestions** while you type: the names in your program, all built-in functions, and after a dot the methods and fields that fit.
- **Explanations** when the mouse is over a word, **Go to Definition**, and an outline of models and functions.
- **Mistakes are underlined** when you open or save a file. `kurz.check` turns it off.
- **Test Kurz File** runs the tests in a file.
- Snippets for functions, models, loops, choices, tests and a web server.
- Colours for `elif`, `match`, `is`, `it`, text between `"""`, fields after a dot, and all widths in `{}` such as `{name:<8}`.
- Comes with the newest Kurz: a shorter language with `match`, `it`, tuples, records and patterns, the backend features, clearer mistakes that say what was meant, a faster `kurz run` and less memory.
- The extension has its own repository, kurz-lang/vscode-kurz.

## 0.0.1

The first release.

- Run and build buttons for Kurz programs, on Windows, Linux and Macs with Apple chips.
- Comes with the whole language, with its standard library in `lib/` and the support code, so dates, maths and the web work without a Kurz folder.
- Keeps Kurz up to date: once a day it checks GitHub for a newer version that passed all tests. **Kurz: Get the Newest Version** checks right away; `kurz.updates` turns it off.
- Downloads only LLVM the first time, about 50 MB. Clang comes only when a program uses C files.
- Colours for Kurz code: `:=`, `::`, `type`, `keep`, `test`, `catch`, `nothing`, constants and type names.
- Indenting after `=>`, `catch` lines up with `try`, and blocks can be folded.
