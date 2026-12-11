"use client";

import { ResultCard } from "@/components/result/ResultCard";
import { ShareButton } from "@/components/result/ShareButton";
import { localePath } from "@/i18n/config";
import { useI18n } from "@/i18n/I18nProvider";

const secondary =
  "w-full rounded-full border border-line px-250 py-150 text-center font-bold transition hover:bg-hover";

/** The finished game: the score, share (with the game's link), play again, and make your own. */
export function CustomResult({
  title,
  score,
  shareText,
  onPlayAgain,
}: {
  title: string;
  score: string;
  shareText: string;
  onPlayAgain: () => void;
}) {
  const { lang, t } = useI18n();
  return (
    <ResultCard>
      <div className="text-2xl font-bold">{title}</div>
      <div className="text-lg">{score}</div>
      <ShareButton mode="custom" text={shareText} />
      <button type="button" onClick={onPlayAgain} className={secondary}>
        {t.custom.playAgain}
      </button>
      {/* A full page load, so the screen opens the builder instead of this game. */}
      <a href={localePath(lang, "/custom")} className={secondary}>
        {t.custom.makeYourOwn}
      </a>
    </ResultCard>
  );
}
