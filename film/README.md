# The film

One minute through the whole app, for the README and for the first page. It is made by code from the
app itself, so after a change to the app it can be made again:

```bash
npm run build
npm run film                              # about two minutes; needs ffmpeg
node film/render.mjs --stills 3           # pictures of every scene, into film/work/
node film/render.mjs --only week,stats    # only these scenes
```

| File | What it is |
|---|---|
| `storyboard.mjs` | Every scene: how long, which words, what is tapped, typed, dragged and scrolled |
| `stage.html`, `.css`, `.js` | The stage: water, words, phones, finger. Any moment is worked out from its time |
| `render.mjs` | Takes 60 pictures for each second and joins them with the music |
| `music.mjs` | The music, played by code: no samples and no licence |
| `habit-tracker.webp` | The film as a moving picture, for the README |
| `../public/film/` | The film with sound, and its words as captions |

## Idea

**The film does what the app does.** Its own background is the water of the app: a day fills from 0
to 100% in the first two seconds, empties, and then rises slowly behind everything until the last
picture is full. One idea per scene, said in at most eight words. Phone, light and yellow all the way;
the dark theme, tablet and desktop come near the end.

- **Real:** what is shown is the built app in a frame, with [two years of example data](../examples/two-years.json).
  The taps, the typing and the dragging happen in it.
- **Calm:** 120 beats a minute, every scene starts on a beat, words stay for longer than it takes to read them.
- **Bright picture first:** the very first frame is a moment from the middle, because that is what a
  player shows before it plays.

Planned with the slim path of the [brag](https://github.com/latent-spaces/brag) skill.

## Words to share it with

> I wanted a habit tracker that shows my day at one look. So the screen fills up as I do things.
> Free, no account, and nothing leaves the phone: https://withrvr.github.io/habbit-tracking/
