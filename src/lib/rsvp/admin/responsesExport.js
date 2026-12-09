// Rules for the admin's responses download: what goes in each tab of the Excel file, and what has
// changed since the last download. Plain functions with no Firebase or React, so they're unit
// tested. Used only by the /admin "Guest responses" tab.
//
// responses  [{ id, updatedAt: Date | null, selectedGuest, partyMembers, rsvpStatus,
//               dietaryRequirements, songRequests }], one per party, as loadAllResponses()
//            returns them (the Firestore shape is in Claude/firestore-schema.md).
//
// A sheet is { name, header: [string], widths: [number], rows: [[value]] }, where a value is a
// string, a Date or null. writeWorkbook.js turns sheets into the .xlsx file.

const RSVP_LABELS = { yes: "Yes", no: "No" };

// Excel's limit for one cell. Longer text makes Excel "repair" the file. The RSVP form will limit
// its inputs; this is the safety net for anything written to Firestore some other way.
export const MAX_CELL_LENGTH = 32767;

// Guest-typed text for a cell: anything that isn't a string becomes "", and text over Excel's limit
// is cut, ending with "…". (The library writes every string as a text cell, never a formula, and
// escapes or drops characters that would break the file.)
export function cellText(value) {
  if (typeof value !== "string") {
    return "";
  }
  return value.length > MAX_CELL_LENGTH ? `${value.slice(0, MAX_CELL_LENGTH - 1)}…` : value;
}

function partyName(response) {
  return cellText(response.selectedGuest?.fullName);
}

// Parties in alphabetical order of the guest who answered, so the file reads the same each time.
function sortedByParty(responses) {
  return [...responses].sort((a, b) => partyName(a).localeCompare(partyName(b)));
}

// One row per party member, in the party's own order: Guest, RSVP, Dietary requirements, Party,
// Response updated. Named extra guests are marked after their name.
export function buildGuestRows(responses) {
  return sortedByParty(responses).flatMap(response =>
    (response.partyMembers ?? []).map(member => [
      member.isAdditionalGuest ? `${cellText(member.fullName)} (extra guest)` : cellText(member.fullName),
      RSVP_LABELS[response.rsvpStatus?.[member.guestId]] ?? "",
      cellText(response.dietaryRequirements?.[member.guestId]),
      partyName(response),
      response.updatedAt ?? null,
    ])
  );
}

// One row per song: Party, List ("Play" or "Don't play"), Artist, Title. Only entries with neither
// an artist nor a title are skipped; a half-filled song is kept, so nothing a guest typed is lost.
export function buildSongRows(responses) {
  const lists = [["yes", "Play"], ["no", "Don't play"]];
  return sortedByParty(responses).flatMap(response =>
    lists.flatMap(([list, label]) =>
      (response.songRequests?.[list] ?? [])
        .filter(song => song.artist?.trim() || song.title?.trim())
        .map(song => [partyName(response), label, cellText(song.artist), cellText(song.title)])
    )
  );
}

export function buildWorkbookSheets(responses) {
  return [
    {
      name: "Guests",
      header: ["Guest", "RSVP", "Dietary requirements", "Party", "Response updated"],
      widths: [30, 8, 45, 30, 18],
      rows: buildGuestRows(responses),
    },
    {
      name: "Songs",
      header: ["Party", "List", "Artist", "Title"],
      widths: [30, 12, 30, 40],
      rows: buildSongRows(responses),
    },
  ];
}

// The newest updatedAt among the responses, or null if none has one. Saved with each download as
// the point to compare later responses against.
export function latestResponseTime(responses) {
  const times = responses.map(r => r.updatedAt).filter(Boolean);
  return times.length > 0 ? new Date(Math.max(...times)) : null;
}

// How many responses (parties) are new or were resubmitted since the last download: those updated
// after the newest response that was in it. Before any download, every response counts.
// Both times come from Firestore's server clock, so the admin's own clock doesn't matter.
export function countChangedSince(responses, latestDownloadedAt) {
  if (!latestDownloadedAt) {
    return responses.length;
  }
  return responses.filter(r => r.updatedAt && r.updatedAt > latestDownloadedAt).length;
}

// wedding-responses-2026-12-08-1002.xlsx, in the admin's local time.
export function exportFileName(date) {
  const pad = n => String(n).padStart(2, "0");
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `wedding-responses-${day}-${pad(date.getHours())}${pad(date.getMinutes())}.xlsx`;
}
