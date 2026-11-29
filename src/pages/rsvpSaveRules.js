// Save rules: decide which parts of the RSVP response are written to responses/{partyIdentifier}.
//
// The form state keeps whatever the guest typed, even for a guest who later answers "no", so that
// changing No back to Yes brings their answers back. These rules run once, in handleSubmit,
// just before the save, so every path the data took (clicks, a restored older response, anything
// added later) passes through the same check before it reaches Firestore.
//
// Two scopes of answer:
//  - Per guest (keyed by guestId): kept only for guests who are attending.
//  - Per party: kept only if anyone in the party is attending.
//
// Adding a new RSVP answer: add its field name to the matching list below, then add a test in
// rsvpSaveRules.test.js.

// Answers stored as { [guestId]: value }.
export const GUEST_ANSWER_FIELDS = ["dietaryRequirements"];

// Answers that belong to the whole party, with the empty value saved when nobody attends.
export const PARTY_ANSWER_FIELDS = {
  songRequests: { yes: [], no: [] },
};

export function isAttending(rsvpStatus, guestId) {
  return rsvpStatus[guestId] === "yes";
}

export function anyoneAttending(rsvpStatus) {
  return Object.keys(rsvpStatus).some(guestId => isAttending(rsvpStatus, guestId));
}

// Returns a copy of the RSVP state with the save rules applied. The state passed in isn't changed.
export function applyAttendanceRules(rsvp) {
  const result = { ...rsvp };

  for (const field of GUEST_ANSWER_FIELDS) {
    result[field] = Object.fromEntries(
      Object.entries(rsvp[field] || {}).filter(([guestId]) => isAttending(rsvp.rsvpStatus, guestId)),
    );
  }

  if (!anyoneAttending(rsvp.rsvpStatus)) {
    // structuredClone so the saved value never shares arrays with the constants above.
    Object.assign(result, structuredClone(PARTY_ANSWER_FIELDS));
  }

  return result;
}
