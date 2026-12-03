import fs from 'node:fs';

/** Where Docker Compose and Kubernetes mount a container's secrets, one file each. */
export const DOCKER_CONTAINER_SECRETS_DIR = '/run/secrets' as const;

export function readSecret(name: string, secretsDir: string): string {
  const secretPath = `${secretsDir}/${name}`;

  if (!fs.existsSync(secretPath)) {
    throw new Error(
      `Missing secret "${name}": no file found at ${secretPath}. Check that the secrets are mounted in ${secretsDir}.`
    );
  }

  if (!fs.statSync(secretPath).isFile()) {
    throw new Error(
      `Could not load secret "${name}": ${secretPath} is a directory, not a file. Check that the secrets are mounted in ${secretsDir}.`
    );
  }

  const value = fs.readFileSync(secretPath, 'utf8').trim();
  if (value === '') {
    throw new Error(`Missing secret "${name}": file at ${secretPath} is empty.`);
  }

  return value;
}
