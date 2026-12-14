export type AgentFinding = {
  id: string;
  ruleId: string;
  algorithm: string;
  role: string;
  status: 'confirmed-use' | 'needs-review' | 'non-runtime';
  confidence: string;
  path: string;
  line: number;
  column: number;
  snippet: string;
  sourceHash: string;
  reason: string;
  remediation: string;
  recipe: string | null;
  ai?: { disposition: string; reason: string; nextStep: string };
};
export type AgentReport = {
  schema: 'qshift.migration-report.v1';
  engine: string;
  generatedAt: string;
  source: { kind: 'github' | 'local' | 'example'; label: string; commit?: string; branch?: string };
  coverage: {
    filesConsidered: number;
    filesScanned: number;
    truncated: boolean;
    skipped: { path: string; reason: string }[];
    parseErrors: { path: string; message: string }[];
    scope: string;
  };
  findings: AgentFinding[];
  ai: { status: string; model?: string; provider?: 'openai' | 'claude' };
  limitation: string;
};
function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function short(value: unknown, max = 2000): value is string {
  return typeof value === 'string' && value.length <= max;
}
export function parseAgentReport(text: string): AgentReport {
  if (text.length > 4_000_000) throw new Error('Report exceeds 4 MB.');
  let report: unknown;
  try {
    report = JSON.parse(text);
  } catch {
    throw new Error('Choose a valid JSON report.');
  }
  if (
    !object(report) ||
    report.schema !== 'qshift.migration-report.v1' ||
    !short(report.engine, 100) ||
    !short(report.generatedAt, 100) ||
    !short(report.limitation) ||
    !object(report.source) ||
    !['github', 'local', 'example'].includes(String(report.source.kind)) ||
    !short(report.source.label, 300) ||
    !object(report.coverage) ||
    !object(report.ai) ||
    !short(report.ai.status, 100) ||
    !Array.isArray(report.findings) ||
    report.findings.length > 10000
  )
    throw new Error('Unsupported Q-Shift migration report.');
  const coverage = report.coverage;
  if (
    (report.source.commit !== undefined &&
      (!short(report.source.commit, 40) || !/^[a-f\d]{40}$/i.test(report.source.commit))) ||
    (report.source.branch !== undefined && !short(report.source.branch, 300)) ||
    (report.ai.model !== undefined && !short(report.ai.model, 200)) ||
    (report.ai.provider !== undefined &&
      report.ai.provider !== 'openai' &&
      report.ai.provider !== 'claude')
  )
    throw new Error('Invalid source or AI metadata.');
  if (
    ![coverage.filesScanned, coverage.filesConsidered].every(
      (n) => Number.isInteger(n) && Number(n) >= 0,
    ) ||
    typeof coverage.truncated !== 'boolean' ||
    !short(coverage.scope) ||
    !Array.isArray(coverage.skipped) ||
    !Array.isArray(coverage.parseErrors)
  )
    throw new Error('Invalid coverage metadata.');
  for (const row of [...coverage.skipped, ...coverage.parseErrors])
    if (!object(row) || !short(row.path, 400) || !short(row.reason ?? row.message))
      throw new Error('Invalid coverage entry.');
  const ids = new Set();
  for (const f of report.findings) {
    if (
      !object(f) ||
      !short(f.id, 16) ||
      !/^[a-f\d]{16}$/.test(f.id) ||
      ids.has(f.id) ||
      !short(f.path, 400) ||
      /[\\\x00-\x1f\x7f`]/.test(f.path) ||
      f.path.split('/').includes('..') ||
      !Number.isInteger(f.line) ||
      Number(f.line) < 1 ||
      !Number.isInteger(f.column) ||
      Number(f.column) < 1 ||
      !['confirmed-use', 'needs-review', 'non-runtime'].includes(String(f.status)) ||
      ![
        f.ruleId,
        f.algorithm,
        f.role,
        f.confidence,
        f.reason,
        f.remediation,
        f.snippet,
        f.sourceHash,
      ].every((v) => short(v)) ||
      !(f.recipe === null || short(f.recipe, 100))
    )
      throw new Error('Invalid or duplicate finding evidence.');
    if (
      f.ai !== undefined &&
      (!object(f.ai) || ![f.ai.disposition, f.ai.reason, f.ai.nextStep].every((v) => short(v)))
    )
      throw new Error('Invalid AI assessment.');
    ids.add(f.id);
  }
  // Render only as React text. No report field is treated as HTML, URL, or command.
  return report as AgentReport;
}
export function repositorySlug(value: string) {
  const match = /^(?:https:\/\/github\.com\/)?([a-z\d][a-z\d-]{0,38})\/([\w.-]{1,100})\/?$/i.exec(
    value.trim(),
  );
  if (!match || ['.', '..', ''].includes(match[2].replace(/\.git$/, '')))
    throw new Error('Enter owner/repo or its plain GitHub HTTPS URL.');
  return `${match[1]}/${match[2].replace(/\.git$/, '')}`;
}
