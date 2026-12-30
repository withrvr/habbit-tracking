/** A bar for each name, with its number at the end. Two bars each when `was` is given. */
export function Bars(props: {
  rows: { id: string; name: string; href?: string; now: number | null; was?: number | null }[];
  tones: [string, string?];
}) {
  const bar = (value: number | null, tone = "") => (
    <span class="bar">
      <span class="bar-room">
        <span class={`bar-fill ${tone}`} style={{ width: `${value ?? 0}%` }} />
      </span>
      <span class="bar-value">{value === null ? "–" : `${value}%`}</span>
    </span>
  );
  return (
    <ul class="bars">
      {props.rows.map((r) => {
        const row = (
          <>
            <span class="bar-name" dir="auto">
              {r.name}
            </span>
            <span class="bar-pair">
              {bar(r.now, props.tones[0])}
              {r.was !== undefined && bar(r.was, props.tones[1])}
            </span>
          </>
        );
        return <li key={r.id}>{r.href ? <a href={r.href}>{row}</a> : row}</li>;
      })}
    </ul>
  );
}
