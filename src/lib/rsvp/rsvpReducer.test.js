// Unit tests for rsvpReducer. The reducer is a pure function, so these tests need no browser, no
// React and no Firestore: build a state, apply an action, check the next state.
//
// All data here is made-up fixture data. Never use real guests: this repo is public, and tests must
// give the same result every run.
import { describe, it, expect } from "vitest";
import { rsvpReducer, initialRsvpState, additionalGuestId } from "./rsvpReducer";

// --- Fixtures ---------------------------------------------------------------------------------

// Two-person party. The host may bring one extra guest.
const host = { guestId: "g1", fullName: "Alex Test", partyIdentifier: "party-1", allowedGuests: 1 };
const partner = { guestId: "g2", fullName: "Sam Test", partyIdentifier: "party-1", allowedGuests: 0 };
const members = [host, partner];

// State right after the party is picked from search.
function selectedParty() {
  return rsvpReducer(initialRsvpState, { type: "partySelected", guest: host, members });
}

// Apply several actions in order, like a sequence of clicks.
function apply(state, ...actions) {
  return actions.reduce(rsvpReducer, state);
}

// --- Tests ------------------------------------------------------------------------------------

describe("partySelected", () => {
  it("loads the party with every member unanswered", () => {
    const state = selectedParty();

    expect(state.selectedGuest).toBe(host);
    expect(state.partyMembers).toEqual(members);
    expect(state.rsvpStatus).toEqual({ g1: null, g2: null });
  });

  it("does not carry answers over from a previous party", () => {
    const previous = apply(
      selectedParty(),
      { type: "guestStatusSet", guestId: "g1", status: "yes" },
      { type: "dietChanged", guestId: "g1", value: "vegetarian" },
      { type: "songAdded", list: "yes", song: { artist: "A", title: "B" } },
    );
    const other = { guestId: "g9", fullName: "Pat Other", partyIdentifier: "party-2" };

    const state = rsvpReducer(previous, { type: "partySelected", guest: other, members: [other] });

    expect(state.rsvpStatus).toEqual({ g9: null });
    expect(state.dietaryRequirements).toEqual({});
    expect(state.songRequests).toEqual({ yes: [], no: [] });
  });
});

describe("responseLoaded", () => {
  it("restores a saved response for the selected party", () => {
    const extra = {
      guestId: additionalGuestId("g1", 0),
      fullName: "Jo Extra",
      isAdditionalGuest: true,
      hostGuestId: "g1",
    };

    const state = rsvpReducer(selectedParty(), {
      type: "responseLoaded",
      partyIdentifier: "party-1",
      data: {
        rsvpStatus: { g1: "yes", g2: "yes", [extra.guestId]: "yes" },
        dietaryRequirements: { g1: "vegetarian" },
        songRequests: { yes: [{ artist: "A", title: "B" }], no: [] },
        partyMembers: [host, partner, extra],
      },
    });

    expect(state.rsvpStatus).toEqual({ g1: "yes", g2: "yes", [extra.guestId]: "yes" });
    expect(state.dietaryRequirements).toEqual({ g1: "vegetarian" });
    expect(state.songRequests.yes).toHaveLength(1);
    expect(state.additionalGuests).toEqual([extra]);
  });

  it("ignores a response that arrives after the guest switched parties", () => {
    const before = selectedParty();

    const state = rsvpReducer(before, {
      type: "responseLoaded",
      partyIdentifier: "some-other-party",
      data: { rsvpStatus: { g1: "yes" } },
    });

    expect(state).toBe(before);
  });

  // Restoring is deliberately as-is. A stale diet entry for a declined guest (saved before the
  // 2026-11-22 diet fix) is dropped at save time instead; see rsvpSaveRules.test.js.
  it("restores dietary entries as saved, including for declined guests", () => {
    const state = rsvpReducer(selectedParty(), {
      type: "responseLoaded",
      partyIdentifier: "party-1",
      data: {
        rsvpStatus: { g1: "yes", g2: "no" },
        dietaryRequirements: { g1: "vegetarian", g2: "nut allergy" },
      },
    });

    expect(state.dietaryRequirements).toEqual({ g1: "vegetarian", g2: "nut allergy" });
  });
});

describe("partyCleared", () => {
  it("resets everything", () => {
    const state = apply(
      selectedParty(),
      { type: "guestStatusSet", guestId: "g1", status: "yes" },
      { type: "partyCleared" },
    );

    expect(state).toEqual(initialRsvpState);
  });
});

describe("guestStatusSet", () => {
  it("records a yes", () => {
    const state = rsvpReducer(selectedParty(), { type: "guestStatusSet", guestId: "g1", status: "yes" });

    expect(state.rsvpStatus.g1).toBe("yes");
    expect(state.rsvpStatus.g2).toBeNull();
  });

  // The diet stays in state so No -> Yes brings it back. rsvpSaveRules keeps it out of the save.
  it("keeps a guest's diet entry when they change to no, and back to yes", () => {
    const declined = apply(
      selectedParty(),
      { type: "guestStatusSet", guestId: "g2", status: "yes" },
      { type: "dietChanged", guestId: "g2", value: "nut allergy" },
      { type: "guestStatusSet", guestId: "g2", status: "no" },
    );
    expect(declined.rsvpStatus.g2).toBe("no");
    expect(declined.dietaryRequirements.g2).toBe("nut allergy");

    const backToYes = rsvpReducer(declined, { type: "guestStatusSet", guestId: "g2", status: "yes" });
    expect(backToYes.dietaryRequirements.g2).toBe("nut allergy");
  });

  it("removes a host's extra guests and their answers when the host says no", () => {
    const extraId = additionalGuestId("g1", 0);

    const state = apply(
      selectedParty(),
      { type: "guestStatusSet", guestId: "g1", status: "yes" },
      { type: "additionalGuestNamed", hostGuestId: "g1", index: 0, name: "Jo Extra" },
      { type: "dietChanged", guestId: extraId, value: "vegan" },
      { type: "guestStatusSet", guestId: "g1", status: "no" },
    );

    expect(state.additionalGuests).toEqual([]);
    expect(state.rsvpStatus).not.toHaveProperty(extraId);
    expect(state.dietaryRequirements).not.toHaveProperty(extraId);
  });

  it("keeps the other guests' answers when one guest says no", () => {
    const state = apply(
      selectedParty(),
      { type: "guestStatusSet", guestId: "g2", status: "yes" },
      { type: "dietChanged", guestId: "g2", value: "nut allergy" },
      { type: "guestStatusSet", guestId: "g1", status: "no" },
    );

    expect(state.rsvpStatus.g2).toBe("yes");
    expect(state.dietaryRequirements.g2).toBe("nut allergy");
  });
});

describe("additionalGuestNamed", () => {
  const extraId = additionalGuestId("g1", 0);
  const named = (name) => ({ type: "additionalGuestNamed", hostGuestId: "g1", index: 0, name });

  it("adds a named extra guest as attending", () => {
    const state = rsvpReducer(selectedParty(), named("Jo"));

    expect(state.additionalGuests).toEqual([
      { guestId: extraId, fullName: "Jo", isAdditionalGuest: true, hostGuestId: "g1" },
    ]);
    expect(state.rsvpStatus[extraId]).toBe("yes");
  });

  it("updates the same slot as the name is typed, instead of adding a new guest", () => {
    const state = apply(selectedParty(), named("J"), named("Jo"), named("Jo Extra"));

    expect(state.additionalGuests).toHaveLength(1);
    expect(state.additionalGuests[0].fullName).toBe("Jo Extra");
  });

  it("keeps a whitespace-only slot but does not mark it attending", () => {
    const state = apply(selectedParty(), named("Jo"), named("  "));

    expect(state.additionalGuests).toHaveLength(1);
    expect(state.rsvpStatus).not.toHaveProperty(extraId);
  });

  it("removes the extra guest and their answers when the name is cleared", () => {
    const state = apply(
      selectedParty(),
      named("Jo"),
      { type: "dietChanged", guestId: extraId, value: "vegan" },
      named(""),
    );

    expect(state.additionalGuests).toEqual([]);
    expect(state.rsvpStatus).not.toHaveProperty(extraId);
    expect(state.dietaryRequirements).not.toHaveProperty(extraId);
  });
});

describe("dietChanged", () => {
  it("sets one guest's diet without touching the others", () => {
    const state = apply(
      selectedParty(),
      { type: "dietChanged", guestId: "g1", value: "vegetarian" },
      { type: "dietChanged", guestId: "g2", value: "none" },
      { type: "dietChanged", guestId: "g1", value: "vegan" },
    );

    expect(state.dietaryRequirements).toEqual({ g1: "vegan", g2: "none" });
  });
});

describe("songAdded and songRemoved", () => {
  it("adds songs to the right list and removes by position", () => {
    const state = apply(
      selectedParty(),
      { type: "songAdded", list: "yes", song: { artist: "A", title: "First" } },
      { type: "songAdded", list: "no", song: { artist: "C", title: "Never" } },
      { type: "songRemoved", list: "yes", index: 0 },
    );

    expect(state.songRequests.yes).toEqual([]);
    expect(state.songRequests.no).toEqual([{ artist: "C", title: "Never" }]);
  });

  it("ignores a second song in a list (one per list), until the first is removed", () => {
    const full = apply(
      selectedParty(),
      { type: "songAdded", list: "yes", song: { artist: "A", title: "First" } },
      { type: "songAdded", list: "yes", song: { artist: "B", title: "Second" } },
    );
    expect(full.songRequests.yes).toEqual([{ artist: "A", title: "First" }]);

    const replaced = apply(
      full,
      { type: "songRemoved", list: "yes", index: 0 },
      { type: "songAdded", list: "yes", song: { artist: "B", title: "Second" } },
    );
    expect(replaced.songRequests.yes).toEqual([{ artist: "B", title: "Second" }]);
  });
});

describe("immutability", () => {
  // React decides whether to re-render by comparing state by reference. If the reducer changed
  // the old state in place, React could miss the update. That makes this rule worth a test.
  it("never changes the previous state", () => {
    const before = apply(
      selectedParty(),
      { type: "guestStatusSet", guestId: "g1", status: "yes" },
      { type: "dietChanged", guestId: "g1", value: "vegetarian" },
    );
    const snapshot = structuredClone(before);

    rsvpReducer(before, { type: "guestStatusSet", guestId: "g1", status: "no" });
    rsvpReducer(before, { type: "songAdded", list: "yes", song: { artist: "A", title: "B" } });

    expect(before).toEqual(snapshot);
  });
});

describe("unknown actions", () => {
  it("throws so a typo fails loudly", () => {
    expect(() => rsvpReducer(initialRsvpState, { type: "guestStatusSett" })).toThrow(
      "Unknown RSVP action",
    );
  });
});
