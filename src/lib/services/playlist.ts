import { loadYouTubeApi } from "./player";

/** How long to wait for YouTube to list a playlist before giving up (ms). */
const TIMEOUT = 15_000;
const POLL = 300;

/**
 * The video IDs of a public or unlisted YouTube playlist, read with no API key: a hidden,
 * muted IFrame player opens the playlist and lists it (YouTube gives up to 200). Like the
 * game's player, it's never visible. Rejects if YouTube can't open it (private, deleted, a
 * mix) or takes too long.
 */
export async function loadPlaylist(listId: string): Promise<string[]> {
  const YT = await loadYouTubeApi();
  const host = document.createElement("div");
  host.className = "player-host";
  host.inert = true;
  host.setAttribute("aria-hidden", "true");
  const mount = document.createElement("div");
  host.appendChild(mount);
  document.body.appendChild(host);

  return new Promise<string[]>((resolve, reject) => {
    let timer = 0;
    let waited = 0;
    const finish = (ids: string[] | null) => {
      window.clearInterval(timer);
      try {
        player.destroy();
      } catch {
        // The player may already be gone.
      }
      host.remove();
      if (ids && ids.length > 0) {
        resolve(ids);
      } else {
        reject(new Error("playlist"));
      }
    };
    const player = new YT.Player(mount, {
      width: "100%",
      height: "100%",
      host: "https://www.youtube-nocookie.com",
      playerVars: { listType: "playlist", list: listId, controls: 0, mute: 1 },
      events: { onError: () => finish(null) },
    });
    // YouTube lists the playlist some time after the player is ready, without an event.
    timer = window.setInterval(() => {
      waited += POLL;
      const ids = player.getPlaylist?.();
      if (ids && ids.length > 0) {
        finish(ids);
      } else if (waited >= TIMEOUT) {
        finish(null);
      }
    }, POLL);
  });
}
