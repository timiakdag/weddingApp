// Rules for an FAQ page's list of entries (Q+A), used by the admin editor. Pure functions: each
// returns a new array and never changes the one it's given, so React sees every edit as new state.
//
// Entry shape: { id: string, question: string, answer: string (Markdown) }
// id is a random UUID, made when the entry is added. It's the React key and never changes, so an
// entry keeps its identity when it's edited or moved.

export const MAX_QUESTION_LENGTH = 300;
export const MAX_ANSWER_LENGTH = 3000;
// The console rules refuse a list longer than this.
export const MAX_FAQ_ITEMS = 100;

export function createFaqItem() {
  return { id: crypto.randomUUID(), question: "", answer: "" };
}

export function updateItem(items, id, changes) {
  return items.map(item => (item.id === id ? { ...item, ...changes } : item));
}

export function removeItem(items, id) {
  return items.filter(item => item.id !== id);
}

// Moves the entry at index by delta (-1 up, +1 down). Moving past either end changes nothing.
export function moveItem(items, index, delta) {
  const target = index + delta;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) {
    return items;
  }
  const moved = [...items];
  [moved[index], moved[target]] = [moved[target], moved[index]];
  return moved;
}

// Both fields are required. Returns [{ id, field: "question" | "answer", message }], empty when
// the list can be saved.
export function validateFaqItems(items) {
  const errors = [];
  for (const item of items) {
    if (item.question.trim() === "") {
      errors.push({ id: item.id, field: "question", message: "Add a question." });
    }
    if (item.answer.trim() === "") {
      errors.push({ id: item.id, field: "answer", message: "Add an answer." });
    }
  }
  return errors;
}

// Same entries, in the same order, with the same text. Used to tell whether there are unsaved
// changes.
export function faqItemsEqual(a, b) {
  return (
    a.length === b.length &&
    a.every((item, i) => item.id === b[i].id && item.question === b[i].question && item.answer === b[i].answer)
  );
}
