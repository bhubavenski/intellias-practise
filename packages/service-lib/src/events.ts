/**
 * The BullMQ queue of each service that reads the events of another. BullMQ gives each job to one
 * worker, so every service that needs an event reads a queue of its own, and the sender adds the
 * event to each queue that EVENT_QUEUES_BY_TYPE names for it.
 */
export const MEDIA_SERVICE_QUEUE = 'media-service-events';

export const CATALOG_SERVICE_QUEUE = 'catalog-service-events';

export const EVENT_QUEUES = [MEDIA_SERVICE_QUEUE, CATALOG_SERVICE_QUEUE] as const;

/**
 * The queues that each type of event goes to.
 *
 * @example
 * EVENT_QUEUES_BY_TYPE['user.deleted']; // ['media-service-events', 'catalog-service-events']
 * EVENT_QUEUES_BY_TYPE['user.changed']; // ['catalog-service-events']
 */
export const EVENT_QUEUES_BY_TYPE = {
  'user.deleted': [MEDIA_SERVICE_QUEUE, CATALOG_SERVICE_QUEUE],
  'user.changed': [CATALOG_SERVICE_QUEUE],
} as const satisfies Record<EventType, readonly EventQueue[]>;

export type EventQueue = (typeof EVENT_QUEUES)[number];

/** Each event's data, by its type, which is the job's name in the queue. */
export type EventPayloads = {
  /** A user deleted their account. */
  'user.deleted': { userId: number };
  /** A user's avatar changed. The payload holds the user's name and avatar as they are now. */
  'user.changed': {
    userId: number;
    name: string;
    avatar: { id: string; width: number; height: number } | null;
  };
};

export type EventType = keyof EventPayloads;

/** An event as a service sends it, e.g. `{ type: 'user.deleted', payload: { userId: 7 } }`. */
export type ServiceEvent = {
  [Type in EventType]: { type: Type; payload: EventPayloads[Type] };
}[EventType];

/**
 * The events that reach the queue: `QueueEvent<'media-service-events'>` is `user.deleted` only, so
 * that the queue's worker handles every type that comes and no other.
 */
export type QueueEvent<Queue extends EventQueue> = {
  [Type in EventType]: Queue extends (typeof EVENT_QUEUES_BY_TYPE)[Type][number]
    ? { type: Type; payload: EventPayloads[Type] }
    : never;
}[EventType];
