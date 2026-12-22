# Changes

## 0.3.0

- The language is now called Kurz: files end in `.kurz`, and the command is `kurz`.

- Comes with the whole language, with its standard library in `lib/` and the support code, so dates, maths and the web work without a Kurz folder.
- Keeps Kurz up to date: once a day it checks GitHub for a newer version that passed all tests. **Kurz: Get the Newest Version** checks right away; `kurz.updates` turns it off.
- Downloads only LLVM the first time, about 50 MB instead of 150 MB. Clang comes only when a program uses C files.
- Colours for the current language: `:=`, `::`, `type`, `keep`, `test`, `catch`, `nothing`, constants and type names.
- Indenting after `=>`, `catch` lines up with `try`, and blocks can be folded.

## 0.2.0

- Run and build buttons, colours, and the compiler for Windows, Linux and Macs with Apple chips.
