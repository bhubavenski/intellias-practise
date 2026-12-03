import {
  DOCKER_CONTAINER_SECRETS_DIR,
  readSecret,
  TOKEN_ISSUER,
} from '@library-community/service-lib';
import jwt from 'jsonwebtoken';

/**
 * core-service signs the tokens, and the service gets only the public key, so the tests sign theirs
 * with the test private key, which only the catalog-service-test container mounts.
 */
const TEST_PRIVATE_KEY = readSecret('jwt_private_key', DOCKER_CONTAINER_SECRETS_DIR);

/** An access token for `userId`, as core-service issues one. */
export function createTestAccessToken(userId: number): string {
  return jwt.sign({ type: 'access' }, TEST_PRIVATE_KEY, {
    algorithm: 'RS256',
    subject: String(userId),
    expiresIn: '15m',
    issuer: TOKEN_ISSUER,
  });
}
