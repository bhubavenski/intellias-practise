/** The repo layer's public API: features import from here, not from its files. */
export { BaseRepo } from './base-repo.js';
export { transaction } from './transaction.js';
export type { DuplicateKey, InUse, InvalidRef, RepoError } from './repo-error.js';
