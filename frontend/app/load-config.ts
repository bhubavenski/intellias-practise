import z from 'zod';

const ConfigSchema = z.object({
  VITE_API_URL: z
    .url({ protocol: /^https?$/ })
    .transform((url) => url.replace(/\/+$/, '')),
});

export type Config = z.infer<typeof ConfigSchema>;

export function loadConfig(env: Record<string, unknown>): Config {
  return ConfigSchema.parse(env);
}
