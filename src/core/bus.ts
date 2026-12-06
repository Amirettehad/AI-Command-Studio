/* Tiny typed event bus. */

type Handler = (payload?: unknown) => void;

const handlers = new Map<string, Set<Handler>>();

export const bus = {
  on(event: string, fn: Handler): () => void {
    if (!handlers.has(event)) handlers.set(event, new Set());
    handlers.get(event)!.add(fn);
    return () => handlers.get(event)!.delete(fn);
  },
  emit(event: string, payload?: unknown): void {
    const set = handlers.get(event);
    if (set) for (const fn of set) { try { fn(payload); } catch (e) { console.error('bus handler error', e); } }
  }
};
