'use client';

import { useEffect, useState } from 'react';
import type { Bar } from '@/lib/chart/indicators';
import { feedKey, type Feed, type Need } from '@/lib/script/core';
import { about, group, pathOf, servedFor } from '@/lib/script/feeds';
import { useNetwork } from '@/components/interactive/network';

/**
 * Real candles for the script pages, from trade.qrdx.org's public API: QRDX/USDC from the chain's own
 * trades, and the perps' index prices from an outside exchange, which the API labels as such. While it
 * has not answered, index charts show a copy saved with the site (scripts/save-candles.mjs), dated as
 * such. Nothing is generated.
 */
export type MarketId = 'btc' | 'eth' | 'sol' | 'qrdx';
export interface Market {
  id: MarketId;
  label: string;
  name: string;
  path: string;
  /** Where the same chart is on trade.qrdx.org. */
  page: string;
  /** Perps can open a short; on spot a sell only closes. */
  shorts: boolean;
  /** The fee QRDX Trade starts a test with, percent a fill. */
  fee: number;
  intervals: string[];
}
export const MARKETS: Market[] = [
  { id: 'btc', label: 'BTC', name: 'BTC-USD', path: '/perps/btc/usd/candles', page: '/perps/btc/usd', shorts: true, fee: 0.05, intervals: ['15m', '1h', '1d'] },
  { id: 'eth', label: 'ETH', name: 'ETH-USD', path: '/perps/eth/usd/candles', page: '/perps/eth/usd', shorts: true, fee: 0.05, intervals: ['15m', '1h', '1d'] },
  { id: 'sol', label: 'SOL', name: 'SOL-USD', path: '/perps/sol/usd/candles', page: '/perps/sol/usd', shorts: true, fee: 0.05, intervals: ['15m', '1h', '1d'] },
  { id: 'qrdx', label: 'QRDX', name: 'QRDX/USDC', path: '/markets/qrdx/usdc/candles', page: '/trade/qrdx/usdc', shorts: false, fee: 0.3, intervals: ['5m', '15m', '10t'] },
];
export const marketOf = (id: MarketId) => MARKETS.find((m) => m.id === id)!;
export const intervalName = (i: string) => (i.endsWith('t') ? `${i.slice(0, -1)} trades` : i);
const SECONDS: Record<string, number> = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14_400, '1d': 86_400 };

export interface Series {
  bars: Bar[];
  /** What the API says the prices are. */
  label: string;
  /** Prices of an outside exchange, not trades on QRDX. */
  reference: boolean;
  forming: boolean;
  /** When it was read, in seconds. */
  asOf: number;
  /** Set on the copy that comes with the site: when it was saved, in seconds. */
  saved?: number;
}

interface Answer {
  kind?: string;
  label?: string;
  asOf?: number;
  candles?: { t: number; at?: number; o: string; h: string; l: string; c: string; v: string }[];
}
const WANT = 300;
/** What the API says no to will not change by asking again. */
class Refused extends Error {}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The outside exchange sometimes answers with nothing, or with a few bars: ask again, and keep the fullest answer. */
async function load(base: string, m: { path: string; name: string }, interval: string, limit = WANT): Promise<Series> {
  let best: Series | null = null;
  let problem = 'no candles yet';
  for (let k = 0; k < 6; k++) {
    if (k) await wait(500 * k);
    try {
      const res = await fetch(`${base}${m.path}?interval=${interval}&limit=${limit}`, { signal: AbortSignal.timeout(15_000) });
      if (res.status >= 400 && res.status < 500 && res.status !== 429) throw new Refused(`HTTP ${res.status}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = (await res.json()) as Answer;
      const bars = (d.candles ?? []).map((c) => ({ t: c.t, o: Number(c.o), h: Number(c.h), l: Number(c.l), c: Number(c.c), v: Number(c.v), ...(c.at ? { at: c.at } : {}) }));
      const last = bars[bars.length - 1];
      const s: Series = { bars, label: d.label ?? '', reference: d.kind === 'index', asOf: d.asOf ?? Math.floor(Date.now() / 1000), forming: !!last && !!SECONDS[interval] && (last.t + SECONDS[interval]) * 1000 > Date.now() };
      if (bars.length > (best?.bars.length ?? 0)) best = s;
      // The chain's own trades are what they are, however few.
      if (bars.length && (!s.reference || bars.length > 150)) break;
    } catch (e) {
      if (e instanceof Refused) throw new Refused(`There is no ${m.name} market here.`);
      problem = (e as Error).name === 'TimeoutError' ? 'it took too long to answer' : (e as Error).message;
    }
  }
  if (!best?.bars.length) throw new Error(`Could not read ${m.name} from ${new URL(base).host}: ${problem}.`);
  return best;
}

const copies = new Map<string, Promise<Series | null>>();
/** The candles that came with the site, if it has this market and interval. */
function copy(m: { id: string; path: string }, interval: string): Promise<Series | null> {
  const key = `${m.id}-${interval}`;
  const hit = copies.get(key);
  if (hit) return hit;
  const got = m.path.startsWith('/perps')
    ? fetch(`/candles/${key}.json`)
        .then((r) => (r.ok ? (r.json() as Promise<{ label: string; saved: number; bars: number[][] }>) : null))
        .then((d) => d && { label: d.label, saved: d.saved, asOf: d.saved, reference: true, forming: false, bars: d.bars.map(([t, o, h, l, c, v]) => ({ t, o, h, l, c, v })) })
        .catch(() => null)
    : Promise.resolve(null);
  copies.set(key, got);
  return got;
}
/** How long the live answer may take before the saved one is shown meanwhile. */
const PATIENCE = 900;

const kept = new Map<string, { at: number; got: Promise<Series> }>();
function series(base: string, m: Market, interval: string): Promise<Series> {
  const key = `${base}|${m.id}|${interval}`;
  const hit = kept.get(key);
  if (hit && Date.now() - hit.at < 120_000) return hit.got;
  const got = load(base, m, interval);
  kept.set(key, { at: Date.now(), got });
  got.catch(() => kept.delete(key));
  return got;
}

/** `off` waits: a part of the page that is not on screen yet asks for nothing. */
export function useSeries(id: MarketId, interval: string, off = false): { data: Series | null; error: string | null; retry: () => void } {
  const { network } = useNetwork();
  const base = network.trade;
  const [state, setState] = useState<{ key: string; data: Series | null; error: string | null }>({ key: '', data: null, error: null });
  const [again, setAgain] = useState(0);
  const key = `${base}|${id}|${interval}`;
  useEffect(() => {
    if (off) return;
    let gone = false;
    let live = false;
    const m = marketOf(id);
    const meanwhile = async (error: string | null) => {
      const data = await copy(m, interval);
      if (!gone && !live && (data || error)) setState({ key, data, error: data ? null : error });
    };
    const slow = setTimeout(() => void meanwhile(null), PATIENCE);
    series(base, m, interval).then(
      (data) => {
        live = true;
        clearTimeout(slow);
        if (!gone) setState({ key, data, error: null });
      },
      (e: Error) => (clearTimeout(slow), void meanwhile(e.message))
    );
    return () => {
      gone = true;
      clearTimeout(slow);
    };
  }, [base, id, interval, key, again, off]);
  const mine = state.key === key;
  return { data: mine ? state.data : null, error: mine ? state.error : null, retry: () => (setState({ key: '', data: null, error: null }), setAgain((n) => n + 1)) };
}

/** Candles a script reads besides the chart's. */
export interface FeedSource {
  key: string;
  /** "ETH-USD 4h" */
  name: string;
  state: 'loading' | 'ready' | 'none';
  /** Where they come from, or why there are none. */
  note: string;
}
const LONG = 500;
const SAVED: [string, number][] = [['1d', 86_400], ['1h', 3_600], ['15m', 900]];
const fed = new Map<string, { at: number; got: Promise<Series> }>();
function feedOf(base: string, m: { path: string; name: string }, interval: string): Promise<Series> {
  const key = `${base}${m.path}|${interval}`;
  const hit = fed.get(key);
  if (hit && Date.now() - hit.at < 120_000) return hit.got;
  const got = load(base, m, interval, LONG);
  fed.set(key, { at: Date.now(), got });
  got.catch(() => fed.delete(key));
  return got;
}
const NONE: { key: string; feeds: Record<string, Feed>; sources: FeedSource[] } = { key: '', feeds: {}, sources: [] };

/**
 * The candles a script named with `higher` and `market`: from the same API as the chart's, or while the
 * chart shows the copy that came with the site, from that copy, so that both are of the same days. What
 * neither has stays missing, and says so.
 */
export function useFeeds(needs: Need[] | undefined, id: MarketId, chart: Series | null): { feeds: Record<string, Feed>; sources: FeedSource[] } {
  const { network } = useNetwork();
  const base = network.trade;
  const [state, setState] = useState(NONE);
  const saved = !!chart?.saved;
  const key = chart && needs?.length ? `${base}|${id}|${saved}|${needs.map(feedKey).join()}` : '';
  useEffect(() => {
    if (!key) return setState(NONE);
    let gone = false;
    const m = marketOf(id);
    const all = needs!.map((need) => ({ need, key: feedKey(need), name: about(need, m.name), served: servedFor(need.seconds) }));
    setState({ key, feeds: {}, sources: all.map((n) => ({ key: n.key, name: n.name, state: 'loading', note: '' })) });
    void Promise.all(
      all.map(async (n): Promise<[FeedSource, Feed | null]> => {
        const { need, name } = n;
        const none = (note: string): [FeedSource, null] => [{ key: n.key, name, state: 'none', note }, null];
        const path = need.market ? `${pathOf(need.market)}/candles` : m.path;
        const from = saved ? SAVED.find(([, s]) => need.seconds % s === 0) : n.served;
        if (!from) return none(`There are no saved candles for ${name}.`);
        try {
          const s = saved ? await copy({ id: need.market ? need.market.replace(/-usd$/, '') : m.id, path }, from[0]) : await feedOf(base, { path, name: need.market ? need.market.toUpperCase() : m.name }, from[0]);
          if (!s) return none(`There are no saved candles for ${name}.`);
          return [{ key: n.key, name, state: 'ready', note: s.saved ? `${s.label}, saved ${savedOn(s.saved)}` : s.label }, { bars: from[1] === need.seconds ? s.bars : group(s.bars, need.seconds, from[1]), asOf: s.asOf }];
        } catch (e) {
          return none((e as Error).message);
        }
      })
    ).then((got) => {
      if (!gone) setState({ key, feeds: Object.fromEntries(got.flatMap(([s, f]) => (f ? [[s.key, f]] : []))), sources: got.map(([s]) => s) });
    });
    return () => {
      gone = true;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}

export const fmt = (n: number) => {
  const a = Math.abs(n);
  const d = a >= 1000 ? 1 : a >= 100 ? 2 : a >= 1 ? 3 : a >= 0.01 ? 5 : 8;
  return n.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: Math.min(d, 2) });
};
export const signed = (n: number, places = 2) => `${n > 0.0049 ? '+' : n < -0.0049 ? '−' : ''}${Math.abs(n).toFixed(places)}%`;
export const toneOf = (n: number) => (n > 0.0049 ? 'text-bid' : n < -0.0049 ? 'text-ask' : '');
export const savedOn = (at: number) => new Date(at * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
/** One line on what a small chart shows. */
export const noteOf = (s: Series, id: MarketId, interval: string) => `${marketOf(id).name}, ${intervalName(interval)}${s.reference ? ' index' : ''}${s.saved ? `, saved ${savedOn(s.saved)}` : ''}`;
