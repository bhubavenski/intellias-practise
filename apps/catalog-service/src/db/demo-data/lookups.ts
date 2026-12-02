const HOUR_MS = 60 * 60 * 1000;

export function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * HOUR_MS);
}

export function idOf<Key>(ids: Map<Key, number>, key: Key, what: string): number {
  const id = ids.get(key);
  if (id === undefined) {
    throw new Error(`Could not find the ${what} "${String(key)}": run the seeds before it first`);
  }
  return id;
}
