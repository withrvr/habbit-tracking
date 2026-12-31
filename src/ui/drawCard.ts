import type { Change } from "../domain/analysis";
import { mix, type Palette, textOn } from "../domain/colors";
import { weekday, weekOrder } from "../domain/dates";
import { DAY_NAMES } from "../domain/plan";
import type { Card } from "../state/cards";
import { levelOf } from "./charts/Heatmap";

/** The size of a phone's screen: a WhatsApp status or a story. */
export const CARD = { width: 1080, height: 1920 };

const LEFT = 72;
const RIGHT = CARD.width - LEFT;
export const CARD_FONT = `700 40px "Bricolage Grotesque"`;
const FACES = `"Bricolage Grotesque", system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", "Noto Sans Devanagari", sans-serif, "Segoe UI Emoji", "Noto Color Emoji"`;

interface Pen {
  ctx: CanvasRenderingContext2D;
  ink: Palette;
  /** Waves where the full part ends, or a straight line. */
  water: boolean;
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
  const wideAt = (px: number) => {
    ctx.font = `${weight} ${px}px ${FACES}`;
    return ctx.measureText(text).width;
  };
  ctx.fillStyle = color;
  ctx.textAlign = align;
  let line = text;
  let wide = wideAt(size);
  // The font draws small letters a little wider, so one step down may not be enough.
  const least = cut ? size * 0.72 : 1;
  for (let px = size; max !== undefined && wide > max && px > least; wide = wideAt(px))
    px = Math.max(least, Math.floor((px * max) / wide));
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
    ? [`▲ ${Math.abs(c.by)} points`, ink.good]
    : [`▼ ${Math.abs(c.by)} points`, ink.danger];
}

/**
 * The block of the app that fills up from below, its water held still: two quiet waves, and the full
 * part in front of them. `draw` puts the text on what is empty and, cut along the wave, on what is full.
 */
function fillBlock(
  pen: Pen,
  [x, y, w, h, r]: [x: number, y: number, w: number, h: number, r: number],
  percent: number | null,
  draw: (pen: Pen) => void,
) {
  const { ctx, ink } = pen;
  const level = (percent ?? 0) / 100;
  /** Up to the wave: none of it shows at 0, and nothing is missing at 100. */
  const water = (high: number, from: number, fill: string, on?: Pen) => {
    const top = y + (h + high) * (1 - level) - high / 2;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    for (let at = 0; at <= w; at += 4) {
      const t = (at / 900) * 2 * Math.PI + from;
      ctx.lineTo(x + at, top - (high / 2) * (0.6 * Math.sin(t) + 0.4 * Math.sin(2 * t + 1.9)));
    }
    ctx.lineTo(x + w, y + h);
    ctx.clip();
    box(pen, x, y, w, h, r, fill);
    if (on) draw(on);
    ctx.restore();
  };
  box(pen, x, y, w, h, r, ink.soft);
  if (pen.water) {
    water(74, 1, mix(ink.accent, ink.soft, 0.18));
    water(50, 3, mix(ink.accent, ink.soft, 0.35));
  }
  draw(pen);
  water(pen.water ? 34 : 0, 5, ink.accent, {
    ...pen,
    ink: { ...ink, text: ink.onAccent, muted: ink.onAccent },
  });
}

/** The name of the picture, and the dates and pages below it. */
function drawTitle(pen: Pen, card: Card) {
  const max = RIGHT - LEFT;
  const cut = card.hero.kind === "streak"; // The name of a habit. The others have dates.
  write(pen, card.title, LEFT, 140, { size: 64, weight: 700, max, cut });
  if (card.sub) write(pen, card.sub, LEFT, 196, { size: 36, color: pen.ink.muted, max });
}

function drawDay(pen: Pen, card: Card, hero: Extract<Card["hero"], { kind: "ring" }>): number {
  const high = 660;
  fillBlock(pen, [0, 0, CARD.width, high, 0], hero.percent, (on) => {
    drawTitle(on, card);
    write(on, say(hero.percent), LEFT - 12, 520, { size: 330, weight: 700 });
    const used = write(on, `${hero.text} done`, LEFT, 608, { size: 46, weight: 600 });
    const diff = changeText(on, hero.change);
    const max = RIGHT - LEFT - used - 40;
    if (diff) write(on, `${diff[0]} vs before`, RIGHT, 608, { size: 38, align: "right", max });
  });
  return high;
}

function drawVersus(pen: Pen, card: Card, hero: Extract<Card["hero"], { kind: "versus" }>): number {
  drawTitle(pen, card);
  const gap = 24;
  const wide = (RIGHT - LEFT - gap) / 2;
  const [top, high] = [250, 520];
  for (const [side, x, on] of [
    [hero.now, LEFT, pen],
    // The time before is grey, as everywhere.
    [
      hero.was,
      LEFT + wide + gap,
      { ...pen, ink: { ...pen.ink, accent: pen.ink.edge, onAccent: textOn(pen.ink.edge) } },
    ],
  ] as const) {
    const max = wide - 64;
    fillBlock(on, [x, top, wide, high, 40], side.percent, (part) => {
      write(part, side.name, x + 32, top + 70, { size: 40, weight: 700, max });
      write(part, side.dates, x + 32, top + 116, { size: 30, color: part.ink.muted, max });
      write(part, say(side.percent), x + 28, top + high - 44, { size: 170, weight: 700, max });
    });
  }
  const diff = changeText(pen, hero.change);
  if (!diff) return top + high;
  write(pen, diff[0], LEFT, top + high + 76, { size: 46, weight: 700, color: diff[1] });
  return top + high + 76;
}

function drawStreak(pen: Pen, card: Card, hero: Extract<Card["hero"], { kind: "streak" }>): number {
  const high = 1180;
  const max = RIGHT - LEFT;
  fillBlock(pen, [0, 0, CARD.width, high, 0], 100, (on) => {
    drawTitle(on, card);
    write(on, hero.emoji || "🔥", LEFT, 520, { size: 150 });
    write(on, String(hero.count), LEFT - 20, 960, { size: 520, weight: 700, max });
    write(on, `${hero.emoji ? "🔥 " : ""}${hero.text}`, LEFT, 1080, { size: 58, weight: 700, max });
  });
  return high;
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
    return level === null ? null : (ink.levels[level] ?? ink.accent);
  };
  if (weeks > 6) {
    const step = Math.min(wide / weeks, 60);
    // Years on end: the squares would be dust.
    if (step < 6) return y - 48;
    days.forEach((d, i) => {
      const x = LEFT + Math.floor((lead + i) / 7) * step;
      const fill = color(d.percent) ?? ink.soft;
      pen.ctx.globalAlpha = d.percent === undefined || d.percent === null ? 0.45 : 1;
      box(pen, x, y + place(d.date) * step, step * 0.84, step * 0.84, step * 0.2, fill);
      pen.ctx.globalAlpha = 1;
    });
    return y + 7 * step;
  }
  const step = wide / 7;
  // Six weeks below a tall streak have to share what is left.
  const high = Math.min(82, (CARD.height - LEFT - y - 44) / weeks);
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
    if (fill) box(pen, x, top, step - 8, high - 8, 18, fill);
    write(pen, String(Number(d.date.slice(8))), x + step / 2 - 4, top + high / 2 + 7, {
      size: 32,
      weight: fill ? 700 : 400,
      align: "center",
      color: fill ? textOn(fill) : ink.muted,
    });
  });
  return y + 44 + weeks * high;
}

function drawFacts(pen: Pen, facts: Card["facts"], y: number): number {
  const gap = 20;
  const w = (RIGHT - LEFT - gap * (facts.length - 1)) / facts.length;
  facts.forEach((f, i) => {
    const x = LEFT + i * (w + gap);
    box(pen, x, y, w, 5, 0, pen.ink.text);
    write(pen, f.name, x, y + 50, { size: 30, color: pen.ink.muted, max: w });
    write(pen, f.value, x, y + 104, { size: 48, weight: 700, max: w });
  });
  return y + 110;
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
      box(pen, LEFT, at, wide, 14, 7, ink.soft);
      if (percent > 0) box(pen, LEFT, at, Math.max(14, (wide * percent) / 100), 14, 7, color);
    };
    bar(top + 50, r.now, ink.accent);
    if (pair) bar(top + 68, r.was ?? 0, ink.edge);
  });
  if (!all)
    write(pen, `and ${rows.list.length - room} more`, LEFT, y + 60 + room * high + 30, {
      size: 30,
      color: ink.muted,
    });
}

/** Paints a card on a canvas of the size of `CARD`, in the colours of a theme. */
export function drawCard(
  ctx: CanvasRenderingContext2D,
  card: Card,
  ink: Palette,
  water: boolean,
): void {
  const pen: Pen = { ctx, ink, water };
  const { hero } = card;
  ctx.textBaseline = "alphabetic";
  box(pen, 0, 0, CARD.width, CARD.height, 0, ink.bg);
  let y =
    hero.kind === "ring"
      ? drawDay(pen, card, hero)
      : hero.kind === "versus"
        ? drawVersus(pen, card, hero)
        : drawStreak(pen, card, hero);
  y = drawFacts(pen, card.facts, y + 64);
  if (card.days) y = drawDays(pen, card.days, y + 56);
  if (card.rows) drawRows(pen, card.rows, y + 44, CARD.height - 56);
}
