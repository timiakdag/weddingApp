import { useState } from "react";
import {
  MAX_ARTIST_LENGTH,
  MAX_TITLE_LENGTH,
  canAddSong,
  isSongListFull,
  missingSongFields,
} from "../../lib/rsvp/songRules";

// The last RSVP step: one song the party wants to hear and one they don't. Both are optional.
// Props (grouped): songRequests { yes: [{ artist, title }], no: [...] }, dispatch,
//   songEntries / setSongEntries: what's typed in each list's inputs before Add
//   ({ yes: { artist, title }, no: { artist, title } }). Owned by Rsvp.jsx, so Back and Submit can
//   warn about text that was never added.
// Local state: addTried { yes, no }: Add Song was pressed on that list with a field missing. The
//   red marks show only then, and clear once the field is filled or both fields are emptied.
// The rules (both fields needed to add, one song per list, the limits) are in songRules.js.
const EMPTY_ENTRY = { artist: "", title: "" };

const LISTS = [
  { list: "yes", heading: "Song You Want To Hear" },
  { list: "no", heading: "Song you DON'T Want To Hear" },
];

function SongPage({ props }) {
  const { songRequests, dispatch, songEntries, setSongEntries } = props;
  const [addTried, setAddTried] = useState({ yes: false, no: false });

  function setField(list, field, value) {
    const entry = { ...songEntries[list], [field]: value };
    setSongEntries(prev => ({ ...prev, [list]: entry }));
    // Both fields emptied: no song is being entered, so drop the error until the next Add.
    if (!entry.artist.trim() && !entry.title.trim()) {
      setAddTried(prev => ({ ...prev, [list]: false }));
    }
  }

  // A complete song is added. A half-filled one adds nothing and shows which field is missing.
  function addSong(list) {
    const entry = songEntries[list];
    if (canAddSong(entry, songRequests[list])) {
      dispatch({
        type: "songAdded",
        list,
        song: { artist: entry.artist.trim(), title: entry.title.trim() },
      });
      setSongEntries(prev => ({ ...prev, [list]: EMPTY_ENTRY }));
      setAddTried(prev => ({ ...prev, [list]: false }));
    } else if (missingSongFields(entry).length > 0) {
      setAddTried(prev => ({ ...prev, [list]: true }));
    }
  }

  return (
    <div className="flex flex-col gap-8">
      {LISTS.map(({ list, heading }) => (
        <SongEntryBox
          key={list}
          props={{
            heading,
            entry: songEntries[list],
            missing: addTried[list] ? missingSongFields(songEntries[list]) : [],
            isFull: isSongListFull(songRequests[list]),
            onArtistChange: value => setField(list, "artist", value),
            onTitleChange: value => setField(list, "title", value),
            addSong: () => addSong(list),
            remSong: index => dispatch({ type: "songRemoved", list, index }),
            songReq: songRequests[list],
          }}
        />
      ))}
    </div>
  );
}

const INPUT = "border p-2 text-black disabled:bg-gray-200 disabled:cursor-not-allowed";
const INPUT_OK = "border-black";
// The same red as the required Yes/No marks in ChoiceListBinary.
const INPUT_MISSING = "border-2 border-red-600 placeholder:text-red-600";

// One list's inputs, Add button and current songs. A missing field's message sits right under it.
// Props (grouped): heading, entry { artist, title }, missing (["artist"] | ["title"] | [], only
//   after a blocked Add),
//   isFull, onArtistChange, onTitleChange, addSong, remSong(index), songReq.
function SongEntryBox({ props }) {
  const { heading, entry, missing, isFull } = props;
  const artistMissing = missing.includes("artist");
  const titleMissing = missing.includes("title");

  return (
    <div className="p-3 rounded-lg flex flex-col gap-3 shadow-sm">
      <h2 className="text-xl font-semibold">{heading}</h2>

      <input
        type="text"
        placeholder="Artist"
        aria-label={`${heading}: artist`}
        value={entry.artist}
        onChange={e => props.onArtistChange(e.target.value)}
        maxLength={MAX_ARTIST_LENGTH}
        disabled={isFull}
        aria-invalid={artistMissing || undefined}
        className={`${INPUT} ${artistMissing ? INPUT_MISSING : INPUT_OK}`}
      />
      {artistMissing && <p role="alert" className="-mt-2 text-white">Add the artist too.</p>}

      <input
        type="text"
        placeholder="Song Title"
        aria-label={`${heading}: song title`}
        value={entry.title}
        onChange={e => props.onTitleChange(e.target.value)}
        maxLength={MAX_TITLE_LENGTH}
        disabled={isFull}
        aria-invalid={titleMissing || undefined}
        className={`${INPUT} ${titleMissing ? INPUT_MISSING : INPUT_OK}`}
      />
      {titleMissing && <p role="alert" className="-mt-2 text-white">Add the song title too.</p>}

      <button
        type="button"
        onClick={props.addSong}
        disabled={isFull}
        className="border border-black px-3 py-2 bg-white text-black disabled:opacity-50 disabled:cursor-not-allowed"
      >
        Add Song
      </button>

      {isFull && <p className="text-white">Remove this song to choose a different one.</p>}

      <div className="flex flex-col gap-2">
        {props.songReq.map((song, index) => (
          <div
            key={index}
            className="flex items-center justify-between border rounded-md bg-white text-black overflow-hidden"
          >
            <span className="flex-1">{song.artist} — {song.title}</span>

            <div className="w-px self-stretch bg-gray-300" />

            <button
              type="button"
              onClick={() => props.remSong(index)}
              className="px-3 py-1 mr-2 rounded border border-black text-black hover:bg-red-50 transition"
            >
              Remove
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default SongPage;
