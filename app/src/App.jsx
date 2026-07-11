import { useEffect, useMemo, useState } from 'react'
import { ScoreGauge, TrendChart, PillarBars } from './charts.jsx'

const WEIGHTS = { revenue: 0.25, cashflow: 0.25, compliance: 0.18, leverage: 0.17, stability: 0.15 }
const PILLAR_LABELS = {
  revenue: 'Revenue Health', cashflow: 'Cash-flow Strength', compliance: 'GST Compliance',
  leverage: 'Leverage Position', stability: 'Business Stability',
}

function bandOf(score) {
  return score >= 660 ? 'Prime' : score >= 520 ? 'Standard' : score >= 380 ? 'Watch' : 'High Risk'
}

export default function App() {
  const [data, setData] = useState(null)
  const [selId, setSelId] = useState(null)
  const [q, setQ] = useState('')
  const [bandFilter, setBandFilter] = useState('All')
  const [sectorFilter, setSectorFilter] = useState('All')

  useEffect(() => {
    fetch('/portfolio.json').then(r => r.json()).then(d => {
      setData(d)
      setSelId(d.msmes.find(m => m.ntc && m.band === 'Prime')?.id ?? d.msmes[0].id)
    })
  }, [])

  const sectors = useMemo(
    () => data ? [...new Set(data.msmes.map(m => m.sector))].sort() : [], [data])

  const filtered = useMemo(() => {
    if (!data) return []
    return data.msmes.filter(m =>
      (bandFilter === 'All' || m.band === bandFilter) &&
      (sectorFilter === 'All' || m.sector === sectorFilter) &&
      (q === '' || (m.name + m.id).toLowerCase().includes(q.toLowerCase()))
    ).sort((a, b) => b.score - a.score)
  }, [data, q, bandFilter, sectorFilter])

  const sel = data?.msmes.find(m => m.id === selId)

  if (!data) return <div className="app"><p style={{ padding: 40, color: '#898781' }}>Loading portfolio…</p></div>

  const { meta } = data
  return (
    <div className="app">
      <header className="topbar">
        <div className="logo">F</div>
        <div>
          <h1>FinPulse <span style={{ fontWeight: 400, color: '#898781' }}>· MSME Financial Health Card</span></h1>
          <div className="sub">Alternate-data credit intelligence — GST · UPI · Account Aggregator · EPFO</div>
        </div>
        <div className="right">
          <div><b>IDBI Innovate 2026</b> · Track 03</div>
          <div>Synthetic sandbox portfolio · {meta.count} MSMEs</div>
        </div>
      </header>

      <section className="tiles">
        <div className="tile">
          <div className="label">Portfolio scored</div>
          <div className="value">{meta.count}</div>
          <div className="hint">near real-time, no ITR required</div>
        </div>
        <div className="tile">
          <div className="label">Credit-invisible (NTC/NTB)</div>
          <div className="value">{meta.ntcTotal}</div>
          <div className="hint">firms with no usable credit file</div>
        </div>
        <div className="tile">
          <div className="label">NTC made bankable</div>
          <div className="value">{meta.ntcBankable} <span className="up">▲ {Math.round(meta.ntcBankable / meta.ntcTotal * 100)}%</span></div>
          <div className="hint">scored Prime/Standard via alternate data</div>
        </div>
        <div className="tile">
          <div className="label">Decision latency</div>
          <div className="value">&lt; 60s</div>
          <div className="hint">vs 12–20 days document-based appraisal</div>
        </div>
      </section>

      <div className="cols">
        <aside className="panel">
          <h2>Portfolio explorer</h2>
          <div className="filters">
            <input placeholder="Search name or ID…" value={q} onChange={e => setQ(e.target.value)} />
            <select value={bandFilter} onChange={e => setBandFilter(e.target.value)}>
              {['All', 'Prime', 'Standard', 'Watch', 'High Risk'].map(b => <option key={b}>{b}</option>)}
            </select>
            <select value={sectorFilter} onChange={e => setSectorFilter(e.target.value)}>
              <option>All</option>
              {sectors.map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div className="mlist">
            {filtered.slice(0, 120).map(m => (
              <button key={m.id} className={'mrow' + (m.id === selId ? ' active' : '')} onClick={() => setSelId(m.id)}>
                <div>
                  <div className="nm">{m.name} {m.ntc && <span className="ntc-chip">NTC</span>}</div>
                  <div className="meta">{m.id} · {m.sector} · {m.state}</div>
                </div>
                <div className="sc">
                  <div>{m.score}</div>
                  <span className={'badge b-' + m.band.replace(' ', '')}>{m.band}</span>
                </div>
              </button>
            ))}
            {filtered.length === 0 && <div style={{ color: '#898781', padding: 12 }}>No matches.</div>}
          </div>
        </aside>

        {sel && <HealthCard m={sel} />}
      </div>

      <p className="footnote">
        FinPulse prototype for IDBI Innovate 2026 · All data is synthetic (generated for the sandbox) ·
        Designed for ULI / OCEN / Account-Aggregator ecosystem integration
      </p>
    </div>
  )
}

function HealthCard({ m }) {
  const [adj, setAdj] = useState({})
  useEffect(() => setAdj({}), [m.id])

  const simPillars = Object.fromEntries(
    Object.keys(WEIGHTS).map(k => [k, Math.max(0, Math.min(100, (adj[k] ?? m.pillars[k])))]))
  const simScore = Math.round(Object.entries(WEIGHTS).reduce((s, [k, w]) => s + simPillars[k] * w, 0) * 9)
  const delta = simScore - m.score

  return (
    <main className="panel">
      <div className="card-head">
        <div className="who">
          <h3>{m.name}</h3>
          <div className="meta">
            {m.id} · {m.sector} · {m.state} · {m.ageYears} yrs in business
            {m.ntc && <> · <span className="ntc-chip">New-to-Credit — scored on alternate data</span></>}
          </div>
          <div style={{ marginTop: 10 }}>
            <span className={'badge b-' + m.band.replace(' ', '')}>{m.band}</span>
          </div>
        </div>
        <div className="gauge-wrap">
          <ScoreGauge score={m.score} band={m.band} />
        </div>
      </div>

      <div className="grid2">
        <div className="sect">
          <h4>Score pillars (weighted)</h4>
          <PillarBars pillars={m.pillars} labels={PILLAR_LABELS} weights={WEIGHTS} />
        </div>
        <div className="sect">
          <h4>Why this score — reason codes</h4>
          <div className="reasons">
            {m.reasons.map((r, i) => <div className="reason" key={i}>{r}</div>)}
          </div>
        </div>
      </div>

      <div className="sect" style={{ marginBottom: 16 }}>
        <h4>12-month GST turnover vs UPI digital inflow (₹ lakh)</h4>
        <TrendChart months={m.months} series={[
          { name: 'GST turnover', color: 'var(--series-1)', values: m.gstSales },
          { name: 'UPI inflow', color: 'var(--series-2)', values: m.upiInflow },
        ]} />
      </div>

      <div className="grid2">
        <div className="sect whatif">
          <h4>What-if simulator</h4>
          {Object.keys(WEIGHTS).map(k => (
            <div key={k}>
              <label>{PILLAR_LABELS[k]} — {simPillars[k]}</label>
              <input type="range" min="0" max="100" value={simPillars[k]}
                onChange={e => setAdj(a => ({ ...a, [k]: +e.target.value }))} />
            </div>
          ))}
          <div className="out">
            <span style={{ color: '#898781', fontSize: 12 }}>Simulated score</span>
            <span className="v">{simScore}</span>
            {delta !== 0 && <span className={delta > 0 ? 'delta-up' : 'delta-down'}>{delta > 0 ? '▲' : '▼'} {Math.abs(delta)}</span>}
            <span className={'badge b-' + bandOf(simScore).replace(' ', '')}>{bandOf(simScore)}</span>
          </div>
        </div>

        <div className="sect">
          <h4>Lending decision support</h4>
          <div className="decision">
            <div>
              <div className="dv">{m.eligibleLimitL > 0 ? `₹${m.eligibleLimitL} L` : '—'}</div>
              <div className="dl">{m.eligibleLimitL > 0 ? 'indicative pre-qualified working-capital limit' : 'refer to manual review / credit enhancement'}</div>
            </div>
            <div className="tag">via OCEN loan-in-a-box<br />rails, AA-consent based</div>
          </div>
          <div className="decision" style={{ marginTop: 10 }}>
            <div>
              <div className="dv" style={{ fontSize: 15 }}>
                {m.bounces} bounce{m.bounces === 1 ? '' : 's'} · {m.lateFilings} late GST filing{m.lateFilings === 1 ? '' : 's'} · {m.epfoEmployees} EPFO employees
              </div>
              <div className="dl">verified from AA bank feed, GSTN and EPFO in the last 12 months</div>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
