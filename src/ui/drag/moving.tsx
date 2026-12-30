import { habits } from "../../state/app";
import { announce } from "../announce";
import { Icon } from "../Icon";

/** The parts of a row that move it with a mouse or a keyboard. */

/** ⋮⋮: drags at once. Only shown with a mouse; the keyboard uses Alt+↑ and Alt+↓. */
export const Grip = ({
  label,
  fixed,
  ...handlers
}: {
  label: string;
  fixed: boolean;
  onPointerDown: (e: PointerEvent) => void;
}) =>
  fixed ? (
    <span class="grip" />
  ) : (
    <span class="grip" title={`Drag to move ${label}`} aria-hidden="true" {...handlers}>
      <Icon name="grip" size={18} />
    </span>
  );

export const MoreButton = (props: { label: string; onClick: () => void }) => (
  <button
    type="button"
    class="icon-btn more-btn"
    aria-label={`More for ${props.label}`}
    onClick={props.onClick}
  >
    <Icon name="more" size={20} />
  </button>
);

/** Alt+↑ and Alt+↓ on a row: `nudge` moves it one step and says whether it could. */
export const moveByKeys =
  (name: string, nudge: (step: -1 | 1) => Promise<boolean>) => (e: KeyboardEvent) => {
    if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    e.preventDefault();
    const step = e.key === "ArrowUp" ? -1 : 1;
    void nudge(step).then((moved) => settle(e, name, moved && step));
  };

/** Keep the keyboard on the row that moved: a new section means a new element. */
function settle(e: KeyboardEvent, name: string, step: -1 | 1 | false) {
  announce(step ? `${name} moved ${step === -1 ? "up" : "down"}` : `${name} cannot move further`);
  const row = (e.target as HTMLElement).closest<HTMLElement>("[data-sort-source]");
  const id = row?.dataset.sortHabit;
  if (!id) return (e.target as HTMLElement).focus();
  const again = document.querySelector<HTMLElement>(
    `[data-sort-habit="${CSS.escape(id)}"] [data-row]`,
  );
  // Moved into a folded section: its header is the closest place left.
  const sectionId = habits.value.find((h) => h.id === id)?.sectionId ?? "";
  const header = `[data-sort-section="${CSS.escape(sectionId)}"] .section-toggle`;
  (again ?? document.querySelector<HTMLElement>(header))?.focus();
}
