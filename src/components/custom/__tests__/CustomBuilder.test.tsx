import { screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { CustomScreen } from "@/components/custom/CustomScreen";
import { SONGS } from "@/lib/catalog/songs";
import { expectAccessible } from "@/test/expectAccessible";
import { trackedEvents } from "@/test/fakes/fakeAnalytics";
import { fakeClipboard } from "@/test/fakes/fakeClipboard";
import { fakeYouTube } from "@/test/fakes/fakeYouTube";
import { renderIn } from "@/test/renderIn";
import { setupGameTests } from "@/test/setupGameTests";

setupGameTests();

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

it("makes a game from video links: years, hearts, then share or play", async () => {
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
  // A song Spindle knows comes named and with its year.
  expect(container.textContent).toContain(KNOWN.title);
  expect(screen.getByRole("spinbutton", { name: "Release year of song 3" })).toHaveProperty(
    "value",
    String(KNOWN.year),
  );
  expect(container.textContent).toContain("2 songs still need a year.");

  await userEvent.fill(screen.getByRole("spinbutton", { name: "Release year of song 1" }), "1975");
  await userEvent.fill(screen.getByRole("spinbutton", { name: "Release year of song 2" }), "1988");
  await userEvent.selectOptions(screen.getByRole("combobox", { name: "Hearts" }), "5");
  expect(container.textContent).toContain("Ready: 2 songs to place, 5 hearts.");
  await expectAccessible(container);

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
