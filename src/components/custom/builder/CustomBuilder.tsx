"use client";

import { CustomBuilderActions } from "@/components/custom/builder/CustomBuilderActions";
import { CustomBuilderStatus } from "@/components/custom/builder/CustomBuilderStatus";
import { CustomHearts } from "@/components/custom/builder/CustomHearts";
import { CustomSongRow } from "@/components/custom/builder/CustomSongRow";
import { CustomYearsNote } from "@/components/custom/builder/CustomYearsNote";
import { ScreenMain } from "@/components/game/ScreenMain";
import { useCustomBuilder } from "@/hooks/custom/useCustomBuilder";
import { useDropRecordFlight } from "@/hooks/game/recordFlight";
import { useI18n } from "@/i18n/I18nProvider";
import { songsMissingYear } from "@/lib/custom/customImport";

/**
 * Make a custom game: paste a YouTube playlist (or video links), give each song its year,
 * choose the hearts, then share the link or play it. `broken` says the page was opened from
 * a game link that doesn't work.
 */
export function CustomBuilder({ broken }: { broken: boolean }) {
  const { t } = useI18n();
  const b = useCustomBuilder();
  const missing = songsMissingYear(b.songs);
  const looking = b.songs.filter((s) => s.looking).length;
  // Nothing on this page catches a record flying in from the home page.
  useDropRecordFlight();
  const loading = b.status.kind === "loading";

  return (
    <ScreenMain>
      <section className="text-center">
        <h1 className="text-2xl font-bold">{t.custom.name}</h1>
        <p className="mx-auto mt-50 max-w-page text-sm text-muted">{t.custom.builderIntro}</p>
      </section>
      {broken ? <p className="card p-200 text-sm text-warning-ink">{t.custom.broken}</p> : null}

      <form
        className="card flex flex-col gap-150 p-250"
        onSubmit={(e) => {
          e.preventDefault();
          void b.importText();
        }}
      >
        <label htmlFor="custom-source" className="font-bold">
          {t.custom.sourceLabel}
        </label>
        <textarea
          id="custom-source"
          rows={3}
          value={b.text}
          onChange={(e) => b.setText(e.currentTarget.value)}
          aria-describedby="custom-source-hint"
          dir="ltr"
          className="custom-input text-sm"
        />
        <p id="custom-source-hint" className="text-xs text-muted">
          {t.custom.sourceHint}
        </p>
        <button type="submit" className="btn-primary" disabled={loading || !b.text.trim()}>
          {loading ? t.custom.loading : t.custom.add}
        </button>
        <CustomBuilderStatus status={b.status} />
      </form>

      <section className="card flex flex-col gap-100 p-250" aria-labelledby="custom-songs">
        <h2 id="custom-songs" className="text-lg font-bold">
          {t.custom.songsHeading(b.songs.length)}
        </h2>
        {b.songs.length === 0 ? <p className="text-sm text-muted">{t.custom.empty}</p> : null}
        <ol className="flex flex-col divide-y divide-line">
          {b.songs.map((song, i) => (
            <CustomSongRow
              key={song.youtubeId}
              song={song}
              n={i + 1}
              onYear={(value) => b.setYear(song.youtubeId, value)}
              onRemove={() => b.remove(song.youtubeId)}
            />
          ))}
        </ol>
        <CustomYearsNote looking={looking} missing={missing} />
      </section>

      <section className="card flex flex-col gap-150 p-250">
        <CustomHearts hearts={b.hearts} onChange={b.setHearts} />
        <CustomBuilderActions game={b.game} />
      </section>
    </ScreenMain>
  );
}
