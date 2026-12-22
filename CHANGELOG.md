# Changes

## 0.0.2

- Colours for `elif`, which is short for `else if`; it lines up with its `if` as you type.
- Comes with the newest Kurz: clearer mistakes that say what was meant, and a faster `kurz run`.

## 0.0.1

The first release.

- Run and build buttons for Kurz programs, on Windows, Linux and Macs with Apple chips.
- Comes with the whole language, with its standard library in `lib/` and the support code, so dates, maths and the web work without a Kurz folder.
- Keeps Kurz up to date: once a day it checks GitHub for a newer version that passed all tests. **Kurz: Get the Newest Version** checks right away; `kurz.updates` turns it off.
- Downloads only LLVM the first time, about 50 MB. Clang comes only when a program uses C files.
- Colours for Kurz code: `:=`, `::`, `type`, `keep`, `test`, `catch`, `nothing`, constants and type names.
- Indenting after `=>`, `catch` lines up with `try`, and blocks can be folded.
