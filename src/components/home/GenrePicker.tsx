import { clsx } from "clsx";
import { ModeLink } from "@/components/home/ModeLink";
import { localePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { GENRES } from "@/lib/catalog/genres";
import { genrePath } from "@/lib/games/marathonFree";

/**
 * The home page's genres, under the game sleeves: a row of small records that scrolls
 * sideways on a phone. Each one opens a Marathon of that genre's songs (a genre run), and
 * its record flies into the game like a sleeve's.
 */
export async function GenrePicker() {
  const { lang, t } = await getI18n();
  return (
    <section aria-labelledby="genres-heading" className="genres flex flex-col gap-100">
      <div className="home-inset flex flex-col gap-25">
        <h2 id="genres-heading" className="text-lg font-bold">
          {t.genres.heading}
        </h2>
        <p className="text-sm text-muted">{t.genres.hint}</p>
      </div>
      <ul className="genre-list">
        {GENRES.map((genre) => (
          <li key={genre}>
            <ModeLink
              href={localePath(lang, genrePath(genre))}
              className={clsx("genre-card", `genre-${genre}`)}
            >
              <span className="genre-record record" aria-hidden data-flight-record>
                <span className="record-label" />
              </span>
              <span className="text-sm font-bold">{t.genres.names[genre]}</span>
            </ModeLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
