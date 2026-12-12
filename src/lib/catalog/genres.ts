/**
 * Song genres (`categories` in songs.json). The home page lists them in this order, and a
 * genre run plays only its genre's songs. A song can be in more than one.
 * Old school is every song from before 1980 (Disney songs aside).
 */
export type Genre = "disney" | "metal" | "rock" | "pop" | "oldschool" | "jazz";

export const GENRES: readonly Genre[] = ["disney", "metal", "rock", "pop", "oldschool", "jazz"];

/** Whether a value (from a link or from storage) is a known genre. */
export function isGenre(value: unknown): value is Genre {
  return GENRES.some((g) => g === value);
}
