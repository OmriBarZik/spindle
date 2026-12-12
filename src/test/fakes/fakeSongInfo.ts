/**
 * Stands in for the two services the custom game builder asks about videos: YouTube's oEmbed
 * (a video's name and channel) and MusicBrainz (when a song came out). It replaces `fetch`
 * for those two hosts only, answers from the tables below, and records what was asked.
 */
export const fakeSongInfo = {
  /** Video ID → its name and channel; a video not listed answers 404, like a private one. */
  videos: {} as Record<string, { title: string; author_name: string }>,
  /** Recording title (as searched) → the recordings MusicBrainz finds for it. */
  recordings: {} as Record<
    string,
    { title: string; score: number; "first-release-date"?: string }[]
  >,
  /** Every MusicBrainz search, in order. */
  searches: [] as string[],
};

let realFetch: Window["fetch"] | null = null;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function answer(url: URL): Response {
  if (url.hostname === "www.youtube.com" && url.pathname === "/oembed") {
    const id = new URL(url.searchParams.get("url") ?? "").searchParams.get("v") ?? "";
    const video = fakeSongInfo.videos[id];
    return video ? json(video) : json({}, 404);
  }
  const query = url.searchParams.get("query") ?? "";
  fakeSongInfo.searches.push(query);
  const title = /^recording:"([^"]*)"/.exec(query)?.[1] ?? "";
  return json({ recordings: fakeSongInfo.recordings[title] ?? [] });
}

export function installFakeSongInfo() {
  fakeSongInfo.videos = {};
  fakeSongInfo.recordings = {};
  fakeSongInfo.searches = [];
  realFetch ??= window.fetch;
  const passOn = realFetch;
  window.fetch = (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), window.location.href);
    const faked = url.hostname === "musicbrainz.org" || url.pathname === "/oembed";
    return faked ? Promise.resolve(answer(url)) : passOn(input, init);
  };
}

export function removeFakeSongInfo() {
  if (realFetch) {
    window.fetch = realFetch;
  }
}
