import { expect, it } from "vitest";
import { GENRES, isGenre } from "@/lib/catalog/genres";
import { SONGS } from "@/lib/catalog/songs";

it("every song has at least one genre, and only known ones", () => {
  const off = SONGS.filter((s) => s.categories.length === 0 || !s.categories.every(isGenre));
  expect(off.map((s) => s.title)).toEqual([]);
});

it.for(GENRES.map((name) => ({ name })))(
  "$name has enough songs, from many different years",
  ({ name }) => {
    const songs = SONGS.filter((s) => s.categories.includes(name));
    expect(songs.length).toBeGreaterThanOrEqual(30);
    expect(new Set(songs.map((s) => s.year)).size).toBeGreaterThanOrEqual(20);
  },
);

it("old school is every song from before 1980, Disney aside", () => {
  const off = SONGS.filter(
    (s) =>
      s.categories.includes("oldschool") !== (s.year < 1980 && !s.categories.includes("disney")),
  );
  expect(off.map((s) => s.title)).toEqual([]);
});

it("isGenre: refuses anything else", () => {
  expect(isGenre("metal")).toBe(true);
  for (const value of ["Metal", "", "pop ", null, undefined, 3, "<b>"]) {
    expect(isGenre(value)).toBe(false);
  }
});
