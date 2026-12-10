import { useState } from 'react';
import { simulateBB84 } from '../lib/bb84';
import { Play, ShieldCheck } from 'lucide-react';
import { Badge, Note, ExportButton, Intro } from '../components/ui';
import { downloadReport } from '../lib/export';

export default function BB84Lab() {
  const [count, setCount] = useState(256),
    [intercept, setIntercept] = useState(100),
    [noise, setNoise] = useState(0),
    [seed, setSeed] = useState('42');
  const [result, setResult] = useState<ReturnType<typeof simulateBB84> | null>(null),
    [error, setError] = useState('');
  const clear = () => {
    setResult(null);
    setError('');
  };
  function run() {
    try {
      if (!/^\d+$/.test(seed)) throw new Error('Enter a non-negative integer seed.');
      setResult(simulateBB84(count, intercept / 100, noise / 100, Number(seed)));
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid input.');
    }
  }
  return (
    <>
      <Intro
        eyebrow="A DIFFERENT KIND OF QUANTUM SECURITY"
        title="Listen in. Leave a trace."
        badge="BB84 CHANNEL"
      >
        Explore how measurement disturbs an idealized quantum channel.
        <br className="desktop-break" /> Add an eavesdropper, sample the bits, and inspect the
        evidence.
      </Intro>
      <div className="channel-diagram panel">
        <div>
          <span className="avatar">A</span>
          <strong>Alice</strong>
          <p>Prepare & send</p>
        </div>
        <div className="channel-line">
          <span>quantum channel</span>
          <i />
        </div>
        <div>
          <span className={`avatar eve ${intercept > 0 ? 'enabled' : ''}`}>E</span>
          <strong>Eve</strong>
          <p>{intercept}% intercept–resend</p>
        </div>
        <div className="channel-line">
          <span>measurement disturbance</span>
          <i />
        </div>
        <div>
          <span className="avatar">B</span>
          <strong>Bob</strong>
          <p>Measure & sift</p>
        </div>
      </div>
      <div className="experiment-grid">
        <section className="panel controls">
          <h3>Configure the channel</h3>
          <label htmlFor="photons">Photons sent</label>
          <select
            id="photons"
            value={count}
            onChange={(e) => {
              setCount(+e.target.value);
              clear();
            }}
          >
            {[64, 256, 1024, 4096].map((n) => (
              <option key={n} value={n}>
                {n.toLocaleString()} photons
              </option>
            ))}
          </select>
          <label htmlFor="eve">
            Eve intercepts <strong>{intercept}%</strong>
          </label>
          <input
            id="eve"
            type="range"
            min="0"
            max="100"
            step="5"
            value={intercept}
            onChange={(e) => {
              setIntercept(+e.target.value);
              clear();
            }}
          />
          <label htmlFor="noise">
            Channel bit-flip noise <strong>{noise}%</strong>
          </label>
          <input
            id="noise"
            type="range"
            min="0"
            max="25"
            value={noise}
            onChange={(e) => {
              setNoise(+e.target.value);
              clear();
            }}
          />
          <label htmlFor="seed">Reproducible seed</label>
          <input
            id="seed"
            type="text"
            inputMode="numeric"
            value={seed}
            maxLength={10}
            onChange={(e) => {
              setSeed(e.target.value);
              clear();
            }}
          />
          <button className="button primary run" onClick={run}>
            <Play size={16} fill="currentColor" /> Simulate channel
          </button>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </section>
        <section className="panel bb84-result">
          <div className="panel-top">
            <div>
              <h3>Channel observation</h3>
              <p>Random bases, public sifting, and a disclosed test sample.</p>
            </div>
            <Badge tone="neutral">CLASSICAL MONTE CARLO</Badge>
          </div>
          <div className="qber-display">
            <span>SAMPLED QUANTUM BIT ERROR RATE</span>
            <strong>
              {result?.qber !== null && result?.qber !== undefined
                ? `${(result.qber * 100).toFixed(1)}%`
                : '—'}
            </strong>
            <p>
              {result
                ? `${result.errors} mismatches in ${result.sampleSize} disclosed sample bits`
                : 'Run a simulation to inspect the channel.'}
            </p>
          </div>
          <div className="qber-scale">
            <div style={{ width: `${Math.min(((result?.qber ?? 0) / 0.5) * 100, 100)}%` }} />
            <span style={{ left: '22%' }} />
          </div>
          <div className="scale-labels">
            <span>0%</span>
            <span>11% teaching threshold</span>
            <span>50%</span>
          </div>
          <div
            className={`result-strip ${result ? (result.status === 'abort' ? 'retry' : '') : ''}`}
            role="status"
          >
            <ShieldCheck size={22} />
            <div>
              <strong>
                {result
                  ? result.status === 'abort'
                    ? 'Abort: elevated sample error rate'
                    : result.status === 'insufficient-sample'
                      ? 'Insufficient sample'
                      : 'No evidence above the threshold'
                  : 'Awaiting channel simulation'}
              </strong>
              <span>
                {result
                  ? 'Noise and eavesdropping can both cause errors. This observation does not identify Eve.'
                  : 'The 11% cutoff is an educational heuristic.'}
              </span>
            </div>
          </div>
          <div className="bb84-counts">
            <div>
              <strong>{result?.sifted ?? '—'}</strong>
              <span>Sifted bits</span>
            </div>
            <div>
              <strong>{result?.sampleSize ?? '—'}</strong>
              <span>Disclosed & discarded</span>
            </div>
            <div>
              <strong>{result?.remaining ?? '—'}</strong>
              <span>Unprocessed bits left</span>
            </div>
          </div>
        </section>
      </div>
      {result && (
        <>
          <div className="section-heading">
            <h2>
              Inside the transmission <span className="muted">· first 24 photons</span>
            </h2>
            <ExportButton
              onClick={() =>
                downloadReport('bb84', {
                  ...result,
                  limitation:
                    'Idealized seeded Monte Carlo. Remaining bits are not a usable secure key. No authentication, reconciliation, or privacy amplification.',
                })
              }
            />
          </div>
          <div className="panel table-scroll">
            <table className="photon-table">
              <thead>
                <tr>
                  <th>Photon</th>
                  {result.photons.slice(0, 24).map((p) => (
                    <th key={p.index}>{p.index + 1}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(['aliceBit', 'aliceBasis', 'bobBasis', 'bobBit'] as const).map((key, i) => (
                  <tr key={key}>
                    <th>{['Alice bit', 'Alice basis', 'Bob basis', 'Bob bit'][i]}</th>
                    {result.photons.slice(0, 24).map((p) => (
                      <td key={p.index} className={p.sifted ? 'sifted-cell' : ''}>
                        {key.endsWith('Basis') ? (p[key] ? '×' : '+') : p[key]}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th>Outcome</th>
                  {result.photons.slice(0, 24).map((p) => (
                    <td
                      key={p.index}
                      className={p.sampled && p.aliceBit !== p.bobBit ? 'error-cell' : ''}
                    >
                      {!p.sifted ? '–' : p.sampled ? 'S' : 'K'}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
            <p className="table-caption">
              + / × = rectilinear / diagonal basis · green = matching bases · S = public sample · K
              = unprocessed kept bit · red = sampled error.
            </p>
          </div>
        </>
      )}
      <div className="bottom-grid">
        <Note>
          <strong>Why the 25% result appears</strong>
          <p>
            With full intercept–resend and zero noise, Eve chooses the wrong basis half the time.
            Half of those sifted bits disagree: ½ × ½ = 25% expected QBER. Finite samples fluctuate.
            Current expected QBER:{' '}
            {(
              ((0.25 * intercept) / 100 + noise / 100 - (((0.5 * intercept) / 100) * noise) / 100) *
              100
            ).toFixed(2)}
            %.
          </p>
        </Note>
        <Note>
          <strong>QKD and PQC solve different problems</strong>
          <p>
            This is an idealized BB84 teaching model with a seeded pseudorandom generator. It omits
            authenticated classical communication, loss, device attacks, reconciliation, privacy
            amplification, and finite-key analysis. Remaining bits are not a secure key.
          </p>
        </Note>
      </div>
    </>
  );
}
