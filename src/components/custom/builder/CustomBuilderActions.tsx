"use client";

import { ShareButton } from "@/components/result/ShareButton";
import { localePath } from "@/i18n/config";
import { useI18n } from "@/i18n/I18nProvider";
import { CUSTOM_MIN_SONGS, type CustomGame, customPath } from "@/lib/custom/customLink";
import { customInviteText } from "@/lib/custom/customShare";
import { track } from "@/lib/services/analytics";

/** Whether the game is ready, and once it is, sharing its link and playing it. */
export function CustomBuilderActions({ game }: { game: CustomGame | undefined }) {
  const { lang, t } = useI18n();
  return (
    <>
      <p className="text-sm" aria-live="polite">
        {game
          ? t.custom.ready(game.songs.length - 1, game.hearts)
          : t.custom.minSongs(CUSTOM_MIN_SONGS)}
      </p>
      {game ? (
        <>
          <ShareButton
            mode="custom"
            text={customInviteText(t, game, window.location.origin)}
            label={t.custom.shareLink}
          />
          {/* A full page load: the screen reads the game from the address when it opens. */}
          <a
            href={localePath(lang, customPath(game))}
            onClick={() =>
              track("custom_create", { songs: game.songs.length, hearts: game.hearts })
            }
            className="w-full rounded-full border border-line px-250 py-150 text-center font-bold transition hover:bg-hover"
          >
            {t.custom.play}
          </a>
        </>
      ) : null}
    </>
  );
}
