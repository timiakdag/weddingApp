// Firebase is replaced with stand-ins (vi.mock), so these tests never contact a real project.
import { describe, it, expect, vi } from "vitest";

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
import { PAGE_CONTENT, resolveBody, savePageContent, loadAllPageContent } from "./pageContent";

describe("PAGE_CONTENT registry", () => {
  it("gives every page a title and a non-empty fallback", () => {
    for (const [pageId, page] of Object.entries(PAGE_CONTENT)) {
      expect(page.title, pageId).toBeTruthy();
      expect(page.fallback.trim(), pageId).not.toBe("");
    }
  });
});

describe("resolveBody", () => {
  const fallback = PAGE_CONTENT.ourStory.fallback;

  it("uses the saved body when it has content", () => {
    expect(resolveBody({ body: "New story" }, "ourStory")).toBe("New story");
  });

  it("falls back when nothing is saved, or the body is empty or only whitespace", () => {
    expect(resolveBody(null, "ourStory")).toBe(fallback);
    expect(resolveBody({}, "ourStory")).toBe(fallback);
    expect(resolveBody({ body: "" }, "ourStory")).toBe(fallback);
    expect(resolveBody({ body: "  \n " }, "ourStory")).toBe(fallback);
  });

  it("throws for a page that isn't in the registry", () => {
    expect(() => resolveBody(null, "noSuchPage")).toThrow("Unknown page: noSuchPage");
  });
});

describe("loadAllPageContent", () => {
  it("returns each saved page keyed by its document id", async () => {
    getDocs.mockResolvedValue({
      docs: [{ id: "ourStory", data: () => ({ body: "Saved story", updatedBy: "admin@example.com" }) }],
    });
    expect(await loadAllPageContent()).toEqual({
      ourStory: { body: "Saved story", updatedBy: "admin@example.com" },
    });
  });

  it("returns an empty object when nothing has been saved", async () => {
    getDocs.mockResolvedValue({ docs: [] });
    expect(await loadAllPageContent()).toEqual({});
  });
});

describe("savePageContent", () => {
  // The console rules reject any other field, so this must stay in step with them.
  it("writes exactly body, updatedAt and updatedBy", async () => {
    await savePageContent("ourStory", "New story", "admin@example.com");
    const saved = setDoc.mock.calls[0][1];
    expect(saved).toEqual({ body: "New story", updatedAt: "SERVER_TIME", updatedBy: "admin@example.com" });
  });
});
