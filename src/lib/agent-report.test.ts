import { describe, expect, it } from 'vitest';
import { parseAgentReport, repositorySlug } from './agent-report';

const report = () => ({
  schema: 'qshift.migration-report.v1',
  engine: 'qshift-ast/1',
  generatedAt: new Date().toISOString(),
  source: { kind: 'local', label: 'Fixture' },
  coverage: {
    filesScanned: 1,
    filesConsidered: 1,
    truncated: false,
    skipped: [],
    parseErrors: [],
    scope: 'JS/TS',
  },
  findings: [],
  ai: { status: 'not-requested' },
  limitation: 'Scoped static analysis.',
});
describe('migration dashboard import boundary', () => {
  it('accepts a scoped report without pretending its provenance is verified', () => {
    expect(parseAgentReport(JSON.stringify(report())).source.label).toBe('Fixture');
  });
  it('rejects malformed JSON, invalid metadata, and oversized reports', () => {
    expect(() => parseAgentReport('{broken')).toThrow();
    expect(() => parseAgentReport(' '.repeat(4_000_001))).toThrow();
    const invalid = { ...report(), source: { kind: 'github', label: 'x', commit: {} } };
    expect(() => parseAgentReport(JSON.stringify(invalid))).toThrow('metadata');
  });
  it('rejects findings missing the required evidence', () => {
    expect(() =>
      parseAgentReport(
        JSON.stringify({ ...report(), findings: [{ id: 'bad', path: '../outside' }] }),
      ),
    ).toThrow();
  });
  it('builds commands only from constrained repository identifiers', () => {
    expect(repositorySlug('https://github.com/zainabbas14/Q-SHift.git')).toBe(
      'zainabbas14/Q-SHift',
    );
    for (const input of ['a/b;rm -rf /', 'a/b --token x', 'https://evil.test/a/b', 'a/..git'])
      expect(() => repositorySlug(input)).toThrow();
  });
});
