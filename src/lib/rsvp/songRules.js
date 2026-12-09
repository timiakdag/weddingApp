// Song request rules for the RSVP song page. Songs are optional, but a song that's started needs
// both an artist and a title, and each party gets one "play" and one "don't play" song.
//
// entry  { artist, title }: what's typed in one list's inputs (not yet added).
// list   [{ artist, title }]: the songs already in that list (songRequests.yes or .no).

export const MAX_ARTIST_LENGTH = 100;
export const MAX_TITLE_LENGTH = 150;
export const MAX_SONGS_PER_LIST = 1;

function filled(text) {
  return Boolean(text?.trim());
}

// The field still needed once the other has text: [] when both are empty (no song, which is fine)
// or both are filled; otherwise ["artist"] or ["title"]. Drives the red marks.
export function missingSongFields(entry) {
  const hasArtist = filled(entry.artist);
  const hasTitle = filled(entry.title);
  if (hasArtist === hasTitle) {
    return [];
  }
  return hasArtist ? ["title"] : ["artist"];
}

export function isSongListFull(list) {
  return list.length >= MAX_SONGS_PER_LIST;
}

// Add is allowed only with both fields filled and room left in the list.
export function canAddSong(entry, list) {
  return filled(entry.artist) && filled(entry.title) && !isSongListFull(list);
}

// entries  { yes: { artist, title }, no: { artist, title } }: both lists' inputs.
// True when anything is typed that hasn't been added with "Add Song", so leaving the page (Back
// or Submit) would lose it. Decides whether those buttons ask first.
export function hasTypedSong(entries) {
  return Object.values(entries).some(entry => filled(entry.artist) || filled(entry.title));
}
