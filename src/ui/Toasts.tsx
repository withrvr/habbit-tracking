import { openSheets, toasts } from "./toast";

/**
 * Rendered once for the screen and once in every sheet. The place stays when it is empty: a screen
 * reader only reads what is added to one that is there already.
 */
export function Toasts({ inSheet = false }) {
  const list = inSheet || openSheets.value === 0 ? toasts.value : [];
  return (
    <div class="toasts" role="status" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} class={`toast ${t.kind ? `toast-${t.kind}` : ""}`}>
          {t.kind === "party" && (
            <i class="party" aria-hidden="true">
              🎉
            </i>
          )}
          <span>{t.text}</span>
          {t.action && (
            <button
              type="button"
              class="toast-action"
              onClick={() => {
                t.action?.run();
                toasts.value = toasts.value.filter((x) => x.id !== t.id);
              }}
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
