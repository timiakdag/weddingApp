import { describe, it, expect } from "vitest";
import { missingSongFields, isSongListFull, canAddSong, hasTypedSong, MAX_SONGS_PER_LIST } from "./songRules";

const song = { artist: "ABBA", title: "Dancing Queen" };

describe("missingSongFields", () => {
  it("asks for nothing when both fields are empty, since songs are optional", () => {
    expect(missingSongFields({ artist: "", title: "" })).toEqual([]);
    expect(missingSongFields({ artist: "  ", title: "" })).toEqual([]);
  });

  it("asks for nothing when both fields are filled", () => {
    expect(missingSongFields(song)).toEqual([]);
  });

  it("asks for the artist when only a title is typed", () => {
    expect(missingSongFields({ artist: "", title: "Dancing Queen" })).toEqual(["artist"]);
    expect(missingSongFields({ artist: "   ", title: "Dancing Queen" })).toEqual(["artist"]);
  });

  it("asks for the title when only an artist is typed", () => {
    expect(missingSongFields({ artist: "ABBA", title: "" })).toEqual(["title"]);
  });
});

describe("isSongListFull", () => {
  it("is full at the per-list maximum (one song per party)", () => {
    expect(MAX_SONGS_PER_LIST).toBe(1);
    expect(isSongListFull([])).toBe(false);
    expect(isSongListFull([song])).toBe(true);
  });

  it("stays full for older responses that saved more than the maximum", () => {
    expect(isSongListFull([song, song])).toBe(true);
  });
});

describe("canAddSong", () => {
  it("allows a complete song into an empty list", () => {
    expect(canAddSong(song, [])).toBe(true);
  });

  it("refuses a half-filled or empty entry", () => {
    expect(canAddSong({ artist: "", title: "Dancing Queen" }, [])).toBe(false);
    expect(canAddSong({ artist: "ABBA", title: " " }, [])).toBe(false);
    expect(canAddSong({ artist: "", title: "" }, [])).toBe(false);
  });

  it("refuses when the list already has its song", () => {
    expect(canAddSong(song, [song])).toBe(false);
  });
});

describe("hasTypedSong", () => {
  const empty = { artist: "", title: "" };

  it("is false when both lists' inputs are empty or only spaces", () => {
    expect(hasTypedSong({ yes: empty, no: empty })).toBe(false);
    expect(hasTypedSong({ yes: { artist: "  ", title: "" }, no: empty })).toBe(false);
  });

  it("is true when any field in either list has text", () => {
    expect(hasTypedSong({ yes: { artist: "ABBA", title: "" }, no: empty })).toBe(true);
    expect(hasTypedSong({ yes: empty, no: { artist: "", title: "Macarena" } })).toBe(true);
    expect(hasTypedSong({ yes: song, no: empty })).toBe(true);
  });
});
