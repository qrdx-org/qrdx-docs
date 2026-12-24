'use client';

/**
 * The network every playground on the page talks to: QRDX testnet by default, a
 * node on this machine, or any node URL. Chosen once, remembered in this browser.
 * Every request goes from the reader's browser straight to the node; the docs site
 * has no backend.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from 'fumadocs-ui/components/ui/popover';
import { cn } from '@/lib/cn';

export type NetworkId = 'testnet' | 'local' | 'custom';

export interface DocsNetwork {
  id: NetworkId;
  label: string;
  /** Node REST base (GET /get_status …). */
  node: string;
  /** JSON-RPC endpoint. */
  rpc: string;
  /** WebSocket stream. */
  ws: string;
  /** trade.qrdx.org API for this network. */
  trade: string;
  /** The profile service for this network. */
  profiles: string;
  /** Explorer, for links. */
  explorer: string;
}

const PRESETS: Record<Exclude<NetworkId, 'custom'>, DocsNetwork> = {
  testnet: {
    id: 'testnet',
    label: 'Testnet',
    node: 'https://test.qrdx.org',
    rpc: 'https://test.qrdx.org/rpc',
    ws: 'wss://test.qrdx.org/ws',
    trade: 'https://trade.qrdx.org/api/v1-test',
    profiles: 'https://trade.qrdx.org/api/profiles/v1/testnet',
    explorer: 'https://explorer.qrdx.org',
  },
  local: {
    id: 'local',
    label: 'Local node',
    node: 'http://127.0.0.1:3007',
    rpc: 'http://127.0.0.1:3007/rpc',
    ws: 'ws://127.0.0.1:3007/ws',
    trade: 'http://127.0.0.1:3100/api/v1-test',
    profiles: 'http://127.0.0.1:8787/api/profiles/v1/testnet',
    explorer: 'http://localhost:3000',
  },
};

function custom(url: string): DocsNetwork {
  const node = url.replace(/\/+$/, '').replace(/\/rpc$/, '');
  return {
    id: 'custom',
    label: new URL(node).host,
    node,
    rpc: `${node}/rpc`,
    ws: `${node.replace(/^http/, 'ws')}/ws`,
    trade: PRESETS.testnet.trade,
    profiles: PRESETS.testnet.profiles,
    explorer: PRESETS.testnet.explorer,
  };
}

const KEY = 'qrdx-docs:network';

interface Ctx {
  network: DocsNetwork;
  customUrl: string;
  select: (id: NetworkId, customUrl?: string) => void;
}

const NetworkCtx = createContext<Ctx | null>(null);

export function NetworkProvider({ children }: { children: ReactNode }) {
  const [id, setId] = useState<NetworkId>('testnet');
  const [customUrl, setCustomUrl] = useState('');

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { id: NetworkId; customUrl?: string } | null;
      if (saved?.id === 'custom' && saved.customUrl) {
        setCustomUrl(saved.customUrl);
        setId('custom');
      } else if (saved?.id === 'local') setId('local');
    } catch {
      /* testnet */
    }
  }, []);

  const select = useCallback((next: NetworkId, url?: string) => {
    if (next === 'custom' && url) setCustomUrl(url);
    setId(next);
    try {
      localStorage.setItem(KEY, JSON.stringify({ id: next, customUrl: url ?? customUrl }));
    } catch {
      /* a preference only */
    }
  }, [customUrl]);

  const network = useMemo(() => {
    if (id === 'custom' && customUrl) {
      try {
        return custom(customUrl);
      } catch {
        return PRESETS.testnet;
      }
    }
    return id === 'local' ? PRESETS.local : PRESETS.testnet;
  }, [id, customUrl]);

  return <NetworkCtx.Provider value={{ network, customUrl, select }}>{children}</NetworkCtx.Provider>;
}

export function useNetwork(): Ctx {
  const v = useContext(NetworkCtx);
  if (!v) throw new Error('useNetwork outside NetworkProvider');
  return v;
}

/** A compact network switch for a playground's header: every playground on the site follows it. */
export function NetworkPicker() {
  const { network, customUrl, select } = useNetwork();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [bad, setBad] = useState(false);
  const pick = (id: NetworkId, u?: string) => {
    select(id, u);
    setOpen(false);
  };
  const tryUrl = () => {
    try {
      const u = new URL((url || customUrl).trim());
      if (!/^https?:$/.test(u.protocol)) throw 0;
      pick('custom', u.href.replace(/\/$/, ''));
    } catch {
      setBad(true);
    }
  };
  const row = (id: NetworkId, label: string, text: string) => (
    <button type="button" onClick={() => pick(id)} className="flex w-full items-center justify-between gap-4 rounded-lg px-3 py-2 text-left transition-colors hover:bg-foreground/[0.06]">
      <span>
        <span className="block text-[13px] font-medium">{label}</span>
        <span className="block font-mono text-[11px] text-muted-foreground">{text}</span>
      </span>
      {network.id === id && <Check className="h-3.5 w-3.5" />}
    </button>
  );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className="press inline-flex h-7 max-w-40 items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground hover:bg-foreground/[0.07] hover:text-foreground" aria-label={`Network: ${network.label}`}>
        <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', network.id === 'testnet' ? 'bg-bid' : 'bg-warn')} />
        <span className="truncate">{network.label}</span>
        <ChevronDown className={cn('h-3 w-3 shrink-0 transition-transform duration-300 ease-out-expo', open && 'rotate-180')} />
      </PopoverTrigger>
      <PopoverContent align="end" className="menu w-72 p-1.5 text-popover-foreground">
        <p className="px-3 pb-1.5 pt-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">Run examples against</p>
        {row('testnet', 'Testnet', 'test.qrdx.org')}
        {row('local', 'A node on this computer', '127.0.0.1:3007')}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            tryUrl();
          }}
          className="mt-1.5 border-t px-3 pb-2 pt-3"
        >
          <label className="text-[13px] font-medium" htmlFor="node-url">
            Another node
          </label>
          <span className="mt-1.5 flex gap-1.5">
            <input
              id="node-url"
              value={url}
              onChange={(e) => (setUrl(e.target.value), setBad(false))}
              placeholder={customUrl || 'https://node.example'}
              spellCheck={false}
              className={cn('field h-8 min-w-0 flex-1 px-2.5 font-mono text-[12px] outline-none', bad && 'border-ask/60')}
            />
            <button type="submit" className="press h-8 rounded-full bg-primary px-3 text-xs font-medium text-primary-foreground">
              Use
            </button>
          </span>
          <span className={cn('mt-1.5 block text-[11px]', bad ? 'text-ask' : 'text-muted-foreground')}>{bad ? 'That is not a web address.' : 'Its base address. JSON-RPC is read at /rpc.'}</span>
        </form>
      </PopoverContent>
    </Popover>
  );
}

// ─── clients ──────────────────────────────────────────────────────────────────

export interface CallResult {
  ok: boolean;
  status: number;
  ms: number;
  body: unknown;
  error?: string;
}

async function timed(url: string, init?: RequestInit): Promise<CallResult> {
  const t0 = performance.now();
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) });
    const text = await res.text();
    let body: unknown = text;
    try {
      body = JSON.parse(text);
    } catch {
      /* not JSON */
    }
    return { ok: res.ok, status: res.status, ms: Math.round(performance.now() - t0), body };
  } catch (e) {
    const msg = (e as Error).name === 'TimeoutError' ? 'timed out after 20 s' : (e as Error).message;
    return { ok: false, status: 0, ms: Math.round(performance.now() - t0), body: null, error: `Could not reach ${new URL(url).host}: ${msg}` };
  }
}

export function rpcRequest(net: DocsNetwork, method: string, params: unknown) {
  return timed(net.rpc, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
}

export function queryString(query: Record<string, string | number | boolean | undefined | null>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : '';
}

export type RestApi = 'node' | 'trade' | 'profiles';

export function restRequest(net: DocsNetwork, api: RestApi, path: string, query: Record<string, string> = {}) {
  const base = api === 'trade' ? net.trade : api === 'profiles' ? net.profiles : net.node;
  return timed(`${base}${path}${queryString(query)}`);
}
