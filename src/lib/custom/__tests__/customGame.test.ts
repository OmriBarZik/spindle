import { expect, it } from "vitest";
import { MESSAGES } from "@/i18n/messages";
import { SONGS } from "@/lib/catalog/songs";
import {
  addBuilderSongs,
  type BuilderSong,
  builderGame,
  lookedUp,
  parseImport,
  parseYear,
  songsMissingYear,
  typeYear,
} from "@/lib/custom/customImport";
import {
  CUSTOM_MAX_SONGS,
  type CustomGame,
  customPath,
  hasCustomGameParams,
  parseCustomGame,
} from "@/lib/custom/customLink";
import { customShareText } from "@/lib/custom/customShare";
import {
  customCurrent,
  customLine,
  customOpenEvent,
  customOrder,
  customRun,
  customView,
  ensureCustomRun,
  placeCustomSong,
  restartCustomRun,
  skipCustomSong,
} from "@/lib/custom/customState";
import { correctSlot, isSlotCorrect } from "@/lib/line/timeline";
import type { SaveData } from "@/lib/save/saveData";
import { emptySave } from "@/lib/save/storage";

const FALLBACK = { title: "A song on YouTube", artist: "YouTube" };

/** Six made-up videos, a year apart, plus one Spindle knows. */
const KNOWN = SONGS[0]!;
const GAME: CustomGame = {
  hearts: 2,
  songs: [
    { youtubeId: "aaaaaaaaaaa", year: 1970 },
    { youtubeId: "bbbbbbbbbbb", year: 1980 },
    { youtubeId: "ccccccccccc", year: 1990 },
    { youtubeId: "ddddddddddd", year: 2000 },
    { youtubeId: "eeeeeeeeeee", year: 2010 },
    { youtubeId: "fffffffffff", year: 2020 },
    { youtubeId: KNOWN.youtubeId, year: 1999 },
  ],
};

function started(): SaveData {
  return ensureCustomRun(emptySave(), GAME);
}

/** Place the game's next song right or wrong. */
function placeNext(d: SaveData, right: boolean, names?: { title: string; artist: string }) {
  const run = customRun(d, GAME)!;
  const song = customCurrent(GAME, run)!;
  const line = customLine(GAME, run, FALLBACK);
  const good = correctSlot(line, song.year);
  const bad = [0, line.length].find((s) => !isSlotCorrect(line, s, song.year))!;
  return placeCustomSong(d, GAME, right ? good : bad, names);
}

it("link: round-trips a game through its link", () => {
  const path = customPath(GAME);
  expect(path).toBe(`/custom?h=2&s=${GAME.songs.map((s) => `${s.youtubeId}${s.year}`).join("")}`);
  expect(parseCustomGame(path.slice(path.indexOf("?")))).toEqual(GAME);
});

it.for([
  { name: "no game", search: "" },
  { name: "missing hearts", search: "?s=aaaaaaaaaaa1970bbbbbbbbbbb1980ccccccccccc1990" },
  { name: "zero hearts", search: "?h=0&s=aaaaaaaaaaa1970bbbbbbbbbbb1980ccccccccccc1990" },
  { name: "ten hearts", search: "?h=10&s=aaaaaaaaaaa1970bbbbbbbbbbb1980ccccccccccc1990" },
  { name: "too few songs", search: "?h=3&s=aaaaaaaaaaa1970bbbbbbbbbbb1980" },
  { name: "a cut-off song", search: "?h=3&s=aaaaaaaaaaa1970bbbbbbbbbbb1980ccccccccccc199" },
  { name: "a year out of range", search: "?h=3&s=aaaaaaaaaaa1970bbbbbbbbbbb1980ccccccccccc1850" },
  { name: "a repeated song", search: "?h=3&s=aaaaaaaaaaa1970aaaaaaaaaaa1980ccccccccccc1990" },
  { name: "a bad character", search: "?h=3&s=aaaaaaaaa<>1970bbbbbbbbbbb1980ccccccccccc1990" },
  {
    name: "too many songs",
    search: `?h=3&s=${Array.from({ length: CUSTOM_MAX_SONGS + 1 }, (_, i) => `${String(i).padStart(11, "x")}1990`).join("")}`,
  },
])("link: refuses $name", ({ search }) => {
  expect(parseCustomGame(search)).toBeUndefined();
});

it("link: tells a broken game link from no link", () => {
  expect(hasCustomGameParams("?h=3&s=oops")).toBe(true);
  expect(hasCustomGameParams("")).toBe(false);
});

it("import: finds playlists, videos and Spotify links in pasted text", () => {
  const found = parseImport(
    [
      "https://www.youtube.com/playlist?list=PLabc_123-XYZ",
      "https://youtu.be/aaaaaaaaaaa?si=xyz",
      "https://www.youtube.com/watch?v=bbbbbbbbbbb&list=PLabc_123-XYZ",
      "https://youtube.com/shorts/ccccccccccc",
      "ddddddddddd",
      "https://youtu.be/aaaaaaaaaaa",
    ].join("\n"),
  );
  expect(found).toEqual({
    playlist: "PLabc_123-XYZ",
    videos: ["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc", "ddddddddddd"],
    spotify: false,
  });
  expect(parseImport("https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M").spotify).toBe(
    true,
  );
});

it("import: adds each video once, fills in known years and stops at the limit", () => {
  const first = addBuilderSongs([], ["aaaaaaaaaaa", KNOWN.youtubeId, "aaaaaaaaaaa"]);
  expect(first.list).toEqual([
    { youtubeId: "aaaaaaaaaaa", yearText: "", source: null, looking: true },
    { youtubeId: KNOWN.youtubeId, yearText: String(KNOWN.year), source: "catalog" },
  ]);
  expect(first.added).toHaveLength(2);
  expect(addBuilderSongs(first.list, [KNOWN.youtubeId]).added).toEqual([]);

  const many = Array.from({ length: CUSTOM_MAX_SONGS + 5 }, (_, i) => String(i).padStart(11, "v"));
  const full = addBuilderSongs(first.list, many);
  expect(full.list).toHaveLength(CUSTOM_MAX_SONGS);
  expect(full.capped).toBe(true);
});

it("import: makes a game once three songs have a year, leaving out the rest", () => {
  const song = (youtubeId: string, yearText: string): BuilderSong => ({
    youtubeId,
    yearText,
    source: yearText ? "typed" : null,
  });
  const list = [
    song("aaaaaaaaaaa", "1970"),
    song("bbbbbbbbbbb", "19"),
    song("ccccccccccc", "1990"),
  ];
  expect(builderGame(list, 3)).toBeUndefined();
  expect(songsMissingYear(list)).toBe(1);
  const ready = [...list, song("ddddddddddd", "2000")];
  expect(builderGame(ready, 3)?.songs.map((s) => s.youtubeId)).toEqual([
    "aaaaaaaaaaa",
    "ccccccccccc",
    "ddddddddddd",
  ]);
  expect(builderGame(ready, 0)).toBeUndefined();
  expect(parseYear("1984")).toBe(1984);
  expect(parseYear("84")).toBeNull();
  expect(parseYear("")).toBeNull();
});

it("import: a year found online fills only an empty box, and typing makes it the player's", () => {
  const { list } = addBuilderSongs([], ["aaaaaaaaaaa", "bbbbbbbbbbb"]);
  const name = { title: "Artist - Song", channel: "Artist" };
  const typed = typeYear(list, "bbbbbbbbbbb", "1999");
  expect(typed[1]).toMatchObject({ yearText: "1999", source: "typed" });
  let after = lookedUp(typed, "aaaaaaaaaaa", { name });
  expect(after[0]).toMatchObject({ name, looking: true, yearText: "" });
  after = lookedUp(after, "aaaaaaaaaaa", { year: 1984, done: true });
  expect(after[0]).toMatchObject({ yearText: "1984", source: "found", looking: false });
  // The player typed first: the lookup leaves their year alone.
  expect(lookedUp(after, "bbbbbbbbbbb", { year: 1970, done: true })[1]).toMatchObject({
    yearText: "1999",
    source: "typed",
  });
  expect(typeYear(after, "aaaaaaaaaaa", "")[0]).toMatchObject({ yearText: "", source: null });
});

it("state: everyone gets the same order, and one song's year starts the line", () => {
  const { anchorYear, songs } = customOrder(GAME);
  expect(songs).toHaveLength(GAME.songs.length - 1);
  expect(customOrder(GAME)).toEqual({ anchorYear, songs });
  const left = GAME.songs.find((s) => !songs.includes(s))!;
  expect(left.year).toBe(anchorYear);
});

it("state: starts once, and a reload keeps the progress", () => {
  const d = started();
  expect(customRun(d, GAME)?.placements).toEqual([]);
  expect(ensureCustomRun(d, GAME)).toBe(d);
  const placed = placeNext(d, true);
  expect(ensureCustomRun(placed, GAME)).toBe(placed);
  // Another game replaces it.
  const other = { ...GAME, hearts: 3 };
  expect(customRun(ensureCustomRun(placed, other), other)?.placements).toEqual([]);
});

it("state: ends when the hearts run out, and play again starts over", () => {
  let d = placeNext(started(), true);
  d = placeNext(d, false);
  expect(customView(GAME, customRun(d, GAME)!, FALLBACK)).toMatchObject({
    done: false,
    hits: 1,
    hearts: 1,
  });
  d = placeNext(d, false);
  const view = customView(GAME, customRun(d, GAME)!, FALLBACK);
  expect(view).toMatchObject({ done: true, hits: 1, hearts: 0, current: undefined });
  expect(placeCustomSong(d, GAME, 0)).toBe(d);
  expect(customOpenEvent(d, GAME)).toEqual({ mode: "custom", status: "done" });
  expect(customRun(restartCustomRun(d, GAME), GAME)?.placements).toEqual([]);
});

it("state: ends when every song is placed", () => {
  let d = started();
  for (let i = 0; i < GAME.songs.length - 1; i++) {
    d = placeNext(d, true);
  }
  const view = customView(GAME, customRun(d, GAME)!, FALLBACK);
  expect(view).toMatchObject({ done: true, hits: GAME.songs.length - 1, hearts: GAME.hearts });
  expect(view.line).toHaveLength(GAME.songs.length);
});

it("state: names songs from the catalog, from YouTube, or with the fallback", () => {
  let d = started();
  const names = { title: "Some Video (Official Audio)", artist: "Some Channel" };
  for (let i = 0; i < GAME.songs.length - 1; i++) {
    d = placeNext(d, true, names);
  }
  const run = customRun(d, GAME)!;
  const cards = customLine(GAME, run, FALLBACK).flatMap((c) => (c.kind === "song" ? [c.song] : []));
  const [known, others] = [
    cards.filter((s) => s.youtubeId === KNOWN.youtubeId),
    cards.filter((s) => s.youtubeId !== KNOWN.youtubeId),
  ];
  // A known song keeps Spindle's names but takes the game's year.
  expect(known.every((s) => s.title === KNOWN.title && s.year === 1999)).toBe(true);
  expect(others.every((s) => s.title === names.title && s.artist === names.artist)).toBe(true);

  const once = customRun(placeNext(started(), true), GAME)!;
  const line = customLine(GAME, once, FALLBACK).flatMap((c) => (c.kind === "song" ? [c.song] : []));
  expect(line.every((s) => s.youtubeId === KNOWN.youtubeId || s.title === FALLBACK.title)).toBe(
    true,
  );
});

it("state: skipping a song that won't play costs no heart", () => {
  const d = started();
  const first = customCurrent(GAME, customRun(d, GAME)!)!;
  const skipped = skipCustomSong(d, GAME);
  const view = customView(GAME, customRun(skipped, GAME)!, FALLBACK);
  expect(view.hearts).toBe(GAME.hearts);
  expect(view.current?.youtubeId).not.toBe(first.youtubeId);
});

it("share: the score, one square per song, a dare and the game's link", () => {
  let d = placeNext(started(), true);
  d = placeNext(d, false);
  const run = customRun(d, GAME)!;
  expect(customShareText(MESSAGES.en, { game: GAME, run, total: 6 }, "https://x.test")).toBe(
    [
      "Spindle custom game · 1/6 🎵",
      "🟩🟥",
      "Same songs. Can you beat me? 🎯",
      `https://x.test${customPath(GAME)}`,
    ].join("\n"),
  );
});
