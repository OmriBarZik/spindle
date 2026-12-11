"use client";

import { Hearts } from "@/components/game/Hearts";
import { useI18n } from "@/i18n/I18nProvider";

/** The title, the game's starting year and size, the hearts left and the score so far. */
export function CustomHeader({
  anchorYear,
  total,
  hearts,
  maxHearts,
  hits,
}: {
  anchorYear: number;
  total: number;
  hearts: number;
  maxHearts: number;
  hits: number;
}) {
  const { t } = useI18n();
  return (
    <section className="text-center">
      <h1 className="text-2xl font-bold">{t.custom.name}</h1>
      <p className="mx-auto mt-50 max-w-page text-sm text-muted">
        {t.custom.intro(anchorYear, total)}
      </p>
      <div className="mt-150 flex items-center justify-center gap-200">
        <Hearts left={hearts} total={maxHearts} label={t.marathon.hearts(hearts, maxHearts)} />
        <span className="font-mono text-sm font-bold tabular-nums">{t.marathon.score(hits)}</span>
      </div>
    </section>
  );
}
