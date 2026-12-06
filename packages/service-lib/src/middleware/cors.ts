import cors from '@koa/cors';
import type { Middleware } from 'koa';
import { z } from 'zod';

/**
 * The docs site's origin, the one origin that may call a service from a browser, with cookies. A
 * service adds this field to its own config schema. A path or a trailing slash is dropped.
 */
export const corsConfigSchema = z.object({
  DOCS_ORIGIN: z
    .url({ protocol: /^https?$/ })
    .transform((url) => new URL(url).origin)
    .optional(),
});

/**
 * Lets the docs site's origin, when `config.DOCS_ORIGIN` is set, call the service with cookies and
 * read `exposeHeaders` from its answers, so that its API page can send requests. The frontend calls
 * the API on its own origin, through the gateway, so it needs no CORS headers. Another origin gets
 * none, so the browser blocks its requests.
 */
export function createCors(config: CorsConfig, exposeHeaders: string[]): Middleware {
  return cors({
    origin: (ctx) => {
      const requestOrigin = ctx.get('Origin');
      return requestOrigin === config.DOCS_ORIGIN ? requestOrigin : '';
    },
    credentials: true,
    exposeHeaders,
  });
}

export type CorsConfig = z.infer<typeof corsConfigSchema>;
