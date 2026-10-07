import fs from 'node:fs';
import path from 'node:path';
import z from 'zod';

const DOCKER_CONTAINER_SECRETS_DIR = '/run/secrets' as const;

/** Log levels, from the most to the least verbose. */
export const LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const;

const ConfigSchema = z.object({
  IN_CONTAINER: z.stringbool(),
  DB_HOST: z.string(),
  DB_PORT: z.coerce.number().int().min(1).max(65535),
  DB_NAME: z.string(),
  DB_USERNAME: z.string(),
  DB_PASSWORD: z.string(),

  APP_PORT: z.coerce.number().int().min(1).max(65535),

  LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
  SLOW_QUERY_MS: z.coerce.number().int().min(0).default(500),
});

/** The app's configuration. */
export type Config = z.infer<typeof ConfigSchema>;

/**
 * Use to read a secret from its file.
 * @param name the file name, e.g. `db_password`
 * @param secretsDir the folder; defaults to /run/secrets, where Docker mounts the secrets
 * @returns the file's content, trimmed; throws when it's missing, empty or a directory
 */
export function readSecret(
  name: string,
  secretsDir: string = DOCKER_CONTAINER_SECRETS_DIR
): string {
  const secretPath = `${secretsDir}/${name}`;

  if (!fs.existsSync(secretPath)) {
    throw new Error(
      `Missing secret "${name}": no file found at ${secretPath}. Check your Docker Container secrets directory or if you want you can provide SECRETS_DIR Env variable managed by you as an alternative to docker secrets\n
      Searched at: ${path.resolve(secretPath)}
      `
    );
  }

  if (!fs.statSync(secretPath).isFile()) {
    throw new Error(
      `Invalid secret "${name}": ${secretPath} is a directory, not a file. Docker creates an empty directory when the path in the secret's "file:" entry does not exist on the host. That path is resolved relative to the directory of the compose file, not the project root, so check it in docker-compose.yaml.`
    );
  }

  const value = fs.readFileSync(secretPath, 'utf8').trim();
  if (value === '') {
    throw new Error(`Missing secret "${name}": file at ${secretPath} is empty.`);
  }

  return value;
}

/**
 * Use to build the configuration from environment variables.
 * @param env the variables, e.g. `process.env`; `SECRETS_DIR` says where `db_password` is
 * @returns the checked configuration; throws on a missing or invalid value
 */
export function loadConfig(env: Record<string, string | undefined>): Config {
  return ConfigSchema.parse({
    ...env,
    DB_PASSWORD: readSecret('db_password', env.SECRETS_DIR),
  });
}
