import { useState } from 'react';
import {
  RSA_MODULI,
  runToyRSA,
  runToyECC,
  curvePoints,
  formatPoint,
  type RsaResult,
} from '../lib/toy';
import type { Module } from '../navigation';
import ResidueChart from '../components/ResidueChart';
import {
  Activity,
  Atom,
  Check,
  CheckCheck,
  ChevronRight,
  FlaskConical,
  KeyRound,
  LockKeyhole,
  Play,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { Badge, Note, ExportButton, Metric, Intro } from '../components/ui';
import { downloadReport } from '../lib/export';

export default function AttackLab({ navigate }: { navigate: (module: Module) => void }) {
  const [mode, setMode] = useState<'rsa' | 'ecc'>('rsa');
  const [n, setN] = useState(15),
    [a, setA] = useState(2),
    [scalar, setScalar] = useState(7);
  const [rsa, setRsa] = useState<RsaResult | null>(null);
  const [ecc, setEcc] = useState<ReturnType<typeof runToyECC> | null>(null);
  const preview = runToyRSA(n, a),
    result = mode === 'rsa' ? rsa : ecc;
  const reset = () => {
    setRsa(null);
    setEcc(null);
  };
  const success = mode === 'rsa' ? !!rsa?.factors : !!ecc;
  return (
    <>
      <Intro
        eyebrow="EXPLORE THE QUANTUM THREAT"
        title="Small keys. Big implications."
        badge="THE ATTACK LAB"
      >
        See why today’s public-key cryptography needs a new foundation.
        <br className="desktop-break" /> Start small, find the pattern, and understand what changes.
      </Intro>
      <div className="metrics three">
        <Metric
          label="Toy RSA playground"
          value="4–8 bits"
          detail="Small enough to see the mathematics"
          icon={<KeyRound size={18} />}
        />
        <Metric
          label="What’s being simulated"
          value="Shor-like"
          detail="Classical emulation of the key idea"
          icon={<Atom size={18} />}
        />
        <Metric
          label="Your environment"
          value="Browser local"
          detail="No keys or messages sent to a server"
          icon={<LockKeyhole size={18} />}
        />
      </div>
      <div className="section-heading">
        <h2>
          <FlaskConical size={19} /> Set up an experiment
        </h2>
        <Badge>EDUCATIONAL SANDBOX</Badge>
      </div>
      <div className="experiment-grid">
        <section className="panel controls">
          <h3>Choose your cryptosystem</h3>
          <div className="segmented" aria-label="Cryptosystem">
            {(['rsa', 'ecc'] as const).map((m) => (
              <button
                key={m}
                className={mode === m ? 'selected' : ''}
                aria-pressed={mode === m}
                onClick={() => {
                  setMode(m);
                  reset();
                }}
              >
                {m.toUpperCase()} <span>{m === 'rsa' ? 'Factoring' : 'Discrete log'}</span>
              </button>
            ))}
          </div>
          {mode === 'rsa' ? (
            <>
              <label htmlFor="modulus">
                Toy modulus <span>N</span>
              </label>
              <select
                id="modulus"
                value={n}
                onChange={(e) => {
                  setN(+e.target.value);
                  setA(2);
                  reset();
                }}
              >
                {RSA_MODULI.map((v) => (
                  <option key={v} value={v}>
                    N = {v} · {v.toString(2).length}-bit
                  </option>
                ))}
              </select>
              <label htmlFor="base">
                Starting base <span>a</span>
              </label>
              <select
                id="base"
                value={a}
                onChange={(e) => {
                  setA(+e.target.value);
                  reset();
                }}
              >
                {Array.from({ length: Math.min(n - 2, 30) }, (_, i) => i + 2).map((v) => (
                  <option key={v} value={v}>
                    a = {v}
                  </option>
                ))}
              </select>
              <p className="input-help">
                Find the repeating pattern in aˣ mod N. Some bases need another try.
              </p>
            </>
          ) : (
            <>
              <label htmlFor="scalar">
                Toy private scalar <span>k</span>
              </label>
              <select
                id="scalar"
                value={scalar}
                onChange={(e) => {
                  setScalar(+e.target.value);
                  reset();
                }}
              >
                {Array.from({ length: 18 }, (_, i) => i + 1).map((v) => (
                  <option key={v} value={v}>
                    k = {v}
                  </option>
                ))}
              </select>
              <div className="equation-box">
                y² = x³ + 2x + 2 mod 17
                <br />
                <span>G = (5, 1) · group order = 19</span>
              </div>
              <p className="input-help">
                Create Q = kG, then recover k by walking this tiny group.
              </p>
            </>
          )}
          <button
            className="button primary run"
            onClick={() => (mode === 'rsa' ? setRsa(runToyRSA(n, a)) : setEcc(runToyECC(scalar)))}
          >
            <Play size={16} fill="currentColor" /> Run experiment
          </button>
          <div className="control-foot">
            <ShieldCheck size={15} /> Built-in toy examples only
          </div>
        </section>
        <section className="panel visualization">
          <div className="panel-top">
            <div>
              <h3>{mode === 'rsa' ? 'Finding the hidden pattern' : 'Walking an elliptic curve'}</h3>
              <p>
                {mode === 'rsa'
                  ? 'Modular exponentiation reveals a repeating cycle.'
                  : 'Every dot is a point in this finite-field group.'}
              </p>
            </div>
            <Badge tone="neutral">{result ? 'EXPERIMENT RESULT' : 'PREVIEW'}</Badge>
          </div>
          {mode === 'rsa' ? (
            <>
              <div className="chart-formula">
                <span>
                  f(x) ={' '}
                  <strong>
                    {a}ˣ mod {n}
                  </strong>
                </span>
                <span className="legend">
                  <i /> modular residue
                </span>
              </div>
              <ResidueChart
                data={(rsa ?? preview).residues}
                period={rsa?.period ?? null}
                active={!!rsa}
              />
              <div className="chart-axis">
                <span>Residue f(x)</span>
                <span>Exponent x</span>
              </div>
            </>
          ) : (
            <>
              <div className="chart-formula">
                <span>
                  Public point <strong>Q = {ecc ? formatPoint(ecc.publicPoint) : 'kG'}</strong>
                </span>
                <span className="legend">
                  <i /> curve points
                </span>
              </div>
              <svg
                className="ecc-chart"
                viewBox="0 0 640 245"
                role="img"
                aria-label="Points on the toy elliptic curve modulo 17"
              >
                {[0, 4, 8, 12, 16].map((t) => (
                  <g key={t}>
                    <line x1="48" y1={205 - t * 11} x2="600" y2={205 - t * 11} stroke="#e7ece7" />
                    <text x="28" y={210 - t * 11}>
                      {t}
                    </text>
                    <text x={58 + t * 32} y="231">
                      {t}
                    </text>
                  </g>
                ))}
                {ecc && (
                  <polyline
                    points={ecc.walk
                      .filter((p) => p !== null)
                      .map((p) => `${60 + p.x * 32},${205 - p.y * 11}`)
                      .join(' ')}
                    fill="none"
                    stroke="#98ba7e"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />
                )}
                {curvePoints().map((p) => (
                  <circle
                    key={`${p.x},${p.y}`}
                    cx={60 + p.x * 32}
                    cy={205 - p.y * 11}
                    r={ecc?.publicPoint?.x === p.x && ecc.publicPoint.y === p.y ? 8 : 5}
                    fill={
                      ecc?.publicPoint?.x === p.x && ecc.publicPoint.y === p.y
                        ? '#183f32'
                        : '#b4cf98'
                    }
                    stroke="#fff"
                    strokeWidth="2"
                  />
                ))}
                <text x="610" y="231">
                  x
                </text>
                <text x="28" y="16">
                  y
                </text>
              </svg>
            </>
          )}
          <div
            className={`result-strip ${result ? (success ? 'success' : 'retry') : ''}`}
            role="status"
          >
            {result ? (
              <>
                {success ? <CheckCheck size={20} /> : <RotateCcw size={20} />}
                <div>
                  <strong>
                    {mode === 'rsa'
                      ? rsa?.factors
                        ? `Factors found: ${rsa.factors[0]} × ${rsa.factors[1]} = ${n}`
                        : 'This base needs another try'
                      : `Recovered toy scalar: k = ${ecc?.recovered}`}
                  </strong>
                  <span>
                    {mode === 'rsa'
                      ? rsa?.status === 'shared-factor'
                        ? 'The initial GCD found a factor; no period search was needed.'
                        : rsa?.status === 'odd-period'
                          ? 'The period is odd, so the half-period step cannot be used.'
                          : rsa?.status === 'trivial-factors'
                            ? 'The GCD step returned trivial factors. Try a different base.'
                            : `An even period r = ${rsa?.period} makes the GCD step possible.`
                      : `Classical enumeration found Q after ${ecc?.additions} additions. This is not quantum execution.`}
                  </span>
                </div>
              </>
            ) : (
              <>
                <Activity size={20} />
                <div>
                  <strong>Your experiment is ready</strong>
                  <span>Run it to reveal the result and the mathematics behind it.</span>
                </div>
              </>
            )}
          </div>
        </section>
      </div>
      <div className="section-heading">
        <h2>Follow the mathematics</h2>
        {result && (
          <ExportButton
            onClick={() =>
              downloadReport(`toy-${mode}`, {
                method: 'Bounded classical teaching simulation, not a quantum circuit.',
                result,
              })
            }
          />
        )}
      </div>
      <div className="steps-grid">
        {(mode === 'rsa'
          ? [
              [
                'Choose a base',
                rsa
                  ? `gcd(${a}, ${n}) = ${rsa.status === 'shared-factor' ? rsa.factors?.[0] : 1}`
                  : 'Start with a base a and a toy composite N.',
                'A shared factor can finish the example immediately.',
              ],
              [
                'Find the period',
                rsa
                  ? rsa.period
                    ? `aʳ mod N = 1 at r = ${rsa.period}`
                    : 'Period search was unnecessary'
                  : 'Look for the first return to 1.',
                'We enumerate classically; Shor uses a quantum period-finding subroutine.',
              ],
              [
                'Extract the factors',
                rsa
                  ? rsa.halfPower !== null
                    ? `gcd(${rsa.halfPower} ± 1, ${n})`
                    : rsa.status === 'odd-period'
                      ? 'Odd period: choose another base'
                      : 'Already factored by the initial GCD'
                  : 'Use gcd(aʳᐟ² ± 1, N).',
                'An even period may reveal the factors. Failure is a normal outcome.',
              ],
            ]
          : [
              [
                'Make a public point',
                ecc
                  ? `Q = ${scalar}G = ${formatPoint(ecc.publicPoint)}`
                  : 'Choose k and compute Q = kG.',
                'Real ECC hides the scalar in a very large group.',
              ],
              [
                'Search the tiny group',
                ecc ? `${ecc.additions} point additions` : 'Walk G, 2G, 3G, …',
                'This demonstration uses classical enumeration, not Shor’s algorithm.',
              ],
              [
                'Recover the scalar',
                ecc ? `k = ${ecc.recovered}` : 'Find the multiple that matches Q.',
                'Quantum discrete-log algorithms change the scaling for large groups.',
              ],
            ]
        ).map(([title, value, text], i) => (
          <section className="panel step" key={title}>
            <div className="step-title">
              <span className={result ? 'done' : ''}>{result ? <Check size={14} /> : i + 1}</span>
              <h3>{title}</h3>
            </div>
            <div className="step-value">{value}</div>
            <p>{text}</p>
          </section>
        ))}
      </div>
      <div className="bottom-grid">
        <Note>
          <strong>The important distinction</strong>
          <p>
            This lab runs classical arithmetic on tiny examples. It does not simulate a quantum
            state, execute a quantum circuit, or break real keys. Shor’s speedup requires a
            sufficiently capable fault-tolerant quantum computer.
          </p>
        </Note>
        <button className="next-card" onClick={() => navigate('migration')}>
          <div className="next-icon">
            <ShieldCheck size={24} />
          </div>
          <div>
            <span>THE NEXT EXPERIMENT</span>
            <strong>Build the quantum-safe alternative</strong>
            <p>Try real NIST post-quantum algorithms.</p>
          </div>
          <ChevronRight size={20} />
        </button>
      </div>
    </>
  );
}
