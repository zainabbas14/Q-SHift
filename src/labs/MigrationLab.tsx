import { useEffect, useRef, useState } from 'react';
import { PQC_ALGORITHMS, type PqcAlgorithm } from '../lib/pqc-config';
import type { PqcResult } from '../lib/pqc';
import { Check, ExternalLink, LoaderCircle, LockKeyhole, Play, ShieldCheck } from 'lucide-react';
import { Badge, Note, ExportButton, Intro } from '../components/ui';
import { downloadReport } from '../lib/export';

export default function MigrationLab() {
  const [algorithm, setAlgorithm] = useState<PqcAlgorithm>('ML-DSA-65');
  const [message, setMessage] = useState(
    'Authorize settlement: USD 1,250.00 · reference QSHIFT-001',
  );
  const [result, setResult] = useState<PqcResult | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const worker = useRef<Worker | null>(null);
  useEffect(() => () => worker.current?.terminate(), []);
  const meta = PQC_ALGORITHMS[algorithm],
    kem = algorithm === 'ML-KEM-768';
  function run() {
    worker.current?.terminate();
    setBusy(true);
    setResult(null);
    setError('');
    try {
      const current = new Worker(new URL('../pqc.worker.ts', import.meta.url), { type: 'module' });
      worker.current = current;
      current.onmessage = (event: MessageEvent<{ result?: PqcResult; error?: string }>) => {
        setBusy(false);
        if (event.data.result) setResult(event.data.result);
        else setError(event.data.error ?? 'Operation failed.');
        current.terminate();
      };
      current.onerror = () => {
        setBusy(false);
        setError('The cryptographic worker could not complete. Reload and try again.');
        current.terminate();
      };
      current.postMessage({ algorithm, message });
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : 'Worker unavailable.');
    }
  }
  return (
    <>
      <Intro
        eyebrow="FROM CLASSICAL TO POST-QUANTUM"
        title="Change the foundation."
        badge="THE MIGRATION LAB"
      >
        Generate keys, establish a shared secret, or sign a message.
        <br className="desktop-break" /> Real algorithms. Real verification. All on your device.
      </Intro>
      <div className="algorithm-grid">
        {(Object.entries(PQC_ALGORITHMS) as [PqcAlgorithm, typeof meta][]).map(([name, info]) => (
          <button
            disabled={busy}
            className={`panel algorithm-card ${algorithm === name ? 'active' : ''}`}
            key={name}
            onClick={() => {
              setAlgorithm(name);
              setResult(null);
              setError('');
            }}
          >
            <div>
              <Badge tone="neutral">{info.standard}</Badge>
              {algorithm === name ? (
                <span className="selection-dot">
                  <Check size={13} />
                </span>
              ) : (
                <span className="empty-dot" />
              )}
            </div>
            <h3>{name}</h3>
            <p>{info.role}</p>
            <span className="algorithm-family">
              {info.family} · NIST category {info.category}
            </span>
          </button>
        ))}
      </div>
      <div className="section-heading">
        <h2>
          <ShieldCheck size={19} />{' '}
          {kem ? 'Establish a shared secret' : 'Sign, verify, then tamper'}
        </h2>
        <a href={meta.source} target="_blank" rel="noreferrer">
          Read {meta.standard} <ExternalLink size={14} />
        </a>
      </div>
      <div className="migration-grid">
        <section className="panel controls">
          <h3>{kem ? 'Alice meets Bob' : 'Your signing experiment'}</h3>
          {kem ? (
            <div className="protocol">
              <div>
                <span>A</span>
                <p>
                  <strong>Alice generates a key pair</strong>Her public key is used for
                  encapsulation.
                </p>
              </div>
              <div>
                <span>B</span>
                <p>
                  <strong>Bob encapsulates a secret</strong>Only the ciphertext needs to be sent.
                </p>
              </div>
              <div>
                <span>A</span>
                <p>
                  <strong>Alice decapsulates</strong>Both sides should derive the same secret.
                </p>
              </div>
            </div>
          ) : (
            <>
              <label htmlFor="message">Message to sign</label>
              <textarea
                id="message"
                rows={5}
                maxLength={4096}
                value={message}
                disabled={busy}
                onChange={(e) => {
                  setMessage(e.target.value);
                  setResult(null);
                }}
              />
              <p className="input-help">{message.length}/4096 characters · use sample data.</p>
            </>
          )}
          <button className="button primary run" onClick={run} disabled={busy}>
            {busy ? (
              <LoaderCircle size={17} className="spin" />
            ) : (
              <Play size={16} fill="currentColor" />
            )}
            {busy ? 'Running locally…' : kem ? 'Run key exchange' : 'Generate, sign & verify'}
          </button>
          <p className="control-foot">@noble/post-quantum · fresh random keys</p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </section>
        <section className="panel verification">
          <div className="panel-top">
            <div>
              <h3>Verification console</h3>
              <p>
                {result
                  ? 'Actual results from the open-source implementation.'
                  : 'Two checks. One important difference.'}
              </p>
            </div>
            <Badge tone="neutral">{busy ? 'RUNNING' : result ? 'COMPLETE' : 'AWAITING RUN'}</Badge>
          </div>
          <div className="check-row">
            <div className={`check-icon ${result?.valid ? 'passed' : ''}`}>
              {result?.valid ? <Check size={21} /> : <LockKeyhole size={21} />}
            </div>
            <div>
              <strong>{kem ? 'Original ciphertext' : 'Original message'}</strong>
              <p>
                {result
                  ? result.valid
                    ? kem
                      ? 'Alice and Bob derived identical 32-byte secrets.'
                      : 'The signature verifies with the public key.'
                    : 'Verification failed.'
                  : kem
                    ? 'Encapsulate, decapsulate, and compare secrets.'
                    : 'Verify the signature on the exact message.'}
              </p>
            </div>
            <Badge tone={result ? (result.valid ? 'green' : 'orange') : 'neutral'}>
              {result ? (result.valid ? 'PASS' : 'FAIL') : 'PENDING'}
            </Badge>
          </div>
          <div className="check-row">
            <div className={`check-icon ${result?.tamperRejected ? 'passed' : ''}`}>
              {result?.tamperRejected ? <Check size={21} /> : <ShieldCheck size={21} />}
            </div>
            <div>
              <strong>{kem ? 'Altered ciphertext' : 'Altered message'}</strong>
              <p>
                {result
                  ? result.tamperRejected
                    ? kem
                      ? 'Changing a ciphertext byte produced a different secret.'
                      : 'The same signature fails on a changed message.'
                    : 'Tamper check failed.'
                  : kem
                    ? 'Flip one ciphertext byte, then compare secrets.'
                    : 'Append text, then test the original signature.'}
              </p>
            </div>
            <Badge tone={result ? (result.tamperRejected ? 'green' : 'orange') : 'neutral'}>
              {result ? (result.tamperRejected ? 'PASS' : 'FAIL') : 'PENDING'}
            </Badge>
          </div>
          <div className="size-pair">
            <div>
              <span>PUBLIC KEY</span>
              <strong>
                {(result?.publicKeyBytes ?? meta.publicBytes).toLocaleString()} <small>bytes</small>
              </strong>
            </div>
            <div>
              <span>{meta.artifact.toUpperCase()}</span>
              <strong>
                {(result?.artifactBytes ?? meta.artifactBytes).toLocaleString()}{' '}
                <small>bytes</small>
              </strong>
            </div>
          </div>
          <p className="input-help">
            {result
              ? 'Measured byte lengths from this run.'
              : 'Expected sizes for the selected parameter set.'}
          </p>
          {result && (
            <div className="timing-row">
              <span>
                Keygen <strong>{result.keygenMs.toFixed(2)} ms</strong>
              </span>
              <span>
                {kem ? 'Encapsulate' : 'Sign'} <strong>{result.operationMs.toFixed(2)} ms</strong>
              </span>
              <span>
                {kem ? 'Decapsulate' : 'Verify'} <strong>{result.verifyMs.toFixed(2)} ms</strong>
              </span>
            </div>
          )}
        </section>
      </div>
      {result && (
        <div className="panel public-result">
          <div>
            <span className="eyebrow">PUBLIC KEY PREFIX · FIRST 16 BYTES</span>
            <code>{result.publicKeyPrefix}…</code>
          </div>
          <ExportButton
            onClick={() =>
              downloadReport('pqc-migration', {
                ...result,
                library: '@noble/post-quantum 0.8.0',
                source: meta.source,
                timingCaveat:
                  'Single browser run; not a controlled benchmark. Private keys and shared secrets excluded.',
              })
            }
          />
        </div>
      )}
      <div className="bottom-grid">
        <Note>
          <strong>
            {kem ? 'A KEM does not authenticate the sender' : 'A signature is not encryption'}
          </strong>
          <p>
            {kem
              ? 'ML-KEM establishes shared key material. A changed ciphertext causes implicit rejection: decapsulation returns a different secret, not an authentication error. Real protocols need authentication, key derivation, and authenticated encryption.'
              : 'ML-DSA and SLH-DSA protect authenticity and integrity. They do not hide the message. Trust still depends on how the verifier obtains and authenticates the public key.'}
          </p>
        </Note>
        <Note>
          <strong>What migration really involves</strong>
          <p>
            Inventory cryptography, prioritize long-lived data, test protocol support and larger
            keys, validate implementations, and plan rollback. This demonstration is not a
            FIPS-validated module or a production protocol.
          </p>
        </Note>
      </div>
    </>
  );
}
