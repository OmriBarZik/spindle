"use client";

import type { ReactNode } from "react";
import { CustomHeader } from "@/components/custom/CustomHeader";
import { CustomResult } from "@/components/custom/CustomResult";
import { Deck } from "@/components/deck/Deck";
import { Announce } from "@/components/game/Announce";
import { KeyHints } from "@/components/game/KeyHints";
import { PlaceButton } from "@/components/game/PlaceButton";
import { ScreenMain } from "@/components/game/ScreenMain";
import { MarathonFeedback } from "@/components/marathon/MarathonFeedback";
import { SortFeedbackBox } from "@/components/sort/SortFeedbackBox";
import { SwipeLine } from "@/components/swipe/SwipeLine";
import { useDropRecordFlight } from "@/hooks/game/recordFlight";
import { useGameScreen } from "@/hooks/game/useGameScreen";
import { useI18n } from "@/i18n/I18nProvider";
import type { CustomGame as Game } from "@/lib/custom/customLink";
import { customShareText } from "@/lib/custom/customShare";
import {
  customEndText,
  customOpenEvent,
  customOutcome,
  customRun,
  customView,
  ensureCustomRun,
  placeCustomSong,
  restartCustomRun,
  skipCustomSong,
} from "@/lib/custom/customState";
import { sortLineItems } from "@/lib/games/sortState";
import { recordSlot } from "@/lib/line/timeline";
import { track } from "@/lib/services/analytics";
import { hasHeard, videoNames } from "@/lib/services/player";

/**
 * A custom game: a Marathon on a player's own songs, opened from its link. Each wrong
 * placement costs one of the game's hearts; it ends when they're gone or every song is placed.
 */
export function CustomGame({ game }: { game: Game }) {
  const { t } = useI18n();
  const { data, update, player, slot, setSlot, live, swap, setSwap } = useGameScreen(
    (d) => ensureCustomRun(d, game),
    (d) => customOpenEvent(d, game),
  );
  useDropRecordFlight();

  // The screen always starts this game, so this is only a type guard.
  const run = customRun(data, game);
  if (!run) {
    return null;
  }
  const fallback = { title: t.custom.unknownTitle, artist: t.custom.unknownArtist };
  const { done, anchorYear, line, turn, total, current, last, lastCorrect, hits, hearts, lastAt } =
    customView(game, run, fallback);
  const feedback = last && !done ? <MarathonFeedback song={last} correct={lastCorrect} /> : null;
  const { title, score } = customEndText(t, hearts, hits, total);
  // While the record glows, the line holds still with the song just placed beside it.
  const placing = !done || Boolean(swap);
  const at = recordSlot(Boolean(swap), lastAt, slot, line.length);

  const place = (where: number) => {
    if (!current || swap) {
      return;
    }
    player.stop();
    const { correct, ends, score: final } = customOutcome(game, run, where);
    setSwap({ correct, kind: ends ? "last" : "next" });
    track("song_place", { mode: "custom", turn: turn + 1, correct });
    if (ends) {
      track("game_complete", { mode: "custom", score: final, total });
    }
    const names = videoNames(current.youtubeId);
    update((d) => placeCustomSong(d, game, where, names));
    setSlot(null);
  };

  const playAgain = () => {
    update((d) => restartCustomRun(d, game));
    setSlot(null);
    track("play_again", { mode: "custom" });
    window.scrollTo({ top: 0 });
  };

  const skip = () => {
    update((d) => skipCustomSong(d, game));
    track("song_skip", { mode: "custom" });
  };

  const swipeLine = (record?: ReactNode) => (
    <SwipeLine
      items={sortLineItems(line)}
      slot={placing ? at : null}
      onSlot={setSlot}
      focus={Math.max(0, lastAt)}
      record={record}
      live={live}
      reveal={Boolean(swap)}
      browse
    />
  );

  return (
    <ScreenMain game="custom">
      <CustomHeader
        anchorYear={anchorYear}
        total={total}
        hearts={hearts}
        maxHearts={game.hearts}
        hits={hits}
      />

      <Announce>{done ? `${title} ${score}` : feedback}</Announce>
      {feedback ? <SortFeedbackBox correct={lastCorrect}>{feedback}</SortFeedbackBox> : null}

      {!done || swap ? (
        <Deck
          player={player}
          videoId={current?.youtubeId ?? null}
          start={current?.start}
          label={done ? undefined : t.custom.deckLabel(turn + run.skipped.length + 1, total)}
          onSkip={done ? undefined : skip}
          onPlay={() => track("song_play", { mode: "custom", turn: turn + 1 })}
          swap={swap}
          onSwapEnd={() => setSwap(null)}
          around={swipeLine}
        />
      ) : (
        swipeLine()
      )}

      {done ? (
        <CustomResult
          title={title}
          score={score}
          shareText={customShareText(t, { game, run, total }, window.location.origin)}
          onPlayAgain={playAgain}
        />
      ) : (
        <>
          <PlaceButton
            live={live}
            cards={line}
            slot={at}
            disabled={Boolean(swap)}
            heard={hasHeard(player, current)}
            onPlace={place}
          />
          <KeyHints />
        </>
      )}
    </ScreenMain>
  );
}
