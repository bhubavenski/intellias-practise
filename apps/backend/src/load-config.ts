import fs from 'node:fs';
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
  DOCS_ORIGIN: z
    .url({ protocol: /^https?$/ })
    .transform((url) => new URL(url).origin)
    .optional(),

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

function readSecret(name: string, secretsDir: string): string {
  const secretPath = `${secretsDir}/${name}`;

  if (!fs.existsSync(secretPath)) {
    throw new Error(
      `Missing secret "${name}": no file found at ${secretPath}. Check that the service lists it under "secrets:" in the Compose file.`
    );
  }

  if (!fs.statSync(secretPath).isFile()) {
    throw new Error(
      `Invalid secret "${name}": ${secretPath} is a directory, not a file. Docker creates an empty directory when the path in the secret's "file:" entry does not exist on the host. That path is resolved relative to the directory of the Compose file, not the project root.`
    );
  }

  const value = fs.readFileSync(secretPath, 'utf8').trim();
  if (value === '') {
    throw new Error(`Missing secret "${name}": file at ${secretPath} is empty.`);
  }

  return value;
}

/** The secrets come from their files in `secretsDir`, never from the variables themselves. */
export function loadConfig(
  env: Record<string, string | undefined>,
  secretsDir: string = DOCKER_CONTAINER_SECRETS_DIR
): Config {
  return ConfigSchema.parse({
    ...env,
    DB_PASSWORD: readSecret('db_password', secretsDir),
    JWT_SECRET: readSecret('jwt_secret', secretsDir),
    STORAGE_SECRET_KEY: readSecret('storage_secret_key', secretsDir),
  });
}

export type Config = z.infer<typeof ConfigSchema>;
