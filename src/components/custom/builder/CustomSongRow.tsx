"use client";

import { ExternalLink } from "@/components/site/ExternalLink";
import { useI18n } from "@/i18n/I18nProvider";
import type { Messages } from "@/i18n/messages";
import { getSong, songNames } from "@/lib/catalog/songs";
import type { BuilderSong } from "@/lib/custom/customImport";
import { CUSTOM_MAX_YEAR, CUSTOM_MIN_YEAR } from "@/lib/custom/customLink";

/** What the row says about its year: being looked up, a suggestion to check, or not found. */
function yearNote(t: Messages, song: BuilderSong): string | null {
  if (song.looking) {
    return t.custom.lookingUp;
  }
  if (song.source === "found") {
    return t.custom.foundYear;
  }
  return song.source === null && song.yearText === "" ? t.custom.yearNotFound : null;
}

/**
 * One song in the builder: its thumbnail and name (Spindle's, else YouTube's), a link to
 * watch it, its release year (filled in when it can be found) and a button to take it out. The person making the game may see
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
  const names = known
    ? songNames(known, lang)
    : song.name && { title: song.name.title, artist: song.name.channel };
  const yearId = `custom-year-${song.youtubeId}`;
  const noteId = `custom-year-note-${song.youtubeId}`;
  const note = yearNote(t, song);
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
        {note ? (
          <span id={noteId} className="text-xs text-muted">
            {note}
          </span>
        ) : null}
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
        value={song.yearText}
        aria-describedby={note ? noteId : undefined}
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
