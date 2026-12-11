// Each move depends on the previous one, so the loops click one step at a time.
/* oxlint-disable no-await-in-loop */
import { fireEvent, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";
import { CustomScreen } from "@/components/custom/CustomScreen";
import { type CustomGame, customPath } from "@/lib/custom/customLink";
import { customCurrent, customLine, customOrder, customRun } from "@/lib/custom/customState";
import { gapToSlot, slotToGap, stackSizes } from "@/lib/line/stacks";
import { correctSlot, isSlotCorrect } from "@/lib/line/timeline";
import { expectAccessible } from "@/test/expectAccessible";
import { trackedEvents } from "@/test/fakes/fakeAnalytics";
import { fakeClipboard } from "@/test/fakes/fakeClipboard";
import { fakeYouTube } from "@/test/fakes/fakeYouTube";
import { moveRecordTo, playSong } from "@/test/input/recordControls";
import { renderIn } from "@/test/renderIn";
import { savedData } from "@/test/savedData";
import { setupGameTests } from "@/test/setupGameTests";

setupGameTests();

/** Five made-up videos, ten years apart: four to place and a starting year. Two hearts. */
const GAME: CustomGame = {
  hearts: 2,
  songs: [
    { youtubeId: "aaaaaaaaaaa", year: 1970 },
    { youtubeId: "bbbbbbbbbbb", year: 1980 },
    { youtubeId: "ccccccccccc", year: 1990 },
    { youtubeId: "ddddddddddd", year: 2000 },
    { youtubeId: "eeeeeeeeeee", year: 2010 },
  ],
};

function open(lang: "en" | "he" = "en") {
  window.history.replaceState(null, "", `/${lang}${customPath(GAME)}`);
  return renderIn(lang, <CustomScreen />);
}

/** Place the current song right or wrong, then let the record animation end. */
async function place(right: boolean, container: HTMLElement) {
  const run = customRun(savedData(), GAME)!;
  const song = customCurrent(GAME, run)!;
  const line = customLine(GAME, run, { title: "", artist: "" });
  const sizes = stackSizes(line);
  const good = slotToGap(sizes, correctSlot(line, song.year));
  const bad = [0, sizes.length].find((g) => !isSlotCorrect(line, gapToSlot(sizes, g), song.year))!;
  await playSong();
  await moveRecordTo(container, right ? good : bad);
  await userEvent.click(screen.getByRole("button", { name: /^Place it: / }));
  fireEvent.animationEnd(container.querySelector(".deck-swap")!);
}

function hearts() {
  return screen.getByRole("img", { name: /hearts left$/ }).getAttribute("aria-label");
}

it("opens the game in its link, with its starting year and hearts", async () => {
  const { container } = open();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Custom game");
  expect(container.textContent).toContain(
    `4 songs to place. Your line starts at ${customOrder(GAME).anchorYear}`,
  );
  expect(hearts()).toBe("2 of 2 hearts left");
  expect(screen.getByText("Song 1 of 4")).toBeTruthy();
  // The link stays, so a reload opens the same game.
  expect(window.location.search).toBe(customPath(GAME).slice("/custom".length));
  expect(screen.getByRole("button", { name: "Play the song to place it" })).toHaveProperty(
    "disabled",
    true,
  );
  await expectAccessible(container);
});

it("plays until the hearts run out, names songs as YouTube does, and shares the game", async () => {
  const copied = fakeClipboard();
  const { container } = open();
  await place(true, container);
  // The song wasn't one Spindle knows, so it's named as YouTube calls it, after it's placed.
  expect(container.textContent).toContain("✅ Correct!");
  expect(container.textContent).toContain("“Fake Video (Official Audio)” by Fake Channel");
  await place(false, container);
  expect(hearts()).toBe("1 of 2 hearts left");
  expect(container.textContent).toContain("You lost a heart.");
  await expectAccessible(container);

  await place(false, container);
  expect(container.textContent).toContain("Out of hearts!");
  expect(container.textContent).toContain("1 of 4 songs placed right");
  expect(screen.getByRole("group", { name: /^Your timeline/ }).textContent).toContain(
    "Fake Video (Official Audio)",
  );
  await expectAccessible(container);

  await userEvent.click(screen.getByRole("button", { name: "Share result" }));
  await vi.waitFor(() =>
    expect(copied).toEqual([
      `Spindle custom game · 1/4 🎵\n🟩🟥🟥\nSame songs. Can you beat me? 🎯\n${window.location.origin}${customPath(GAME)}`,
    ]),
  );
  expect(screen.getByRole("link", { name: "Make your own game" }).getAttribute("href")).toBe(
    "/en/custom",
  );

  await userEvent.click(screen.getByRole("button", { name: "Play again" }));
  expect(hearts()).toBe("2 of 2 hearts left");
  expect(screen.getByText("Song 1 of 4")).toBeTruthy();
});

it("ends when every song is placed, and sends analytics without song details", async () => {
  const { container } = open();
  for (let i = 0; i < 4; i++) {
    await place(true, container);
  }
  expect(container.textContent).toContain("That's every song!");
  expect(container.textContent).toContain("4 of 4 songs placed right");
  const mode = "custom";
  expect(trackedEvents()).toEqual([
    ["game_open", { mode, status: "new" }],
    ...[1, 2, 3, 4].flatMap((turn) => [
      ["song_play", { mode, turn }],
      ["song_place", { mode, turn, correct: true }],
    ]),
    ["game_complete", { mode, score: 4, total: 4 }],
  ]);
});

it("keeps a game in progress after a reload", async () => {
  const first = open();
  await place(false, first.container);
  first.unmount();
  open();
  expect(hearts()).toBe("1 of 2 hearts left");
  expect(screen.getByText("Song 2 of 4")).toBeTruthy();
  expect(trackedEvents().at(-1)).toEqual(["game_open", { mode: "custom", status: "in_progress" }]);
});

it("offers a different song when a video won't play, at no cost", async () => {
  open();
  await playSong();
  fakeYouTube.failVideo();
  await userEvent.click(await screen.findByRole("button", { name: "Give me a different song" }));
  expect(hearts()).toBe("2 of 2 hearts left");
  expect(screen.getByText("Song 2 of 4")).toBeTruthy();
  expect(savedData().custom?.skipped).toHaveLength(1);
});

it("plays in Hebrew", async () => {
  const { container } = open("he");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("משחק משלכם");
  expect(screen.getByText("שיר 1 מתוך 4")).toBeTruthy();
  await expectAccessible(container);
});

it("opens the builder, saying so, when the link is broken", async () => {
  window.history.replaceState(null, "", "/en/custom?h=3&s=broken");
  const { container } = renderIn("en", <CustomScreen />);
  expect(container.textContent).toContain("This game link doesn't work.");
  expect(screen.getByRole("textbox", { name: "YouTube playlist or video links" })).toBeTruthy();
  await expectAccessible(container);
});
