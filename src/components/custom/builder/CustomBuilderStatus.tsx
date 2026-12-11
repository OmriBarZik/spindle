"use client";

import { clsx } from "clsx";
import type { ImportStatus } from "@/hooks/custom/useCustomBuilder";
import { useI18n } from "@/i18n/I18nProvider";
import { CUSTOM_MAX_SONGS } from "@/lib/custom/customLink";

/** What happened when the player last added songs, read out to screen readers too. */
export function CustomBuilderStatus({ status }: { status: ImportStatus }) {
  const { t } = useI18n();
  const messages = {
    idle: "",
    loading: t.custom.loading,
    added: status.kind === "added" ? t.custom.added(status.count) : "",
    failed: "",
  };
  const failures = {
    playlist: t.custom.playlistFailed,
    spotify: t.custom.spotify,
    nothing: t.custom.nothingFound,
  };
  const text = status.kind === "failed" ? failures[status.reason] : messages[status.kind];
  const capped =
    status.kind === "added" && status.capped ? ` ${t.custom.capped(CUSTOM_MAX_SONGS)}` : "";
  return (
    <p
      role="status"
      className={clsx(
        "min-h-250 text-sm",
        status.kind === "failed" ? "text-danger-ink" : "text-muted",
      )}
    >
      {text}
      {capped}
    </p>
  );
}
