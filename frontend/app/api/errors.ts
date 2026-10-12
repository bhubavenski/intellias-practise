/*
 * The ways an API call can fail that the API's own error bodies don't describe. Every feature's
 * calls can end in them, next to the errors the spec gives each operation.
 *
 * Not to be confused with the API's `INVALID_JSON` error code, which says that *our request's* body
 * wasn't JSON; `InvalidJson` here says that *the API's answer* wasn't.
 */

export type NetworkError = { type: 'NETWORK_ERROR' };
export type InvalidJson = { type: 'INVALID_JSON' };
export type UnexpectedStatus = { type: 'UNEXPECTED_STATUS'; status: number };

export type CallError = NetworkError | InvalidJson | UnexpectedStatus;
