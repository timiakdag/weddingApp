// The admin editor for an FAQ page (Q+A): one row per entry, showing its question. Clicking a row
// opens a panel to edit the question and answer. Entries can be added, moved and deleted.
// Presentational: Admin.jsx owns the list and saves it.
//
// Props:
//   items     [{ id, question, answer }], in page order (the draft being edited)
//   errors    [{ id, field, message }] to show, from validateFaqItems. Empty until a blocked Save.
//   onChange  called with the new list after any edit
//
// Which row is open is UI-only, so it's local state here. A row with errors is always open, so a
// blocked Save shows every entry that needs fixing.
import { useState } from "react";
import {
  MAX_ANSWER_LENGTH,
  MAX_FAQ_ITEMS,
  MAX_QUESTION_LENGTH,
  createFaqItem,
  moveItem,
  removeItem,
  updateItem,
} from "../../lib/content/faqItems";

const SMALL_BUTTON =
  "rounded border border-gray-300 bg-white px-2 py-1 text-sm text-black enabled:hover:bg-gray-100 disabled:opacity-40";
const FIELD = "w-full rounded border border-gray-400 p-2";

function FaqEditor({ items, errors, onChange }) {
  const [openId, setOpenId] = useState(null);

  function errorFor(id, field) {
    return errors.find(e => e.id === id && e.field === field)?.message;
  }

  function handleAdd() {
    const item = createFaqItem();
    onChange([...items, item]);
    setOpenId(item.id);
  }

  function handleDelete(item) {
    const label = item.question.trim() ? `"${item.question.trim()}"` : "this entry";
    if (window.confirm(`Delete ${label}? It's removed from the site when you save.`)) {
      onChange(removeItem(items, item.id));
    }
  }

  return (
    <div>
      {errors.length > 0 && (
        <p role="alert" className="mb-2 text-red-700">
          Every entry needs a question and an answer.
        </p>
      )}

      {items.length === 0 && (
        <p className="mb-2 text-gray-700">No questions yet. Add the first one below.</p>
      )}

      <ol className="flex flex-col gap-2">
        {items.map((item, index) => {
          const hasErrors = errors.some(e => e.id === item.id);
          const isOpen = openId === item.id || hasErrors;
          const questionError = errorFor(item.id, "question");
          const answerError = errorFor(item.id, "answer");

          return (
            <li key={item.id} className={`rounded border ${hasErrors ? "border-red-600" : "border-gray-300"}`}>
              <div className="flex items-center gap-2 p-2">
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  aria-expanded={isOpen}
                  className="flex-1 text-left font-medium"
                >
                  {item.question.trim() || <span className="text-gray-500">New question</span>}
                </button>
                <button
                  type="button"
                  onClick={() => onChange(moveItem(items, index, -1))}
                  disabled={index === 0}
                  aria-label="Move up"
                  className={SMALL_BUTTON}
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => onChange(moveItem(items, index, 1))}
                  disabled={index === items.length - 1}
                  aria-label="Move down"
                  className={SMALL_BUTTON}
                >
                  ↓
                </button>
                <button type="button" onClick={() => handleDelete(item)} className={SMALL_BUTTON}>
                  Delete
                </button>
              </div>

              {isOpen && (
                <div className="flex flex-col gap-3 border-t border-gray-300 p-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-sm font-bold">Question</span>
                    <input
                      value={item.question}
                      onChange={e => onChange(updateItem(items, item.id, { question: e.target.value }))}
                      maxLength={MAX_QUESTION_LENGTH}
                      aria-invalid={Boolean(questionError)}
                      className={FIELD}
                    />
                    {questionError && <span className="text-sm text-red-700">{questionError}</span>}
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-sm font-bold">Answer</span>
                    <textarea
                      value={item.answer}
                      onChange={e => onChange(updateItem(items, item.id, { answer: e.target.value }))}
                      maxLength={MAX_ANSWER_LENGTH}
                      rows={5}
                      aria-invalid={Boolean(answerError)}
                      className={`${FIELD} leading-relaxed`}
                    />
                    {answerError && <span className="text-sm text-red-700">{answerError}</span>}
                  </label>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <button
        type="button"
        onClick={handleAdd}
        disabled={items.length >= MAX_FAQ_ITEMS}
        className={`${SMALL_BUTTON} mt-3`}
      >
        + Add entry
      </button>
    </div>
  );
}

export default FaqEditor;
