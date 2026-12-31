/**
 * The film, scene by scene. Times are in seconds from the start of the scene; lengths are in beats
 * of half a second, so that every cut is on the music (music.mjs reads this file too).
 *
 * An element is found by "selector" or by "selector|text", where the text is in what it says or in
 * its label. What a scene does is done to the real app, in a frame of its own.
 */
export const BEAT = 0.5;
export const FPS = 60;
export const SIZE = { width: 1080, height: 1350 };
export const NOW = "2026-12-31T09:20:00";

/** Done by the morning; later scenes see more of the day. */
const MORE = ["water", "meditate", "medicine", "focus", "fruit", "language"];

export const SCENES = [
  { name: "hook", beats: 8, captions: [] },
  {
    name: "today",
    beats: 14,
    hash: "#/today",
    enter: "up",
    captions: [
      { at: 0.4, to: 2.6, text: "What's next is always on top." },
      { at: 2.8, text: "Tap it, and the day fills up." },
    ],
    does: [
      { at: 1.4, tap: ".next button|Done" },
      { at: 2.0, tap: ".next button|Done" },
      { at: 2.3, scroll: 440, for: 0.5 },
      { at: 3.4, tap: ".habit-row|Meditate" },
      { at: 3.95, tap: ".habit-row|Drink water" },
      { at: 4.3, scroll: 0, for: 0.6 },
      { at: 5.5, tap: ".next button|Done" },
      { at: 6.1, tap: ".next button|Done" },
    ],
  },
  {
    name: "add",
    beats: 10,
    hash: "#/today",
    captions: [{ at: 0.4, text: "Add a habit in seconds." }],
    does: [
      { at: 0.9, tap: "button|Add" },
      { at: 1.45, tap: "dialog button|New habit" },
      { at: 1.75, type: "✍️", into: "dialog .emoji-field input", for: 0.01 },
      { at: 1.8, type: "Journal", into: 'dialog input[placeholder^="e.g."]', for: 0.7 },
      { at: 2.9, tap: "dialog button|Weekdays" },
      { at: 3.5, tap: "dialog .btn-primary|Add" },
      { at: 3.8, scroll: ".habit-row|Journal", above: 300, for: 0.8 },
    ],
  },
  {
    name: "templates",
    beats: 5,
    hash: "#/templates",
    captions: [{ at: 0.4, text: "Or start from a template." }],
    does: [{ at: 0.9, scroll: 190, for: 1.4 }],
  },
  {
    name: "sort",
    beats: 8,
    hash: "#/today",
    scroll: 500,
    captions: [{ at: 0.4, text: "Hold it, and drag it anywhere." }],
    does: [{ at: 0.9, drag: ".habit-row|Deep work", to: ".habit-row|Drink water", for: 1.7 }],
  },
  {
    name: "week",
    beats: 10,
    hash: "#/week",
    captions: [
      { at: 0.4, to: 2.3, text: "See your whole week." },
      { at: 2.6, text: "And every day of the month." },
    ],
    does: [
      { at: 0.9, scroll: 150, for: 0.7 },
      { at: 1.65, scroll: 0, for: 0.4 },
      { at: 2.6, tap: ".segments button|Month, button|Month, a|Month" },
    ],
    data: MORE,
  },
  {
    name: "stats",
    beats: 12,
    hash: "#/stats",
    captions: [
      { at: 0.4, to: 2.8, text: "See how it really goes." },
      { at: 3.1, text: "A whole year, day by day." },
    ],
    does: [
      { at: 1.3, scroll: "h2|Plan and done", for: 1.3 },
      { at: 3.0, scroll: "h2|day by day", for: 1.4 },
      { at: 4.2, pan: ".heatmap", for: 1.5 },
    ],
    data: MORE,
  },
  {
    name: "compare",
    beats: 7,
    hash: "#/compare/year/year-1",
    captions: [{ at: 0.4, text: "This year against last year." }],
    does: [{ at: 1.0, scroll: "h2|side by side", for: 1.5 }],
    data: MORE,
  },
  {
    name: "streak",
    beats: 6,
    hash: "#/stats/habit/read",
    captions: [{ at: 0.4, text: "Keep a streak alive." }],
    does: [{ at: 1.2, scroll: 120, for: 1.2 }],
    data: MORE,
  },
  {
    name: "notes",
    beats: 7,
    hash: "#/notes",
    captions: [
      { at: 0.4, to: 1.7, text: "Write down how it went." },
      { at: 1.9, text: "And find it again." },
    ],
    does: [
      { at: 1.9, type: "guitar", into: 'input[type="search"], .search input, input', for: 0.7 },
    ],
  },
  {
    name: "reports",
    beats: 8,
    hash: "#/report/morning",
    captions: [
      { at: 0.4, to: 1.9, text: "A brief in the morning." },
      { at: 2.1, text: "A report at night." },
    ],
    does: [{ at: 1.95, go: "#/report/eod" }],
    data: MORE,
  },
  {
    name: "share",
    beats: 8,
    hash: "#/share/summary/month",
    captions: [
      { at: 0.4, to: 1.9, text: "Share it as a picture." },
      { at: 2.1, text: "Or print a sheet." },
    ],
    does: [
      { at: 0.8, scroll: 420, for: 0.9 },
      { at: 1.95, go: "#/print" },
    ],
    data: MORE,
  },
  {
    name: "settings",
    beats: 6,
    hash: "#/settings",
    captions: [{ at: 0.4, text: "Make it work your way." }],
    does: [{ at: 1.0, scroll: 900, for: 1.8 }],
  },
  {
    name: "backup",
    beats: 7,
    hash: "#/backup",
    captions: [
      { at: 0.4, to: 1.7, text: "Nothing leaves your phone." },
      { at: 1.9, text: "A backup is one file." },
    ],
    does: [{ at: 1.9, tap: "button|Download backup", show: true }],
  },
  {
    name: "screens",
    beats: 8,
    enter: "screens",
    captions: [{ at: 0.4, text: "On tablet and desktop. In the dark, too." }],
    data: MORE,
  },
  {
    name: "install",
    beats: 12,
    hash: "#/today",
    captions: [{ at: 0.3, to: 2.5, text: "Install it: one tap away." }],
    data: "all",
  },
];

let start = 0;
for (const scene of SCENES) {
  scene.start = start;
  scene.length = scene.beats * BEAT;
  start += scene.length;
}
export const LENGTH = start;
