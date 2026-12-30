import type { Change } from "../domain/analysis";
import { weekday, weekOrder } from "../domain/dates";
import { DAY_NAMES } from "../domain/plan";
import type { Card } from "../state/cards";
import { levelOf } from "./charts/Heatmap";

/** The size of a phone's screen: a WhatsApp status or a story. */
export const CARD = { width: 1080, height: 1920 };

const INKS = {
  light: {
    page: "#eef0fb",
    card: "#ffffff",
    text: "#111114",
    muted: "#5d5d68",
    box: "#e8e8ef",
    done: "#4f46e5",
    was: "#d97706",
    up: "#047857",
    down: "#dc2626",
    levels: ["#e4e4ec", "#c7c9f7", "#9a9df0", "#6f6be8", "#4f46e5"],
    onLevel: "#ffffff",
  },
  dark: {
    page: "#0b0b0f",
    card: "#17171c",
    text: "#f4f4f5",
    muted: "#a1a1aa",
    box: "#2a2a31",
    done: "#818cf8",
    was: "#d97706",
    up: "#34d399",
    down: "#f87171",
    levels: ["#26262d", "#343764", "#4c5196", "#666cc6", "#818cf8"],
    onLevel: "#0b0b0f",
  },
};
export type CardTheme = keyof typeof INKS;

const PAD = 72;
const LEFT = PAD + 48;
const RIGHT = CARD.width - LEFT;
const FACES = `system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", "Noto Sans Devanagari", sans-serif, "Segoe UI Emoji", "Noto Color Emoji"`;

interface Pen {
  ctx: CanvasRenderingContext2D;
  ink: (typeof INKS)[CardTheme];
}

interface TextStyle {
  size: number;
  weight?: number;
  color?: string;
  align?: CanvasTextAlign;
  /** Written smaller to stay within this width. */
  max?: number;
  /** A name may end in … before it gets too small to read. A figure never does. */
  cut?: boolean;
}

const letters = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** One line of text with its baseline at `y`. Gives back its width. */
function write({ ctx, ink }: Pen, text: string, x: number, y: number, style: TextStyle): number {
  const { size, weight = 500, color = ink.text, align = "left", max, cut } = style;
  ctx.font = `${weight} ${size}px ${FACES}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  let line = text;
  const wide = ctx.measureText(text).width;
  if (max !== undefined && wide > max)
    ctx.font = `${weight} ${Math.max(cut ? size * 0.72 : 0, (size * max) / wide)}px ${FACES}`;
  if (cut && max !== undefined && ctx.measureText(line).width > max) {
    // By whole letters, so that no emoji or Devanagari syllable is cut in two.
    const parts = [...letters.segment(text)].map((s) => s.segment);
    while (parts.length > 1 && ctx.measureText(`${parts.join("").trimEnd()}…`).width > max)
      parts.pop();
    line = `${parts.join("").trimEnd()}…`;
  }
  ctx.fillText(line, x, y);
  return ctx.measureText(line).width;
}

function box({ ctx }: Pen, x: number, y: number, w: number, h: number, r: number, fill: string) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  ctx.fill();
}

const say = (n: number | null) => (n === null ? "–" : `${n}%`);

function changeText({ ink }: Pen, c: Change): [string, string] | null {
  if (c.way === "none") return null;
  if (c.way === "same") return ["no change", ink.muted];
  return c.way === "up"
    ? [`▲ ${Math.abs(c.by)} points`, ink.up]
    : [`▼ ${Math.abs(c.by)} points`, ink.down];
}

function drawRing(pen: Pen, hero: Extract<Card["hero"], { kind: "ring" }>, y: number): number {
  const { ctx, ink } = pen;
  const r = 150;
  const [cx, cy] = [LEFT + r, y + r];
  const arc = (color: string, share: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = 34;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, cy, r - 17, -Math.PI / 2, -Math.PI / 2 + share * 2 * Math.PI);
    ctx.stroke();
  };
  arc(ink.box, 1);
  if (hero.percent) arc(ink.done, hero.percent / 100);
  write(pen, say(hero.percent), cx, cy + 26, { size: 76, weight: 800, align: "center" });
  const x = cx + r + 56;
  write(pen, hero.text, x, cy - 6, { size: 72, weight: 800, max: RIGHT - x });
  write(pen, "done", x, cy + 52, { size: 40, color: ink.muted });
  const diff = changeText(pen, hero.change);
  if (diff)
    write(pen, `${diff[0]} vs before`, x, cy + 116, {
      size: 38,
      weight: 700,
      color: diff[1],
      max: RIGHT - x,
    });
  return y + 2 * r;
}

function drawVersus(pen: Pen, hero: Extract<Card["hero"], { kind: "versus" }>, y: number): number {
  const { ink } = pen;
  const half = (RIGHT - LEFT) / 2;
  for (const [side, x, color] of [
    [hero.now, LEFT, ink.done],
    [hero.was, LEFT + half, ink.was],
  ] as const) {
    const max = half - 40;
    box(pen, x, y, 56, 12, 6, color);
    write(pen, side.name, x, y + 66, { size: 40, weight: 700, max });
    write(pen, side.dates, x, y + 112, { size: 30, color: ink.muted, max });
    write(pen, say(side.percent), x, y + 238, { size: 124, weight: 800, max });
  }
  const diff = changeText(pen, hero.change);
  if (diff) write(pen, diff[0], LEFT, y + 312, { size: 46, weight: 700, color: diff[1] });
  return y + (diff ? 312 : 238);
}

function drawStreak(pen: Pen, hero: Extract<Card["hero"], { kind: "streak" }>, y: number): number {
  const { ink } = pen;
  const cx = CARD.width / 2;
  write(pen, hero.emoji || "🔥", cx, y + 150, { size: 160, align: "center" });
  write(pen, String(hero.count), cx, y + 420, {
    size: 260,
    weight: 800,
    align: "center",
    color: ink.done,
  });
  write(pen, `${hero.emoji ? "🔥 " : ""}${hero.text}`, cx, y + 510, {
    size: 52,
    weight: 700,
    align: "center",
  });
  return y + 510;
}

/** Weeks below each other for up to six, or beside each other for more. */
function drawDays(pen: Pen, days: NonNullable<Card["days"]>, y: number): number {
  const { ink } = pen;
  const order = weekOrder();
  const place = (date: string) => order.indexOf(weekday(date));
  const lead = place(days[0]?.date ?? "");
  const weeks = Math.ceil((lead + days.length) / 7);
  const wide = RIGHT - LEFT;
  const color = (percent: number | null | undefined) => {
    const level = levelOf(percent ?? null);
    return level === null ? null : (ink.levels[level] ?? ink.done);
  };
  if (weeks > 6) {
    const step = Math.min(wide / weeks, 60);
    // Years on end: the squares would be dust.
    if (step < 6) return y - 48;
    days.forEach((d, i) => {
      const x = LEFT + Math.floor((lead + i) / 7) * step;
      const fill = color(d.percent) ?? ink.box;
      pen.ctx.globalAlpha = d.percent === undefined || d.percent === null ? 0.45 : 1;
      box(pen, x, y + place(d.date) * step, step * 0.84, step * 0.84, step * 0.2, fill);
      pen.ctx.globalAlpha = 1;
    });
    return y + 7 * step;
  }
  const step = wide / 7;
  const high = 82;
  order.forEach((day, i) => {
    write(pen, DAY_NAMES[day] ?? "", LEFT + (i + 0.5) * step, y + 24, {
      size: 26,
      color: ink.muted,
      align: "center",
    });
  });
  days.forEach((d, i) => {
    const x = LEFT + ((lead + i) % 7) * step + 4;
    const top = y + 44 + Math.floor((lead + i) / 7) * high;
    const fill = color(d.percent);
    const strong = (levelOf(d.percent ?? null) ?? 0) >= 3;
    if (fill) box(pen, x, top, step - 8, high - 8, 18, fill);
    write(pen, String(Number(d.date.slice(8))), x + step / 2 - 4, top + 48, {
      size: 32,
      weight: fill ? 700 : 400,
      align: "center",
      color: fill ? (strong ? ink.onLevel : ink.text) : ink.muted,
    });
  });
  return y + 44 + weeks * high;
}

function drawFacts(pen: Pen, facts: Card["facts"], y: number): number {
  const gap = 20;
  const w = (RIGHT - LEFT - gap * (facts.length - 1)) / facts.length;
  facts.forEach((f, i) => {
    const x = LEFT + i * (w + gap);
    box(pen, x, y, w, 132, 26, pen.ink.box);
    write(pen, f.name, x + 24, y + 48, { size: 28, color: pen.ink.muted, max: w - 48 });
    write(pen, f.value, x + 24, y + 100, { size: 38, weight: 700, max: w - 48 });
  });
  return y + 132;
}

/** As many rows as there is room for above `bottom`, and how many there are besides. */
function drawRows(pen: Pen, rows: NonNullable<Card["rows"]>, y: number, bottom: number) {
  const { ink } = pen;
  const pair = rows.list.some((r) => r.was !== undefined);
  const high = pair ? 104 : 84;
  const fits = (space: number) => Math.floor(space / high);
  const space = bottom - y - 60;
  const all = rows.list.length <= fits(space);
  const room = all ? rows.list.length : fits(space - 40);
  if (room < 1) return;
  write(pen, rows.title, LEFT, y + 34, { size: 32, weight: 700, color: ink.muted });
  const wide = RIGHT - LEFT;
  rows.list.slice(0, room).forEach((r, i) => {
    const top = y + 60 + i * high;
    const value = pair ? `${say(r.was ?? null)} → ${say(r.now)}` : say(r.now);
    const used = write(pen, value, RIGHT, top + 34, { size: 34, weight: 700, align: "right" });
    write(pen, r.name, LEFT, top + 34, { size: 34, max: wide - used - 32, cut: true });
    const bar = (at: number, percent: number, color: string) => {
      box(pen, LEFT, at, wide, 14, 7, ink.box);
      if (percent > 0) box(pen, LEFT, at, Math.max(14, (wide * percent) / 100), 14, 7, color);
    };
    bar(top + 50, r.now, ink.done);
    if (pair) bar(top + 68, r.was ?? 0, ink.was);
  });
  if (!all)
    write(pen, `and ${rows.list.length - room} more`, LEFT, y + 60 + room * high + 30, {
      size: 30,
      color: ink.muted,
    });
}

/** Paints a card on a canvas of the size of `CARD`. */
export function drawCard(ctx: CanvasRenderingContext2D, card: Card, theme: CardTheme): void {
  const pen: Pen = { ctx, ink: INKS[theme] };
  ctx.textBaseline = "alphabetic";
  box(pen, 0, 0, CARD.width, CARD.height, 0, pen.ink.page);
  box(pen, PAD, PAD, CARD.width - 2 * PAD, CARD.height - 2 * PAD, 56, pen.ink.card);
  const max = RIGHT - LEFT;
  let y = PAD + 118;
  const cut = card.hero.kind === "streak"; // The name of a habit. The others have dates.
  write(pen, card.title, LEFT, y, { size: 66, weight: 800, max, cut });
  if (card.sub) {
    y += 56;
    write(pen, card.sub, LEFT, y, { size: 36, color: pen.ink.muted, max });
  }
  y += 56;
  const { hero } = card;
  if (hero.kind === "ring") y = drawRing(pen, hero, y);
  else if (hero.kind === "versus") y = drawVersus(pen, hero, y);
  else y = drawStreak(pen, hero, y);
  y = drawFacts(pen, card.facts, y + 48);
  if (card.days) y = drawDays(pen, card.days, y + 48);
  if (card.rows) drawRows(pen, card.rows, y + 44, CARD.height - PAD - 40);
}
