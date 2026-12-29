/** A bar for each name, with its number at the end. Two bars each when `was` is given. */
export function Bars(props: {
  rows: { id: string; name: string; now: number | null; was?: number | null }[];
  tones: [string, string?];
}) {
  const bar = (value: number | null, tone = "") => (
    <span class="bar">
      <span class={`bar-fill ${tone}`} style={`width:${value ?? 0}%`} />
      <span class="bar-value">{value === null ? "–" : `${value}%`}</span>
    </span>
  );
  return (
    <ul class="bars">
      {props.rows.map((r) => (
        <li key={r.id}>
          <span class="bar-name" dir="auto">
            {r.name}
          </span>
          <span class="bar-pair">
            {bar(r.now, props.tones[0])}
            {r.was !== undefined && bar(r.was, props.tones[1])}
          </span>
        </li>
      ))}
    </ul>
  );
}
