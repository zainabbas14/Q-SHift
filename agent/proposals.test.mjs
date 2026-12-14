import { describe, expect, it, vi } from 'vitest';
import { analyzeFiles } from './scanner.mjs';
import { RSA_SIGNER, PQ_SIGNER, supportedRecipe } from './recipes.mjs';
import {
  prepareProposal,
  assertProposal,
  verifyProposal,
  publishDraftPR,
  unifiedDiff,
} from './proposals.mjs';

const packageText = '{"engines":{"node":">=24.8.0"}}';
const source = {
  kind: 'github',
  label: 'example/repo',
  owner: 'example',
  repo: 'repo',
  branch: 'main',
  commit: 'a'.repeat(40),
};
async function proposal() {
  const report = analyzeFiles([{ path: 'src/signer.mjs', content: RSA_SIGNER }], source);
  return prepareProposal(report, report.findings[0].id, {
    api: async (_method, route) => ({
      encoding: 'base64',
      content: Buffer.from(route.includes('package.json') ? packageText : RSA_SIGNER).toString(
        'base64',
      ),
    }),
  });
}
function fakeAPI({ stale = false } = {}) {
  return vi.fn(async (method, route) => {
    if (method === 'GET' && route.endsWith('/repo'))
      return { permissions: { push: true }, default_branch: 'main' };
    if (route.includes('/git/ref/heads/main'))
      return { object: { sha: stale ? 'f'.repeat(40) : source.commit } };
    if (method === 'GET' && route.includes('/git/ref/heads/')) {
      const e = new Error('Not Found');
      e.status = 404;
      throw e;
    }
    if (route.includes('/contents/'))
      return {
        encoding: 'base64',
        content: Buffer.from(route.includes('package.json') ? packageText : RSA_SIGNER).toString(
          'base64',
        ),
      };
    if (method === 'GET' && route.includes('/git/commits/'))
      return { tree: { sha: 'b'.repeat(40) } };
    if (method === 'GET' && route.includes('/git/trees/'))
      return { tree: [{ path: 'src/signer.mjs', type: 'blob', mode: '100755' }] };
    if (route.endsWith('/pulls')) return { html_url: 'https://github.com/example/repo/pull/1' };
    return { sha: 'c'.repeat(40) };
  });
}
describe('constrained patches and draft PR gates', () => {
  it('produces a real diff for a supported standalone adapter', async () => {
    const p = await proposal();
    expect(p.after).toBe(PQ_SIGNER);
    expect(unifiedDiff(p)).toContain(
      "+  const { publicKey, privateKey } = generateKeyPairSync('ml-dsa-65');",
    );
    expect(assertProposal(p).id).toHaveLength(64);
  });
  it('rejects modified evidence, arbitrary code, and template-like extra statements', async () => {
    const p = await proposal();
    expect(() =>
      assertProposal({ ...p, after: `${PQ_SIGNER}\nconsole.log('injected');` }),
    ).toThrow();
    expect(() => assertProposal({ ...p, path: '../outside.mjs' })).toThrow();
    expect(supportedRecipe(`${RSA_SIGNER}\nfetch('https://example.test')`)).toBeNull();
  });
  it('does not guess a runtime upgrade or stale source', async () => {
    const report = analyzeFiles([{ path: 'src/signer.mjs', content: RSA_SIGNER }], source);
    const api = async (_method, route) => ({
      encoding: 'base64',
      content: Buffer.from(
        route.includes('package.json') ? '{"engines":{"node":">=22.12.0"}}' : RSA_SIGNER,
      ).toString('base64'),
    });
    await expect(prepareProposal(report, report.findings[0].id, { api })).rejects.toThrow(
      'manual review',
    );
  });
  it('executes real RSA and ML-DSA positive and negative contract checks', async () => {
    const result = await verifyProposal(await proposal());
    expect(result.status).toBe('passed');
    expect(result.checks).toHaveLength(2);
    expect(result.applicationTests).toBe('not-run');
  }, 20000);
  it('requires exact approval before any GitHub calls', async () => {
    const api = fakeAPI();
    await expect(publishDraftPR(await proposal(), 'yes', { api })).rejects.toThrow('fingerprint');
    expect(api).not.toHaveBeenCalled();
  });
  it('refuses a stale base before writing anything', async () => {
    const p = await proposal(),
      api = fakeAPI({ stale: true });
    await expect(publishDraftPR(p, p.id, { api })).rejects.toThrow('base branch changed');
    expect(api.mock.calls.some(([method]) => method !== 'GET')).toBe(false);
  });
  it('creates a draft branch/PR only after fresh verification', async () => {
    const p = await proposal(),
      api = fakeAPI();
    const verify = vi.fn(async () => ({
      status: 'passed',
      proposalId: p.id,
      node: process.version,
    }));
    const result = await publishDraftPR(p, p.id, { api, verify });
    expect(result.url).toContain('/pull/1');
    expect(verify).toHaveBeenCalledOnce();
    const pull = api.mock.calls.find(
      ([method, route]) => method === 'POST' && route.endsWith('/pulls'),
    );
    expect(pull[2].draft).toBe(true);
    expect(pull[2].body).toContain('not run');
    expect(
      api.mock.calls.find(([method, route]) => method === 'POST' && route.endsWith('/git/trees'))[2]
        .tree[0].mode,
    ).toBe('100755');
    expect(api.mock.calls.some(([method]) => method === 'PATCH' || method === 'PUT')).toBe(false);
  });
  it('makes no GitHub writes when fresh verification fails', async () => {
    const p = await proposal(),
      api = fakeAPI();
    await expect(
      publishDraftPR(p, p.id, {
        api,
        verify: async () => {
          throw new Error('crypto failed');
        },
      }),
    ).rejects.toThrow('crypto failed');
    expect(api.mock.calls.some(([method]) => method !== 'GET')).toBe(false);
  });
  it('refuses to reuse a branch containing changes outside the approved patch', async () => {
    const p = await proposal(),
      baseAPI = fakeAPI();
    const api = vi.fn(async (method, route, body) => {
      if (method === 'GET' && route.includes('/git/ref/heads/qshift'))
        return { object: { sha: 'd'.repeat(40) } };
      if (route.includes(`/git/commits/${'d'.repeat(40)}`))
        return { parents: [{ sha: source.commit }], message: `Q-Shift proposal ${p.id}` };
      if (route.includes('/compare/'))
        return {
          files: [
            { filename: p.path, status: 'modified' },
            { filename: 'other.js', status: 'added' },
          ],
        };
      return baseAPI(method, route, body);
    });
    await expect(
      publishDraftPR(p, p.id, {
        api,
        verify: async () => ({ status: 'passed', proposalId: p.id }),
      }),
    ).rejects.toThrow('outside the approved');
    expect(api.mock.calls.some(([method]) => method !== 'GET')).toBe(false);
  });
  it('returns an existing matching PR instead of creating duplicates', async () => {
    const p = await proposal(),
      baseAPI = fakeAPI();
    const api = vi.fn(async (method, route, body) => {
      if (method === 'GET' && route.includes('/git/ref/heads/qshift'))
        return { object: { sha: 'd'.repeat(40) } };
      if (route.includes(`/git/commits/${'d'.repeat(40)}`))
        return { parents: [{ sha: source.commit }], message: `Q-Shift proposal ${p.id}` };
      if (route.includes('/compare/')) return { files: [{ filename: p.path, status: 'modified' }] };
      if (route.includes('/contents/') && route.includes('qshift'))
        return { encoding: 'base64', content: Buffer.from(PQ_SIGNER).toString('base64') };
      if (route.includes('/pulls?'))
        return [{ html_url: 'https://github.com/example/repo/pull/1' }];
      return baseAPI(method, route, body);
    });
    const result = await publishDraftPR(p, p.id, {
      api,
      verify: async () => ({ status: 'passed', proposalId: p.id }),
    });
    expect(result.resumed).toBe(true);
    expect(api.mock.calls.some(([method]) => method !== 'GET')).toBe(false);
  });
});
