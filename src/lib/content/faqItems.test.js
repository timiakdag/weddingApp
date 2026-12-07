import { describe, it, expect } from "vitest";
import { createFaqItem, updateItem, removeItem, moveItem, validateFaqItems, faqItemsEqual } from "./faqItems";

const a = { id: "a", question: "Dress code?", answer: "Formal." };
const b = { id: "b", question: "Children?", answer: "Adults only." };
const c = { id: "c", question: "Ceremony?", answer: "On the mountain." };

describe("createFaqItem", () => {
  it("makes an empty entry with a fresh id each time", () => {
    const first = createFaqItem();
    const second = createFaqItem();
    expect(first).toEqual({ id: expect.any(String), question: "", answer: "" });
    expect(first.id).not.toBe(second.id);
  });
});

describe("updateItem / removeItem", () => {
  it("changes only the matching entry, without changing the original list", () => {
    const items = [a, b];
    const updated = updateItem(items, "b", { answer: "Kids welcome." });
    expect(updated).toEqual([a, { ...b, answer: "Kids welcome." }]);
    expect(items[1].answer).toBe("Adults only.");
  });

  it("removes the matching entry", () => {
    expect(removeItem([a, b, c], "b")).toEqual([a, c]);
  });
});

describe("moveItem", () => {
  it("moves an entry up or down one place", () => {
    expect(moveItem([a, b, c], 2, -1)).toEqual([a, c, b]);
    expect(moveItem([a, b, c], 0, 1)).toEqual([b, a, c]);
  });

  it("changes nothing past either end", () => {
    const items = [a, b];
    expect(moveItem(items, 0, -1)).toBe(items);
    expect(moveItem(items, 1, 1)).toBe(items);
  });

  it("doesn't change the original list", () => {
    const items = [a, b];
    moveItem(items, 0, 1);
    expect(items).toEqual([a, b]);
  });
});

describe("validateFaqItems", () => {
  it("passes when every entry has a question and an answer", () => {
    expect(validateFaqItems([a, b])).toEqual([]);
  });

  it("flags a blank or whitespace-only question or answer, by entry and field", () => {
    const blank = { id: "x", question: "  ", answer: "" };
    expect(validateFaqItems([a, blank])).toEqual([
      { id: "x", field: "question", message: "Add a question." },
      { id: "x", field: "answer", message: "Add an answer." },
    ]);
  });
});

describe("faqItemsEqual", () => {
  it("is true for the same entries in the same order", () => {
    expect(faqItemsEqual([a, b], [{ ...a }, { ...b }])).toBe(true);
  });

  it("is false when text, order or length differ", () => {
    expect(faqItemsEqual([a, b], [a, { ...b, answer: "Changed." }])).toBe(false);
    expect(faqItemsEqual([a, b], [b, a])).toBe(false);
    expect(faqItemsEqual([a, b], [a])).toBe(false);
  });
});
