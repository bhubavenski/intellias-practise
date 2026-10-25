[**backend**](../../README.md)

***

[backend](../../modules.md) / [auth](../README.md) / createAuthMiddleware

# Function: createAuthMiddleware()

> **createAuthMiddleware**(`jwtSecret`): `RouterMiddleware`\<[`AuthState`](../type-aliases/AuthState.md)\>

Defined in: auth/auth.controller.ts:108

Reads `Authorization: Bearer <access token>`, sets `ctx.state.auth` and calls `next()`; answers 401 otherwise.

## Parameters

### jwtSecret

`string`

## Returns

`RouterMiddleware`\<[`AuthState`](../type-aliases/AuthState.md)\>
