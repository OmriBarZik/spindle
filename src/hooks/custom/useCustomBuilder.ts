"use client";

import { useState } from "react";
import {
  addBuilderSongs,
  type BuilderSong,
  builderGame,
  parseImport,
  parseYear,
} from "@/lib/custom/customImport";
import { CUSTOM_DEFAULT_HEARTS } from "@/lib/custom/customLink";
import { track } from "@/lib/services/analytics";
import { loadPlaylist } from "@/lib/services/playlist";

/** What the builder last said about adding songs. */
export type ImportStatus =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "added"; count: number; capped: boolean }
  | { kind: "failed"; reason: "playlist" | "spotify" | "nothing" };

/** The videos found in pasted text, or "spotify" when it only held Spotify links. */
type Found = { ids: string[]; playlist: boolean } | "spotify";

/** Reads the videos in pasted text: a playlist's through YouTube, plus any linked one by one. */
async function videosIn(text: string): Promise<Found> {
  const request = parseImport(text);
  if (!request.playlist && request.videos.length === 0 && request.spotify) {
    return "spotify";
  }
  const listed = request.playlist ? await loadPlaylist(request.playlist) : [];
  return { ids: [...listed, ...request.videos], playlist: Boolean(request.playlist) };
}

/** The custom game builder's state: the pasted text, the songs and their years, and the hearts. */
export function useCustomBuilder() {
  const [text, setText] = useState("");
  const [songs, setSongs] = useState<BuilderSong[]>([]);
  const [hearts, setHearts] = useState(CUSTOM_DEFAULT_HEARTS);
  const [status, setStatus] = useState<ImportStatus>({ kind: "idle" });

  const fail = (reason: "playlist" | "spotify" | "nothing") => {
    setStatus({ kind: "failed", reason });
    track("custom_import_fail", { reason });
  };

  const importText = async () => {
    setStatus({ kind: "loading" });
    let found: Found;
    try {
      found = await videosIn(text);
    } catch {
      fail("playlist");
      return;
    }
    if (found === "spotify") {
      fail("spotify");
      return;
    }
    if (found.ids.length === 0) {
      fail("nothing");
      return;
    }
    const { list, added, capped } = addBuilderSongs(songs, found.ids);
    setSongs(list);
    setText("");
    setStatus({ kind: "added", count: added, capped });
    track("custom_import", { source: found.playlist ? "playlist" : "videos", songs: added });
  };

  const setYear = (youtubeId: string, value: string) => {
    const year = parseYear(value);
    setSongs((list) => list.map((s) => (s.youtubeId === youtubeId ? { ...s, year } : s)));
  };

  const remove = (youtubeId: string) => {
    setSongs((list) => list.filter((s) => s.youtubeId !== youtubeId));
  };

  return {
    text,
    setText,
    songs,
    setYear,
    remove,
    hearts,
    setHearts,
    status,
    importText,
    game: builderGame(songs, hearts),
  };
}
