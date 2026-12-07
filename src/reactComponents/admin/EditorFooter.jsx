// The bar under the editor on /admin.
// Props:
//   lastEdited  { by, at: Date } or null when the page has never been saved
//   isDirty     the text differs from what's saved
//   saveState   "idle" | "saving" | "saved" | "error"
//   saveError   message to show when saveState is "error"
//   onHelp, onPreview, onSave
function EditorFooter({ lastEdited, isDirty, saveState, saveError, onHelp, onPreview, onSave }) {
  const buttonClass =
    "rounded border border-gray-300 bg-white px-3 py-1 text-black hover:bg-gray-100 disabled:opacity-50";

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
      <div className="text-sm text-gray-700">
        {lastEdited
          ? `Last edited by ${lastEdited.by}, ${lastEdited.at?.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) ?? "just now"}`
          : "Not saved yet. Guests see \"This page isn't available\" until you save."}
        {isDirty && <span className="ml-2 font-bold text-amber-700">● Unsaved</span>}
        {saveState === "saved" && <span role="status" className="ml-2 text-green-700">Saved</span>}
        {saveState === "error" && <span role="alert" className="ml-2 text-red-700">{saveError}</span>}
      </div>

      <div className="flex items-center gap-2">
        <button type="button" onClick={onHelp} aria-label="Formatting help" className={buttonClass}>
          ⓘ
        </button>
        <button type="button" onClick={onPreview} className={buttonClass}>
          Preview
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={!isDirty || saveState === "saving"}
          className={buttonClass}
        >
          {saveState === "saving" ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}

export default EditorFooter;
