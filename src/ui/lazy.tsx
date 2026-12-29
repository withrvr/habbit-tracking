import type { ComponentType } from "preact";
import { useEffect, useState } from "preact/hooks";

/** A screen in its own file, fetched the first time it is shown (ADR-010's size budget). */
export function lazy<P extends object>(load: () => Promise<{ default: ComponentType<P> }>) {
  let View: ComponentType<P> | null = null;
  const fetchView = async () => {
    View = (await load()).default;
  };
  function Lazy(props: P) {
    const [state, setState] = useState<"loading" | "ready" | "failed">(View ? "ready" : "loading");
    useEffect(() => {
      if (View) return;
      fetchView().then(
        () => setState("ready"),
        (err) => {
          console.error(err);
          setState("failed");
        },
      );
    }, []);
    if (View) return <View {...props} />;
    if (state === "loading") return <div class="loading" aria-busy="true" />;
    return (
      <div class="empty" role="alert">
        <p>This screen could not be opened. Your habits are safe.</p>
        <button type="button" class="btn" onClick={() => location.reload()}>
          Reload the app
        </button>
      </div>
    );
  }
  /** Fetch it early, so it opens at once. */
  Lazy.preload = () => void fetchView().catch(() => undefined);
  return Lazy;
}
