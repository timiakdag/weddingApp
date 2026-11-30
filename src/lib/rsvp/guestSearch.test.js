// Tests for the guest search. They began as characterization tests when the search moved out of
// RsvpPage, then were updated on 2026-12-01 for two deliberate changes: word-start matching in
// tier 1, and the "keep typing" result when there are more than MAX_RESULTS matches.
//
// Fixture guests only. Their search fields are built the same way csvFolder/csvUpload.py builds
// them (build_lookup_names / build_fuzzy_fields).
import { describe, it, expect } from "vitest";
import Fuse from "fuse.js";
import {
  normalize,
  tier1Search,
  tier2Search,
  createGuestSearch,
  getPartyMembers,
  FUSE_OPTIONS,
  MIN_QUERY_LENGTH,
  MAX_RESULTS,
} from "./guestSearch";

function guest(guestId, fullName, partyIdentifier) {
  const clean = normalize(fullName);
  const parts = clean.split(" ").filter(Boolean);
  const firstLast = parts.length >= 2 ? `${parts[0]} ${parts[parts.length - 1]}` : null;

  return {
    guestId,
    fullName,
    partyIdentifier,
    lookupNames: [...new Set([clean, ...parts, ...(firstLast ? [firstLast] : [])])].sort(),
    searchText: firstLast ? `${clean} ${firstLast}` : clean,
  };
}

const alex = guest("g1", "Alex Test", "party-1");
const sam = guest("g2", "Sam Test", "party-1");
const sally = guest("g3", "Sally Rivers", "party-2");
const natalie = guest("g4", "Natalie Brook", "party-2");
const jordan = guest("g5", "Jordan Lee Park", "party-3");
const guests = [alex, sam, sally, natalie, jordan];

const search = createGuestSearch(guests);
const names = (results) => results.map(g => g.fullName);

describe("normalize", () => {
  it("lowercases, drops anything that isn't a letter or space, and trims", () => {
    expect(normalize("  Alex TEST ")).toBe("alex test");
    expect(normalize("O'Brien, Jr. 3rd")).toBe("obrien jr rd");
  });
});

describe("tier 1: words matching the start of lookupNames", () => {
  it("finds a guest by full name, first name or last name", () => {
    expect(names(tier1Search(guests, "Alex Test"))).toEqual(["Alex Test"]);
    expect(names(tier1Search(guests, "alex"))).toEqual(["Alex Test"]);
    expect(names(tier1Search(guests, "rivers"))).toEqual(["Sally Rivers"]);
  });

  it("finds a guest from the start of their last or middle name", () => {
    expect(names(tier1Search(guests, "riv"))).toEqual(["Sally Rivers"]);
    expect(names(tier1Search(guests, "lee"))).toEqual(["Jordan Lee Park"]);
  });

  it("returns everyone sharing a name", () => {
    expect(names(tier1Search(guests, "test"))).toEqual(["Alex Test", "Sam Test"]);
  });

  it("accepts words in any order, partial words, and first + last without the middle name", () => {
    expect(names(tier1Search(guests, "test alex"))).toEqual(["Alex Test"]);
    expect(names(tier1Search(guests, "ale"))).toEqual(["Alex Test"]);
    expect(names(tier1Search(guests, "jordan park"))).toEqual(["Jordan Lee Park"]);
  });

  // Changed 2026-12-01: this used to match "Sally" and "Natalie" too, because "al" is inside them.
  it("matches only at the start of a name part, not in the middle", () => {
    expect(names(tier1Search(guests, "al"))).toEqual(["Alex Test"]);
    expect(tier1Search(guests, "ivers")).toEqual([]);
  });

  it("finds nobody when a word doesn't match", () => {
    expect(tier1Search(guests, "alex rivers")).toEqual([]);
    expect(tier1Search(guests, "!!!")).toEqual([]);
  });
});

describe("tier 2: fuzzy fallback", () => {
  const fuse = new Fuse(guests, FUSE_OPTIONS);

  it("finds a guest despite a typo", () => {
    expect(names(tier2Search(fuse, "Natlie Brok"))).toContain("Natalie Brook");
  });

  it("finds nobody for an unrelated query", () => {
    expect(tier2Search(fuse, "zzzzqq")).toEqual([]);
  });
});

describe("createGuestSearch: the search RsvpPage uses", () => {
  it(`returns "tooShort" for queries under ${MIN_QUERY_LENGTH} characters after trimming`, () => {
    for (const query of ["", "a", "  a  "]) {
      expect(search(query)).toEqual({ status: "tooShort", guests: [] });
    }
  });

  it("uses tier 1 when it finds anyone, without adding fuzzy matches", () => {
    const result = search("sam");
    expect(result.status).toBe("found");
    expect(names(result.guests)).toEqual(["Sam Test"]);
  });

  it("falls back to fuzzy only when tier 1 finds nobody", () => {
    expect(tier1Search(guests, "Natlie Brok")).toEqual([]);
    expect(names(search("Natlie Brok").guests)).toContain("Natalie Brook");
  });

  it("trims the query before searching", () => {
    expect(names(search("  alex  ").guests)).toEqual(["Alex Test"]);
  });

  it('returns "noMatch" when nobody matches', () => {
    expect(search("zzzzqq")).toEqual({ status: "noMatch", guests: [] });
  });
});

describe(`"keep typing" above ${MAX_RESULTS} matches`, () => {
  // Seven guests sharing a surname, so "smith" matches more than MAX_RESULTS.
  const firstNames = ["Ann", "Ben", "Cara", "Dan", "Eve", "Finn", "Gail"];
  const smiths = firstNames.map((first, i) => guest(`s${i}`, `${first} Smith`, `smith-${i}`));
  const searchSmiths = createGuestSearch(smiths);

  it("withholds every name, so a short query can't list the guest list", () => {
    expect(searchSmiths("smith")).toEqual({ status: "tooMany", guests: [] });
  });

  it("lists the guests again once the name is specific enough", () => {
    const result = searchSmiths("ann smith");
    expect(result.status).toBe("found");
    expect(names(result.guests)).toEqual(["Ann Smith"]);
  });

  it(`still lists exactly ${MAX_RESULTS} matches`, () => {
    const result = createGuestSearch(smiths.slice(0, MAX_RESULTS))("smith");
    expect(result.status).toBe("found");
    expect(result.guests).toHaveLength(MAX_RESULTS);
  });
});

describe("getPartyMembers", () => {
  it("returns everyone in the party and nobody else", () => {
    expect(names(getPartyMembers(guests, "party-2"))).toEqual(["Sally Rivers", "Natalie Brook"]);
    expect(getPartyMembers(guests, "no-such-party")).toEqual([]);
  });
});
