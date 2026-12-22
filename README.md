# pi-undo-redo

Cmd+Z / Cmd+Shift+Z undo and redo for the [Pi coding agent](https://github.com/earendil-works/pi) TUI.

## Features

- `Cmd+Z` undoes and `Cmd+Shift+Z` redoes in the main prompt editor.
- The same shortcuts work in Pi's single-line `Input` fields (search, rename, filters, and other dialogs).
- Reuses Pi's existing edit boundaries and restores cursor position, paste markers, and the paste registry.
- Pi's existing undo shortcuts (`Ctrl+-`, `Ctrl+Z` on Windows, `Alt+Z` on WSL) also populate redo, so `Cmd+Shift+Z` works after a normal undo.
- A new edit after undo discards the redo branch. Submitting the prompt clears both undo and redo history.
- Up to 1,000 undo and redo steps are kept, with clone-on-push snapshots.

## Install

From GitHub:

```bash
pi install git:github.com/rock3r/pi-undo-redo
```

Or try it for one invocation without installing:

```bash
pi -e /path/to/pi-undo-redo
```

Restart Pi or run `/reload` after installing.

## Terminal support

The shortcuts arrive as the `super` modifier (`super+z` and `super+shift+z`), which is Command on macOS. Your terminal must report Command combinations to the application, typically through the Kitty keyboard protocol (for example Ghostty, Kitty, WezTerm, or iTerm2 with CSI-u/report modifiers enabled). The extension cannot receive a key the terminal handles itself; if your terminal intercepts `Cmd+Z` or `Cmd+Shift+Z`, configure its key mapping or use a terminal that reports them.

Tested with Pi 1.11.0. The extension augments the runtime editor and input history stacks present in that release; if a future Pi version changes those internals, update the extension or report the incompatibility.

## Notes

- The extension replaces the prompt editor through `ctx.ui.setEditorComponent()`. If another extension also replaces the prompt editor, load order determines which editor is active.
- `Input` support is installed globally for the Pi process and is idempotent across reloads.

## Development

```bash
npm install --ignore-scripts
npm run check
```

`npm run check` runs the TypeScript type check and the Node test suite.

## License

MIT
