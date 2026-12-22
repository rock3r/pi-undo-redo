import { CustomEditor, type CustomEditorOptions, type KeybindingsManager } from "@earendil-works/pi-coding-agent";
import { matchesKey, type EditorTheme, type TUI } from "@earendil-works/pi-tui";
import { type SnapshotStack, UndoRedoHistory } from "./history.ts";

interface EditorState {
	lines: string[];
	cursorLine: number;
	cursorCol: number;
}

export interface EditorSnapshot {
	state: EditorState;
	pastes: Map<number, string>;
	pasteCounter: number;
}

/**
 * Runtime shape of the editor internals this extension augments in Pi 1.11.
 * These fields are TypeScript-private in pi-tui, but ordinary properties at runtime.
 */
interface EditorInternals {
	state: EditorState;
	pastes: Map<number, string>;
	pasteCounter: number;
	undoStack: SnapshotStack<EditorSnapshot>;
	undo(): void;
	exitHistoryBrowsing(): void;
}

function isEditorInternals(value: unknown): value is EditorInternals {
	if (typeof value !== "object" || value === null) return false;
	const candidate = value as Record<string, unknown>;
	if (typeof candidate.undo !== "function" || typeof candidate.exitHistoryBrowsing !== "function") {
		return false;
	}
	const state = candidate.state;
	if (typeof state !== "object" || state === null) return false;
	const stateRecord = state as Record<string, unknown>;
	if (
		!Array.isArray(stateRecord.lines) ||
		typeof stateRecord.cursorLine !== "number" ||
		typeof stateRecord.cursorCol !== "number"
	) {
		return false;
	}
	if (!(candidate.pastes instanceof Map) || typeof candidate.pasteCounter !== "number") {
		return false;
	}
	const stack = candidate.undoStack;
	if (typeof stack !== "object" || stack === null) return false;
	const stackRecord = stack as Record<string, unknown>;
	return (
		typeof stackRecord.push === "function" &&
		typeof stackRecord.pop === "function" &&
		typeof stackRecord.clear === "function"
	);
}

/**
 * Pi prompt editor with Cmd+Z / Cmd+Shift+Z undo and redo.
 *
 * Replacing the editor's undo stack keeps Pi's own snapshot and restore logic (including cursor
 * position, paste markers, and paste registry). The existing undo keybindings populate redo too.
 */
export class UndoRedoEditor extends CustomEditor {
	private internals?: EditorInternals;
	private undoHistory?: UndoRedoHistory<EditorSnapshot>;

	constructor(
		tui: TUI,
		theme: EditorTheme,
		keybindings: KeybindingsManager,
		options?: CustomEditorOptions,
	) {
		super(tui, theme, keybindings, options);
		const internals: unknown = this;
		if (!isEditorInternals(internals)) return;

		const undoHistory = new UndoRedoHistory<EditorSnapshot>(() => ({
			state: internals.state,
			pastes: internals.pastes,
			pasteCounter: internals.pasteCounter,
		}));
		internals.undoStack = undoHistory;
		this.internals = internals;
		this.undoHistory = undoHistory;
	}

	override handleInput(data: string): void {
		if (this.internals && this.undoHistory) {
			if (matchesKey(data, "super+z")) {
				this.internals.undo();
				return;
			}
			if (matchesKey(data, "super+shift+z")) {
				if (this.undoHistory.beginRedo()) this.internals.undo();
				return;
			}
		}
		super.handleInput(data);
	}
}
