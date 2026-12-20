# AIPL for VS Code

Run [AIPL](https://github.com/TheAbdullahSaleem/AIPL) programs with the play button. AIPL is a small, readable language that compiles to fast machine code.

```
name = ask("What is your name? ")
print("Hello, {name}!")
```

## Use it

1. Save a file that ends in `.aipl`.
2. Click **▷ Run AIPL File** at the top right.

The first time, the extension downloads LLVM and Clang (about 150 MB), which turn your program into machine code. It keeps them in its own storage folder and checks that they are the expected files. After that it works offline.

The **Build AIPL Program** button creates a program file that runs without AIPL. The first build can take several minutes while Clang prepares its libraries.

## Supported computers

- Windows on 64-bit Intel and AMD
- Linux on 64-bit Intel, AMD and Arm (glibc 2.28 or newer)
- Mac with an Apple chip, macOS 13 or newer

Intel Macs are not supported yet.

## Setting

`aipl.path`: the AIPL compiler to use. Leave it empty to use a nearby AIPL folder that is already set up, or else the compiler that comes with this extension.
