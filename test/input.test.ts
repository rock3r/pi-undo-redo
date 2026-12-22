import assert from "node:assert";
import { describe, it } from "node:test";
import {
	Input,
	KeybindingsManager as TuiKeybindingsManager,
	TUI_KEYBINDINGS,
	setKeybindings,
} from "@earendil-works/pi-tui";
import { installInputUndoRedo } from "../src/input.ts";

installInputUndoRedo();

const UNDO = "\x1b[122;9u"; // Cmd+Z (super+z)
const REDO = "\x1b[122;10u"; // Cmd+Shift+Z (super+shift+z)
const CTRL_MINUS = "\x1b[45;5u"; // existing Pi undo binding

function createInput(): Input {
	setKeybindings(new TuiKeybindingsManager(TUI_KEYBINDINGS));
	return new Input();
}

function typeText(input: Input, text: string): void {
	for (const char of text) input.handleInput(char);
}

describe("Input undo/redo", () => {
	it("undoes and redoes with Cmd+Z and Cmd+Shift+Z", () => {
		const input = createInput();
		typeText(input, "hello world");

		input.handleInput(UNDO);
		assert.strictEqual(input.getValue(), "hello");

		input.handleInput(REDO);
		assert.strictEqual(input.getValue(), "hello world");
	});

	it("does nothing when undo or redo history is empty", () => {
		const input = createInput();
		input.handleInput(UNDO);
		input.handleInput(REDO);
		assert.strictEqual(input.getValue(), "");
	});

	it("discards redo history after a new edit", () => {
		const input = createInput();
		typeText(input, "hello world");
		input.handleInput(UNDO);

		input.handleInput("!");
		assert.strictEqual(input.getValue(), "hello!");

		input.handleInput(REDO);
		assert.strictEqual(input.getValue(), "hello!");
	});

	it("populates redo when Pi's existing undo key is used", () => {
		const input = createInput();
		typeText(input, "hello world");

		input.handleInput(CTRL_MINUS);
		assert.strictEqual(input.getValue(), "hello");

		input.handleInput(REDO);
		assert.strictEqual(input.getValue(), "hello world");
	});

	it("keeps undo history from setValue before the first key press", () => {
		const input = createInput();
		input.setValue("prefill");
		input.handleInput("x");
		assert.strictEqual(input.getValue(), "prefillx");

		input.handleInput(UNDO);
		assert.strictEqual(input.getValue(), "prefill");

		input.handleInput(UNDO);
		assert.strictEqual(input.getValue(), "");

		input.handleInput(REDO);
		assert.strictEqual(input.getValue(), "prefill");

		input.handleInput(REDO);
		assert.strictEqual(input.getValue(), "prefillx");
	});

	it("restores cursor position on redo", () => {
		const input = createInput();
		typeText(input, "abc");
		input.handleInput("\x1b[D"); // Left arrow: cursor before "c"
		input.handleInput("X");
		assert.strictEqual(input.getValue(), "abXc");

		input.handleInput(UNDO);
		assert.strictEqual(input.getValue(), "abc");

		input.handleInput(REDO);
		assert.strictEqual(input.getValue(), "abXc");

		input.handleInput("Y");
		assert.strictEqual(input.getValue(), "abXYc");
	});

	it("is safe to install more than once", () => {
		assert.strictEqual(installInputUndoRedo(), false);
		const input = createInput();
		typeText(input, "hello");
		input.handleInput(UNDO);
		assert.strictEqual(input.getValue(), "");
	});
});
