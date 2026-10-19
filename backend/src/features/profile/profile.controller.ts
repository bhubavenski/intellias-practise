import Router from '@koa/router';
import type { Context } from 'koa';
import { safeTry } from 'neverthrow';
import { z } from 'zod';
import { getCurrentLogger } from '../../lib/middleware/global-logger.ts';
import { parseBody, type InvalidBody } from '../../lib/parse-body.ts';
import type { ServiceError } from '../../lib/service-error.ts';
import { createAuthMiddleware, type AuthState } from '../auth/index.ts';
import { followedAuthorsSchema, interestsSchema, socialLinksSchema } from './profile.schemas.ts';
import type { ProfileService } from './profile.service.ts';

const LOG_SOURCE = { file: 'profile.controller.ts' };

/** Above the largest Postgres integer, the query would fail instead of finding no user. */
const userIdSchema = z.coerce.number().int().positive().max(2 ** 31 - 1);

type ProfileError = ServiceError<Pick<ProfileService, 'getProfile'>>;

type OwnProfileError =
  | InvalidBody
  | ServiceError<
      Pick<ProfileService, 'replaceInterests' | 'replaceFollowedAuthors' | 'replaceSocialLinks'>
    >;

function sendProfileError(ctx: Context, error: ProfileError) {
  switch (error.type) {
    case 'USER_NOT_FOUND':
      ctx.status = 404;
      ctx.body = { code: 'USER_NOT_FOUND', message: 'User not found' };
      return;
    default: {
      const unhandled: never = error.type;
      throw new Error('Unhandled profile error', { cause: unhandled });
    }
  }
}

function sendOwnProfileError(ctx: Context, error: OwnProfileError) {
  switch (error.type) {
    case 'INVALID_BODY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_BODY', message: 'Invalid body', issues: error.issues };
      return;
    case 'USER_NOT_FOUND': {
      // The access token is valid, but its user was deleted after it was issued.
      const { logger, logContext } = getCurrentLogger();
      logger.warn('A valid access token of a deleted user', { source: LOG_SOURCE, context: logContext });
      ctx.status = 401;
      ctx.body = { code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' };
      return;
    }
    case 'UNKNOWN_AUTHOR':
      ctx.status = 422;
      ctx.body = { code: 'UNKNOWN_AUTHOR', message: 'One of the authors does not exist' };
      return;
    default: {
      const unhandled: never = error;
      throw new Error('Unhandled profile error', { cause: unhandled });
    }
  }
}

export function createProfileRouter(profileService: ProfileService, jwtSecret: string): Router<AuthState> {
  const router = new Router<AuthState>();
  const requireAuth = createAuthMiddleware(jwtSecret);

  router.get('/users/:id/profile', requireAuth, async (ctx) => {
    const userId = userIdSchema.safeParse(ctx.params.id);
    // An id that can't be a user's is answered like an id nobody has.
    if (!userId.success) return sendProfileError(ctx, { type: 'USER_NOT_FOUND' });

    const result = await profileService.getProfile(userId.data, ctx.state.auth.userId);

    result.match(
      (profile) => {
        ctx.status = 200;
        ctx.body = { profile };
      },
      (error) => sendProfileError(ctx, error)
    );
  });

  router.put('/me/interests', requireAuth, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const { interests } = yield* parseBody(ctx.request.body, interestsSchema);
      return await profileService.replaceInterests(ctx.state.auth.userId, interests);
    });

    logicResult.match(
      (tags) => {
        logSectionReplaced('interests', { count: tags.length });
        ctx.status = 200;
        ctx.body = { interests: tags };
      },
      (error) => sendOwnProfileError(ctx, error)
    );
  });

  router.put('/me/followed-authors', requireAuth, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const { authorIds } = yield* parseBody(ctx.request.body, followedAuthorsSchema);
      return await profileService.replaceFollowedAuthors(ctx.state.auth.userId, authorIds);
    });

    logicResult.match(
      (followedAuthors) => {
        logSectionReplaced('followedAuthors', { count: followedAuthors.length });
        ctx.status = 200;
        ctx.body = { followedAuthors };
      },
      (error) => sendOwnProfileError(ctx, error)
    );
  });

  router.put('/me/social-links', requireAuth, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const links = yield* parseBody(ctx.request.body, socialLinksSchema);
      return await profileService.replaceSocialLinks(ctx.state.auth.userId, links);
    });

    logicResult.match(
      (socialLinks) => {
        logSectionReplaced('socialLinks', {
          hasLinkedin: socialLinks.linkedin !== null,
          hasX: socialLinks.x !== null,
        });
        ctx.status = 200;
        ctx.body = { socialLinks };
      },
      (error) => sendOwnProfileError(ctx, error)
    );
  });

  return router;
}

/** What a PUT stored: the section and how much of it, never its content. */
function logSectionReplaced(section: string, fields: Record<string, unknown>) {
  const { logger, logContext } = getCurrentLogger();
  logger.info('Profile section replaced', {
    source: LOG_SOURCE,
    context: { ...logContext, section, ...fields },
  });
}
