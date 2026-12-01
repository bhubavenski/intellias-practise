/**
 * The BullMQ queue that carries what happens in one service to another. BullMQ gives each job to
 * one worker, so the queue has one service that reads it, media-service; another service that needs
 * the same events gets a queue of its own.
 */
export const EVENTS_QUEUE = 'events';

/** Each event's data, by its type, which is the job's name in the queue. */
export type EventPayloads = {
  /** A user deleted their account. */
  'user.deleted': { userId: number };
};

export type EventType = keyof EventPayloads;

/** An event as a service sends it, e.g. `{ type: 'user.deleted', payload: { userId: 7 } }`. */
export type ServiceEvent = {
  [Type in EventType]: { type: Type; payload: EventPayloads[Type] };
}[EventType];
