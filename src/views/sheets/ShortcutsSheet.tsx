import { SHORTCUTS } from "../../app/shortcuts";
import { closeSheet } from "../../state/sheet";
import { Sheet } from "../../ui/Sheet";

export function ShortcutsSheet() {
  return (
    <Sheet title="Keyboard shortcuts" onClose={closeSheet}>
      <dl class="shortcuts">
        {SHORTCUTS.map(([keys, what]) => (
          <div key={what}>
            <dt>
              {keys.map((k) => (
                <kbd key={k}>{k}</kbd>
              ))}
            </dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
      <p class="hint">Turn them off in Settings, under Behaviour.</p>
    </Sheet>
  );
}
