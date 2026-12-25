# Changing the extension

The extension carries the Kurz language with it, so it is packed from inside a Kurz folder:

```
git clone https://github.com/kurz-lang/kurz.git
cd kurz
git clone https://github.com/kurz-lang/vscode-kurz.git vscode
cd vscode
npx @vscode/vsce package -o kurz.vsix
```

`language.js` chooses and downloads versions of Kurz, `download.js` gets LLVM, `grammar.json` has the colours, and `pack.js` collects the language before packing.

To test: `node pack.js`, then `node language.js` in the folder `test`. `node run.js ../kurz.vsix` in the same folder tries the packed extension in a real VS Code; it needs `npm install --no-save @vscode/test-electron@2`.
