import { describe, expect, it, vi } from 'vitest';
import { analyzeFiles } from './scanner.mjs';
import { RSA_SIGNER } from './recipes.mjs';
import { redactContext, triageWithAI } from './triage.mjs';

const report = () => analyzeFiles([{ path: 'src/signer.mjs', content: RSA_SIGNER }]);
function aiResponse(value) {
  return new Response(
    JSON.stringify({
      status: 'completed',
      output: [
        { type: 'message', content: [{ type: 'output_text', text: JSON.stringify(value) }] },
      ],
    }),
  );
}
describe('optional, bounded AI triage', () => {
  it('makes no provider request without explicit configuration', async () => {
    const fetcher = vi.fn();
    await expect(triageWithAI(report(), { key: '', model: '', fetcher })).rejects.toThrow(
      'requires',
    );
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('redacts common credential literals and private key blocks', () => {
    const redacted = redactContext(
      "password = 'sensitive'; token: 'abc'; sk-12345678901234567890\n-----BEGIN RSA PRIVATE KEY-----\nsecret\n-----END RSA PRIVATE KEY-----",
    );
    expect(redacted).not.toContain('sensitive');
    expect(redacted).not.toContain('12345678901234567890');
    expect(redacted).not.toContain('BEGIN RSA');
  });
  it('preserves static findings and treats model judgment as a separate assessment', async () => {
    const original = report();
    const fetcher = vi.fn(async () =>
      aiResponse({
        assessments: [
          {
            id: original.findings[0].id,
            disposition: 'needs-context',
            reason: 'Consumers need review.',
            nextStep: 'Review verifier compatibility.',
          },
        ],
      }),
    );
    const result = await triageWithAI(original, {
      key: 'test-key',
      model: 'configured-model',
      fetcher,
    });
    expect(result.ai.status).toBe('completed');
    expect(result.findings[0].status).toBe('confirmed-use');
    expect(result.findings[0].ai.disposition).toBe('needs-context');
    const sent = JSON.parse(fetcher.mock.calls[0][1].body);
    expect(sent.store).toBe(false);
    expect(sent.text.format.type).toBe('json_schema');
    expect(sent).not.toHaveProperty('tools');
  });
  it('rejects hallucinated IDs and incomplete responses', async () => {
    await expect(
      triageWithAI(report(), {
        key: 'x',
        model: 'x',
        fetcher: async () =>
          aiResponse({
            assessments: [
              { id: 'invented', disposition: 'migration-candidate', reason: 'x', nextStep: 'x' },
            ],
          }),
      }),
    ).rejects.toThrow('unknown');
    await expect(
      triageWithAI(report(), {
        key: 'x',
        model: 'x',
        fetcher: async () => new Response(JSON.stringify({ status: 'incomplete' })),
      }),
    ).rejects.toThrow('incomplete');
  });
  it('does not echo a provider error body or key', async () => {
    await expect(
      triageWithAI(report(), {
        key: 'secret-key',
        model: 'x',
        fetcher: async () => new Response('private error body', { status: 401 }),
      }),
    ).rejects.toThrow('AI provider HTTP 401');
  });
});
