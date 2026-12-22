import { Input, matchesKey } from "@earendil-works/pi-tui";
import { type SnapshotStack, UndoRedoHistory } from "./history.ts";

interface InputSnapshot {
	value: string;
	cursor: number;
}

interface InputInternals {
	value: string;
	cursor: number;
	undoStack: unknown;
	undo(): void;
}

interface InputPrototype {
	handleInput(this: Input, data: string): void;
	setValue(this: Input, value: string): void;
}

const INPUT_PATCH_MARKER = Symbol.for("pi-undo-redo.input-patched");

function isInputInternals(value: unknown): value is InputInternals {
	if (typeof value !== "object" || value === null) return false;
	const candidate = value as Record<string, unknown>;
	return (
		typeof candidate.value === "string" &&
		typeof candidate.cursor === "number" &&
		typeof candidate.undo === "function" &&
		"undoStack" in candidate
	);
}

function isInputSnapshot(value: unknown): value is InputSnapshot {
	if (typeof value !== "object" || value === null) return false;
	const candidate = value as Record<string, unknown>;
	return typeof candidate.value === "string" && typeof candidate.cursor === "number";
}

function isSnapshotStack<S>(value: unknown): value is SnapshotStack<S> {
	if (typeof value !== "object" || value === null) return false;
	const candidate = value as Record<string, unknown>;
	return (
		typeof candidate.push === "function" &&
		typeof candidate.pop === "function" &&
		typeof candidate.clear === "function"
	);
}

function getExistingHistory(stack: unknown): UndoRedoHistory<InputSnapshot> | undefined {
	if (!isSnapshotStack<InputSnapshot>(stack)) return undefined;
	const candidate = stack as unknown as { beginRedo?: unknown };
	return typeof candidate.beginRedo === "function" ? (stack as UndoRedoHistory<InputSnapshot>) : undefined;
}

/**
 * Replace an input's plain undo stack with a redo-capable one, preserving any snapshots already
 * recorded by `setValue` before the first key press.
 */
function ensureInputHistory(input: InputInternals): UndoRedoHistory<InputSnapshot> | undefined {
	const existing = getExistingHistory(input.undoStack);
	if (existing) return existing;
	if (!isSnapshotStack<InputSnapshot>(input.undoStack)) return undefined;

	const history = new UndoRedoHistory<InputSnapshot>(() => ({
		value: input.value,
		cursor: input.cursor,
	}));
	const legacySnapshots = (input.undoStack as unknown as { stack?: unknown }).stack;
	if (Array.isArray(legacySnapshots)) {
		history.importUndo(legacySnapshots.filter(isInputSnapshot));
	}
	input.undoStack = history;
	return history;
}

/**
 * Add Cmd+Z / Cmd+Shift+Z undo and redo to every `Input` component in this Pi process.
 * Patched lazily and idempotently because inputs are constructed by Pi's own dialogs.
 *
 * Returns true the first time the patch is installed, false when it was already installed or
 * this Pi version does not expose the expected Input internals.
 */
export function installInputUndoRedo(): boolean {
	const proto = Input.prototype as unknown as InputPrototype & Record<PropertyKey, unknown>;
	if (proto[INPUT_PATCH_MARKER] === true) return false;
	if (typeof proto.handleInput !== "function" || typeof proto.setValue !== "function") return false;

	const originalHandleInput = proto.handleInput;
	const originalSetValue = proto.setValue;

	proto.handleInput = function patchedHandleInput(this: Input, data: string): void {
		const internals: unknown = this;
		if (isInputInternals(internals)) {
			const history = ensureInputHistory(internals);
			if (history) {
				if (matchesKey(data, "super+z")) {
					internals.undo();
					return;
				}
				if (matchesKey(data, "super+shift+z")) {
					if (history.beginRedo()) internals.undo();
					return;
				}
			}
		}
		originalHandleInput.call(this, data);
	};

	proto.setValue = function patchedSetValue(this: Input, value: string): void {
		const internals: unknown = this;
		if (isInputInternals(internals)) ensureInputHistory(internals);
		originalSetValue.call(this, value);
	};

	proto[INPUT_PATCH_MARKER] = true;
	return true;
}
