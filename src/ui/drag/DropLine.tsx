import { dragging } from "./sortable";

/** The line that shows where a dragged row will land. */
export function DropLine() {
  const target = dragging.value?.target;
  if (!target) return null;
  const { left, top, width } = target.line;
  return (
    <div
      class="drop-line"
      style={{ left: `${left}px`, top: `${top}px`, width: `${width}px` }}
      aria-hidden="true"
    />
  );
}
