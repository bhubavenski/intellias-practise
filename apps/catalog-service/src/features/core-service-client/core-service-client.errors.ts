export const CORE_SERVICE_UNAVAILABLE: CoreServiceUnavailable = { type: 'CORE_SERVICE_UNAVAILABLE' };

/** core-service couldn't be reached, didn't answer in time, or failed with a 5xx. */
export type CoreServiceUnavailable = { type: 'CORE_SERVICE_UNAVAILABLE' };
