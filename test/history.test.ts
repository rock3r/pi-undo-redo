import assert from "node:assert";
import { describe, it } from "node:test";
import { HISTORY_LIMIT, UndoRedoHistory } from "../src/history.ts";

describe("UndoRedoHistory", () => {
	it("walks undo and redo across the same edits", () => {
		let current = "third";
		const history = new UndoRedoHistory<string>(() => current);
		history.push("first");
		history.push("second");

		let restored = history.pop();
		assert.strictEqual(restored, "second");
		current = restored;
		restored = history.pop();
		assert.strictEqual(restored, "first");
		current = restored;
		assert.strictEqual(history.pop(), undefined);

		assert.strictEqual(history.beginRedo(), true);
		restored = history.pop();
		assert.strictEqual(restored, "second");
		current = restored;
		assert.strictEqual(history.beginRedo(), true);
		restored = history.pop();
		assert.strictEqual(restored, "third");
		current = restored;
		assert.strictEqual(history.beginRedo(), false);

		assert.strictEqual(history.pop(), "second");
	});

	it("discards redo history when a new edit is pushed", () => {
		const history = new UndoRedoHistory<string>(() => "after");
		history.push("before");
		assert.strictEqual(history.pop(), "before");

		history.push("before");
		assert.strictEqual(history.beginRedo(), false);
	});

	it("clones pushed and captured snapshots", () => {
		const current = { lines: ["a", "b"] };
		const history = new UndoRedoHistory<{ lines: string[] }>(() => current);
		const state = { lines: ["a"] };
		history.push(state);
		state.lines.push("mutated");

		const restored = history.pop();
		assert.deepStrictEqual(restored, { lines: ["a"] });
		current.lines.push("c");
		assert.strictEqual(history.beginRedo(), true);
		assert.deepStrictEqual(history.pop(), { lines: ["a", "b"] });
		assert.strictEqual(history.beginRedo(), false);
	});

	it("clears both undo and redo history", () => {
		const history = new UndoRedoHistory<string>(() => "after");
		history.push("before");
		history.pop();

		history.clear();
		assert.strictEqual(history.pop(), undefined);
		assert.strictEqual(history.beginRedo(), false);
	});

	it("keeps at most the limit, dropping the oldest snapshots", () => {
		const history = new UndoRedoHistory<number>(() => -1);
		for (let step = 0; step < HISTORY_LIMIT + 5; step++) history.push(step);

		assert.strictEqual(history.length, HISTORY_LIMIT);
		let oldest: number | undefined;
		for (let snapshot = history.pop(); snapshot !== undefined; snapshot = history.pop()) oldest = snapshot;
		assert.strictEqual(oldest, 5);
	});
});
