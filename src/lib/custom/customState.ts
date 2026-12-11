import type { Messages } from "@/i18n/messages";
import { seededShuffle } from "@/lib/catalog/random";
import { getSong, type Song } from "@/lib/catalog/songs";
import { correctSlot, isSlotCorrect } from "@/lib/line/timeline";
import type { CustomRun, SaveData, SortLineCard } from "@/lib/save/saveData";
import type { GameOpenEvent } from "@/lib/services/analytics";
import { type CustomGame, type CustomSong, customKey, customSongsKey } from "./customLink";

/** A name for a video Spindle doesn't know and YouTube didn't name. */
export type SongNames = { title: string; artist: string };

/**
 * The game's songs in play order, and its starting year. The order is shuffled (a playlist
 * is often sorted by date) but seeded by the songs, so everyone with the link gets the same
 * game. The last song after shuffling isn't played: its year starts the line.
 */
export function customOrder(game: CustomGame): { anchorYear: number; songs: CustomSong[] } {
  const shuffled = seededShuffle(game.songs, `custom:${customSongsKey(game.songs)}`);
  const anchor = shuffled.pop();
  return { anchorYear: anchor?.year ?? 0, songs: shuffled };
}

function isValidRun(r: Partial<CustomRun> | undefined): r is CustomRun {
  return typeof r?.key === "string" && Array.isArray(r.placements) && Array.isArray(r.skipped);
}

function freshRun(game: CustomGame): CustomRun {
  return { key: customKey(game), placements: [], skipped: [] };
}

/** The save's run for this game, if it is this game's. */
export function customRun(data: SaveData, game: CustomGame): CustomRun | undefined {
  const run = data.custom;
  return isValidRun(run) && run.key === customKey(game) ? run : undefined;
}

/** Start this game, unless it's already the one in the save (a reload keeps its progress). */
export function ensureCustomRun(data: SaveData, game: CustomGame): SaveData {
  return customRun(data, game) ? data : { ...data, custom: freshRun(game) };
}

/** Start this game over from the first song. */
export function restartCustomRun(data: SaveData, game: CustomGame): SaveData {
  return { ...data, custom: freshRun(game) };
}

/**
 * A song as the line shows it. Songs from Spindle's catalog keep their names (and Hebrew
 * names); others use the names YouTube gave once it played, else `fallback`. The year is
 * always the game's: the link decides it.
 */
function customSong(entry: CustomSong, names: Partial<SongNames>, fallback: SongNames): Song {
  const known = getSong(entry.youtubeId);
  return {
    ...known,
    id: entry.youtubeId,
    youtubeId: entry.youtubeId,
    year: entry.year,
    title: known?.title ?? names.title ?? fallback.title,
    artist: known?.artist ?? names.artist ?? fallback.artist,
  };
}

function misses(run: CustomRun): number {
  return run.placements.filter((p) => !p.correct).length;
}

function countHits(run: CustomRun): number {
  return run.placements.filter((p) => p.correct).length;
}

/** The song to place next, or undefined when the game is over. */
export function customCurrent(game: CustomGame, run: CustomRun): CustomSong | undefined {
  if (misses(run) >= game.hearts) {
    return undefined;
  }
  const used = new Set([...run.placements.map((p) => p.songId), ...run.skipped]);
  return customOrder(game).songs.find((s) => !used.has(s.youtubeId));
}

/** The line as it stands. A song placed wrong is still added, at its real position. */
export function customLine(game: CustomGame, run: CustomRun, fallback: SongNames): SortLineCard[] {
  const { anchorYear, songs } = customOrder(game);
  const byId = new Map(songs.map((s) => [s.youtubeId, s]));
  const line: SortLineCard[] = [{ kind: "anchor", year: anchorYear }];
  for (const p of run.placements) {
    const entry = byId.get(p.songId);
    if (entry) {
      const song = customSong(entry, p, fallback);
      const at = p.correct ? p.slot : correctSlot(line, song.year);
      line.splice(at, 0, { kind: "song", song, year: song.year, correct: p.correct });
    }
  }
  return line;
}

/** The run with its current song placed into `slot`, or undefined when that can't be done. */
function placeInRun(
  game: CustomGame,
  run: CustomRun,
  slot: number,
  names?: Partial<SongNames>,
): CustomRun | undefined {
  const song = customCurrent(game, run);
  const line = customLine(game, run, { title: "", artist: "" });
  if (!song || slot < 0 || slot > line.length) {
    return undefined;
  }
  const correct = isSlotCorrect(line, slot, song.year);
  const placement = { songId: song.youtubeId, slot, correct, ...names };
  return { ...run, placements: [...run.placements, placement] };
}

/**
 * Place the current song into `slot` (0 = before the first card). `names` are what YouTube
 * called the video, kept so the line can name songs Spindle doesn't know.
 */
export function placeCustomSong(
  data: SaveData,
  game: CustomGame,
  slot: number,
  names?: Partial<SongNames>,
): SaveData {
  const run = customRun(data, game);
  const next = run ? placeInRun(game, run, slot, names) : undefined;
  return next ? { ...data, custom: next } : data;
}

/** Skip the current song because its video won't play. It costs no heart. */
export function skipCustomSong(data: SaveData, game: CustomGame): SaveData {
  const run = customRun(data, game);
  const song = run ? customCurrent(game, run) : undefined;
  if (!run || !song) {
    return data;
  }
  return { ...data, custom: { ...run, skipped: [...run.skipped, song.youtubeId] } };
}

/** What placing the current song into `slot` would do: right or wrong, and whether the game ends. */
export function customOutcome(game: CustomGame, run: CustomRun, slot: number) {
  const after = placeInRun(game, run, slot);
  const correct = after?.placements.at(-1)?.correct ?? false;
  return {
    correct,
    ends: !after || !customCurrent(game, after),
    score: countHits(run) + (correct ? 1 : 0),
  };
}

/** Everything the custom game screen shows about the game so far. */
export function customView(game: CustomGame, run: CustomRun, fallback: SongNames) {
  const entry = customCurrent(game, run);
  const { anchorYear, songs } = customOrder(game);
  const line = customLine(game, run, fallback);
  const lastPlacement = run.placements.at(-1);
  const lastCard = line.find((c) => c.kind === "song" && c.song.id === lastPlacement?.songId);
  const last = lastCard?.kind === "song" ? lastCard.song : undefined;
  return {
    done: !entry,
    anchorYear,
    line,
    turn: run.placements.length,
    /** Songs there are to place (the starting year's song isn't one). */
    total: songs.length,
    current: entry ? customSong(entry, {}, fallback) : undefined,
    last,
    lastCorrect: lastPlacement?.correct ?? false,
    hits: countHits(run),
    hearts: Math.max(0, game.hearts - misses(run)),
    lastAt: lastCard ? line.indexOf(lastCard) : -1,
  };
}

/** How the game looked when the screen opened. */
export function customOpenEvent(data: SaveData, game: CustomGame): GameOpenEvent {
  const run = customRun(data, game);
  if (run && !customCurrent(game, run)) {
    return { mode: "custom", status: "done" };
  }
  return { mode: "custom", status: run && run.placements.length > 0 ? "in_progress" : "new" };
}

/** The end-of-game headline and score line. */
export function customEndText(t: Messages, hearts: number, hits: number, total: number) {
  return {
    title: hearts === 0 ? t.custom.over : t.custom.allPlaced,
    score: t.custom.final(hits, total),
  };
}
