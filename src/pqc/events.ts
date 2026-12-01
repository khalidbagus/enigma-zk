import type { InfinityEvent, InfinityEventType } from './types';

let eventCounter = 1;

export function createInfinityEvent(
  type: InfinityEventType,
  label: string,
  detail: string,
  routeId?: string
): InfinityEvent {
  return {
    id: eventCounter++,
    type,
    timestampMs: Date.now(),
    label,
    detail,
    routeId,
  };
}

export function appendInfinityEvent(
  list: readonly InfinityEvent[],
  event: InfinityEvent,
  maxItems = 24
): InfinityEvent[] {
  const next = [...list, event];
  return next.length > maxItems ? next.slice(next.length - maxItems) : next;
}
