import Router from '@koa/router';
import {
  createAuthMiddleware,
  getCurrentLogger,
  parseBody,
  parseQuery,
  type AuthState,
  type InvalidBody,
  type InvalidQuery,
  type ServiceError,
} from '@library-community/service-lib';
import type { Context, ParameterizedContext } from 'koa';
import { safeTry } from 'neverthrow';
import { rowIdParamSchema } from '../../lib/row-id.ts';
import { USER_NOT_FOUND } from '../user/user.errors.ts';
import { UNKNOWN_USER } from './profile.errors.ts';
import {
  bioSchema,
  followedAuthorsSchema,
  followingQuerySchema,
  interestsSchema,
  profileImageChoiceSchema,
  socialLinksSchema,
  userSearchQuerySchema,
  type ProfileImageSlot,
} from './profile.schemas.ts';
import type { ProfileService } from './profile.service.ts';

const LOG_SOURCE = { file: 'profile.controller.ts' };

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

function sendUserSearchError(ctx: Context, error: UserSearchError) {
  switch (error.type) {
    case 'INVALID_QUERY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_QUERY', message: 'Invalid query', issues: error.issues };
      return;
    default: {
      const unhandled: never = error.type;
      throw new Error('Unhandled user search error', { cause: unhandled });
    }
  }
}

function sendFollowingError(ctx: Context, error: FollowingError) {
  switch (error.type) {
    case 'INVALID_QUERY':
      ctx.status = 400;
      ctx.body = { code: 'INVALID_QUERY', message: 'Invalid query', issues: error.issues };
      return;
    default: {
      const unhandled: never = error.type;
      throw new Error('Unhandled following error', { cause: unhandled });
    }
  }
}

function sendFollowError(ctx: Context, error: FollowError) {
  switch (error.type) {
    case 'UNKNOWN_USER':
      ctx.status = 404;
      ctx.body = { code: 'USER_NOT_FOUND', message: 'User not found' };
      return;
    case 'CANNOT_FOLLOW_YOURSELF':
      ctx.status = 422;
      ctx.body = { code: 'CANNOT_FOLLOW_YOURSELF', message: 'You cannot follow yourself' };
      return;
    case 'USER_NOT_FOUND':
      ctx.status = 401;
      ctx.body = { code: 'INVALID_ACCESS_TOKEN', message: 'Invalid access token' };
      return;
    default: {
      const unhandled: never = error;
      throw new Error('Unhandled follow error', { cause: unhandled });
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
    case 'UNKNOWN_IMAGE':
      ctx.status = 422;
      ctx.body = { code: 'UNKNOWN_IMAGE', message: 'The image is not one of your images' };
      return;
    case 'IMAGE_SERVICE_UNAVAILABLE':
      ctx.status = 503;
      ctx.body = {
        code: 'IMAGE_SERVICE_UNAVAILABLE',
        message: 'The images cannot be checked right now. Try again later.',
      };
      return;
    default: {
      const unhandled: never = error;
      throw new Error('Unhandled profile error', { cause: unhandled });
    }
  }
}

export function createProfileRouter(profileService: ProfileService, jwtPublicKey: string): Router<AuthState> {
  const router = new Router<AuthState>();
  const requireAuth = createAuthMiddleware(jwtPublicKey);

  router.get('/users', requireAuth, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const page = yield* parseQuery(ctx.query, userSearchQuerySchema);
      return await profileService.getUsersBy(ctx.state.auth.userId, page);
    });

    logicResult.match(
      (list) => {
        ctx.status = 200;
        ctx.body = list;
      },
      (error) => sendUserSearchError(ctx, error)
    );
  });

  router.get('/users/:id/profile', requireAuth, async (ctx) => {
    const userId = rowIdParamSchema.safeParse(ctx.params.id);
    // An id that can't be a user's is answered like an id nobody has.
    if (!userId.success) return sendProfileError(ctx, USER_NOT_FOUND);

    const result = await profileService.getProfileBy(userId.data, ctx.state.auth.userId);

    result.match(
      (profile) => {
        ctx.status = 200;
        ctx.body = { profile };
      },
      (error) => sendProfileError(ctx, error)
    );
  });

  router.put('/users/:id/follow', requireAuth, async (ctx) => {
    const userId = rowIdParamSchema.safeParse(ctx.params.id);
    if (!userId.success) return sendFollowError(ctx, UNKNOWN_USER);

    const result = await profileService.followUser(ctx.state.auth.userId, userId.data);

    result.match(
      () => {
        ctx.status = 204;
      },
      (error) => sendFollowError(ctx, error)
    );
  });

  router.delete('/users/:id/follow', requireAuth, async (ctx) => {
    const userId = rowIdParamSchema.safeParse(ctx.params.id);
    if (!userId.success) return sendFollowError(ctx, UNKNOWN_USER);

    const result = await profileService.unfollowUser(ctx.state.auth.userId, userId.data);

    result.match(
      () => {
        ctx.status = 204;
      },
      (error) => sendFollowError(ctx, error)
    );
  });

  router.get('/me/following', requireAuth, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const page = yield* parseQuery(ctx.query, followingQuerySchema);
      return await profileService.getFollowedUsersBy(ctx.state.auth.userId, page);
    });

    logicResult.match(
      (list) => {
        ctx.status = 200;
        ctx.body = list;
      },
      (error) => sendFollowingError(ctx, error)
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

  router.put('/me/bio', requireAuth, async (ctx) => {
    const logicResult = await safeTry(async function* () {
      const { bio } = yield* parseBody(ctx.request.body, bioSchema);
      return await profileService.replaceBio(ctx.state.auth.userId, bio);
    });

    logicResult.match(
      (bio) => {
        logSectionReplaced('bio', { length: bio.length });
        ctx.status = 200;
        ctx.body = { bio };
      },
      (error) => sendOwnProfileError(ctx, error)
    );
  });

  router.put('/me/avatar', requireAuth, (ctx) => replaceProfileImage(ctx, 'avatar'));

  router.put('/me/cover', requireAuth, (ctx) => replaceProfileImage(ctx, 'cover'));

  return router;

  async function replaceProfileImage(ctx: ParameterizedContext<AuthState>, slot: ProfileImageSlot) {
    const logicResult = await safeTry(async function* () {
      const { imageId } = yield* parseBody(ctx.request.body, profileImageChoiceSchema);
      return await profileService.replaceProfileImage(ctx.state.auth.userId, slot, imageId);
    });

    logicResult.match(
      (image) => {
        logSectionReplaced(slot, { imageId: image?.id ?? null });
        ctx.status = 200;
        ctx.body = { [slot]: image };
      },
      (error) => sendOwnProfileError(ctx, error)
    );
  }
}

/** What a PUT stored: the section and how much of it, never its content. */
function logSectionReplaced(section: string, fields: Record<string, unknown>) {
  const { logger, logContext } = getCurrentLogger();
  logger.info('Profile section replaced', {
    source: LOG_SOURCE,
    context: { ...logContext, section, ...fields },
  });
}

type ProfileError = ServiceError<Pick<ProfileService, 'getProfileBy'>>;

type UserSearchError = InvalidQuery | ServiceError<Pick<ProfileService, 'getUsersBy'>>;

type FollowError = ServiceError<Pick<ProfileService, 'followUser' | 'unfollowUser'>>;

type FollowingError = InvalidQuery | ServiceError<Pick<ProfileService, 'getFollowedUsersBy'>>;

type OwnProfileError =
  | InvalidBody
  | ServiceError<
      Pick<
        ProfileService,
        | 'replaceInterests'
        | 'replaceFollowedAuthors'
        | 'replaceSocialLinks'
        | 'replaceBio'
        | 'replaceProfileImage'
      >
    >;
