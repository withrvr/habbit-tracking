# ADR-012: The Focus look, a font of our own, and colours the user picks

- Status: Accepted
- Date: 2026-12-30

## Context

Up to 0.10.0 the app looked like most apps: grey cards, an indigo accent, system fonts. A list
of nine accents and a "simple" look could not change that. Eight designs were drawn from
scratch; the owner chose **Focus**: the day is a surface that fills up with one strong colour, one
number is large, and one habit comes next. They also asked for that colour to be free to
choose, for light and for dark apart.

## Decision

- **Two colours for each theme** are settings: the one that fills, and the background. All
  others are worked out by `palette()` in `src/domain/colors.ts`, a pure function with unit tests.
  Styles have no colours of their own.
- **Any colour may be picked, and the text stays readable.** Text on the fill is dark or white,
  whichever has 4.5 to 1. A background on which quiet text would not have that is moved towards
  white or black until it does. A fill that is hard to tell from the background is allowed, with
  a hint: taste is up to the user, reading is not.
- **The main button is the colour of text**, not of the accent, so it stands out on every fill.
- **Bricolage Grotesque** (SIL Open Font License), variable, for Latin letters, 88 KB in two
  files served by the app and kept offline; the second is for accents that English does not use. The large number carries the look, and system fonts differ too much
  between devices. Nothing waits for it (`font-display: swap`), and the CSP allows fonts only
  from our own address (ADR-004 stays as it is).
- **The habits' own colours** no longer show by default: one colour is easier to read than ten. A
  switch brings them back.
- The "look" setting and `looks.css` are gone; Focus is as quiet as "simple" was.
- An accent chosen before 0.11.0 becomes the colour of both themes (schema version 3). Indigo,
  which was the default, does not count as chosen.
- **The design is kept as pictures in the repository** (`design/`), made from the built app by
  `scripts/capture-design.mjs`. They replace the PDFs of `lookbook/`: seen on GitHub
  without a download, one file for each screen, and in light and dark.

## Considered

- **CSS `color-mix()` and `light-dark()`** instead of TypeScript: less code, but it cannot check
  contrast, and pictures to share are drawn on a canvas that needs the values anyway.
- **One colour for both themes:** a colour that is strong on white is often dull or glaring on
  black.
- **A free choice of every colour** (text, lines, …): many ways to make it unreadable, for
  little gain.

## Consequences

- The first visit loads 88 KB more, after the text is already on screen.
- Every new surface has to be tried with pale, dark and strong colours; the end-to-end tests do so
  with own colours besides light and dark.
