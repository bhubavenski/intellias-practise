import { createTestSecrets, mismatchMessage } from './test-secrets.ts';

/** Before any test file loads the config, which reads the secrets. */
export default function setup(): void {
  const { mismatched } = createTestSecrets();
  if (mismatched.length > 0) throw new Error(mismatchMessage(mismatched));
}
