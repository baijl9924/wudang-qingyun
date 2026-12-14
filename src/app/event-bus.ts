import type { InspectTarget } from './store';

/**
 * Strongly typed event map decoupling HUD, journey, audio, water, prologue, sanctuary, and epilogue adapters.
 */
export interface AppEventMap {
  'journey:enter-requested': { withSound: boolean };
  'journey:replay-requested': undefined;
  'journey:jump-requested': {
    targetP: number;
    source: 'ruler' | 'route-btn' | 'keyboard' | 'epilogue';
  };
  'journey:key-step': {
    direction: 1 | -1;
    page: boolean;
    repeat: boolean;
  };
  'journey:epilogue-entered': undefined;
  'journey:returned-to-3d': { targetP: number };
  'prologue:reveal-3d': undefined;
  'prologue:completed': undefined;
  'prologue:sound-changed': { soundOn: boolean };
  'inspect:opened': { target: InspectTarget };
  'inspect:closed': undefined;
  'inspect:beams-toggled': { exploded: boolean };
  'wonder:unlocked': { id: string };
  'foley:play': { type: string; x?: number; z?: number; gain?: number; rate?: number };
  'seal:charge-updated': { charge: number };
  'webgl:context-lost': undefined;
  'webgl:context-restored': undefined;
}

export type AppEventName = keyof AppEventMap;

export type AppEventHandler<K extends AppEventName> = (payload: AppEventMap[K]) => void;

type EmitArgs<K extends AppEventName> = AppEventMap[K] extends undefined
  ? [payload?: undefined]
  : [payload: AppEventMap[K]];

export interface AppEventBus {
  on<K extends AppEventName>(event: K, handler: AppEventHandler<K>): () => void;
  once<K extends AppEventName>(event: K, handler: AppEventHandler<K>): () => void;
  off<K extends AppEventName>(event: K, handler: AppEventHandler<K>): void;
  emit<K extends AppEventName>(event: K, ...args: EmitArgs<K>): void;
  clear(event?: AppEventName): void;
}

type StoredHandler = (payload: never) => void;

/**
 * Creates a deterministic, order-preserving typed event bus safe against listener mutation during emit.
 */
export function createAppEventBus(): AppEventBus {
  const registry = new Map<AppEventName, Map<StoredHandler, boolean>>();

  function getOrCreateChannel(event: AppEventName): Map<StoredHandler, boolean> {
    let channel = registry.get(event);
    if (!channel) {
      channel = new Map<StoredHandler, boolean>();
      registry.set(event, channel);
    }
    return channel;
  }

  function off<K extends AppEventName>(event: K, handler: AppEventHandler<K>): void {
    const channel = registry.get(event);
    if (!channel) return;
    channel.delete(handler as StoredHandler);
    if (channel.size === 0) {
      registry.delete(event);
    }
  }

  function on<K extends AppEventName>(event: K, handler: AppEventHandler<K>): () => void {
    const channel = getOrCreateChannel(event);
    channel.set(handler as StoredHandler, false);
    return () => off(event, handler);
  }

  function once<K extends AppEventName>(event: K, handler: AppEventHandler<K>): () => void {
    const channel = getOrCreateChannel(event);
    channel.set(handler as StoredHandler, true);
    return () => off(event, handler);
  }

  function emit<K extends AppEventName>(event: K, ...args: EmitArgs<K>): void {
    const channel = registry.get(event);
    if (!channel || channel.size === 0) return;
    const payload = args[0] as AppEventMap[K];
    const snapshot = Array.from(channel.entries());
    for (const [fn, isOnce] of snapshot) {
      // Skip handlers removed by an earlier listener during the same emit pass.
      if (!channel.has(fn)) continue;
      if (isOnce) {
        channel.delete(fn);
        if (channel.size === 0) {
          registry.delete(event);
        }
      }
      (fn as AppEventHandler<K>)(payload);
    }
  }

  function clear(event?: AppEventName): void {
    if (event !== undefined) {
      registry.delete(event);
      return;
    }
    registry.clear();
  }

  return { on, once, off, emit, clear };
}
