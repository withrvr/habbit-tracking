/** A ring showing 0–100%; "—" when nothing is planned. */
export function ProgressRing({ percent, size = 64 }: { percent: number | null; size?: number }) {
  const stroke = 7;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = percent ?? 0;
  return (
    <svg class="ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle
        class="ring-track"
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke-width={stroke}
        fill="none"
      />
      {p > 0 && (
        <circle
          class="ring-value"
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke-width={stroke}
          fill="none"
          stroke-linecap="round"
          stroke-dasharray={`${(p / 100) * c} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      )}
      <text x="50%" y="50%" dominant-baseline="central" text-anchor="middle" class="ring-text">
        {percent === null ? "—" : `${percent}%`}
      </text>
    </svg>
  );
}
