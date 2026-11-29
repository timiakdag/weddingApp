// Unit tests for form validation: whether the guest can move on from an RSVP step.
// Fixture data only (see rsvpReducer.test.js for why).
import { describe, it, expect } from "vitest";
import { getStepErrors, getFormErrors } from "./rsvpFormValidation";
import { initialRsvpState } from "./rsvpReducer";

const members = [
  { guestId: "g1", fullName: "Alex Test" },
  { guestId: "g2", fullName: "Sam Test" },
];

function partyWith(rsvpStatus) {
  return { ...initialRsvpState, partyMembers: members, rsvpStatus };
}

describe("party step: every member answers Yes or No", () => {
  it("blocks when a member is unanswered, and names that member's row", () => {
    const errors = getStepErrors("party", partyWith({ g1: "yes", g2: null }));

    expect(errors).toHaveLength(1);
    expect(errors[0].guestIds).toEqual(["g2"]);
    expect(errors[0].message).toMatch(/Yes or No/);
  });

  it("lists every unanswered member, including on a first visit", () => {
    const errors = getStepErrors("party", partyWith({ g1: null, g2: null }));

    expect(errors[0].guestIds).toEqual(["g1", "g2"]);
  });

  it("passes when everyone has answered, whatever the answers", () => {
    expect(getStepErrors("party", partyWith({ g1: "yes", g2: "no" }))).toEqual([]);
    expect(getStepErrors("party", partyWith({ g1: "no", g2: "no" }))).toEqual([]);
  });

  it("does not require an answer for extra guests", () => {
    const rsvp = {
      ...partyWith({ g1: "yes", g2: "yes" }),
      additionalGuests: [{ guestId: "g1-guest-0", fullName: "Jo", isAdditionalGuest: true, hostGuestId: "g1" }],
    };

    expect(getStepErrors("party", rsvp)).toEqual([]);
  });
});

describe("steps with no requirements yet", () => {
  it("lets the diet and song steps continue", () => {
    const rsvp = partyWith({ g1: null, g2: null });

    expect(getStepErrors("diet", rsvp)).toEqual([]);
    expect(getStepErrors("songs", rsvp)).toEqual([]);
  });
});

describe("getFormErrors (used by Submit)", () => {
  it("collects errors from every step", () => {
    expect(getFormErrors(partyWith({ g1: "yes", g2: null }))).toHaveLength(1);
    expect(getFormErrors(partyWith({ g1: "yes", g2: "no" }))).toEqual([]);
  });
});

describe("unknown steps", () => {
  it("throws so a typo in a step name fails loudly", () => {
    expect(() => getStepErrors("dietz", partyWith({}))).toThrow("Unknown RSVP step");
  });
});
