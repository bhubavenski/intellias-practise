import z from 'zod';

const ServerConfigSchema = z.object({
  PREFILL_FORMS: z.stringbool().default(false),
});

export function loadServerConfig(env: Record<string, unknown>): ServerConfig {
  return ServerConfigSchema.parse(env);
}

export type ServerConfig = z.infer<typeof ServerConfigSchema>;
