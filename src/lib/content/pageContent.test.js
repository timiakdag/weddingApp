// Firebase is replaced with stand-ins (vi.mock), so these tests never contact a real project.
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("firebase/firestore", () => ({
  collection: vi.fn(),
  doc: vi.fn(),
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  setDoc: vi.fn(),
  serverTimestamp: vi.fn(() => "SERVER_TIME"),
}));
vi.mock("../../firebase", () => ({ db: {} }));

import { getDocs, setDoc } from "firebase/firestore";
import { PAGE_CONTENT, readSavedContent, savePageContent, saveFaqItems, loadAllPageContent } from "./pageContent";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("PAGE_CONTENT registry", () => {
  it("gives every page a title and a known kind, and no fallback text", () => {
    for (const [pageId, page] of Object.entries(PAGE_CONTENT)) {
      expect(page.title, pageId).toBeTruthy();
      expect(["text", "faq"], pageId).toContain(page.kind);
      expect(page.fallback, pageId).toBeUndefined();
    }
  });
});

describe("readSavedContent: text pages", () => {
  it("returns the saved body when it has content", () => {
    expect(readSavedContent({ body: "New story" }, "ourStory")).toBe("New story");
  });

  it("returns null when nothing is saved, or the body is empty or only whitespace", () => {
    expect(readSavedContent(undefined, "ourStory")).toBeNull();
    expect(readSavedContent({}, "ourStory")).toBeNull();
    expect(readSavedContent({ body: "" }, "ourStory")).toBeNull();
    expect(readSavedContent({ body: "  \n " }, "ourStory")).toBeNull();
  });

  it("throws for a page that isn't in the registry", () => {
    expect(() => readSavedContent(undefined, "noSuchPage")).toThrow("Unknown page: noSuchPage");
  });
});

describe("readSavedContent: FAQ pages", () => {
  const items = [{ id: "a", question: "Q?", answer: "A." }];

  it("returns the saved items", () => {
    expect(readSavedContent({ items }, "questions")).toEqual(items);
  });

  it("returns an empty list when every entry was deleted, not null", () => {
    expect(readSavedContent({ items: [] }, "questions")).toEqual([]);
  });

  it("returns null when the page has never been saved or items isn't a list", () => {
    expect(readSavedContent(undefined, "questions")).toBeNull();
    expect(readSavedContent({ items: "nope" }, "questions")).toBeNull();
  });
});

describe("loadAllPageContent", () => {
  it("returns each saved page keyed by its document id", async () => {
    getDocs.mockResolvedValue({
      metadata: { fromCache: false },
      docs: [{ id: "ourStory", data: () => ({ body: "Saved story", updatedBy: "admin@example.com" }) }],
    });
    expect(await loadAllPageContent()).toEqual({
      ourStory: { body: "Saved story", updatedBy: "admin@example.com" },
    });
  });

  it("returns an empty object when nothing has been saved", async () => {
    getDocs.mockResolvedValue({ metadata: { fromCache: false }, docs: [] });
    expect(await loadAllPageContent()).toEqual({});
  });

  // Offline, getDocs answers from the (empty) cache instead of failing.
  it("throws when the answer came from the offline cache", async () => {
    getDocs.mockResolvedValue({ metadata: { fromCache: true }, docs: [] });
    await expect(loadAllPageContent()).rejects.toThrow("offline cache");
  });
});

// The console rules reject any other field, so these must stay in step with them.
describe("saving", () => {
  it("savePageContent writes exactly body, updatedAt and updatedBy", async () => {
    await savePageContent("ourStory", "New story", "admin@example.com");
    const saved = setDoc.mock.calls[0][1];
    expect(saved).toEqual({ body: "New story", updatedAt: "SERVER_TIME", updatedBy: "admin@example.com" });
  });

  it("saveFaqItems writes exactly items, updatedAt and updatedBy, and only id/question/answer per entry", async () => {
    const items = [{ id: "a", question: "Q?", answer: "A.", extra: "dropped" }];
    await saveFaqItems("questions", items, "admin@example.com");
    const saved = setDoc.mock.calls[0][1];
    expect(saved).toEqual({
      items: [{ id: "a", question: "Q?", answer: "A." }],
      updatedAt: "SERVER_TIME",
      updatedBy: "admin@example.com",
    });
  });
});
