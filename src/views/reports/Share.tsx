import "../../styles/charts.css";
import { useEffect, useRef, useState } from "preact/hooks";
import { canShare, download, share } from "../../app/files";
import { back, go, type ShareCard, summaryHash } from "../../app/router";
import { effectiveTheme, paletteOf } from "../../app/theme";
import type { Pick } from "../../domain/analysis";
import type { ThemeName } from "../../domain/colors";
import { meta, settings, updateMeta } from "../../state/app";
import { type Card, cardText, compareCard, streakCard, summaryCard } from "../../state/cards";
import { CARD, CARD_FONT, drawCard } from "../../ui/drawCard";
import { Icon } from "../../ui/Icon";
import { showToast } from "../../ui/toast";
import { picksLabel, RangeBar, rangeOr, ScopeButton } from "../stats/Filters";

/** A picture of a month, a comparison or a streak, to keep or to send (PRODUCT §18). */
export default function Share({ card: what, picks }: { card: ShareCard; picks: Pick[] }) {
  const [theme, setTheme] = useState<ThemeName>(effectiveTheme.value);
  // Kept: whoever switched the names off once never sends them by mistake.
  const habitNames = !meta.value.hideNames;
  const canvas = useRef<HTMLCanvasElement>(null);
  const options = { picks, scope: picks.length > 0 ? picksLabel(picks) : "", habitNames };
  const range = what.kind === "summary" ? rangeOr(what.range, "month").key : "";
  const card =
    what.kind === "summary"
      ? summaryCard(range, options)
      : what.kind === "compare"
        ? compareCard(what.a, what.b, what.sameDays, options)
        : streakCard(what.id, habitNames);
  const colors = paletteOf(theme);
  const { water } = settings.value;
  // Drawn again only when something on it changed.
  const content = JSON.stringify(card);
  useEffect(() => {
    let current = true;
    const draw = () => {
      const ctx = canvas.current?.getContext("2d");
      if (current && ctx && card) drawCard(ctx, card, colors, water);
    };
    // The font is there already, except for a sign that no screen has shown yet.
    void document.fonts.load(CARD_FONT, content).then(draw, draw);
    return () => {
      current = false;
    };
  }, [content, JSON.stringify(colors), water]);

  return (
    <div class="stats-view">
      <header class="sub-head">
        <button
          type="button"
          class="icon-btn"
          aria-label="Back"
          onClick={() => back(what.kind === "summary" ? "#/menu" : "#/stats")}
        >
          <Icon name="back" />
        </button>
        <h1 class="page-heading">Share a picture</h1>
      </header>
      {what.kind === "summary" && (
        <div class="filters">
          <RangeBar label="Range" value={range} onChange={(k) => go(summaryHash(k, picks), true)} />
          <ScopeButton picks={picks} onChange={(p) => go(summaryHash(range, p), true)} />
        </div>
      )}
      {!card ? (
        <p class="empty muted">
          There is nothing to show here. Choose other days, or tick a habit first.
        </p>
      ) : (
        <>
          <section class="block share-options" aria-label="The picture">
            <label class="switch-line">
              <span>
                Names of habits
                <small class="hint">
                  Off: {what.kind === "streak" ? "only the numbers." : "no habit is named."}
                </small>
              </span>
              <input
                type="checkbox"
                role="switch"
                aria-checked={habitNames}
                checked={habitNames}
                onChange={() => void updateMeta({ hideNames: habitNames })}
              />
            </label>
            <label class="switch-line">
              <span>Dark picture</span>
              <input
                type="checkbox"
                role="switch"
                aria-checked={theme === "dark"}
                checked={theme === "dark"}
                onChange={() => setTheme(theme === "dark" ? "light" : "dark")}
              />
            </label>
            <Send canvas={canvas} card={card} />
          </section>
          <canvas
            ref={canvas}
            class="share-card"
            width={CARD.width}
            height={CARD.height}
            role="img"
            aria-label={cardText(card)}
          />
        </>
      )}
    </div>
  );
}

const PNG = "image/png";

function Send({ canvas, card }: { canvas: { current: HTMLCanvasElement | null }; card: Card }) {
  // Only what every system takes in the name of a file.
  const name = `${card.title
    .replace(/–/g, "-")
    .replace(/[\\/:*?"<>|\s]+/g, " ")
    .trim()}.png`;
  const picture = () =>
    new Promise<Blob>((done, fail) => {
      canvas.current?.toBlob((b) => (b ? done(b) : fail(new Error("No picture"))), PNG);
    });
  const file = async () => new File([await picture()], name, { type: PNG });
  const canCopy = typeof ClipboardItem !== "undefined" && !!navigator.clipboard?.write;
  return (
    <div class="actions start">
      {canShare("x.png", PNG) && (
        <button
          type="button"
          class="btn btn-primary"
          onClick={() => void file().then((f) => share(f, card.title))}
        >
          <Icon name="share" size={18} /> Share
        </button>
      )}
      <button
        type="button"
        class="btn"
        onClick={() =>
          void file().then((f) => {
            download(f);
            showToast({ text: `Saved ${name}.` });
          })
        }
      >
        <Icon name="download" size={18} /> Save
      </button>
      {canCopy && (
        <button
          type="button"
          class="btn"
          onClick={() =>
            void navigator.clipboard.write([new ClipboardItem({ [PNG]: picture() })]).then(
              () => showToast({ text: "Copied. Paste it into a chat." }),
              (err) => {
                console.error(err);
                showToast({ kind: "error", text: "Copying did not work. Save it instead." });
              },
            )
          }
        >
          <Icon name="copy" size={18} /> Copy
        </button>
      )}
    </div>
  );
}
