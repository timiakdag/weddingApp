// Unit tests for the save rules: what part of the RSVP state is written to Firestore.
// Fixture data only (see rsvpReducer.test.js for why).
import { describe, it, expect } from "vitest";
import { applyAttendanceRules, anyoneAttending } from "./rsvpSaveRules";
import { initialRsvpState } from "./rsvpReducer";

const someSongs = { yes: [{ artist: "A", title: "Play this" }], no: [{ artist: "B", title: "Not this" }] };

// RSVP state with just the fields these rules read.
function rsvpWith(fields) {
  return { ...initialRsvpState, ...fields };
}

describe("per-guest answers (dietaryRequirements)", () => {
  it("keeps entries only for attending guests", () => {
    const saved = applyAttendanceRules(rsvpWith({
      rsvpStatus: { g1: "yes", g2: "no", g3: null },
      dietaryRequirements: { g1: "vegetarian", g2: "nut allergy", g3: "vegan" },
    }));

    expect(saved.dietaryRequirements).toEqual({ g1: "vegetarian" });
  });

  // The stale-diet bug from the 2026-11-22 test site: a response saved before the diet fix,
  // restored as-is, then resubmitted. The save rules drop the declined guest's entry.
  it("drops a restored diet entry for a guest who declined", () => {
    const saved = applyAttendanceRules(rsvpWith({
      rsvpStatus: { g1: "yes", g2: "no" },
      dietaryRequirements: { g1: "vegetarian", g2: "nut allergy" },
    }));

    expect(saved.dietaryRequirements).not.toHaveProperty("g2");
  });

  it("keeps entries for attending extra guests", () => {
    const saved = applyAttendanceRules(rsvpWith({
      rsvpStatus: { g1: "yes", "g1-guest-0": "yes" },
      dietaryRequirements: { "g1-guest-0": "gluten free" },
    }));

    expect(saved.dietaryRequirements).toEqual({ "g1-guest-0": "gluten free" });
  });
});

describe("party answers (songRequests)", () => {
  it("keeps songs when anyone in the party is attending", () => {
    const saved = applyAttendanceRules(rsvpWith({
      rsvpStatus: { g1: "no", g2: "yes" },
      songRequests: someSongs,
    }));

    expect(saved.songRequests).toEqual(someSongs);
  });

  it("clears songs when the whole party declines", () => {
    const saved = applyAttendanceRules(rsvpWith({
      rsvpStatus: { g1: "no", g2: "no" },
      songRequests: someSongs,
    }));

    expect(saved.songRequests).toEqual({ yes: [], no: [] });
  });
});

describe("anyoneAttending", () => {
  it("is true only when at least one guest said yes", () => {
    expect(anyoneAttending({ g1: "no", g2: "yes" })).toBe(true);
    expect(anyoneAttending({ g1: "no", g2: null })).toBe(false);
    expect(anyoneAttending({})).toBe(false);
  });
});

describe("applyAttendanceRules", () => {
  it("does not change the state it is given", () => {
    const rsvp = rsvpWith({
      rsvpStatus: { g1: "no" },
      dietaryRequirements: { g1: "vegan" },
      songRequests: someSongs,
    });
    const snapshot = structuredClone(rsvp);

    applyAttendanceRules(rsvp);

    expect(rsvp).toEqual(snapshot);
  });

  it("returns a fresh empty song list each time, not a shared one", () => {
    const declined = rsvpWith({ rsvpStatus: { g1: "no" } });

    const first = applyAttendanceRules(declined);
    first.songRequests.yes.push({ artist: "X", title: "Y" });
    const second = applyAttendanceRules(declined);

    expect(second.songRequests.yes).toEqual([]);
  });
});
