'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { DocsNetwork } from './network';

export interface BlockEvent {
  height: number;
  finalizedEpoch: number | null;
  /** When it arrived here, ms (performance.now()). */
  at: number;
}

/**
 * One socket per node, however many parts of the page listen: the header's height, the pond, the
 * live status and the epoch clock all follow the same `blocks` stream (docs/build/streams).
 */
interface Hub {
  connected: boolean;
  last: BlockEvent | null;
  blocks: Set<(b: BlockEvent) => void>;
  states: Set<() => void>;
  close: () => void;
}
const hubs = new Map<string, Hub>();

function openHub(url: string): Hub {
  let ws: WebSocket | null = null;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let closed = false;
  const hub: Hub = {
    connected: false,
    last: null,
    blocks: new Set(),
    states: new Set(),
    close: () => {
      closed = true;
      clearTimeout(retry);
      ws?.close();
    },
  };
  const state = (connected: boolean) => {
    if (hub.connected === connected) return;
    hub.connected = connected;
    hub.states.forEach((f) => f());
  };
  const connect = () => {
    try {
      ws = new WebSocket(url);
    } catch {
      return;
    }
    ws.onopen = () => state(true);
    ws.onclose = () => {
      if (closed) return;
      state(false);
      retry = setTimeout(connect, 3000);
    };
    ws.onmessage = (m) => {
      let e: { type?: string; height?: number; finalized_epoch?: number };
      try {
        e = JSON.parse(String(m.data));
      } catch {
        return;
      }
      if (e.type !== 'block' || typeof e.height !== 'number') return;
      hub.last = { height: e.height, finalizedEpoch: e.finalized_epoch ?? null, at: performance.now() };
      hub.blocks.forEach((f) => f(hub.last!));
      hub.states.forEach((f) => f());
    };
  };
  connect();
  return hub;
}

function join(url: string, block: ((b: BlockEvent) => void) | null, state: () => void): () => void {
  let hub = hubs.get(url);
  if (!hub) hubs.set(url, (hub = openHub(url)));
  if (block) hub.blocks.add(block);
  hub.states.add(state);
  const h = hub;
  return () => {
    if (block) h.blocks.delete(block);
    h.states.delete(state);
    // Moving between pages drops and takes the stream again: give the next one a moment to join.
    setTimeout(() => {
      if (h.states.size || hubs.get(url) !== h) return;
      hubs.delete(url);
      h.close();
    }, 1500);
  };
}

/**
 * The node's `blocks` stream (wss://…/ws): every block as it commits, with the finalized epoch.
 * `onBlock` runs for each one; the hook returns whether it is connected.
 */
export function useBlockStream(network: DocsNetwork, onBlock: (b: BlockEvent) => void): boolean {
  const [connected, setConnected] = useState(false);
  const cb = useRef(onBlock);
  useEffect(() => {
    cb.current = onBlock;
  });
  useEffect(() => {
    const url = network.ws;
    const sync = () => setConnected(!!hubs.get(url)?.connected);
    const leave = join(url, (b) => cb.current(b), sync);
    sync();
    return () => {
      leave();
      setConnected(false);
    };
  }, [network.ws]);
  return connected;
}

/** The chosen node's newest block, or null until one arrives. */
export function useLatestBlock(network: DocsNetwork): BlockEvent | null {
  const url = network.ws;
  const subscribe = useCallback((f: () => void) => join(url, null, f), [url]);
  return useSyncExternalStore(
    subscribe,
    () => hubs.get(url)?.last ?? null,
    () => null
  );
}

/** A number from 0 to 1 that a block height always gives the same way (where its ripple falls). */
export function scatter(n: number, salt = 0): number {
  let x = (n ^ (salt * 0x9e3779b1)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 0xffffffff;
}

/** The page's ink, as `r, g, b`, read from the theme (for canvases). */
export function inkRgb(el: Element = document.documentElement): string {
  return rgbOf('var(--color-fd-foreground)', el);
}

/** Any theme colour, as `r, g, b`. */
export function rgbOf(color: string, el: Element = document.documentElement): string {
  const probe = document.createElement('span');
  probe.style.color = color;
  el.appendChild(probe);
  const c = getComputedStyle(probe).color;
  probe.remove();
  const m = c.match(/[\d.]+/g);
  return m ? m.slice(0, 3).join(', ') : '128, 128, 128';
}

/** Whether the reader asked for less motion. */
export function reducedMotion(): boolean {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
