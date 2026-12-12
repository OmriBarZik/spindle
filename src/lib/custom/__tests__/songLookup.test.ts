import { expect, it } from "vitest";
import {
  earliestGroupYear,
  earliestYear,
  guessSongs,
  musicBrainzQuery,
  releaseGroupQuery,
} from "@/lib/custom/songLookup";

it.for([
  {
    name: "artist - title, with extras",
    video: "Rick Astley - Never Gonna Give You Up (Official Music Video)",
    channel: "Rick Astley",
    first: { artist: "Rick Astley", title: "Never Gonna Give You Up" },
  },
  {
    name: "a Topic channel's audio upload",
    video: "Stand By Me",
    channel: "Ben E. King - Topic",
    first: { artist: "Ben E. King", title: "Stand By Me" },
  },
  {
    name: "a featured artist and a bar",
    video: "Calvin Harris - This Is What You Came For ft. Rihanna | HD",
    channel: "CalvinHarrisVEVO",
    first: { artist: "Calvin Harris", title: "This Is What You Came For" },
  },
  {
    name: "a Hebrew name with a long dash",
    video: "גזוז – לכבוד הקיץ [קליפ]",
    channel: "Gazoz",
    first: { artist: "גזוז", title: "לכבוד הקיץ" },
  },
  {
    name: "no dash: the channel is the artist",
    video: "Bohemian Rhapsody (Remastered 2011)",
    channel: "Queen Official",
    first: { artist: "Queen", title: "Bohemian Rhapsody" },
  },
])("lookup: reads which song a video is from $name", ({ video, channel, first }) => {
  expect(guessSongs(video, channel)[0]).toEqual(first);
});

it("lookup: tries the first of several artists, a bar as the split, and the last of many parts", () => {
  expect(guessSongs("Rihanna, Calvin Harris - We Found Love (Audio)", "RihannaVEVO")).toEqual([
    { title: "We Found Love", artist: "Rihanna, Calvin Harris" },
    { title: "We Found Love", artist: "Rihanna" },
    { title: "Rihanna, Calvin Harris", artist: "We Found Love" },
  ]);
  expect(guessSongs("Passenger | Let Her Go (Official Video)", "Passenger")[0]).toEqual({
    title: "Let Her Go",
    artist: "Passenger",
  });
  expect(guessSongs("Ivri Lider - עברי לידר - ואולי", "Helicon")[0]).toEqual({
    title: "ואולי",
    artist: "Ivri Lider",
  });
});

it("lookup: the original single can be older than every recording listed", () => {
  const groups = [
    { title: "Bad Moon Rising", score: 100, "first-release-date": "1969-04" },
    {
      title: "Bad Moon Rising",
      score: 100,
      "secondary-types": ["Live"],
      "first-release-date": "1968",
    },
    {
      title: "Bad Moon Rising",
      score: 100,
      "secondary-types": ["Compilation"],
      "first-release-date": "1960",
    },
    { title: "Green River", score: 100, "first-release-date": "1969-08" },
  ];
  expect(earliestGroupYear(groups, "Bad Moon Rising")).toBe(1969);
  expect(releaseGroupQuery({ title: "Bad Moon Rising", artist: "CCR" })).toBe(
    'releasegroup:"Bad Moon Rising" AND artist:"CCR"',
  );
});

it("lookup: a dashed name also tries the other way round", () => {
  expect(guessSongs("Never Gonna Give You Up - Rick Astley", "x")).toEqual([
    { title: "Rick Astley", artist: "Never Gonna Give You Up" },
    { title: "Never Gonna Give You Up", artist: "Rick Astley" },
  ]);
  expect(musicBrainzQuery({ title: 'Say "Hi"', artist: "AC/DC" })).toBe(
    'recording:"Say Hi" AND artist:"AC/DC"',
  );
});

it("lookup: takes the earliest release of the same song, skipping weak matches and videos", () => {
  const found = [
    { title: "Stand by Me", score: 96, "first-release-date": "1987" },
    { title: "Stand By Me", score: 100, "first-release-date": "1961-04" },
    { title: "Stand by Me (live)", score: 95, "first-release-date": "1955" },
    { title: "Stand By Me", score: 100, disambiguation: "demo", "first-release-date": "1957" },
    { title: "Stand By Me (Remastered)", score: 98, "first-release-date": "1999" },
    { title: "Stand By Me", score: 60, "first-release-date": "1950" },
    { title: "Stand By Me", score: 99, video: true, "first-release-date": "1958" },
    { title: "Stand By Me", score: 99 },
  ];
  expect(earliestYear(found, "Stand By Me")).toBe(1961);
  expect(earliestYear(found, "Something Else")).toBeUndefined();
});
