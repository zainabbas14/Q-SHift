import { describe, expect, it, vi } from 'vitest';
import {
  parseRepository,
  githubClient,
  githubSnapshot,
  localSnapshot,
  readWithin,
} from './sources.mjs';

describe('bounded, read-only repository sources', () => {
  it('accepts GitHub identifiers and rejects URL/credential injection', () => {
    expect(parseRepository('https://github.com/zainabbas14/Q-SHift.git')).toEqual({
      owner: 'zainabbas14',
      repo: 'Q-SHift',
    });
    for (const repo of [
      'https://evil.test/x/y',
      'https://github.com/a/b?token=secret',
      'https://user:pass@github.com/a/b',
      'a/../b',
      'https://github.com/a/b/tree/main',
    ])
      expect(() => parseRepository(repo)).toThrow();
  });
  it('uses the trusted API origin and refuses redirects', async () => {
    const fetcher = vi.fn(async () => new Response('{}'));
    await githubClient({ token: 'test-token', fetcher })('GET', '/repos/example/repo');
    expect(fetcher.mock.calls[0][0]).toBe('https://api.github.com/repos/example/repo');
    expect(fetcher.mock.calls[0][1].redirect).toBe('error');
    await expect(githubClient({ fetcher })('GET', 'https://elsewhere.test')).rejects.toThrow(
      'Unsupported',
    );
  });
  it('pins a remote scan to a commit and reports capped coverage', async () => {
    const sha = 'a'.repeat(40),
      calls = [];
    const api = async (_method, route) => {
      calls.push(route);
      if (route.endsWith('/repo')) return { default_branch: 'main' };
      if (route.includes('/commits/')) return { sha };
      if (route.includes('/trees/'))
        return {
          truncated: false,
          tree: [
            { type: 'blob', mode: '100644', path: 'a.js', sha: 'b', size: 10 },
            { type: 'blob', mode: '100644', path: 'b.js', sha: 'c', size: 10 },
            { type: 'blob', mode: '120000', path: 'link.js', sha: 'd', size: 2 },
          ],
        };
      return {
        encoding: 'base64',
        size: 10,
        content: Buffer.from('const x=1;').toString('base64'),
      };
    };
    const snapshot = await githubSnapshot('example/repo', { api, limit: 1 });
    expect(snapshot.source.commit).toBe(sha);
    expect(snapshot.files).toHaveLength(1);
    expect(snapshot.coverage.truncated).toBe(true);
    expect(snapshot.coverage.skipped[0].reason).toBe('file-limit');
    expect(calls.some((c) => c.includes(`/trees/${sha}`))).toBe(true);
  });
  it('reads local sources without installing or executing them', async () => {
    const result = await localSnapshot('examples/migration-target');
    expect(result.files.map((f) => f.path)).toContain('src/signer.mjs');
    expect(result.coverage.truncated).toBe(false);
    await expect(readWithin('examples/migration-target', '../../package.json')).rejects.toThrow();
  });
  it('reports local scan truncation instead of calling a partial scan complete', async () => {
    const result = await localSnapshot('examples/migration-target', { limit: 1 });
    expect(result.files).toHaveLength(1);
    expect(result.coverage.truncated).toBe(true);
  });
});
