export const HISTORY_LIMIT = 1000;

export interface SnapshotStack<S> {
	push(snapshot: S): void;
	pop(): S | undefined;
	clear(): void;
}

/**
 * Undo/redo history with clone-on-push semantics.
 *
 * The host editor/input calls `push` before an edit and `pop` to undo. `pop` moves a clone of the
 * current state onto the redo stack, so the host's existing undo path populates redo without
 * changing its restore logic. Redo reuses that same restore path by setting `redoing` before the
 * host calls `pop`; `pop` then returns the next redo snapshot and moves the current state back to
 * undo. Recording a new edit clears the redo branch.
 */
export class UndoRedoHistory<S> implements SnapshotStack<S> {
	private undoStack: S[] = [];
	private redoStack: S[] = [];
	private redoing = false;
	private readonly captureCurrent: () => S;

	constructor(captureCurrent: () => S) {
		this.captureCurrent = captureCurrent;
	}

	push(snapshot: S): void {
		this.pushBounded(this.undoStack, snapshot);
		this.redoStack.length = 0;
	}

	pop(): S | undefined {
		if (this.redoing) {
			this.redoing = false;
			const next = this.redoStack.pop();
			if (next === undefined) return undefined;
			this.pushBounded(this.undoStack, this.captureCurrent());
			return next;
		}

		const previous = this.undoStack.pop();
		if (previous === undefined) return undefined;
		this.pushBounded(this.redoStack, this.captureCurrent());
		return previous;
	}

	/** Prepare the next `pop` to step forward in history instead of backward. */
	beginRedo(): boolean {
		if (this.redoStack.length === 0) return false;
		this.redoing = true;
		return true;
	}

	/** Append snapshots from a host stack that was replaced after it already had history. */
	importUndo(snapshots: readonly S[]): void {
		for (const snapshot of snapshots) this.pushBounded(this.undoStack, snapshot);
	}

	clear(): void {
		this.undoStack.length = 0;
		this.redoStack.length = 0;
		this.redoing = false;
	}

	get length(): number {
		return this.undoStack.length;
	}

	private pushBounded(stack: S[], snapshot: S): void {
		if (stack.length >= HISTORY_LIMIT) stack.shift();
		stack.push(structuredClone(snapshot));
	}
}
