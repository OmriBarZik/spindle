import { clsx } from "clsx";
import type { GameColor } from "@/components/game/ScreenMain";
import { ModeLink } from "@/components/home/ModeLink";

/**
 * A game mode on the home page, drawn as a record sleeve with its record peeking out.
 * The record is the one that flies into the game when the sleeve is clicked.
 */
export function ModeSleeve({
  href,
  game,
  tag,
  name,
  desc,
  flight = true,
}: {
  href: string;
  game: GameColor;
  tag: string;
  name: string;
  desc: string;
  /** Whether its record flies into the page: only a page with a Deck can catch it. */
  flight?: boolean;
}) {
  return (
    <ModeLink href={href} flight={flight} className={clsx("sleeve", `sleeve-${game}`)}>
      <span
        className="sleeve-record record spin-slow"
        aria-hidden
        data-flight-record={flight ? "" : undefined}
      >
        <span className="record-label" />
      </span>
      <span className="sleeve-tag font-mono">{tag}</span>
      <span className="text-xl font-black lg:text-3xl">{name}</span>
      <span className="sleeve-desc text-sm lg:text-base">{desc}</span>
    </ModeLink>
  );
}
