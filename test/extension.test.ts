import assert from "node:assert";
import { describe, it } from "node:test";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import type { EditorTheme, TUI } from "@earendil-works/pi-tui";
import piUndoRedo, { UndoRedoEditor } from "../index.ts";

const identity = (text: string): string => text;

const theme: EditorTheme = {
	borderColor: identity,
	selectList: {
		selectedPrefix: identity,
		selectedText: identity,
		description: identity,
		scrollInfo: identity,
		noMatch: identity,
	},
};

describe("extension entry", () => {
	it("registers a session_start handler that installs the undo/redo editor", () => {
		const handlers = new Map<string, (...args: unknown[]) => unknown>();
		const pi = {
			on(event: string, handler: (...args: unknown[]) => unknown) {
				handlers.set(event, handler);
			},
		} as unknown as ExtensionAPI;

		piUndoRedo(pi);
		const sessionStart = handlers.get("session_start");
		assert.ok(sessionStart);

		let factory: ((tui: TUI, editorTheme: EditorTheme, keybindings: never) => unknown) | undefined;
		sessionStart({}, { ui: { setEditorComponent: (next: typeof factory) => (factory = next) } });
		assert.strictEqual(typeof factory, "function");

		const tui = {
			requestRender() {},
			terminal: { rows: 24 },
		} as unknown as TUI;
		const keybindings = {
			matches: () => false,
			getKeys: () => [],
		} as never;
		const editor = factory!(tui, theme, keybindings);
		assert.ok(editor instanceof UndoRedoEditor);
	});
});
