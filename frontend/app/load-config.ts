import z from 'zod';

const ConfigSchema = z.object({
  VITE_API_URL: z
    .url({ protocol: /^https?$/ })
    .transform((url) => url.replace(/\/+$/, '')),
});

const ServerConfigSchema = z.object({
  PREFILL_FORMS: z.stringbool().default(false),
});

export type Config = z.infer<typeof ConfigSchema>;

export type ServerConfig = z.infer<typeof ServerConfigSchema>;

export function loadConfig(env: Record<string, unknown>): Config {
  return ConfigSchema.parse(env);
}

export function loadServerConfig(env: Record<string, unknown>): ServerConfig {
  return ServerConfigSchema.parse(env);
}
