import ts from 'typescript';

// Auto-remediation is intentionally limited to these complete, isolated contracts.
// The matcher accepts whitespace/comment/quote differences, never extra statements.
export const RSA_SIGNER = `import { generateKeyPairSync, sign, verify } from 'node:crypto';

export function createSigner() {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  return {
    sign(message) { return sign('sha256', message, privateKey); },
    verify(message, signature) { return verify('sha256', message, publicKey, signature); },
  };
}
`;
export const EC_SIGNER = RSA_SIGNER.replace(
  "'rsa', { modulusLength: 2048 }",
  "'ec', { namedCurve: 'prime256v1' }",
);
export const PQ_SIGNER = RSA_SIGNER.replace(
  "'rsa', { modulusLength: 2048 }",
  "'ml-dsa-65'",
).replaceAll("'sha256'", 'null');

export function tokens(source) {
  const scanner = ts.createScanner(
    ts.ScriptTarget.Latest,
    true,
    ts.LanguageVariant.Standard,
    source,
  );
  const result = [];
  let token;
  while ((token = scanner.scan()) !== ts.SyntaxKind.EndOfFileToken) {
    result.push([
      token,
      token === ts.SyntaxKind.StringLiteral ? scanner.getTokenValue() : scanner.getTokenText(),
    ]);
  }
  return JSON.stringify(result);
}
export function supportedRecipe(source) {
  return [RSA_SIGNER, EC_SIGNER].some((template) => tokens(template) === tokens(source))
    ? 'node-standalone-signature'
    : null;
}

export const MIGRATION_NOTES = {
  encryption:
    'RSA-OAEP is encryption, not a signature. Evaluate an authenticated envelope-encryption protocol using a KEM, a suitable KDF, and AEAD; account for stored ciphertexts, key rotation, sender/recipient authentication, and format compatibility. ML-KEM is not a direct encrypt/decrypt API replacement.',
  signature:
    'Evaluate ML-DSA or SLH-DSA for application signatures. Review trusted public-key distribution, formats, signature sizes, stored keys, and verifier compatibility. JWT, X.509, and other protocol signatures require ecosystem support; changing an algorithm name is insufficient.',
  'key-establishment':
    'Evaluate a supported authenticated post-quantum or hybrid key-establishment protocol using ML-KEM where appropriate. Review peer authentication, KDFs, AEAD, downgrade resistance, and interoperability. Do not replace ECDH with a signature algorithm.',
  'key-generation':
    'Trace consumers of this key before choosing a replacement. RSA and EC keys can serve different roles. Establish whether the key is used for signatures, encryption, certificates, or key agreement; then plan the protocol and key-lifecycle migration.',
  dependency:
    'A package dependency is inventory evidence, not proof of runtime crypto use. Trace imports, callers, versions, and protocol roles before proposing a change.',
};
