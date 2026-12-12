import { screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { CustomScreen } from "@/components/custom/CustomScreen";
import { SONGS } from "@/lib/catalog/songs";
import { expectAccessible } from "@/test/expectAccessible";
import { trackedEvents } from "@/test/fakes/fakeAnalytics";
import { fakeClipboard } from "@/test/fakes/fakeClipboard";
import { fakeSongInfo, installFakeSongInfo, removeFakeSongInfo } from "@/test/fakes/fakeSongInfo";
import { fakeYouTube } from "@/test/fakes/fakeYouTube";
import { renderIn } from "@/test/renderIn";
import { setupGameTests } from "@/test/setupGameTests";

setupGameTests();
beforeEach(() => {
  installFakeSongInfo();
  // One video MusicBrainz knows, one it doesn't.
  fakeSongInfo.videos = {
    aaaaaaaaaaa: { title: "Artist A - Song A (Official Video)", author_name: "ArtistAVEVO" },
    bbbbbbbbbbb: { title: "Obscure Tune", author_name: "Somebody" },
  };
  fakeSongInfo.recordings = {
    "Song A": [
      { title: "Song A", score: 100, "first-release-date": "1994-02" },
      { title: "Song A", score: 100, "first-release-date": "1975-06-01" },
    ],
  };
});
afterEach(removeFakeSongInfo);

const KNOWN = SONGS[0]!;

function openBuilder(lang: "en" | "he" = "en") {
  window.history.replaceState(null, "", `/${lang}/custom`);
  return renderIn(lang, <CustomScreen />);
}

async function paste(text: string) {
  const box = screen.getByRole("textbox", { name: "YouTube playlist or video links" });
  await userEvent.fill(box, text);
  await userEvent.click(screen.getByRole("button", { name: "Add songs" }));
}

it("makes a game from video links: years found online, hearts, then share or play", async () => {
  const copied = fakeClipboard();
  const { container } = openBuilder();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Custom game");
  expect(container.textContent).toContain("Add at least 3 songs with a year.");
  await expectAccessible(container);

  await paste(
    [
      "https://youtu.be/aaaaaaaaaaa",
      "https://www.youtube.com/watch?v=bbbbbbbbbbb",
      `https://www.youtube.com/watch?v=${KNOWN.youtubeId}`,
    ].join("\n"),
  );
  expect(await screen.findByText("Added 3 songs.")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Songs (3)" })).toBeTruthy();
  const year = (n: number) => screen.getByRole("spinbutton", { name: `Release year of song ${n}` });
  // A song Spindle knows comes named and with its year.
  expect(container.textContent).toContain(KNOWN.title);
  expect(year(3)).toHaveProperty("value", String(KNOWN.year));
  // The others are named as YouTube calls them, and their years are looked up: the earliest
  // release MusicBrainz knows, marked as a suggestion to check.
  await vi.waitFor(() => expect(year(1)).toHaveProperty("value", "1975"), { timeout: 5000 });
  expect(container.textContent).toContain("Artist A - Song A (Official Video)");
  expect(container.textContent).toContain("Year found online. Check it.");
  await vi.waitFor(() => expect(container.textContent).toContain("Year not found. Type it in."), {
    timeout: 5000,
  });
  expect(year(2)).toHaveProperty("value", "");
  expect(fakeSongInfo.searches[0]).toBe('recording:"Song A" AND artist:"Artist A"');
  expect(container.textContent).toContain("1 song still needs a year.");
  await expectAccessible(container);

  await userEvent.fill(year(2), "1988");
  await userEvent.selectOptions(screen.getByRole("combobox", { name: "Hearts" }), "5");
  expect(container.textContent).toContain("Ready: 2 songs to place, 5 hearts.");

  const path = `/custom?h=5&s=aaaaaaaaaaa1975bbbbbbbbbbb1988${KNOWN.youtubeId}${KNOWN.year}`;
  expect(screen.getByRole("link", { name: "Play it" }).getAttribute("href")).toBe(`/en${path}`);
  await userEvent.click(screen.getByRole("button", { name: "Share the game" }));
  await vi.waitFor(() =>
    expect(copied).toEqual([
      `I made a Spindle game: 2 songs, 5 hearts. When did they come out? 🎵\n${window.location.origin}${path}`,
    ]),
  );

  // Taking a song out leaves too few.
  await userEvent.click(screen.getByRole("button", { name: "Remove song 1" }));
  expect(screen.getByRole("heading", { name: "Songs (2)" })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Play it" })).toBeNull();
  expect(trackedEvents()).toContainEqual(["custom_import", { source: "videos", songs: 3 }]);
});

it("reads a YouTube playlist through the player", async () => {
  fakeYouTube.playlist = ["aaaaaaaaaaa", "bbbbbbbbbbb", KNOWN.youtubeId];
  openBuilder();
  await paste("https://www.youtube.com/playlist?list=PLfake_list-1");
  expect(await screen.findByText("Added 3 songs.")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Songs (3)" })).toBeTruthy();
  // The loader's hidden player is gone again.
  expect(document.querySelectorAll(".player-host")).toHaveLength(0);
  expect(trackedEvents()).toContainEqual(["custom_import", { source: "playlist", songs: 3 }]);
});

it.for([
  {
    name: "a playlist YouTube can't open",
    text: "https://www.youtube.com/playlist?list=PLprivate",
    message: "Couldn't read that playlist.",
    reason: "playlist",
  },
  {
    name: "a Spotify playlist",
    text: "https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M",
    message: "Spotify playlists can't be read without signing in to Spotify.",
    reason: "spotify",
  },
  {
    name: "text with no links",
    text: "my favourite songs",
    message: "No YouTube links found.",
    reason: "nothing",
  },
])("says why it can't add songs from $name", async ({ text, message, reason }) => {
  const { container } = openBuilder();
  await paste(text);
  await vi.waitFor(() => expect(container.textContent).toContain(message));
  expect(screen.getByRole("heading", { name: "Songs (0)" })).toBeTruthy();
  expect(trackedEvents()).toContainEqual(["custom_import_fail", { reason }]);
  await expectAccessible(container);
});

it("builds in Hebrew", async () => {
  const { container } = openBuilder("he");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("משחק משלכם");
  expect(
    screen.getByRole("textbox", { name: "פלייליסט או קישורים לסרטונים ביוטיוב" }),
  ).toBeTruthy();
  await expectAccessible(container);
});
