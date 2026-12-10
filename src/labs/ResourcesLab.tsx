import { useState } from 'react';
import {
  KEY_PROFILES,
  compact,
  duration,
  estimateResources,
  type KeyProfile,
} from '../lib/resources';
import { Activity, Cpu, ExternalLink, LockKeyhole } from 'lucide-react';
import { Badge, Note, ExportButton, Metric, Intro } from '../components/ui';
import { downloadReport } from '../lib/export';

export default function ResourcesLab() {
  const [profile, setProfile] = useState<KeyProfile>('RSA-2048'),
    [overhead, setOverhead] = useState(1000),
    [rate, setRate] = useState(6);
  const result = estimateResources(profile, overhead, 10 ** rate);
  return (
    <>
      <Intro
        eyebrow="PUT THE NUMBERS IN CONTEXT"
        title="Count the cost. Keep the caveats."
        badge="RESOURCE ESTIMATOR"
      >
        Compare classical security strength with historical quantum circuit models.
        <br className="desktop-break" /> Change the assumptions and see why architecture matters.
      </Intro>
      <div className="panel resource-controls">
        <div>
          <label htmlFor="profile">Key profile</label>
          <select
            id="profile"
            value={profile}
            onChange={(e) => setProfile(e.target.value as KeyProfile)}
          >
            {Object.keys(KEY_PROFILES).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="overhead">
            Physical qubits per logical qubit <strong>{overhead.toLocaleString()}×</strong>
          </label>
          <input
            id="overhead"
            type="range"
            min="100"
            max="10000"
            step="100"
            value={overhead}
            onChange={(e) => setOverhead(+e.target.value)}
          />
          <p className="input-help">Illustrative overhead; not an error-correction model.</p>
        </div>
        <div>
          <label htmlFor="gate-rate">
            Assumed serial Toffoli rate{' '}
            <strong>
              10<sup>{rate}</sup>/s
            </strong>
          </label>
          <input
            id="gate-rate"
            type="range"
            min="3"
            max="9"
            value={rate}
            onChange={(e) => setRate(+e.target.value)}
          />
          <p className="input-help">Arithmetic throughput scenario, not a hardware forecast.</p>
        </div>
      </div>
      <div className="metrics three">
        <Metric
          label="Classical security strength"
          value={
            <>
              {result.classicalBits}
              <small> bits</small>
            </>
          }
          detail="NIST comparable strength; not key length"
          icon={<LockKeyhole size={18} />}
        />
        <Metric
          label="Logical qubits"
          value={result.logicalQubits.toLocaleString()}
          detail={
            result.family === 'RSA'
              ? 'Abstract circuit approximation'
              : 'Historical circuit upper bound'
          }
          icon={<Cpu size={18} />}
        />
        <Metric
          label="Toffoli gates"
          value={compact(result.toffoliGates)}
          detail="Logical non-Clifford gate count"
          icon={<Activity size={18} />}
        />
      </div>
      <div className="section-heading">
        <h2>Assumptions change the picture</h2>
        <ExportButton onClick={() => downloadReport('resources', result)} />
      </div>
      <div className="resource-grid">
        <section className="panel resource-result">
          <Badge tone="neutral">ILLUSTRATIVE ARITHMETIC ONLY</Badge>
          <h3>From logical to physical</h3>
          <div className="large-number">
            {compact(result.physicalQubits)}
            <span>physical qubits</span>
          </div>
          <div className="calculation">
            {result.logicalQubits.toLocaleString()} logical × {overhead.toLocaleString()} overhead
          </div>
          <div className="qubit-grid" aria-hidden="true">
            {Array.from({ length: 96 }, (_, i) => (
              <span key={i} className={i % 7 === 0 ? 'highlight' : ''} />
            ))}
          </div>
          <p>
            Decorative grid, not a qubit-to-cell scale. This multiplication omits factories,
            routing, connectivity, and code-distance selection.
          </p>
        </section>
        <section className="panel resource-result">
          <Badge tone="neutral">SERIAL GATE-COUNT SCENARIO</Badge>
          <h3>Time from an assumed rate</h3>
          <div className="large-number">
            {duration(result.serialSeconds)}
            <span>gates ÷ assumed rate</span>
          </div>
          <div className="calculation">
            {compact(result.toffoliGates)} Toffolis ÷ {compact(10 ** rate)} per second
          </div>
          <Note>
            Gate count is not circuit depth. Parallelism, classical feed-forward, distillation,
            errors, repetitions, and scheduling can all change elapsed time.
          </Note>
          <p>
            This is not an estimate of when a key will be broken. The classical strength value is
            not converted to seconds.
          </p>
        </section>
      </div>
      <section className="panel model-notes">
        <div className="panel-top">
          <div>
            <h3>The model behind the numbers</h3>
            <p>{result.model}</p>
          </div>
          <a href={result.source} target="_blank" rel="noreferrer">
            Read the paper <ExternalLink size={14} />
          </a>
        </div>
        {result.family === 'RSA' ? (
          <div className="formulas">
            <code>Q ≈ 3n + 0.002n log₂(n)</code>
            <code>T ≈ 0.3n³ + 0.0005n³ log₂(n)</code>
          </div>
        ) : (
          <div className="formulas">
            <code>Q ≤ 9n + 2⌈log₂(n)⌉ + 10</code>
            <code>T ≤ 448n³ log₂(n) + 4090n³</code>
          </div>
        )}
        <p>
          Here n is{' '}
          {result.family === 'RSA' ? 'the RSA modulus length' : 'the prime-field bit length'}.
          Counts are rounded up. These historical formulas explain scaling; they are not a
          comparison of the best current attacks.{' '}
          <a href="https://arxiv.org/abs/2505.15917" target="_blank" rel="noreferrer">
            Gidney’s 2025 RSA study
          </a>{' '}
          illustrates how later constructions change resource requirements.
        </p>
        <p>
          Classical strengths follow{' '}
          <a
            href="https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final"
            target="_blank"
            rel="noreferrer"
          >
            NIST SP 800-57 Part 1 Rev. 5, Table 2
          </a>
          . Security bits describe comparable work factors, not the security of every
          implementation.
        </p>
      </section>
    </>
  );
}
