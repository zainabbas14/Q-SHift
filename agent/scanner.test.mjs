import { describe, expect, it } from 'vitest';
import { analyzeFiles, safePath } from './scanner.mjs';
import { RSA_SIGNER, EC_SIGNER } from './recipes.mjs';

const scan = (content, path = 'src/crypto.ts') => analyzeFiles([{ path, content }]);
describe('AST-backed crypto inventory', () => {
  it('identifies the standalone signature contract and its actual role', () => {
    const report = scan(RSA_SIGNER, 'src/signer.mjs');
    expect(report.findings).toHaveLength(1);
    expect(report.findings[0]).toMatchObject({
      algorithm: 'RSA',
      role: 'signature',
      status: 'confirmed-use',
      recipe: 'node-standalone-signature',
    });
  });
  it('supports an isolated ECDSA adapter', () => {
    expect(scan(EC_SIGNER, 'src/signer.mjs').findings[0].algorithm).toBe('ECDSA');
  });
  it('resolves named imports and aliases, leaving unknown consumers unproven', () => {
    const report = scan(
      "import {generateKeyPairSync as make} from 'node:crypto'; const type = 'rsa'; export const key = make(type, {});",
    );
    expect(report.findings[0]).toMatchObject({
      algorithm: 'RSA',
      role: 'key-generation',
      status: 'confirmed-use',
      recipe: null,
    });
  });
  it('does not mistake a shadowed function for the imported API', () => {
    const report = scan(
      "import {generateKeyPairSync as make} from 'node:crypto'; function work(make) { return make('rsa'); }",
    );
    expect(report.findings).toEqual([]);
  });
  it('ignores comments, string examples, and lookalike APIs', () => {
    expect(
      scan(
        "// crypto.generateKeyPairSync('rsa')\nconst example = `RSA ECDSA`; const crypto = { generateKeyPairSync(){} }; crypto.generateKeyPairSync('rsa');",
      ).findings,
    ).toEqual([]);
    expect(
      scan("import {generateKeyPairSync} from 'my-sdk'; generateKeyPairSync('rsa');").findings,
    ).toEqual([]);
  });
  it('handles namespace and CommonJS bindings', () => {
    expect(
      scan("import * as c from 'node:crypto'; c.createECDH('prime256v1');").findings[0].role,
    ).toBe('key-establishment');
    expect(
      scan(
        "const {generateKeyPairSync: make} = require('crypto'); make('rsa', {});",
        'src/main.cjs',
      ).findings,
    ).toHaveLength(1);
  });
  it('detects a statically specified Web Crypto ECDSA algorithm', () => {
    expect(
      scan(
        "import {webcrypto} from 'node:crypto'; webcrypto.subtle.generateKey({name:'ECDSA', namedCurve:'P-256'}, false, ['sign']);",
      ).findings[0],
    ).toMatchObject({ algorithm: 'ECDSA', role: 'signature' });
    expect(
      scan("crypto.subtle.generateKey({name:'RSA-PSS'}, false, ['sign']);").findings,
    ).toHaveLength(1);
  });
  it('keeps RSA encryption distinct from signature and key-agreement roles', () => {
    const result = scan(
      "crypto.subtle.generateKey({name:'RSA-OAEP', modulusLength:2048}, false, ['encrypt']);",
    );
    expect(result.findings[0].role).toBe('encryption');
    expect(result.findings[0].remediation).toContain('not a direct');
  });
  it('does not treat a shadowed require as Node module loading', () => {
    expect(
      scan(
        "function load(require) { const c = require('crypto'); c.generateKeyPairSync('rsa'); }",
        'src/main.cjs',
      ).findings,
    ).toHaveLength(0);
  });
  it('does not interpret object prototype names as algorithms', () => {
    expect(
      scan(
        "import {generateKeyPairSync} from 'node:crypto'; generateKeyPairSync('constructor', {}); crypto.subtle.generateKey({name:'__proto__'}, false, []);",
      ).findings,
    ).toHaveLength(0);
  });
  it('does not fold mutable object properties or shadowed browser globals', () => {
    expect(
      scan(
        "const config = {name:'ECDSA'}; config.name = 'AES-GCM'; crypto.subtle.generateKey(config, false, []);",
      ).findings[0].status,
    ).toBe('needs-review');
    expect(
      scan("function f(crypto) { crypto.subtle.generateKey({name:'ECDSA'}, false, []); }").findings,
    ).toHaveLength(0);
  });
  it('classifies unresolved algorithms and dependencies as review items', () => {
    expect(
      scan(
        "import {generateKeyPairSync} from 'node:crypto'; generateKeyPairSync(process.env.TYPE, {});",
      ).findings[0].status,
    ).toBe('needs-review');
    expect(scan('{"dependencies":{"jose":"1.0.0"}}', 'package.json').findings[0]).toMatchObject({
      status: 'needs-review',
      role: 'dependency',
      recipe: null,
    });
  });
  it('separates test/example evidence and does not offer it as a patch candidate', () => {
    expect(scan(RSA_SIGNER, 'tests/signer.mjs').findings[0]).toMatchObject({
      status: 'non-runtime',
      recipe: null,
    });
  });
  it('returns evidence locations, stable IDs, and scope without claiming reachability', () => {
    const a = scan(RSA_SIGNER, 'src/signer.mjs'),
      b = scan(RSA_SIGNER, 'src/signer.mjs');
    expect(a.findings[0].id).toBe(b.findings[0].id);
    expect(a.findings[0].line).toBe(4);
    expect(a.limitation).toContain('reachability');
  });
  it('surfaces parse failures and rejects traversal/secret paths', () => {
    expect(scan('export function broken( {').coverage.parseErrors).toHaveLength(1);
    for (const name of [
      '../secret',
      '/etc/passwd',
      'a\\b',
      '.git/config',
      '.env',
      'x/private.pem',
      'a/../../b',
    ])
      expect(() => safePath(name)).toThrow();
  });
});
