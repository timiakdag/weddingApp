// checkIsAdmin turns the result of reading adminCheck into true / false / rethrow. Firebase is
// replaced with stand-ins (vi.mock), so these tests never contact a real project.
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("firebase/auth", () => ({
  getAuth: vi.fn(),
  GoogleAuthProvider: vi.fn(),
  signInWithPopup: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("firebase/firestore", () => ({ doc: vi.fn(), getDoc: vi.fn() }));
vi.mock("../../firebase", () => ({ app: {}, db: {} }));

import { getDoc } from "firebase/firestore";
import { checkIsAdmin } from "./adminAuth";

describe("checkIsAdmin", () => {
  beforeEach(() => {
    getDoc.mockReset();
  });

  it("returns true when the rules allow the read", async () => {
    getDoc.mockResolvedValue({ exists: () => false });
    await expect(checkIsAdmin()).resolves.toBe(true);
  });

  it("returns false when the rules deny the read", async () => {
    getDoc.mockRejectedValue(Object.assign(new Error("denied"), { code: "permission-denied" }));
    await expect(checkIsAdmin()).resolves.toBe(false);
  });

  it("rethrows any other error, so an offline admin isn't signed out", async () => {
    const offline = Object.assign(new Error("offline"), { code: "unavailable" });
    getDoc.mockRejectedValue(offline);
    await expect(checkIsAdmin()).rejects.toBe(offline);
  });
});
