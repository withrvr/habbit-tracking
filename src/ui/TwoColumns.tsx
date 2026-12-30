import type { ComponentChildren } from "preact";

/** Where to cut a list in two, so that both halves are about as long. */
export function halfAt(sizes: readonly number[]): number {
  const total = sizes.reduce((a, b) => a + b, 0);
  let best = { at: sizes.length, longest: total };
  let above = 0;
  sizes.forEach((size, i) => {
    above += size;
    const longest = Math.max(above, total - above);
    if (longest < best.longest) best = { at: i + 1, longest };
  });
  return best.at;
}

/**
 * Two columns beside each other where there is room, one below the other on a phone. The cut does
 * not move while something is folded or dragged.
 */
export function TwoColumns<T>(props: {
  items: T[];
  size: (item: T) => number;
  children: (item: T) => ComponentChildren;
}) {
  const at = halfAt(props.items.map(props.size));
  const [left, right] = [props.items.slice(0, at), props.items.slice(at)];
  return (
    <div class="columns">
      <div>{left.map(props.children)}</div>
      {right.length > 0 && <div>{right.map(props.children)}</div>}
    </div>
  );
}
