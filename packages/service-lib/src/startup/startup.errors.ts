export const PORT_IN_USE: PortInUse = { type: 'PORT_IN_USE' };

export function pendingMigrations(pending: string[]): PendingMigrations {
  return { type: 'PENDING_MIGRATIONS', pending };
}

export type PendingMigrations = { type: 'PENDING_MIGRATIONS'; pending: string[] };

export type PortInUse = { type: 'PORT_IN_USE' };
