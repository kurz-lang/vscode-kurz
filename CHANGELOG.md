# Changes

## 0.3.0

- Comes with the whole language, with its standard library in `lib/` and the support code, so dates, maths and the web work without an AIPL folder.
- Keeps AIPL up to date: once a day it checks GitHub for a newer version that passed all tests. **AIPL: Get the Newest Version** checks right away; `aipl.updates` turns it off.
- Downloads only LLVM the first time, about 50 MB instead of 150 MB. Clang comes only when a program uses C files.
- Colours for the current language: `:=`, `::`, `type`, `keep`, `test`, `catch`, `nothing`, constants and type names.
- Indenting after `=>`, `catch` lines up with `try`, and blocks can be folded.

## 0.2.0

- Run and build buttons, colours, and the compiler for Windows, Linux and Macs with Apple chips.
