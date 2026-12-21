# AIPL for VS Code

Run [AIPL](https://theabdullahsaleem.github.io/AIPL/) programs with one click. AIPL is a small, readable language that compiles to fast machine code and needs few tokens when AI writes it.

```
name := ask("What is your name? ")
print("Hello, {name}!")

for n in 1..3:
    print("{n} x {n} = {n * n}")
```

## Use it

1. Save a file that ends in `.aipl`.
2. Click **▷ Run AIPL File** at the top right.

The first time, the extension downloads LLVM (about 50 MB), which turns your program into machine code. It keeps LLVM in its own storage folder and checks that it is the expected file. After that, it works offline.

**Build AIPL Program** (next to the play button) makes a program file that runs on its own, without AIPL.

A program that uses C files needs Clang as well. AIPL downloads it by itself the first time (about 100 MB).

## What you get

- Run and build buttons for `.aipl` files
- Colours for AIPL code, including the code inside `"{...}"` in text
- Comments with `Ctrl+/`, indenting after `:` and `=`, and folding of blocks
- The whole language, with its standard library (dates and times, maths, JSON, tables, the web)

## Always the newest AIPL

AIPL is still changing. The extension comes with one version of the language, and once a day it checks GitHub for a newer one. It only takes versions that passed all of AIPL's tests, and checks each file before it uses it. A new version is used from the next time you run a program.

To check right away, run **AIPL: Get the Newest Version** from the command palette. To turn this off, set `aipl.updates` to `false`.

## Settings

- `aipl.updates`: get new versions of the AIPL language from GitHub by itself (on by default).
- `aipl.path`: the AIPL compiler to use. Leave it empty to use a nearby AIPL folder that is already set up, or else the one that comes with this extension.

## Supported computers

- Windows on 64-bit Intel and AMD
- Linux on 64-bit Intel, AMD and Arm (glibc 2.28 or newer)
- Mac with an Apple chip, macOS 13 or newer

Intel Macs are not supported yet.

## Learn AIPL

The [guide](https://theabdullahsaleem.github.io/AIPL/) explains the whole language with examples you can run. Problems and ideas are welcome as [issues on GitHub](https://github.com/TheAbdullahSaleem/AIPL/issues).
