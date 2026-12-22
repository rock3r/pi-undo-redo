import assert from "node:assert";
import { describe, it } from "node:test";
import type { KeybindingsManager } from "@earendil-works/pi-coding-agent";
import {
	type EditorTheme,
	type SelectListTheme,
	type TUI,
	KeybindingsManager as TuiKeybindingsManager,
	TUI_KEYBINDINGS,
	setKeybindings,
} from "@earendil-works/pi-tui";
import { UndoRedoEditor } from "../src/editor.ts";

const identity = (text: string): string => text;

const selectListTheme: SelectListTheme = {
	selectedPrefix: identity,
	selectedText: identity,
	description: identity,
	scrollInfo: identity,
	noMatch: identity,
};

const editorTheme: EditorTheme = {
	borderColor: identity,
	selectList: selectListTheme,
};

const fakeTui = {
	requestRender() {},
	terminal: { rows: 24 },
} as unknown as TUI;

function createKeybindings(): KeybindingsManager {
	return new TuiKeybindingsManager(TUI_KEYBINDINGS) as unknown as KeybindingsManager;
}

function createEditor(): UndoRedoEditor {
	setKeybindings(new TuiKeybindingsManager(TUI_KEYBINDINGS));
	return new UndoRedoEditor(fakeTui, editorTheme, createKeybindings());
}

function typeText(editor: UndoRedoEditor, text: string): void {
	for (const char of text) editor.handleInput(char);
}

const UNDO = "\x1b[122;9u"; // Cmd+Z (super+z)
const REDO = "\x1b[122;10u"; // Cmd+Shift+Z (super+shift+z)
const CTRL_MINUS = "\x1b[45;5u"; // existing Pi undo binding

describe("UndoRedoEditor", () => {
	it("undoes and redoes with Cmd+Z and Cmd+Shift+Z", () => {
		const editor = createEditor();
		typeText(editor, "hello world");

		editor.handleInput(UNDO);
		assert.strictEqual(editor.getText(), "hello");

		editor.handleInput(REDO);
		assert.strictEqual(editor.getText(), "hello world");

		editor.handleInput(UNDO);
		editor.handleInput(UNDO);
		assert.strictEqual(editor.getText(), "");

		editor.handleInput(REDO);
		assert.strictEqual(editor.getText(), "hello");
	});

	it("does nothing when undo or redo history is empty", () => {
		const editor = createEditor();
		editor.handleInput(UNDO);
		editor.handleInput(REDO);
		assert.strictEqual(editor.getText(), "");
	});

	it("discards redo history after a new edit", () => {
		const editor = createEditor();
		typeText(editor, "hello world");
		editor.handleInput(UNDO);
		assert.strictEqual(editor.getText(), "hello");

		editor.handleInput("!");
		assert.strictEqual(editor.getText(), "hello!");

		editor.handleInput(REDO);
		assert.strictEqual(editor.getText(), "hello!");
	});

	it("populates redo when Pi's existing undo key is used", () => {
		const editor = createEditor();
		typeText(editor, "hello world");

		editor.handleInput(CTRL_MINUS);
		assert.strictEqual(editor.getText(), "hello");

		editor.handleInput(REDO);
		assert.strictEqual(editor.getText(), "hello world");
	});

	it("restores cursor position on redo", () => {
		const editor = createEditor();
		typeText(editor, "abc");
		editor.handleInput("\x1b[D"); // Left arrow: cursor before "c"
		editor.handleInput("X");
		assert.strictEqual(editor.getText(), "abXc");
		assert.deepStrictEqual(editor.getCursor(), { line: 0, col: 3 });

		editor.handleInput(UNDO);
		assert.strictEqual(editor.getText(), "abc");
		assert.deepStrictEqual(editor.getCursor(), { line: 0, col: 2 });

		editor.handleInput(REDO);
		assert.strictEqual(editor.getText(), "abXc");
		assert.deepStrictEqual(editor.getCursor(), { line: 0, col: 3 });

		editor.handleInput("Y");
		assert.strictEqual(editor.getText(), "abXYc");
	});

	it("restores the paste registry on redo", () => {
		const editor = createEditor();
		let submitted = "";
		editor.onSubmit = (text) => {
			submitted = text;
		};

		const paste = Array.from({ length: 12 }, (_, index) => `line ${index}`).join("\n");
		editor.handleInput(`\x1b[200~${paste}\x1b[201~`);
		const markerText = editor.getText();
		assert.match(markerText, /\[paste #1 \+12 lines\]/);

		editor.handleInput(UNDO);
		assert.strictEqual(editor.getText(), "");

		editor.handleInput(REDO);
		assert.strictEqual(editor.getText(), markerText);

		editor.handleInput("\r");
		assert.strictEqual(submitted, paste);
	});

	it("clears redo history on submit", () => {
		const editor = createEditor();
		typeText(editor, "hello");
		editor.handleInput(UNDO);
		editor.handleInput("\r");

		editor.handleInput(REDO);
		assert.strictEqual(editor.getText(), "");
	});

	it("clears redo history on programmatic setText", () => {
		const editor = createEditor();
		typeText(editor, "hello");
		editor.handleInput(UNDO);
		editor.setText("replacement");

		editor.handleInput(REDO);
		assert.strictEqual(editor.getText(), "replacement");
	});
});
