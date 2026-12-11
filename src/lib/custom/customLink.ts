/**
 * A custom game is a player-made Marathon: their own songs (YouTube videos, each with its
 * release year) and their own number of hearts. There's no backend, so the game lives
 * entirely in its link: `/custom?h=3&s=<songs>`, where every song is its 11-character
 * video ID followed by its 4-digit year. Only video IDs and numbers travel in the link,
 * never text, so nothing from the address is ever shown on the page.
 */

/** A song in a custom game: the video to play and the year it belongs to. */
export type CustomSong = { youtubeId: string; year: number };

export type CustomGame = { hearts: number; songs: CustomSong[] };

/** A game needs a starting year plus at least two songs to place. */
export const CUSTOM_MIN_SONGS = 3;
/** Keeps the link short enough to share anywhere (about 1,500 characters of songs). */
export const CUSTOM_MAX_SONGS = 100;
export const CUSTOM_MIN_HEARTS = 1;
export const CUSTOM_MAX_HEARTS = 9;
export const CUSTOM_DEFAULT_HEARTS = 3;
export const CUSTOM_MIN_YEAR = 1900;
export const CUSTOM_MAX_YEAR = 2099;

const VIDEO_ID = /^[\w-]{11}$/;
const ENTRY = /^([\w-]{11})(\d{4})$/;
const ENTRY_LENGTH = 15;
const HEARTS = /^[1-9]$/;

export function isVideoId(value: string): boolean {
  return VIDEO_ID.test(value);
}

export function isCustomYear(year: number): boolean {
  return Number.isInteger(year) && year >= CUSTOM_MIN_YEAR && year <= CUSTOM_MAX_YEAR;
}

export function isCustomHearts(hearts: number): boolean {
  return Number.isInteger(hearts) && hearts >= CUSTOM_MIN_HEARTS && hearts <= CUSTOM_MAX_HEARTS;
}

/** The songs part of the link: every video ID followed by its year, with no separators. */
export function customSongsKey(songs: readonly CustomSong[]): string {
  return songs.map((s) => `${s.youtubeId}${s.year}`).join("");
}

/** The game's query string, which also names it in the save. */
export function customKey(game: CustomGame): string {
  return `h=${game.hearts}&s=${customSongsKey(game.songs)}`;
}

/**
 * The link that opens a game. It has no language prefix, so the proxy sends each friend
 * to it in their own language.
 */
export function customPath(game: CustomGame): string {
  return `/custom?${customKey(game)}`;
}

function parseSongs(raw: string): CustomSong[] | undefined {
  if (raw.length % ENTRY_LENGTH !== 0) {
    return undefined;
  }
  const songs: CustomSong[] = [];
  for (let at = 0; at < raw.length; at += ENTRY_LENGTH) {
    const match = ENTRY.exec(raw.slice(at, at + ENTRY_LENGTH));
    const [, youtubeId, year] = match ?? [];
    if (!youtubeId || !year || !isCustomYear(Number(year))) {
      return undefined;
    }
    songs.push({ youtubeId, year: Number(year) });
  }
  return songs;
}

/**
 * Reads a game link's query string; undefined when there's none or anything in it is off.
 * The address is anyone's to write, so it must be exactly what `customPath` makes: known
 * hearts, well-formed songs, no repeats, and a song count in range.
 */
export function parseCustomGame(search: string): CustomGame | undefined {
  const params = new URLSearchParams(search);
  const hearts = params.get("h") ?? "";
  const songs = parseSongs(params.get("s") ?? "");
  if (!HEARTS.test(hearts) || !songs) {
    return undefined;
  }
  const unique = new Set(songs.map((s) => s.youtubeId)).size === songs.length;
  const sized = songs.length >= CUSTOM_MIN_SONGS && songs.length <= CUSTOM_MAX_SONGS;
  return unique && sized ? { hearts: Number(hearts), songs } : undefined;
}

/** Whether the address tried to open a game (so a broken link can say so). */
export function hasCustomGameParams(search: string): boolean {
  const params = new URLSearchParams(search);
  return params.has("s") || params.has("h");
}
