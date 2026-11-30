// Guest name search for the RSVP lookup (step 0). Plain functions with no React, so they can be
// unit tested here and reused later by the Cloud Function search.
//
// Searches invitations docs. Fields used:
//  lookupNames     -> normalized name variants, e.g. ["alex", "alex test", "test"] (tier 1)
//  searchText      -> a string for Fuse.js fuzzy matching (tier 2)
//  fullName        -> also searched by Fuse.js
//  partyIdentifier -> shared by everyone in a party (getPartyMembers)
// lookupNames and searchText are built by the import script (csvFolder/csvUpload.py), whose
// normalize_text matches normalize() below.
//
// Two tiers:
//  1. Exact: every word of the query matches the start of a word in the guest's lookupNames
//     ("al" finds "Alex", not "Sally").
//  2. Fuzzy: only if tier 1 finds nobody, Fuse.js tolerates typos.
// More than MAX_RESULTS matches returns no names at all, only status "tooMany", so the guest is
// asked to keep typing. That also stops someone from listing the guest list by typing short
// queries, which matters once this runs server-side.
// Debouncing (waiting for the guest to stop typing) is UI timing, so it stays in RsvpPage.
import Fuse from "fuse.js";

// Queries shorter than this (after trimming) return no results.
export const MIN_QUERY_LENGTH = 2;

// More matches than this and the search asks for a more specific name instead of listing them.
export const MAX_RESULTS = 5;

// What search(input) returns:
//  { status: "tooShort", guests: [] }  query under MIN_QUERY_LENGTH
//  { status: "noMatch",  guests: [] }  nobody matched
//  { status: "tooMany",  guests: [] }  over MAX_RESULTS matched; names deliberately withheld
//  { status: "found",    guests }      1..MAX_RESULTS matches
export const EMPTY_SEARCH = { status: "tooShort", guests: [] };

export const FUSE_OPTIONS = {
  keys: ["searchText", "lookupNames", "fullName"],
  threshold: 0.35,
  ignoreLocation: true,
};

// Lowercase, keep only letters and spaces, trim.
export function normalize(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z\s]/g, "")
    .trim();
}

// Tier 1: guests where every word of the query is the start of one of their lookupNames.
// This relies on the import script storing every name part as its own entry ("sally", "rivers")
// as well as the full name ("sally rivers"), so last and middle names are found too.
export function tier1Search(guests, input) {
  const query = normalize(input);
  if (!query) return [];

  const tokens = query.split(" ").filter(Boolean);
  return guests.filter(guest =>
    tokens.every(token => guest.lookupNames?.some(name => name.startsWith(token))),
  );
}

// Tier 2: fuzzy matches from a Fuse index built over the guest list.
export function tier2Search(fuse, input) {
  return fuse.search(input).map(result => result.item);
}

// Builds the Fuse index once for this guest list and returns search(input) -> { status, guests }
// (see EMPTY_SEARCH above). The returned function remembers its index (a closure), so each
// keystroke doesn't rebuild it.
export function createGuestSearch(guests) {
  const fuse = new Fuse(guests, FUSE_OPTIONS);

  return function search(input) {
    const query = input.trim();
    if (query.length < MIN_QUERY_LENGTH) return EMPTY_SEARCH;

    const exact = tier1Search(guests, query);
    const matches = exact.length > 0 ? exact : tier2Search(fuse, query);

    if (matches.length === 0) return { status: "noMatch", guests: [] };
    if (matches.length > MAX_RESULTS) return { status: "tooMany", guests: [] };
    return { status: "found", guests: matches };
  };
}

// Everyone sharing the guest's party, in guest-list order.
export function getPartyMembers(guests, partyIdentifier) {
  return guests.filter(guest => guest.partyIdentifier === partyIdentifier);
}
