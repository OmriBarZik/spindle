"use client";

import { useEffect } from "react";
import {
  newFreeSeed,
  parseChallenge,
  parseGenre,
  startChallenge,
  startGenre,
} from "@/lib/games/marathonFree";
import { ensureMarathonDay, marathonOpenEvent } from "@/lib/games/marathonState";
import type { SaveData } from "@/lib/save/saveData";
import { track } from "@/lib/services/analytics";
import { useGameScreen } from "./useGameScreen";

/**
 * Today's run, a friend's run when the page was opened from their challenge link, and a genre
 * run when it was opened from one of the home page's genres.
 */
function prepare(data: SaveData, day: string): SaveData {
  const { search } = window.location;
  const today = ensureMarathonDay(data, day);
  return startGenre(
    startChallenge(today, day, parseChallenge(search)),
    day,
    parseGenre(search),
    newFreeSeed(),
  );
}

/** The Marathon screen's start: `useGameScreen`, plus opening a challenge or genre link. */
export function useMarathonScreen() {
  const screen = useGameScreen(prepare, marathonOpenEvent);
  // The run has started (or was already going): drop the link from the address, so a reload
  // after "Play again" doesn't bring it back.
  useEffect(() => {
    const { search, pathname } = window.location;
    const genre = parseGenre(search);
    if (parseChallenge(search)) {
      track("challenge_open", { mode: "marathon" });
    } else if (genre) {
      track("genre_open", { genre });
    } else {
      return;
    }
    window.history.replaceState(window.history.state, "", pathname);
  }, []);
  return screen;
}
