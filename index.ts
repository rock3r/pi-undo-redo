import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { UndoRedoEditor } from "./src/editor.ts";
import { installInputUndoRedo } from "./src/input.ts";

export default function piUndoRedo(pi: ExtensionAPI): void {
	installInputUndoRedo();
	pi.on("session_start", (_event, ctx) => {
		ctx.ui.setEditorComponent((tui, theme, keybindings) => new UndoRedoEditor(tui, theme, keybindings));
	});
}

export { UndoRedoEditor } from "./src/editor.ts";
export { HISTORY_LIMIT, UndoRedoHistory } from "./src/history.ts";
export { installInputUndoRedo } from "./src/input.ts";
