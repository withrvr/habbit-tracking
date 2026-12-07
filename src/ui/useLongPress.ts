import { useRef } from "preact/hooks";

/**
 * Long-press (450 ms, PRODUCT §8) and right-click open `onLong`; a normal tap calls
 * `onTap`. Moving more than 8 px cancels, so scrolling and swiping never trigger it.
 */
export function useLongPress(onLong: () => void, onTap: () => void, ms = 450) {
  const timer = useRef<number | undefined>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  const fired = useRef(false);
  const moved = useRef(false);

  const clear = () => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  };

  return {
    onPointerDown(e: PointerEvent) {
      if (e.button !== 0) return;
      fired.current = false;
      moved.current = false;
      start.current = { x: e.clientX, y: e.clientY };
      clear();
      timer.current = window.setTimeout(() => {
        fired.current = true;
        navigator.vibrate?.(15);
        onLong();
      }, ms);
    },
    onPointerMove(e: PointerEvent) {
      const s = start.current;
      if (!s) return;
      if (Math.abs(e.clientX - s.x) > 8 || Math.abs(e.clientY - s.y) > 8) {
        moved.current = true;
        clear();
      }
    },
    onPointerUp: clear,
    onPointerCancel() {
      moved.current = true;
      clear();
    },
    onContextMenu(e: Event) {
      e.preventDefault();
      clear();
      fired.current = true;
      onLong();
    },
    onClick(e: Event) {
      if (fired.current || moved.current) {
        e.preventDefault();
        fired.current = false;
        moved.current = false;
        return;
      }
      onTap();
    },
  };
}
