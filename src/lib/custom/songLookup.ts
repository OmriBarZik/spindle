/**
 * Guessing a song's release year from its YouTube video, for the custom game builder. The
 * video's name and channel (from YouTube's oEmbed) say which song it is; MusicBrainz, an open
 * music database, says when that song first came out. These are the pure parts: reading a
 * video name, building the search and picking the year from what MusicBrainz finds.
 */

/** A song as a video name suggests it. */
export type SongGuess = { title: string; artist: string };

/** What MusicBrainz says about one release group (a single, album or EP), the fields we read. */
export type FoundReleaseGroup = {
  title: string;
  score?: number;
  "secondary-types"?: string[];
  "first-release-date"?: string;
};

/** What MusicBrainz says about one recording (the fields we read). */
export type FoundRecording = {
  title: string;
  score?: number;
  video?: boolean | null;
  /** MusicBrainz's note telling recordings apart, e.g. "live, 1985-07-13: Wembley". */
  disambiguation?: string;
  "first-release-date"?: string;
};

/** Bracketed extras: "(Official Video)", "[HD]", "(feat. X)", "(Remastered 2011)", … */
const BRACKETS = /\s*[([{【][^)\]}】]*[)\]}】]/g;
/** Extras written without brackets, at the end of a name. */
const TAIL =
  /\s*[|｜/]\s.*$|\s+(?:official\s+)?(?:music\s+)?(?:video|audio|lyrics?|visuali[sz]er|hd|hq|4k)\s*$/i;
const FEAT = /\s+(?:feat\.?|ft\.?|featuring)\s.*$/i;
const DASH = /\s+[-–—]\s+/;
const CHANNEL_SUFFIX = /\s*(?:-\s*topic|vevo|official)\s*$/i;

function clean(name: string): string {
  return name
    .replace(BRACKETS, "")
    .replace(TAIL, "")
    .replace(FEAT, "")
    .replace(/["“”]/g, "")
    .trim();
}

/** Where a video name splits into artist and title: a dash, else a bar. */
const SPLITS = [DASH, /\s+[|｜]\s+/];
/** Between artists in a credit: "A, B", "A & B", "A x B", "A feat. B", … */
const MORE_ARTISTS = /\s*(?:,|\s&\s|\sx\s|\s\+\s|\s(?:feat\.?|ft\.?|featuring|with|and)\s)\s*/i;

/** The name split at its first separator: [before, after] (after is the last part). */
function splitName(name: string): [string, string] | null {
  for (const at of SPLITS) {
    const parts = name.split(at);
    const [first] = parts;
    const last = parts.at(-1);
    if (parts.length > 1 && first && last) {
      return [first, last];
    }
  }
  return null;
}

/** The guesses for one artist credit: as written, then the first artist alone. */
function withArtists(title: string, artist: string): SongGuess[] {
  const first = artist.split(MORE_ARTISTS)[0]?.trim() ?? "";
  return first && first !== artist
    ? [
        { title, artist },
        { title, artist: first },
      ]
    : [{ title, artist }];
}

/**
 * Which song a video is, from its name and channel, best guess first. "Artist - Title" is the
 * usual shape (or "Artist | Title"); "- Topic" channels (YouTube's audio uploads) are the
 * artist, and the name is the title. A credit with several artists is also tried with the
 * first alone, and a split name is also tried the other way round, for "Title - Artist".
 */
export function guessSongs(videoTitle: string, channel: string): SongGuess[] {
  const artistFromChannel = channel.replace(CHANNEL_SUFFIX, "").trim();
  if (/-\s*topic\s*$/i.test(channel)) {
    return withArtists(clean(videoTitle), artistFromChannel);
  }
  const split = splitName(videoTitle);
  if (split) {
    const [a, b] = split.map(clean) as [string, string];
    return [...withArtists(b, a), { title: a, artist: b }].filter((g) => g.title && g.artist);
  }
  const title = clean(videoTitle);
  return title && artistFromChannel ? withArtists(title, artistFromChannel) : [];
}

const quote = (s: string) => `"${s.replace(/["\\]/g, "")}"`;

/** The MusicBrainz search for a guess: the exact recording title by that artist. */
export function musicBrainzQuery({ title, artist }: SongGuess): string {
  return `recording:${quote(title)} AND artist:${quote(artist)}`;
}

/** The MusicBrainz search for the guess's release groups (its single, or an album named after it). */
export function releaseGroupQuery({ title, artist }: SongGuess): string {
  return `releasegroup:${quote(title)} AND artist:${quote(artist)}`;
}

/** Lowercase letters and digits only, so "Mr. Brightside" and "Mr Brightside" match. */
function normalize(name: string): string {
  return clean(name)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const MIN_SCORE = 85;
/** Another take of the song, which can be older than the song itself (a demo) or not it at all. */
const OTHER_VERSION =
  /\b(?:live|remix|mix|demo|acoustic|instrumental|karaoke|cover|edit|session|rehearsal|take|version|unplugged)\b/i;

/** Whether a recording is the song itself: the same title, and not another take of it. */
function isTheSong(r: FoundRecording, want: string): boolean {
  const extras = [...(r.title.match(BRACKETS) ?? []), r.disambiguation ?? ""].join(" ");
  return (
    normalize(r.title) === want &&
    !OTHER_VERSION.test(extras) &&
    (r.score ?? 0) >= MIN_SCORE &&
    !r.video
  );
}

/**
 * The song's original year: the earliest first release among recordings that really are it
 * (the same title, a good search score, not a live take, remix, demo or music video entry). A song comes out on many
 * releases (singles, albums, compilations, remasters), and the earliest is the one Spindle
 * means. Undefined when nothing matches.
 */
export function earliestYear(
  recordings: readonly FoundRecording[],
  title: string,
): number | undefined {
  const want = normalize(title);
  const years = recordings.flatMap((r) => {
    const year = Number(r["first-release-date"]?.slice(0, 4));
    return isTheSong(r, want) && Number.isInteger(year) && year > 0 ? [year] : [];
  });
  return years.length > 0 ? Math.min(...years) : undefined;
}

/** Release groups that are another take: live albums, compilations, remixes, demos. */
const OTHER_GROUP = /^(?:live|compilation|remix|demo|dj-mix|mixtape\/street)$/i;

/**
 * The earliest release group named after the song (its single, or an album or EP named after
 * it), leaving out live albums, compilations and remixes. MusicBrainz lists the original single
 * here even when it's lost among hundreds of recordings.
 */
export function earliestGroupYear(
  groups: readonly FoundReleaseGroup[],
  title: string,
): number | undefined {
  const want = normalize(title);
  const years = groups.flatMap((g) => {
    const year = Number(g["first-release-date"]?.slice(0, 4));
    const same =
      normalize(g.title) === want &&
      (g.score ?? 0) >= MIN_SCORE &&
      !(g["secondary-types"] ?? []).some((t) => OTHER_GROUP.test(t));
    return same && Number.isInteger(year) && year > 0 ? [year] : [];
  });
  return years.length > 0 ? Math.min(...years) : undefined;
}
