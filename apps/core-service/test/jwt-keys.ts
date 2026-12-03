import { generateKeyPairSync } from 'node:crypto';
import type { JwtKeys } from '../src/features/auth/tokens.ts';

/** A new RSA key pair in PEM, as core-service's `jwt_private_key` and `jwt_public_key` secrets hold. */
export function makeJwtKeys(): JwtKeys {
  return generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
}
