// A pop-up panel over the page, built on the browser's <dialog> element. Used by the admin
// preview and formatting help.
//
// Props:
//   open      boolean: whether it's showing. The parent owns this state.
//   onClose   called when the guest closes it (Esc or the Close button). The parent should set
//             open to false.
//   title     heading text, also the dialog's accessible name.
//   className optional classes for the panel (size, background). Defaults to a white card.
//   fullScreen fills the whole window, with the title and Close floating in the top-right corner
//             instead of taking up a row. For content that must be laid out exactly like a real
//             page (the admin preview), since the site's layout is sized against the window.
//   children  the content. Only rendered while open.
//
// showModal() gives the dialog its modal behavior for free: it sits above everything, the page
// behind can't be clicked, focus moves into it, and Esc closes it. React can't express
// showModal() as a prop, so an effect calls it when `open` changes.
import { useEffect, useId, useRef } from "react";

const DEFAULT_PANEL = "w-[min(90vw,40rem)] max-h-[85vh] rounded-lg bg-white p-6 text-black";
// max-w-none / max-h-none / m-0 undo the browser's built-in dialog size limits and centring.
const FULL_SCREEN_PANEL = "m-0 h-screen w-screen max-h-none max-w-none border-0 p-0 overflow-y-auto";

function Modal({ open, onClose, title, className = DEFAULT_PANEL, fullScreen = false, children }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) {
      dialog.showModal();
    }
    if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    // Esc and the Close button both end in the dialog's "close" event, so onClose runs from one
    // place.
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby={titleId}
      className={`${fullScreen ? FULL_SCREEN_PANEL : className} backdrop:bg-black/60`}
    >
      <div
        className={fullScreen
          ? "fixed right-4 top-4 z-50 flex items-center gap-3 rounded bg-white/90 px-3 py-2 text-black shadow"
          : "mb-4 flex items-center justify-between gap-4"}
      >
        <h2 id={titleId} className={fullScreen ? "text-sm font-bold" : "text-lg font-bold"}>{title}</h2>
        <button
          type="button"
          onClick={() => dialogRef.current.close()}
          className="rounded border border-gray-300 bg-white px-3 py-1 text-black hover:bg-gray-100"
        >
          Close
        </button>
      </div>
      {open && children}
    </dialog>
  );
}

export default Modal;
