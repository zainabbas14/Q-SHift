import { useRef, useState } from 'react';
import {
  Bot,
  Check,
  Clipboard,
  FileJson,
  GitPullRequest,
  LoaderCircle,
  Search,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import { Badge, Intro, Metric, Note } from '../components/ui';
import {
  parseAgentReport,
  repositorySlug,
  type AgentReport,
  type AgentFinding,
} from '../lib/agent-report';

const statuses = {
  'confirmed-use': 'Bound API use',
  'needs-review': 'Needs context',
  'non-runtime': 'Test / example',
};
export default function AgentDashboard() {
  const [repository, setRepository] = useState('https://github.com/zainabbas14/Q-SHift');
  const [report, setReport] = useState<AgentReport | null>(null);
  const [selection, setSelection] = useState<string | null>(null);
  const [filter, setFilter] = useState('all'),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [copied, setCopied] = useState(false);
  const upload = useRef<HTMLInputElement>(null);
  let command = '',
    repoError = '';
  try {
    command = `npm run agent -- scan --repo ${repositorySlug(repository)} --out .qshift/report.json`;
  } catch (e) {
    repoError = (e as Error).message;
  }
  const shown = report?.findings.filter((f) => filter === 'all' || f.status === filter) ?? [];
  const finding = shown.find((f) => f.id === selection) ?? shown[0];
  const counts = Object.fromEntries(
    Object.keys(statuses).map((s) => [
      s,
      report?.findings.filter((f) => f.status === s).length ?? 0,
    ]),
  );
  function load(text: string) {
    const value = parseAgentReport(text);
    setReport(value);
    setSelection(value.findings.find((f) => f.recipe)?.id ?? null);
    setFilter('all');
    setError('');
  }
  async function example() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}migration-example.json`);
      if (!response.ok) throw new Error('Example report could not be loaded.');
      load(await response.text());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
    } catch {
      setError('Clipboard unavailable. Select and copy the displayed command.');
    }
  }
  return (
    <>
      <Intro
        eyebrow="Q-SHIFT MIGRATION AGENT · JAVASCRIPT / TYPESCRIPT V1"
        title="From crypto usage to a reviewed PR."
        badge="EVIDENCE FIRST"
      >
        Inspect repository code, review crypto roles, and validate a supported migration.
        <br className="desktop-break" /> Run the agent locally. Explore the evidence here.
      </Intro>
      <section className="panel agent-start">
        <div className="panel-top">
          <div>
            <h2>
              <Bot size={21} /> Your repository, your credentials
            </h2>
            <p>
              The CLI reads source without installing dependencies or running repository scripts.
              This static dashboard displays reports.
            </p>
          </div>
          <Badge>LOCAL AGENT + WEB REPORTS</Badge>
        </div>
        <label htmlFor="agent-repository">GitHub repository</label>
        <div className="agent-repo-row">
          <div className="agent-input">
            <Search size={17} />
            <input
              id="agent-repository"
              value={repository}
              onChange={(e) => {
                setRepository(e.target.value);
                setCopied(false);
              }}
              placeholder="https://github.com/owner/repo"
            />
          </div>
          <button className="button primary" disabled={Boolean(repoError)} onClick={copy}>
            {copied ? <Check size={17} /> : <Clipboard size={17} />}
            {copied ? 'Command copied' : 'Copy scan command'}
          </button>
        </div>
        {repoError ? (
          <p className="error">{repoError}</p>
        ) : (
          <pre className="agent-command">
            <code>{command}</code>
          </pre>
        )}
        <p className="input-help">
          After cloning Q-Shift and running npm ci, execute this command in your terminal. No GitHub
          token or AI key belongs in this page. For triage with a Claude Pro sign-in, add
          <code> --ai --ai-provider claude</code> in your terminal. OpenAI is also supported.
        </p>
        <div className="agent-actions">
          <button className="button secondary" onClick={() => upload.current?.click()}>
            <Upload size={17} /> Import local report
          </button>
          <button className="button secondary" disabled={busy} onClick={example}>
            {busy ? <LoaderCircle size={17} className="spin" /> : <FileJson size={17} />} Explore
            analyzed example
          </button>
          <input
            ref={upload}
            className="sr-only"
            type="file"
            accept=".json,application/json"
            aria-label="Import migration report"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                if (file.size > 4_000_000) throw new Error('Report exceeds 4 MB.');
                load(await file.text());
              } catch (err) {
                setError((err as Error).message);
              }
              e.target.value = '';
            }}
          />
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </section>
      <div className="agent-pipeline">
        {[
          ['Inspect', 'Bound imports + AST calls'],
          ['Assess', 'Crypto role + optional AI'],
          ['Propose', 'Constrained patch or plan'],
          ['Verify', 'Real contract checks'],
          ['Draft PR', 'Exact approval + fresh base'],
        ].map(([title, detail]) => (
          <div key={title}>
            <Check size={15} />
            <strong>{title}</strong>
            <span>{detail}</span>
          </div>
        ))}
      </div>
      {report ? (
        <>
          <div className="section-heading">
            <div>
              <h2>{report.source.label}</h2>
              <p className="input-help">
                {report.source.kind === 'example'
                  ? 'Generated fixture report · illustrative source, not a real repository audit'
                  : 'Imported report · provenance and AI assessments are reported metadata'}
                {report.source.commit && ` · commit ${report.source.commit.slice(0, 12)}`}
              </p>
            </div>
            <Badge
              tone={
                report.coverage.truncated || report.coverage.parseErrors.length
                  ? 'orange'
                  : 'neutral'
              }
            >
              {report.coverage.truncated || report.coverage.parseErrors.length
                ? 'PARTIAL COVERAGE'
                : 'WITHIN STATED SCOPE'}
            </Badge>
          </div>
          <div className="metrics three">
            <Metric
              label="Bound asymmetric API calls"
              value={counts['confirmed-use']}
              detail="Use identified; reachability still needs review"
              icon={<ShieldCheck size={18} />}
            />
            <Metric
              label="Unresolved / inventory"
              value={counts['needs-review']}
              detail="Dependencies and dynamic values are not proof"
              icon={<Search size={18} />}
            />
            <Metric
              label="Tests and examples"
              value={counts['non-runtime']}
              detail="Kept separate from runtime migration candidates"
              icon={<FileJson size={18} />}
            />
          </div>
          <div className="panel agent-coverage">
            <span>
              <strong>{report.coverage.filesScanned}</strong> files scanned /{' '}
              {report.coverage.filesConsidered} considered
            </span>
            <span>
              <strong>{report.coverage.skipped.length}</strong> skipped ·{' '}
              <strong>{report.coverage.parseErrors.length}</strong> parse errors
            </span>
            <span>
              AI:{' '}
              <strong>
                {report.ai.status === 'completed'
                  ? `assessed with ${report.ai.model ?? (report.ai.provider === 'claude' ? 'Claude Code' : 'configured model')}`
                  : report.ai.status === 'not-requested'
                    ? 'not requested'
                    : report.ai.status}
              </strong>
            </span>
          </div>
          <div className="section-heading">
            <h2>Inspect the evidence</h2>
            <select
              className="agent-filter"
              aria-label="Filter findings"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setSelection(null);
              }}
            >
              <option value="all">All findings</option>
              {Object.entries(statuses).map(([s, label]) => (
                <option key={s} value={s}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          {shown.length ? (
            <div className="agent-evidence-grid">
              <div className="panel agent-findings" aria-label="Finding list">
                {shown.map((f) => (
                  <button
                    key={f.id}
                    className={`agent-finding ${finding?.id === f.id ? 'active' : ''}`}
                    onClick={() => setSelection(f.id)}
                    aria-pressed={finding?.id === f.id}
                  >
                    <div>
                      <strong>{f.algorithm}</strong>
                      <Badge tone={f.status === 'confirmed-use' ? 'green' : 'neutral'}>
                        {statuses[f.status]}
                      </Badge>
                    </div>
                    <span>
                      {f.path}:{f.line}
                    </span>
                    <small>
                      {f.role.replaceAll('-', ' ')} · {f.confidence} evidence confidence
                    </small>
                  </button>
                ))}
              </div>
              {finding && <Evidence finding={finding} />}
            </div>
          ) : (
            <div className="panel agent-empty">
              <ShieldCheck size={28} />
              <h3>No matching findings in this scan</h3>
              <p>
                This means the implemented rules found no matching evidence within the stated scope.
                It is not a quantum-readiness certification.
              </p>
            </div>
          )}
          <Note>
            <strong>Coverage is part of the result</strong>
            <p>{report.coverage.scope}</p>
            <p>{report.limitation}</p>
            {Boolean(report.coverage.skipped.length) && (
              <details>
                <summary>Show skipped files</summary>
                <ul>
                  {report.coverage.skipped.slice(0, 50).map((row, i) => (
                    <li key={i}>
                      {row.path}: {row.reason}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </Note>
        </>
      ) : (
        <div className="panel agent-empty">
          <FileJson size={30} />
          <h3>Start with evidence you can inspect</h3>
          <p>
            Explore the example to see a real AST-generated report, including a standalone signature
            candidate, key-agreement calls, dependency inventory, and a test-only key.
          </p>
          <span>No repository has been scanned by this page.</span>
        </div>
      )}
      <div className="section-heading">
        <h2>
          <GitPullRequest size={19} /> How a patch becomes a draft PR
        </h2>
        <Badge tone="neutral">LOCAL CLI WORKFLOW</Badge>
      </div>
      <div className="panel agent-workflow">
        <pre>
          <code>{`npm run agent -- plan --report .qshift/report.json --out .qshift/plan.json\nnpm run agent -- patch --report .qshift/report.json --finding FINDING_ID --out .qshift/proposal.json\nnpm run agent -- verify --proposal .qshift/proposal.json --out .qshift/verification.json\n# Review the .patch file and the full proposal fingerprint before publishing\nnpm run agent -- pr --proposal .qshift/proposal.json --approve EXACT_PROPOSAL_SHA256`}</code>
        </pre>
        <p>
          Only recognized isolated createSigner adapters have an automatic recipe in v1. A draft PR
          requires repository write access, an unchanged pinned base, exact proposal approval, and
          fresh verification. It does not auto-merge. Application tests and protocol integration
          still require maintainer review.
        </p>
      </div>
    </>
  );
}
function Evidence({ finding: f }: { finding: AgentFinding }) {
  return (
    <section className="panel agent-detail">
      <div className="panel-top">
        <div>
          <h3>
            {f.algorithm} · {f.role.replaceAll('-', ' ')}
          </h3>
          <p>
            {f.path}:{f.line}:{f.column}
          </p>
        </div>
        <Badge tone={f.recipe ? 'green' : 'neutral'}>
          {f.recipe ? 'RECIPE CANDIDATE' : 'MANUAL CONTEXT REVIEW'}
        </Badge>
      </div>
      <pre className="agent-code">
        <code>{f.snippet}</code>
      </pre>
      <h4>Why it was reported</h4>
      <p>{f.reason}</p>
      <h4>Migration direction</h4>
      <p>{f.remediation}</p>
      {f.recipe && (
        <div className="agent-recipe">
          <Check size={17} />
          <p>
            Recognized ephemeral signing contract. Patch preparation also checks the source hash and
            declared Node runtime; verification exercises the actual original and ML-DSA adapters.
          </p>
        </div>
      )}
      {f.ai && (
        <div className="agent-ai">
          <h4>AI assessment · {f.ai.disposition}</h4>
          <p>{f.ai.reason}</p>
          <p>{f.ai.nextStep}</p>
          <small>
            Advisory judgment; not proof of runtime reachability or permission to change code.
          </small>
        </div>
      )}
      <div className="agent-fingerprint">
        Finding <code>{f.id}</code> · source SHA-256 <code>{f.sourceHash.slice(0, 16)}…</code>
      </div>
    </section>
  );
}
