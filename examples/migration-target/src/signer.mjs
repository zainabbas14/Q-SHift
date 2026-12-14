import { generateKeyPairSync, sign, verify } from 'node:crypto';

export function createSigner() {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  return {
    sign(message) {
      return sign('sha256', message, privateKey);
    },
    verify(message, signature) {
      return verify('sha256', message, publicKey, signature);
    },
  };
}
