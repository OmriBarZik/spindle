"use client";

import { useI18n } from "@/i18n/I18nProvider";
import { CUSTOM_MAX_HEARTS, CUSTOM_MIN_HEARTS } from "@/lib/custom/customLink";

const HEART_CHOICES = Array.from(
  { length: CUSTOM_MAX_HEARTS - CUSTOM_MIN_HEARTS + 1 },
  (_, i) => CUSTOM_MIN_HEARTS + i,
);

/** How many wrong guesses the game allows. */
export function CustomHearts({
  hearts,
  onChange,
}: {
  hearts: number;
  onChange: (hearts: number) => void;
}) {
  const { t } = useI18n();
  return (
    <>
      <div className="flex items-center justify-between gap-150">
        <label htmlFor="custom-hearts" className="font-bold">
          {t.custom.heartsLabel}
        </label>
        <select
          id="custom-hearts"
          value={hearts}
          onChange={(e) => onChange(Number(e.currentTarget.value))}
          aria-describedby="custom-hearts-hint"
          className="custom-input tabular-nums"
        >
          {HEART_CHOICES.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </div>
      <p id="custom-hearts-hint" className="text-xs text-muted">
        {t.custom.heartsHint}
      </p>
    </>
  );
}
