// Form validation: decides whether the guest can move on from the current RSVP step.
// This is about the form UI only. What gets saved to Firestore is decided in rsvpSaveRules.js.
//
// Each step kind has a list of requirements. A requirement is a function (rsvp) => error | null:
//  error -> { message, guestIds }
//    message  - shown under the step
//    guestIds - rows the step should highlight (optional)
//
// Adding a required field: write a requirement function, add it to the step's list in
// STEP_REQUIREMENTS, and add a test in rsvpFormValidation.test.js. The step component decides how
// to display the error; nothing here knows about the UI.

// Every invited party member has answered Yes or No. Extra guests aren't checked: naming one is
// their answer.
function allMembersAnswered(rsvp) {
  const unanswered = rsvp.partyMembers
    .filter(member => !["yes", "no"].includes(rsvp.rsvpStatus[member.guestId]))
    .map(member => member.guestId);

  if (unanswered.length === 0) {
    return null;
  }
  return {
    message: "Please answer Yes or No for everyone in your party.",
    guestIds: unanswered,
  };
}

// Keys match stepKind in Rsvp.jsx: "party" (step 0), "diet" (one page per attendee), "songs".
const STEP_REQUIREMENTS = {
  party: [allMembersAnswered],
  diet: [],
  songs: [],
};

// Errors for one step. An empty array means the guest can continue.
export function getStepErrors(stepKind, rsvp) {
  const requirements = STEP_REQUIREMENTS[stepKind];
  if (!requirements) {
    throw new Error(`Unknown RSVP step: ${stepKind}`);
  }
  return requirements.map(requirement => requirement(rsvp)).filter(Boolean);
}

// Errors across every step. Submit uses this, so a skipped step can't slip through.
export function getFormErrors(rsvp) {
  return Object.keys(STEP_REQUIREMENTS).flatMap(stepKind => getStepErrors(stepKind, rsvp));
}
