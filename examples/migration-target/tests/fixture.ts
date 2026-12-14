import { generateKeyPairSync } from 'node:crypto';

// A test-only key should be distinguished from a production call.
export const testKey = () => generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
