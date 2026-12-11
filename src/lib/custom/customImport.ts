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

/** A song in the builder. Its year is null until the player types one. */
export type BuilderSong = { youtubeId: string; year: number | null };

/**
 * Adds videos to the builder's list: each once, up to the most a game can hold. A song
 * Spindle knows comes with its year already filled in. `capped` says some didn't fit.
 */
export function addBuilderSongs(
  list: readonly BuilderSong[],
  ids: readonly string[],
): { list: BuilderSong[]; added: number; capped: boolean } {
  const have = new Set(list.map((s) => s.youtubeId));
  const fresh = [...new Set(ids)].filter((id) => !have.has(id));
  const room = Math.max(0, CUSTOM_MAX_SONGS - list.length);
  const added = fresh
    .slice(0, room)
    .map((youtubeId) => ({ youtubeId, year: getSong(youtubeId)?.year ?? null }));
  return { list: [...list, ...added], added: added.length, capped: fresh.length > room };
}

/** The year typed into a song's box: a whole year in range, else null. */
export function parseYear(value: string): number | null {
  const year = Number(value);
  return value.trim() !== "" && isCustomYear(year) ? year : null;
}

/** The songs that can go in the game: the ones with a year. */
function readySongs(list: readonly BuilderSong[]) {
  return list.flatMap((s) => (s.year === null ? [] : [{ youtubeId: s.youtubeId, year: s.year }]));
}

/** How many songs still need a year. */
export function songsMissingYear(list: readonly BuilderSong[]): number {
  return list.filter((s) => s.year === null).length;
}

/** The game the builder makes, or undefined until it has enough songs with a year. */
export function builderGame(list: readonly BuilderSong[], hearts: number): CustomGame | undefined {
  const songs = readySongs(list);
  return songs.length >= CUSTOM_MIN_SONGS && isCustomHearts(hearts) ? { hearts, songs } : undefined;
}
