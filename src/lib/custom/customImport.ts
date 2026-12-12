import { getSong } from "@/lib/catalog/songs";
import {
  CUSTOM_MAX_SONGS,
  CUSTOM_MIN_SONGS,
  type CustomGame,
  isCustomHearts,
  isCustomYear,
  isVideoId,
} from "./customLink";

/** What the builder found in the text the player pasted. */
export type ImportRequest = {
  /** A YouTube playlist's ID (`list=`), whose videos are read through the player. */
  playlist: string | null;
  /** Videos linked one by one (or written as bare IDs). */
  videos: string[];
  /** A Spotify link, which can't be read without signing in to Spotify. */
  spotify: boolean;
};

const PLAYLIST = /[?&]list=([\w-]+)/;
const VIDEO_IN_URL = /(?:[?&]v=|youtu\.be\/|\/shorts\/|\/embed\/|\/live\/)([\w-]{11})(?![\w-])/g;
const SPOTIFY = /open\.spotify\.com|spotify:/i;

/** Finds a playlist, videos and Spotify links in pasted text (links, IDs, one per line or not). */
export function parseImport(text: string): ImportRequest {
  const videos = [...text.matchAll(VIDEO_IN_URL)].flatMap((m) => (m[1] ? [m[1]] : []));
  const bare = text.split(/\s+/).filter(isVideoId);
  return {
    playlist: PLAYLIST.exec(text)?.[1] ?? null,
    videos: [...new Set([...videos, ...bare])],
    spotify: SPOTIFY.test(text),
  };
}

/**
 * Where a song's year came from: Spindle's catalog, a MusicBrainz lookup (a suggestion to
 * check), or the person making the game. Null while it has none.
 */
type YearSource = "catalog" | "found" | "typed" | null;

/** A song in the builder: the text in its year box, where that came from, and its video's name. */
export type BuilderSong = {
  youtubeId: string;
  yearText: string;
  source: YearSource;
  /** What YouTube calls the video, once it said. */
  name?: { title: string; channel: string };
  /** Whether the year lookup for it is still running. */
  looking?: boolean;
};

/**
 * Adds videos to the builder's list: each once, up to the most a game can hold. A song
 * Spindle knows comes with its year already filled in; the others wait for their lookup.
 * `capped` says some didn't fit.
 */
export function addBuilderSongs(
  list: readonly BuilderSong[],
  ids: readonly string[],
): { list: BuilderSong[]; added: BuilderSong[]; capped: boolean } {
  const have = new Set(list.map((s) => s.youtubeId));
  const fresh = [...new Set(ids)].filter((id) => !have.has(id));
  const room = Math.max(0, CUSTOM_MAX_SONGS - list.length);
  const added = fresh.slice(0, room).map((youtubeId): BuilderSong => {
    const year = getSong(youtubeId)?.year;
    return year
      ? { youtubeId, yearText: String(year), source: "catalog" }
      : { youtubeId, yearText: "", source: null, looking: true };
  });
  return { list: [...list, ...added], added, capped: fresh.length > room };
}

/** The person typed into a song's year box: from now on its year is theirs. */
export function typeYear(list: readonly BuilderSong[], youtubeId: string, text: string) {
  return list.map((s) =>
    s.youtubeId === youtubeId
      ? { ...s, yearText: text, source: text ? ("typed" as const) : null }
      : s,
  );
}

/**
 * What a lookup found for a song: its video's name, and a year unless the box already has one
 * (the person may have typed while it ran). `done` ends the lookup for that song.
 */
export type LookupResult = { name?: BuilderSong["name"]; year?: number; done?: boolean };

export function lookedUp(
  list: readonly BuilderSong[],
  youtubeId: string,
  found: LookupResult,
): BuilderSong[] {
  return list.map((s) => {
    if (s.youtubeId !== youtubeId) {
      return s;
    }
    const fill = found.year !== undefined && s.yearText === "";
    return {
      ...s,
      ...(found.name ? { name: found.name } : {}),
      ...(fill ? { yearText: String(found.year), source: "found" as const } : {}),
      looking: !found.done,
    };
  });
}

/** The year in a song's box: a whole year in range, else null. */
export function parseYear(value: string): number | null {
  const year = Number(value);
  return value.trim() !== "" && isCustomYear(year) ? year : null;
}

/** The songs that can go in the game: the ones with a year. */
function readySongs(list: readonly BuilderSong[]) {
  return list.flatMap((s) => {
    const year = parseYear(s.yearText);
    return year === null ? [] : [{ youtubeId: s.youtubeId, year }];
  });
}

/** How many songs still need a year. */
export function songsMissingYear(list: readonly BuilderSong[]): number {
  return list.filter((s) => parseYear(s.yearText) === null).length;
}

/** The game the builder makes, or undefined until it has enough songs with a year. */
export function builderGame(list: readonly BuilderSong[], hearts: number): CustomGame | undefined {
  const songs = readySongs(list);
  return songs.length >= CUSTOM_MIN_SONGS && isCustomHearts(hearts) ? { hearts, songs } : undefined;
}
