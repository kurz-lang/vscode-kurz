# Kurz for VS Code

Run [Kurz](https://kurz-lang.github.io/kurz/) programs with one click. Kurz is a small, readable language that compiles to fast machine code and is a little shorter than Python.

```
name := ask("What is your name? ")
print("Hello, {name}!")

for n in 1..3:
    print("{n} x {n} = {n * n}")
```

## Use it

1. Save a file that ends in `.kurz`.
2. Click **▷ Run Kurz File** at the top right.

The first time, the extension downloads LLVM (about 50 MB), which turns your program into machine code. It keeps LLVM in its own storage folder and checks that it is the expected file. After that, it works offline.

**Build Kurz Program** (next to the play button) makes a program file that runs on its own, without Kurz.

A program that uses C files needs Clang as well. Kurz downloads it by itself the first time (about 100 MB).

**Test Kurz File** runs the tests that are in the file.

## What you get

- Run, build and test buttons for `.kurz` files
- Suggestions while you type: the names in your program, every built-in function, and after a dot what fits there, such as the methods of a list or the fields of your model
- Explanations when the mouse is over a word, **Go to Definition**, and an outline of the models and functions
- **Format Document** (`Shift+Alt+F`) gives a program the usual layout; with VS Code's setting `editor.formatOnSave`, saving does it
- Mistakes underlined at their line when you open or save a file
- Snippets, such as `for`, `model`, `match`, `test` and `serve`
- Colours for Kurz code, including the code inside `"{...}"` in text
- Comments with `Ctrl+/`, indenting after `:` and `=`, and folding of blocks
- The whole language, with its standard library (dates and times, maths, JSON, tables, the web)

## Always the newest Kurz

Kurz is still changing. The extension comes with one version of the language, and once a day it checks GitHub for a newer one. It only takes versions that passed all of Kurz's tests, and checks each file before it uses it. A new version is used from the next time you run a program.

To check right away, run **Kurz: Get the Newest Version** from the command palette. To turn this off, set `kurz.updates` to `false`.

## Settings

- `kurz.updates`: get new versions of the Kurz language from GitHub by itself (on by default).
- `kurz.check`: underline mistakes when a file is opened or saved (on by default). The program is compiled for that, but not run.
- `kurz.path`: the Kurz compiler to use. Leave it empty to use a nearby Kurz folder that is already set up, or else the one that comes with this extension.

## Supported computers

- Windows on 64-bit Intel and AMD
- Linux on 64-bit Intel, AMD and Arm (glibc 2.28 or newer)
- Mac with an Apple chip, macOS 13 or newer

Intel Macs are not supported yet.

## Learn Kurz

The [guide](https://kurz-lang.github.io/kurz/) explains the whole language with examples you can run. Problems and ideas are welcome as issues: about the [extension](https://github.com/kurz-lang/vscode-kurz/issues), or about the [language](https://github.com/kurz-lang/kurz/issues).
