export default function ResidueChart({
  data,
  period,
  active,
}: {
  data: number[];
  period: number | null;
  active: boolean;
}) {
  const values = data.slice(0, 33),
    max = Math.max(...values, 4),
    width = 680,
    height = 220;
  const x = (i: number) => 36 + (i / Math.max(values.length - 1, 1)) * (width - 58);
  const y = (v: number) => height - 30 - (v / max) * (height - 55);
  return (
    <svg
      className={`residue-chart ${active ? '' : 'preview-chart'}`}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`Modular residues for exponents 0 through ${values.length - 1}. ${period ? `First return to one at period ${period}.` : ''}`}
    >
      {[0, 0.25, 0.5, 0.75, 1].map((t) => (
        <g key={t}>
          <line
            x1="36"
            x2={width - 18}
            y1={y(t * max)}
            y2={y(t * max)}
            stroke="#e7ece7"
            strokeDasharray="3 5"
          />
          <text x="25" y={y(t * max) + 4} textAnchor="end">
            {Math.round(t * max)}
          </text>
        </g>
      ))}
      <path
        d={`M ${x(0)} ${height - 30} ${values.map((v, i) => `L ${x(i)} ${y(v)}`).join(' ')} L ${x(values.length - 1)} ${height - 30} Z`}
        fill="url(#residue-fill)"
      />
      <defs>
        <linearGradient id="residue-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#99bf74" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#99bf74" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <polyline
        points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
        fill="none"
        stroke="#487354"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {values.map((v, i) => (
        <g key={i}>
          <circle
            cx={x(i)}
            cy={y(v)}
            r={v === 1 ? 5 : 3.5}
            fill={v === 1 ? '#b7db8a' : '#fff'}
            stroke="#487354"
            strokeWidth="1.8"
          />
          {values.length <= 17 || i % 4 === 0 ? (
            <text x={x(i)} y={height - 8} textAnchor="middle">
              {i}
            </text>
          ) : null}
        </g>
      ))}
      {period && period < values.length && (
        <g>
          <line
            x1={x(period)}
            x2={x(period)}
            y1="14"
            y2={height - 30}
            stroke="#53764c"
            strokeDasharray="4 4"
          />
          <rect
            x={Math.min(x(period) - 42, width - 98)}
            y="4"
            width="86"
            height="24"
            rx="6"
            fill="#eaf2df"
          />
          <text
            x={Math.min(x(period), width - 56)}
            y="20"
            textAnchor="middle"
            className="chart-annotation"
          >
            period r = {period}
          </text>
        </g>
      )}
    </svg>
  );
}
