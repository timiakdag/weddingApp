// drafts.js imports pageContent.js, which imports Firebase, so Firebase is replaced with stand-ins.
import { describe, it, expect, vi } from "vitest";

vi.mock("firebase/firestore", () => ({}));
vi.mock("../../../firebase", () => ({ db: {} }));

import { savedEditorContent, isDraftUnsaved, unsavedPageIds } from "./drafts";

const items = [{ id: "a", question: "Q?", answer: "A." }];

describe("savedEditorContent", () => {
  it("returns the saved content", () => {
    expect(savedEditorContent({ body: "Story" }, "ourStory")).toBe("Story");
    expect(savedEditorContent({ items }, "questions")).toEqual(items);
  });

  it("returns an empty editor for a page that has never been saved", () => {
    expect(savedEditorContent(undefined, "ourStory")).toBe("");
    expect(savedEditorContent(undefined, "questions")).toEqual([]);
  });
});

describe("isDraftUnsaved", () => {
  it("is false when the page has no draft", () => {
    expect(isDraftUnsaved("ourStory", undefined, { body: "Story" })).toBe(false);
  });

  it("is true when a text draft differs from what's saved", () => {
    expect(isDraftUnsaved("ourStory", "Story, edited", { body: "Story" })).toBe(true);
  });

  it("is false when a draft was edited back to match what's saved", () => {
    expect(isDraftUnsaved("ourStory", "Story", { body: "Story" })).toBe(false);
    expect(isDraftUnsaved("questions", [...items], { items })).toBe(false);
  });

  it("compares FAQ drafts entry by entry", () => {
    const edited = [{ ...items[0], answer: "Changed." }];
    expect(isDraftUnsaved("questions", edited, { items })).toBe(true);
  });

  it("counts any text typed into a never-saved page as unsaved", () => {
    expect(isDraftUnsaved("schedule", "New", undefined)).toBe(true);
    expect(isDraftUnsaved("schedule", "", undefined)).toBe(false);
  });
});

describe("unsavedPageIds", () => {
  it("lists every page with an unsaved draft, not only one", () => {
    const drafts = { ourStory: "Edited", schedule: "Same", questions: [] };
    const saved = { ourStory: { body: "Story" }, schedule: { body: "Same" }, questions: { items } };
    expect(unsavedPageIds(drafts, saved)).toEqual(["ourStory", "questions"]);
  });

  it("is empty with no drafts", () => {
    expect(unsavedPageIds({}, undefined)).toEqual([]);
  });
});
