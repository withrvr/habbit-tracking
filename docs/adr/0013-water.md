# ADR-013: What fills up is water

- Status: Accepted
- Date: 2026-12-31

## Context

The day fills up with one colour (ADR-012), with a straight edge. In daily use that looked
static. The owner asked for water, with waves that move, everywhere something fills up, and for a
setting that brings the straight line back.

A text often stands across that edge, in one colour below it and in another above. Waves must not
break that. And a thing that always moves must not use up the battery.

## Decision

- **The edge is a CSS mask** with one wave that repeats. The full layer with its text is cut along
  it, so a letter changes its colour exactly on the wave. Two paler waves lie behind the text.
- **Only `transform` is animated.** The layer is one wave longer than its block and slides by one
  wave; the text on it slides back by as much. The browser draws both once.
- **Empty and full have no waves:** 0 % shows nothing of the colour, 100 % leaves nothing out. The
  number at the edge is still the true one, the middle of the wave.
- **On at first, one setting to switch it off** (Moving water). A device that asks for reduced
  motion gets waves that stand still, without a setting.
- **Pictures to share** have the same waves, drawn on the canvas and standing still.
- Too small for waves, and so with a straight edge: the bars in the calendar, cells with a part of
  their doses, and columns narrower than 14 px.

## Considered

- **Moving the mask itself:** half the code, but the browser draws the block again for every
  picture. On a processor slowed down four times the month took 85 % of it; it takes 1 % now.
- **A canvas or a video:** needs its own copy of the text and of the colours the user picked.
- **SVG for every surface:** the same work for each picture as moving the mask.

## Consequences

- `@property` is used so that the level rises slowly; a browser without it jumps to the level.
- What stands on a filled surface must have no `z-index` of its own; an end-to-end test looks for it.
