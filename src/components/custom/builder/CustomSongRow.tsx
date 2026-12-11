"use client";

import { ExternalLink } from "@/components/site/ExternalLink";
import { useI18n } from "@/i18n/I18nProvider";
import { getSong, songNames } from "@/lib/catalog/songs";
import type { BuilderSong } from "@/lib/custom/customImport";
import { CUSTOM_MAX_YEAR, CUSTOM_MIN_YEAR } from "@/lib/custom/customLink";

/**
 * One song in the builder: its thumbnail and name (when Spindle knows it), a link to watch
 * it, its release year, and a button to take it out. The person making the game may see
 * everything; only players can't.
 */
export function CustomSongRow({
  song,
  n,
  onYear,
  onRemove,
}: {
  song: BuilderSong;
  n: number;
  onYear: (value: string) => void;
  onRemove: () => void;
}) {
  const { lang, t } = useI18n();
  const known = getSong(song.youtubeId);
  const names = known ? songNames(known, lang) : null;
  const yearId = `custom-year-${song.youtubeId}`;
  return (
    <li className="flex items-center gap-150 py-100">
      {/* A small remote thumbnail; next/image would need YouTube's host in the config. */}
      {/* oxlint-disable-next-line nextjs/no-img-element */}
      <img
        src={`https://i.ytimg.com/vi/${song.youtubeId}/default.jpg`}
        alt=""
        className="custom-thumb shrink-0"
        loading="lazy"
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <span dir="auto" className="truncate text-sm font-bold">
          {names?.title ?? t.custom.songLabel(n)}
        </span>
        {names ? (
          <span dir="auto" className="truncate text-xs text-muted">
            {names.artist}
          </span>
        ) : null}
        <ExternalLink
          href={`https://www.youtube.com/watch?v=${song.youtubeId}`}
          className="text-xs text-muted underline decoration-dotted underline-offset-2 hover:text-ink"
        >
          {t.common.watch}
        </ExternalLink>
      </div>
      <label htmlFor={yearId} className="sr-only">
        {t.custom.yearLabel(n)}
      </label>
      <input
        id={yearId}
        type="number"
        inputMode="numeric"
        min={CUSTOM_MIN_YEAR}
        max={CUSTOM_MAX_YEAR}
        placeholder={t.custom.year}
        defaultValue={song.year ?? ""}
        onChange={(e) => onYear(e.currentTarget.value)}
        className="custom-input w-1000 text-center tabular-nums"
      />
      <button
        type="button"
        onClick={onRemove}
        aria-label={t.custom.remove(n)}
        title={t.custom.remove(n)}
        className="flex size-400 shrink-0 items-center justify-center rounded-full border border-line text-muted transition hover:text-ink"
      >
        <span aria-hidden>×</span>
      </button>
    </li>
  );
}
