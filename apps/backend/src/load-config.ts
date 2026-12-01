import {
  corsConfigSchema,
  DOCKER_CONTAINER_SECRETS_DIR,
  logConfigSchema,
  readSecret,
} from '@library-community/service-lib';
import z from 'zod';

const ConfigSchema = z.object({
  DB_HOST: z.string(),
  DB_PORT: z.coerce.number().int().min(1).max(65535),
  DB_NAME: z.string(),
  DB_USERNAME: z.string(),
  DB_PASSWORD: z.string(),
  JWT_PRIVATE_KEY: z.string(),
  JWT_PUBLIC_KEY: z.string(),

  APP_PORT: z.coerce.number().int().min(1).max(65535),
  ...corsConfigSchema.shape,

  ...logConfigSchema.shape,
  SLOW_QUERY_MS: z.coerce.number().int().min(0).default(500),

  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),

  REDIS_URL: z.url({ protocol: /^rediss?$/ }).default('redis://localhost:6379'),

  MEDIA_SERVICE_URL: z.url({ protocol: /^https?$/ }).default('http://media-service:3000'),
  MEDIA_SERVICE_TIMEOUT_MS: z.coerce.number().int().positive().default(3000),

  STORAGE_ENDPOINT: z.url({ protocol: /^https?$/ }).default('http://localhost:9000'),
  STORAGE_ACCESS_KEY: z.string().min(1).default('library-community'),
  STORAGE_SECRET_KEY: z.string(),
  STORAGE_BUCKET: z.string().min(3).default('images'),
});

/** The secrets come from their files in `secretsDir`, never from the variables themselves. */
export function loadConfig(
  env: Record<string, string | undefined>,
  secretsDir: string = DOCKER_CONTAINER_SECRETS_DIR
): Config {
  return ConfigSchema.parse({
    ...env,
    DB_PASSWORD: readSecret('db_password', secretsDir),
    JWT_PRIVATE_KEY: readSecret('jwt_private_key', secretsDir),
    JWT_PUBLIC_KEY: readSecret('jwt_public_key', secretsDir),
    STORAGE_SECRET_KEY: readSecret('storage_secret_key', secretsDir),
  });
}

export type Config = z.infer<typeof ConfigSchema>;
