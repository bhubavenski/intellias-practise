import fs from 'node:fs';
import path from 'node:path';
import z from 'zod';

const DOCKER_CONTAINER_SECRETS_DIR = '/run/secrets' as const;

/** Ordered from the most to the least verbose: the logger compares by position. */
export const LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const;

const ConfigSchema = z.object({
  DB_HOST: z.string(),
  DB_PORT: z.coerce.number().int().min(1).max(65535),
  DB_NAME: z.string(),
  DB_USERNAME: z.string(),
  DB_PASSWORD: z.string(),
  JWT_SECRET: z.string(),

  APP_PORT: z.coerce.number().int().min(1).max(65535),
  CORS_ORIGIN: z
    .url({ protocol: /^https?$/ })
    .transform((url) => new URL(url).origin)
    .default('http://localhost:5173'),

  LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
  LOG_FORMAT: z.enum(['json', 'pretty']).default('json'),
  SLOW_QUERY_MS: z.coerce.number().int().min(0).default(500),

  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),

  STORAGE_ENDPOINT: z.url({ protocol: /^https?$/ }).default('http://localhost:9000'),
  STORAGE_ACCESS_KEY: z.string().min(1).default('library-community'),
  STORAGE_SECRET_KEY: z.string(),
  STORAGE_BUCKET: z.string().min(3).default('images'),
});

export type Config = z.infer<typeof ConfigSchema>;

/** `secretsDir` defaults to /run/secrets, where Docker mounts the secrets. */
function readSecret(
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

/** The secrets come from files in `env.SECRETS_DIR`, never from the variables themselves. */
export function loadConfig(env: Record<string, string | undefined>): Config {
  return ConfigSchema.parse({
    ...env,
    DB_PASSWORD: readSecret('db_password', env.SECRETS_DIR),
    JWT_SECRET: readSecret('jwt_secret', env.SECRETS_DIR),
    STORAGE_SECRET_KEY: readSecret('storage_secret_key', env.SECRETS_DIR),
  });
}
