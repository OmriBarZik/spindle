import type { Messages } from "@/i18n/messages";
import type { CustomRun } from "@/lib/save/saveData";
import { type CustomGame, customPath } from "./customLink";

const SQUARES_PER_ROW = 10;

/** One square per song placed, ten a row. */
function squareRows(run: CustomRun): string[] {
  const squares = run.placements.map((p) => (p.correct ? "🟩" : "🟥"));
  return Array.from({ length: Math.ceil(squares.length / SQUARES_PER_ROW) }, (_, i) =>
    squares.slice(i * SQUARES_PER_ROW, (i + 1) * SQUARES_PER_ROW).join(""),
  );
}

/**
 * A finished custom game's share text: the score, one square per song and a dare. Its link
 * is the game's own, so friends get the same songs and hearts.
 */
export function customShareText(
  t: Messages,
  { game, run, total }: { game: CustomGame; run: CustomRun; total: number },
  origin: string,
): string {
  const hits = run.placements.filter((p) => p.correct).length;
  return [
    t.custom.shareHead(hits, total),
    ...squareRows(run),
    t.custom.shareDare,
    `${origin}${customPath(game)}`,
  ].join("\n");
}

/** The text the builder shares: an invitation and the game's link. */
export function customInviteText(t: Messages, game: CustomGame, origin: string): string {
  return [
    t.custom.inviteHead(game.songs.length - 1, game.hearts),
    `${origin}${customPath(game)}`,
  ].join("\n");
}
