import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { Icon } from "./Icon";
import { Toasts } from "./Toasts";
import { openSheets } from "./toast";

/** A bottom sheet on phones, a centred dialog on wide screens. Esc and the backdrop close it. */
export function Sheet(props: { title: string; onClose: () => void; children: ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressed = useRef<EventTarget | null>(null);
  useEffect(() => {
    const d = ref.current;
    const opener = document.activeElement;
    if (d && !d.open) d.showModal();
    openSheets.value += 1;
    return () => {
      openSheets.value -= 1;
      d?.close();
      // Back to the button that opened it, so the keyboard keeps its place.
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: backdrop click only; Esc closes via onCancel.
    <dialog
      ref={ref}
      class="sheet"
      aria-label={props.title}
      onCancel={(e) => {
        e.preventDefault();
        props.onClose();
      }}
      onPointerDown={(e) => {
        pressed.current = e.target;
      }}
      onClick={(e) => {
        // Selecting text and letting go outside the sheet is no click on the backdrop.
        if (e.target === ref.current && pressed.current === ref.current) props.onClose();
      }}
    >
      <div class="sheet-body">
        <header class="sheet-head">
          <h2>{props.title}</h2>
          <button type="button" class="icon-btn" aria-label="Close" onClick={props.onClose}>
            <Icon name="close" />
          </button>
        </header>
        {props.children}
      </div>
      <Toasts inSheet />
    </dialog>
  );
}
