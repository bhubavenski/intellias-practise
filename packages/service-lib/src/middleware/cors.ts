import cors from '@koa/cors';
import type { Middleware } from 'koa';
import { z } from 'zod';

/**
 * The origins that may call a service from a browser, with cookies. A service adds these fields to
 * its own config schema. A path or a trailing slash is dropped.
 */
export const corsConfigSchema = z.object({
  CORS_ORIGIN: z
    .url({ protocol: /^https?$/ })
    .transform((url) => new URL(url).origin)
    .default('http://localhost:5173'),
  DOCS_ORIGIN: z
    .url({ protocol: /^https?$/ })
    .transform((url) => new URL(url).origin)
    .optional(),
});

/**
 * Lets the frontend's origin, and the docs site's when `config.DOCS_ORIGIN` is set, call the service
 * with cookies, and read `exposeHeaders` from its answers. Another origin gets no CORS headers, so
 * the browser blocks its requests.
 */
export function createCors(config: CorsConfig, exposeHeaders: string[]): Middleware {
  const allowedOrigins = [config.CORS_ORIGIN];
  if (config.DOCS_ORIGIN !== undefined) allowedOrigins.push(config.DOCS_ORIGIN);

  return cors({
    origin: (ctx) => {
      const requestOrigin = ctx.get('Origin');
      return allowedOrigins.includes(requestOrigin) ? requestOrigin : '';
    },
    credentials: true,
    exposeHeaders,
  });
}

export type CorsConfig = z.infer<typeof corsConfigSchema>;
