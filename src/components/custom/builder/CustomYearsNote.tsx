"use client";

import { useI18n } from "@/i18n/I18nProvider";

/** Under the songs: how many years are still being looked up, else how many are missing. */
export function CustomYearsNote({ looking, missing }: { looking: number; missing: number }) {
  const { t } = useI18n();
  let text = "";
  if (looking > 0) {
    text = t.custom.lookupProgress(looking);
  } else if (missing > 0) {
    text = t.custom.needYears(missing);
  }
  return (
    <p className="text-sm text-muted" aria-live="polite">
      {text}
    </p>
  );
}
