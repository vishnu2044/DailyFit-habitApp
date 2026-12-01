interface Props {
  percent: number;
  size?: number;
  stroke?: number;
  label?: string;
  sublabel?: string;
}

export function RingProgress({
  percent,
  size = 64,
  stroke = 6,
  label,
  sublabel
}: Props) {
  const clamped = Math.max(0, Math.min(100, percent));
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (clamped / 100) * circ;

  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#1b3040"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#10b981"
          strokeWidth={stroke}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          lineHeight: 1.1
        }}
      >
        <span style={{ fontSize: size > 80 ? 18 : 13, fontWeight: 750 }}>
          {label ?? `${Math.round(clamped)}%`}
        </span>
        {sublabel && (
          <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{sublabel}</span>
        )}
      </div>
    </div>
  );
}
