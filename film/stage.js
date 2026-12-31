/** Draws any moment of the film. Everything here is worked out from the time; nothing runs alone. */
import { SCENES } from "./storyboard.mjs";

const $ = (selector) => document.querySelector(selector);
const clamp = (n) => Math.min(1, Math.max(0, n));
/** How far a movement of `length` seconds from `start` on has come, 0 to 1. */
const part = (t, start, length) => clamp((t - start) / length);
const out = (p) => 1 - (1 - p) ** 4;
const inOut = (p) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2);
const mix = (a, b, p) => a + (b - a) * p;

const PHONE = { width: 390, height: 700, scale: 1.45 };
const EDGE = 9;
const TOP = 268;
const devices = new Map();

/* ---- the water behind it all ---- */

/** The first day fills in four ticks; then the film itself fills up, from start to end. */
function level(T) {
  const last = SCENES.at(-1);
  if (T < 4.3) {
    const ticks = [0.5, 1, 1.5, 2].reduce((sum, at) => sum + out(part(T, at, 0.55)), 0);
    return mix(ticks / 4, 0.07, inOut(part(T, 3.6, 0.9)));
  }
  const run = mix(0.07, 0.86, part(T, 4.3, last.start - 4.3));
  return mix(mix(run, 0.07, 1 - part(T, 3.6, 0.9)), 1, inOut(part(T, last.start + 2.7, 0.9)));
}

function hook(T) {
  const hidden = T > 4.6;
  $("#hook").style.display = hidden ? "none" : "";
  if (hidden) return;
  const gone = inOut(part(T, 2.35, 0.5));
  $("#hook-title").style.transform = `translateY(${-60 * gone}px)`;
  $("#hook-title").style.opacity = 1 - gone;
  $("#hook-day").style.transform = `translateY(${80 * gone}px)`;
  $("#hook-day").style.opacity = 1 - gone;
  const count = [0.5, 1, 1.5, 2].reduce((sum, at) => sum + 25 * out(part(T, at, 0.5)), 0);
  $("#hook-number span").textContent = Math.round(count);
  [...$("#hook-habits").children].forEach((el, i) => {
    const p = part(T, 0.5 + i * 0.5, 0.35);
    const pop = p > 0 && p < 1 ? Math.sin(p * Math.PI) * 0.13 : 0;
    el.style.background = p > 0 ? "var(--text)" : "transparent";
    el.style.transform = `scale(${1 + pop})`;
  });
  const come = out(part(T, 2.6, 0.6));
  const leave = inOut(part(T, 3.75, 0.5));
  const name = $("#hook-name");
  name.style.opacity = come * (1 - leave);
  name.style.transform = `translateY(${60 * (1 - come) - 120 * leave}px) scale(${mix(0.9, 1, come)})`;
}

/* ---- words ---- */

const captions = SCENES.flatMap((scene) =>
  scene.captions.map((c) => {
    const el = document.createElement("div");
    el.className = "caption";
    const line = document.createElement("p");
    el.append(line);
    for (const word of c.text.split(" ")) {
      const span = document.createElement("span");
      const i = document.createElement("i");
      i.textContent = word;
      span.append(i);
      line.append(span, " ");
    }
    $("#captions").append(el);
    return {
      el,
      words: [...el.querySelectorAll("i")],
      from: scene.start + c.at,
      to: scene.start + (c.to ?? scene.length + 0.05),
    };
  }),
);

function words(T) {
  for (const { el, words, from, to } of captions) {
    const shown = T >= from && T <= to + 0.35;
    el.style.display = shown ? "" : "none";
    if (!shown) continue;
    words.forEach((word, i) => {
      const come = out(part(T, from + i * 0.05, 0.5));
      const go = part(T, to - 0.05 + i * 0.015, 0.25) ** 2;
      word.style.transform = `translateY(${115 * (1 - come) - 115 * go}%)`;
    });
  }
}

/* ---- devices ---- */

function build(name, { width, height, home }) {
  const el = document.createElement("div");
  el.className = "device";
  el.innerHTML = `<div class="glass" style="width:${width}px;height:${height}px"></div>`;
  const glass = el.firstElementChild;
  const frame = document.createElement("iframe");
  frame.width = width;
  frame.height = height;
  glass.append(frame);
  if (home) {
    const clock = "<p>9:20<small>Thursday 31 December</small></p>";
    const icons = clock + "<b></b>".repeat(13);
    const app = `<figure><img src="../icons/icon-192.png" alt="">Habits</figure>`;
    glass.insertAdjacentHTML("beforeend", `<div class="home">${icons}${app}<b></b><b></b></div>`);
  }
  glass.insertAdjacentHTML("beforeend", `<div class="ripple"></div><div class="finger"></div>`);
  $("#devices").append(el);
  const device = { name, el, glass, frame, width, height, finger: null, moves: [], scrolls: [] };
  devices.set(name, device);
  return device;
}

export function load(name, options, url) {
  const device = build(name, { ...PHONE, ...options });
  return new Promise((resolve) => {
    device.frame.onload = () => {
      const style = device.frame.contentDocument.createElement("style");
      style.textContent =
        "*{caret-color:transparent!important;scroll-behavior:auto!important}html{scrollbar-width:none}";
      device.frame.contentDocument.head.append(style);
      resolve();
    };
    device.frame.src = url;
  });
}

const find = (doc, query) => {
  for (const one of query.split(", ")) {
    const [selector, text] = one.split("|");
    const all = [...doc.querySelectorAll(selector)].filter(
      (el) => !el.closest("[inert]") && el.getClientRects().length > 0,
    );
    const says = (el) => `${el.getAttribute("aria-label") ?? ""} ${el.textContent}`.trim();
    const hit = text
      ? (all.find((el) => says(el) === text) ?? all.find((el) => says(el).includes(text)))
      : all[0];
    if (hit) return hit;
  }
  throw new Error(`Nothing on the screen is "${query}"`);
};

const middle = (el, across = 0.5) => {
  const box = el.getBoundingClientRect();
  return { x: box.left + box.width * across, y: box.top + box.height / 2 };
};

const point = (view, el, type, { x, y }) =>
  el.dispatchEvent(
    new view.PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      isPrimary: true,
      pointerId: 7,
      pointerType: "touch",
      button: type === "pointermove" ? -1 : 0,
      clientX: x,
      clientY: y,
    }),
  );

/** Before a tap the finger is on its way, so what it goes to is looked up when it leaves. */
const WAY = 0.42;

/** Starts and carries on what `scene` does, up to `t` seconds into it. */
/** Says whether something was tapped, so that the app gets the time to answer. */
export function act(name, t) {
  let tapped = false;
  const scene = SCENES.find((s) => s.name === name);
  const device = devices.get(name);
  if (!device || !scene.does) return tapped;
  const view = device.frame.contentWindow;
  const doc = view.document;
  for (const what of scene.does) {
    const did = (key) => {
      if (what[key]) return true;
      what[key] = true;
      return false;
    };
    if (what.tap) {
      if (t >= what.at - WAY && !did("left")) {
        const across = what.tap.includes(".habit-row") ? 0.93 : 0.5;
        device.moves.push({
          from: what.at - WAY,
          at: what.at,
          ...middle(find(doc, what.tap), across),
        });
      }
      if (t >= what.at && !did("tapped") && !what.show) {
        find(doc, what.tap).click();
        tapped = true;
      }
    }
    if (what.go && t >= what.at && !did("gone")) {
      view.location.hash = what.go;
      tapped = true;
    }
    if (what.type && t >= what.at && !what.typed) {
      const input = find(doc, what.into);
      const text = what.type.slice(0, Math.ceil(what.type.length * part(t, what.at, what.for)));
      if (input.value !== text) {
        input.value = text;
        input.dispatchEvent(new view.InputEvent("input", { bubbles: true }));
      }
      what.typed = text === what.type;
    }
    if (what.pan && t >= what.at) {
      const strip = find(doc, what.pan);
      if (!did("panned")) what.left = strip.scrollLeft;
      strip.scrollLeft = mix(what.left, 0, inOut(part(t, what.at, what.for)));
    }
    if (what.scroll !== undefined && t >= what.at) {
      const page = doc.scrollingElement;
      if (!did("begun")) {
        what.top = page.scrollTop;
        const to =
          typeof what.scroll === "number"
            ? what.scroll
            : page.scrollTop +
              find(doc, what.scroll).getBoundingClientRect().top -
              (what.above ?? 24);
        what.end = Math.min(to, page.scrollHeight - view.innerHeight);
      }
      const p = part(t, what.at, what.for);
      if (!what.over) page.scrollTop = mix(what.top, what.end, inOut(p));
      if (p === 1) what.over = true;
    }
    if (what.drag && t >= what.at - WAY) {
      const HOLD = 0.55;
      if (t >= what.at - WAY && !did("left")) {
        what.row = find(doc, what.drag);
        what.a = middle(what.row, 0.4);
        const to = middle(find(doc, what.to), 0.4);
        what.b = { x: what.a.x, y: to.y - 14 };
        device.moves.push({ from: what.at - WAY, at: what.at, ...what.a, hold: HOLD + what.for });
      }
      if (t >= what.at && !did("down")) point(view, what.row, "pointerdown", what.a);
      const p = inOut(part(t, what.at + HOLD, what.for));
      const now = { x: what.a.x, y: mix(what.a.y, what.b.y, p) };
      if (what.down && !what.up && t >= what.at + HOLD) {
        point(view, view, "pointermove", now);
        device.moves.at(-1).y = now.y;
      }
      if (p === 1 && t >= what.at + HOLD + what.for + 0.15 && !did("up"))
        point(view, view, "pointerup", what.b);
    }
  }
  return tapped;
}

/** Where a scene starts. */
export function prepare(name) {
  const scene = SCENES.find((s) => s.name === name);
  const device = devices.get(name);
  if (device && scene.scroll)
    device.frame.contentDocument.scrollingElement.scrollTop = scene.scroll;
}

function finger(device, t) {
  const el = device.glass.querySelector(".finger");
  const ring = device.glass.querySelector(".ripple");
  const move = device.moves.findLast((m) => t >= m.from);
  el.style.display = ring.style.display = move ? "" : "none";
  if (!move) return;
  const index = device.moves.indexOf(move);
  const before = device.moves[index - 1] ?? { x: device.width * 0.72, y: device.height * 0.86 };
  const p = inOut(part(t, move.from, move.at - move.from));
  const x = mix(before.x, move.x, p);
  const y = mix(before.y, move.y, p);
  const end = move.at + (move.hold ?? 0) + 0.2;
  const press = move.hold
    ? out(part(t, move.at, 0.15)) * (1 - part(t, end, 0.2))
    : Math.sin(Math.PI * part(t, move.at - 0.08, 0.26));
  const next = device.moves[index + 1];
  const fade = next && next.from - end < 0.8 ? 1 : 1 - part(t, end + 0.25, 0.25);
  const come = index === 0 ? part(t, move.from, 0.15) : 1;
  el.style.opacity = come * fade;
  el.style.transform = `translate(${x}px, ${y}px) scale(${1 - 0.25 * press})`;
  const r = part(t, move.at, 0.45);
  ring.style.opacity = r > 0 && r < 1 ? 0.55 * (1 - r) : 0;
  ring.style.transform = `translate(${x}px, ${y}px) scale(${1 + 1.4 * out(r)})`;
}

const centre = (width, scale) => (1080 - (width + 2 * EDGE) * scale) / 2;

function place(device, { x, y, scale, opacity = 1 }) {
  const shown = opacity > 0 && x < 1080 && x > -1400 && y < 1350;
  device.el.style.visibility = shown ? "visible" : "hidden";
  device.el.style.opacity = opacity;
  device.el.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  device.shown = shown;
}

/** Phones stand in a row and the camera goes from one to the next. */
function row(T) {
  const at = SCENES.findLastIndex((s) => T >= s.start);
  SCENES.forEach((scene, i) => {
    const device = devices.get(scene.name);
    if (!device) return;
    if (i !== at && i !== at - 1) {
      place(device, { x: 0, y: 0, scale: PHONE.scale, opacity: 0 });
      return;
    }
    const now = SCENES[at];
    const t = T - now.start;
    const x = centre(device.width, PHONE.scale);
    const come = inOut(part(t, 0, 0.8));
    if (now.enter === "up" && i === at)
      place(device, { x, y: mix(1360, TOP, out(part(t, 0, 0.9))), scale: PHONE.scale });
    else if (now.enter === "screens" || (now.enter === "up" && i !== at))
      place(device, { x: x - 1000 * come, y: TOP, scale: PHONE.scale });
    else place(device, { x: x + 900 * (i === at ? 1 - come : -come), y: TOP, scale: PHONE.scale });
    if (i === at) finger(device, t);
    else device.glass.querySelector(".finger").style.display = "none";
  });
  screens(T);
}

function screens(T) {
  const scene = SCENES.find((s) => s.name === "screens");
  const [desktop, tablet, phone] = ["desktop", "tablet", "small"].map((n) => devices.get(n));
  if (!desktop) return;
  const t = T - scene.start;
  const leave = inOut(part(t, scene.length, 0.8));
  const shown = t >= 0 && leave < 1;
  const from = (at) => 1100 * (1 - out(part(t, at, 0.9))) - 1300 * leave;
  const drift = -10 * t;
  const all = [
    [desktop, { x: 50 + from(0.1), y: 330 + drift, scale: 0.752 }],
    [tablet, { x: 640 + from(0.35), y: 700 + drift * 1.8, scale: 0.47 }],
    [phone, { x: 322 + from(0.6), y: 786 + drift * 2.6, scale: 0.7 }],
  ];
  for (const [device, where] of all) {
    place(device, { ...where, opacity: shown ? 1 : 0 });
    device.glass.querySelector(".finger").style.display = "none";
  }
}

/** The home screen, a tap on the icon, and the app opens on a day that is done. */
function install(T) {
  const scene = SCENES.at(-1);
  const device = devices.get("install");
  const t = T - scene.start;
  const end = $("#end");
  end.style.display = t > 2.7 ? "" : "none";
  if (!device || t < 0) return;
  const icon = device.glass.querySelector(".home img");
  const box = { x: icon.offsetLeft, y: icon.offsetTop };
  const [from, at] = [0.75, 1.3];
  if (device.moves.length === 0) device.moves.push({ from, at, x: box.x + 29, y: box.y + 29 });
  finger(device, t);
  const open = inOut(part(t, at + 0.1, 0.5));
  const { width, frame } = device;
  const small = mix(58 / width, 1, open);
  frame.style.position = "relative";
  frame.style.transformOrigin = "0 0";
  frame.style.transform = `translate(${box.x * (1 - open)}px, ${(box.y - 23) * (1 - open)}px) scale(${small})`;
  frame.style.borderRadius = `${mix(17 / small, 0, open)}px`;
  frame.style.zIndex = open > 0 ? 1 : 0;
  frame.style.opacity = part(t, at + 0.1, 0.12);
  icon.style.transform = `scale(${1 - 0.12 * Math.sin(Math.PI * part(t, at - 0.05, 0.25))})`;
  const down = inOut(part(t, 2.6, 0.8));
  if (down > 0)
    place(device, { x: centre(width, PHONE.scale), y: mix(TOP, 1380, down), scale: PHONE.scale });
  const blocks = [...end.children];
  blocks.forEach((el, i) => {
    const p = out(part(t, 3.0 + i * 0.13, 0.7));
    el.style.opacity = p;
    el.style.transform = `translateY(${70 * (1 - p)}px)`;
  });
}

/* ---- the app's own movements ---- */

const born = new WeakMap();
/** Holds every animation of a page and sets it to where it is at `T`. */
function hold(doc, T) {
  for (const a of doc.getAnimations()) {
    const { iterations, endTime } = a.effect.getComputedTiming();
    if (iterations === Infinity) {
      a.pause();
      // The same in every part of the film, however it is cut for rendering.
      a.currentTime = T * 1000;
      continue;
    }
    if (!born.has(a)) born.set(a, T);
    const now = (T - born.get(a)) * 1000;
    if (now >= endTime) a.finish();
    else {
      a.pause();
      a.currentTime = now;
    }
  }
}

export function draw(T) {
  const sea = $("#sea");
  const l = level(T);
  sea.style.setProperty("--level", l);
  sea.classList.toggle("is-still", l === 0 || l === 1);
  hook(T);
  words(T);
  row(T);
  install(T);
  hold(document, T);
  for (const d of devices.values()) if (d.shown) hold(d.frame.contentDocument, T);
}

Object.assign(window, { stage: { load, act, prepare, draw, devices, SCENES } });
