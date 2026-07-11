import { useState } from 'react'

// Score gauge — hero number with a 270° arc, status color carried by band label too.
export function ScoreGauge({ score, band }) {
  const pct = score / 900
  const R = 52, C = 2 * Math.PI * R
  const arc = 0.75 * C
  const color = band === 'Prime' ? 'var(--good)' : band === 'Standard' ? 'var(--series-1)'
    : band === 'Watch' ? 'var(--warning)' : 'var(--critical)'
  return (
    <svg width="150" height="132" viewBox="0 0 150 132" role="img" aria-label={`Health score ${score} of 900, band ${band}`}>
      <g transform="rotate(135 75 70)">
        <circle cx="75" cy="70" r={R} fill="none" stroke="var(--grid)" strokeWidth="10"
          strokeDasharray={`${arc} ${C}`} strokeLinecap="round" />
        <circle cx="75" cy="70" r={R} fill="none" stroke={color} strokeWidth="10"
          strokeDasharray={`${arc * pct} ${C}`} strokeLinecap="round" />
      </g>
      <text x="75" y="66" textAnchor="middle" fill="var(--text-primary)" fontSize="30" fontWeight="750">{score}</text>
      <text x="75" y="84" textAnchor="middle" fill="var(--muted)" fontSize="10.5">of 900</text>
      <text x="75" y="124" textAnchor="middle" fill="var(--text-secondary)" fontSize="11" fontWeight="600">Financial Health Score</text>
    </svg>
  )
}

// Horizontal pillar bars — single-hue magnitude encoding, value labels at end.
export function PillarBars({ pillars, labels, weights }) {
  return (
    <div>
      {Object.entries(pillars).map(([k, v]) => (
        <div className="pillar" key={k} title={`${labels[k]} — weight ${Math.round(weights[k] * 100)}%`}>
          <span className="pl">{labels[k]} <span style={{ color: 'var(--muted)', fontSize: 10.5 }}>({Math.round(weights[k] * 100)}%)</span></span>
          <div className="bar-track"><div className="bar-fill" style={{ width: v + '%' }} /></div>
          <span className="pv">{v}</span>
        </div>
      ))}
    </div>
  )
}

// Two-series line chart with crosshair hover tooltip and a legend.
export function TrendChart({ months, series }) {
  const [hover, setHover] = useState(null)
  const W = 720, H = 190, PL = 44, PR = 14, PT = 12, PB = 26
  const iw = W - PL - PR, ih = H - PT - PB
  const all = series.flatMap(s => s.values)
  const max = Math.max(...all) * 1.12
  const x = i => PL + (i / (months.length - 1)) * iw
  const y = v => PT + ih - (v / max) * ih
  const path = vals => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(t => Math.round(max * t))

  const onMove = e => {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width) * W
    const i = Math.round(((px - PL) / iw) * (months.length - 1))
    if (i >= 0 && i < months.length) setHover({ i, cx: e.clientX - rect.left, cy: e.clientY - rect.top })
    else setHover(null)
  }

  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', display: 'block' }}
        onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        {ticks.map(t => (
          <g key={t}>
            <line x1={PL} x2={W - PR} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth="1" />
            <text x={PL - 7} y={y(t) + 3.5} textAnchor="end" fill="var(--muted)" fontSize="9.5"
              style={{ fontVariantNumeric: 'tabular-nums' }}>{t}</text>
          </g>
        ))}
        {months.map((mo, i) => i % 2 === 0 && (
          <text key={mo} x={x(i)} y={H - 8} textAnchor="middle" fill="var(--muted)" fontSize="9.5">
            {mo.slice(2).replace('-', '/')}
          </text>
        ))}
        {series.map(s => (
          <path key={s.name} d={path(s.values)} fill="none" stroke={s.color} strokeWidth="2"
            strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {hover && (
          <g>
            <line x1={x(hover.i)} x2={x(hover.i)} y1={PT} y2={PT + ih} stroke="var(--baseline)" strokeWidth="1" />
            {series.map(s => (
              <circle key={s.name} cx={x(hover.i)} cy={y(s.values[hover.i])} r="4"
                fill={s.color} stroke="var(--surface-1)" strokeWidth="2" />
            ))}
          </g>
        )}
      </svg>
      {hover && (
        <div className="chart-tip" style={{ left: Math.min(hover.cx + 14, 560), top: 8 }}>
          <div style={{ color: 'var(--muted)', marginBottom: 3 }}>{months[hover.i]}</div>
          {series.map(s => (
            <div key={s.name} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="sw" style={{ background: s.color, width: 8, height: 8, borderRadius: 2, display: 'inline-block' }} />
              {s.name}: <b>₹{s.values[hover.i].toFixed(1)} L</b>
            </div>
          ))}
        </div>
      )}
      <div className="legend">
        {series.map(s => (
          <span className="li" key={s.name}><span className="sw" style={{ background: s.color }} />{s.name}</span>
        ))}
      </div>
    </div>
  )
}
