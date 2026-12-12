import {
  earliestGroupYear,
  earliestYear,
  type FoundRecording,
  type FoundReleaseGroup,
  guessSongs,
  musicBrainzQuery,
  releaseGroupQuery,
  type SongGuess,
} from "@/lib/custom/songLookup";

/**
 * Looks up YouTube videos for the custom game builder, from the player's browser (both
 * services allow it, so Spindle still needs no server): a video's name from YouTube's oEmbed,
 * and its song's release year from MusicBrainz. Only the person making a game uses this; it
 * never runs while someone plays.
 */

/** What YouTube calls a video: its name and channel. */
export type VideoName = { title: string; channel: string };

/** A video's name and channel, or undefined if YouTube won't say (private, deleted, offline). */
export async function fetchVideoName(videoId: string): Promise<VideoName | undefined> {
  const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(
    `https://www.youtube.com/watch?v=${videoId}`,
  )}`;
  try {
    const res = await fetch(url);
    if (!res.ok) {
      return undefined;
    }
    const data = (await res.json()) as { title?: unknown; author_name?: unknown };
    return typeof data.title === "string"
      ? { title: data.title, channel: typeof data.author_name === "string" ? data.author_name : "" }
      : undefined;
  } catch {
    return undefined;
  }
}

/** MusicBrainz allows about one request a second from each visitor; keep under it. */
const MUSICBRAINZ_GAP = 1100;
let nextSlot = 0;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

/** Wait for this browser's next MusicBrainz turn, so lookups run one by one, spaced out. */
async function musicBrainzTurn(): Promise<void> {
  const now = performance.now();
  const at = Math.max(now, nextSlot);
  nextSlot = at + MUSICBRAINZ_GAP;
  await wait(at - now);
}

/** MusicBrainz answers 503 when it's busy or asked too often: wait and ask again, a few times. */
const BUSY = 503;
const RETRIES = 3;
const RETRY_WAIT = 2000;

async function fetchMusicBrainz(url: string): Promise<Response | undefined> {
  for (let attempt = 0; attempt <= RETRIES; attempt++) {
    // Each try waits for its turn, and a retry waits longer.
    // oxlint-disable-next-line no-await-in-loop
    await musicBrainzTurn();
    if (attempt > 0) {
      // oxlint-disable-next-line no-await-in-loop
      await wait(RETRY_WAIT * attempt);
    }
    try {
      // oxlint-disable-next-line no-await-in-loop
      const res = await fetch(url);
      if (res.status !== BUSY) {
        return res;
      }
    } catch {
      return undefined;
    }
  }
  return undefined;
}

/** One MusicBrainz search, in its turn; undefined if it failed. */
async function search<T>(
  kind: "recording" | "release-group",
  query: string,
): Promise<T[] | undefined> {
  const params = new URLSearchParams({ query, fmt: "json", limit: "100" });
  const res = await fetchMusicBrainz(`https://musicbrainz.org/ws/2/${kind}?${params.toString()}`);
  if (!res?.ok) {
    return undefined;
  }
  try {
    const data = (await res.json()) as Record<string, unknown>;
    const list = data[kind === "recording" ? "recordings" : "release-groups"];
    return Array.isArray(list) ? (list as T[]) : [];
  } catch {
    return undefined;
  }
}

/** Searches MusicBrainz for one guess; undefined if it isn't that song. */
async function yearFor(guess: SongGuess): Promise<number | undefined> {
  const recordings = await search<FoundRecording>("recording", musicBrainzQuery(guess));
  const year = recordings ? earliestYear(recordings, guess.title) : undefined;
  if (year === undefined) {
    return undefined;
  }
  // Found: the original single may be older than every recording MusicBrainz listed.
  const groups = await search<FoundReleaseGroup>("release-group", releaseGroupQuery(guess));
  const single = groups ? earliestGroupYear(groups, guess.title) : undefined;
  return single === undefined ? year : Math.min(year, single);
}

/** At most this many guesses at which song a video is (one or two searches each). */
const MAX_GUESSES = 3;

/**
 * The year a video's song first came out, by MusicBrainz, or undefined when it can't tell.
 * Tries the best guess at which song the video is, then the next ones.
 */
export async function findReleaseYear(name: VideoName): Promise<number | undefined> {
  for (const guess of guessSongs(name.title, name.channel).slice(0, MAX_GUESSES)) {
    // One search at a time: MusicBrainz asks for it.
    // oxlint-disable-next-line no-await-in-loop
    const year = await yearFor(guess);
    if (year !== undefined) {
      return year;
    }
  }
  return undefined;
}
