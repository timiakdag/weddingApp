import { describe, it, expect } from "vitest";
import {
  buildGuestRows,
  buildSongRows,
  buildWorkbookSheets,
  cellText,
  MAX_CELL_LENGTH,
  latestResponseTime,
  countChangedSince,
  exportFileName,
} from "./responsesExport";

const smith = {
  id: "party-smith",
  updatedAt: new Date("2026-12-01T14:03:00Z"),
  selectedGuest: { guestId: "jane", fullName: "Jane Smith" },
  partyMembers: [
    { guestId: "jane", fullName: "Jane Smith" },
    { guestId: "tom", fullName: "Tom Smith" },
    { guestId: "jane-guest-1", fullName: "Sam Lee", isAdditionalGuest: true, hostGuestId: "jane" },
  ],
  rsvpStatus: { jane: "yes", tom: "no", "jane-guest-1": "yes" },
  dietaryRequirements: { jane: "Vegetarian" },
  songRequests: {
    yes: [{ artist: "ABBA", title: "Dancing Queen" }, { artist: "Queen", title: "" }],
    no: [{ artist: "Los del Río", title: "Macarena" }, { artist: " ", title: "" }],
  },
};

const adams = {
  id: "party-adams",
  updatedAt: new Date("2026-12-03T09:00:00Z"),
  selectedGuest: { guestId: "ann", fullName: "Ann Adams" },
  partyMembers: [{ guestId: "ann", fullName: "Ann Adams" }],
  rsvpStatus: { ann: null },
  dietaryRequirements: {},
  songRequests: { yes: [], no: [] },
};

describe("buildGuestRows", () => {
  it("makes one row per party member, parties in name order, members in party order", () => {
    expect(buildGuestRows([smith, adams])).toEqual([
      ["Ann Adams", "", "", "Ann Adams", adams.updatedAt],
      ["Jane Smith", "Yes", "Vegetarian", "Jane Smith", smith.updatedAt],
      ["Tom Smith", "No", "", "Jane Smith", smith.updatedAt],
      ["Sam Lee (extra guest)", "Yes", "", "Jane Smith", smith.updatedAt],
    ]);
  });

  it("copes with missing fields", () => {
    expect(buildGuestRows([{ id: "x" }])).toEqual([]);
    const noTime = { ...adams, updatedAt: null };
    expect(buildGuestRows([noTime])[0][4]).toBeNull();
  });
});

describe("buildSongRows", () => {
  it("lists each song with its party and list, keeping half-filled songs and skipping blank ones", () => {
    expect(buildSongRows([smith, adams])).toEqual([
      ["Jane Smith", "Play", "ABBA", "Dancing Queen"],
      ["Jane Smith", "Play", "Queen", ""],
      ["Jane Smith", "Don't play", "Los del Río", "Macarena"],
    ]);
  });

  it("is empty when nobody requested songs", () => {
    expect(buildSongRows([adams, { id: "x" }])).toEqual([]);
  });
});

describe("buildWorkbookSheets", () => {
  it("gives each sheet a name, and one width per header column", () => {
    const sheets = buildWorkbookSheets([smith]);
    expect(sheets.map(s => s.name)).toEqual(["Guests", "Songs"]);
    for (const sheet of sheets) {
      expect(sheet.widths).toHaveLength(sheet.header.length);
      for (const row of sheet.rows) {
        expect(row).toHaveLength(sheet.header.length);
      }
    }
  });
});

describe("cellText", () => {
  it("keeps normal text exactly, including line breaks and leading =", () => {
    expect(cellText("No nuts\nVegetarian")).toBe("No nuts\nVegetarian");
    expect(cellText("=1+1")).toBe("=1+1");
  });

  it("turns anything that isn't a string into an empty cell", () => {
    expect(cellText(undefined)).toBe("");
    expect(cellText(null)).toBe("");
    expect(cellText(42)).toBe("");
  });

  it("cuts text over Excel's cell limit, ending with …", () => {
    const long = "a".repeat(MAX_CELL_LENGTH + 10);
    const cut = cellText(long);
    expect(cut).toHaveLength(MAX_CELL_LENGTH);
    expect(cut.endsWith("…")).toBe(true);
    expect(cellText("a".repeat(MAX_CELL_LENGTH))).toHaveLength(MAX_CELL_LENGTH);
  });

  it("is applied to the diet and song cells", () => {
    const huge = "x".repeat(MAX_CELL_LENGTH + 1);
    const response = {
      ...smith,
      dietaryRequirements: { jane: huge },
      songRequests: { yes: [{ artist: huge, title: "T" }], no: [] },
    };
    expect(buildGuestRows([response])[0][2]).toHaveLength(MAX_CELL_LENGTH);
    expect(buildSongRows([response])[0][2]).toHaveLength(MAX_CELL_LENGTH);
  });
});

describe("latestResponseTime", () => {
  it("returns the newest updatedAt", () => {
    expect(latestResponseTime([smith, adams])).toEqual(adams.updatedAt);
  });

  it("returns null when no response has a time", () => {
    expect(latestResponseTime([])).toBeNull();
    expect(latestResponseTime([{ ...smith, updatedAt: null }])).toBeNull();
  });
});

describe("countChangedSince", () => {
  it("counts every response before the first download", () => {
    expect(countChangedSince([smith, adams], null)).toBe(2);
  });

  it("counts responses updated after the newest one in the last download", () => {
    expect(countChangedSince([smith, adams], smith.updatedAt)).toBe(1);
    expect(countChangedSince([smith, adams], adams.updatedAt)).toBe(0);
  });

  it("doesn't count a response with no time", () => {
    expect(countChangedSince([{ ...adams, updatedAt: null }], smith.updatedAt)).toBe(0);
  });
});

describe("exportFileName", () => {
  it("puts the local date and time in the name", () => {
    expect(exportFileName(new Date(2026, 11, 8, 10, 2))).toBe("wedding-responses-2026-12-08-1002.xlsx");
  });
});
