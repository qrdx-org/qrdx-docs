'use client';

import { useEffect, useState } from 'react';
import { RollingNumber } from '@/components/site/motion';
import { NetworkPicker, rpcRequest, useNetwork } from './network';
import { useBlockStream, useLatestBlock } from './stream';

/** The chosen network, live: height and finalized epoch from the node's stream, block interval over the last 50 blocks, chain id. */
export function LiveStatus() {
  const { network } = useNetwork();
  const newest = useLatestBlock(network);
  const connected = useBlockStream(network, () => {});
  const [s, setS] = useState<{ of: string; height: number; interval: number | null; chainId: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let closed = false;
    setError(null);
    const rpc = async (method: string, ...params: unknown[]) => {
      const r = await rpcRequest(network, method, params);
      const body = r.body as { result?: unknown } | null;
      if (r.error || !body || !('result' in body)) throw new Error(r.error ?? `${method} failed`);
      return body.result;
    };
    (async () => {
      const [chainHex, latest] = (await Promise.all([rpc('eth_chainId'), rpc('eth_getBlockByNumber', 'latest', false)])) as [string, { number: string; timestamp: string }];
      const n = parseInt(latest.number, 16);
      const back = Math.max(0, n - 50);
      const earlier = (await rpc('eth_getBlockByNumber', `0x${back.toString(16)}`, false)) as { timestamp: string };
      const dt = parseInt(latest.timestamp, 16) - parseInt(earlier.timestamp, 16);
      if (!closed) setS({ of: network.rpc, height: n, chainId: parseInt(chainHex, 16), interval: n > back ? dt / (n - back) : null });
    })().catch((e: Error) => !closed && setError(`${network.label}: ${e.message}`));
    return () => {
      closed = true;
    };
  }, [network]);

  const now = s?.of === network.rpc ? s : null;
  const height = newest?.height ?? now?.height ?? null;
  const tiles: [string, string, string][] = [
    ['Newest block', height === null ? '—' : `#${height.toLocaleString('en-US')}`, connected ? 'from the node’s stream' : 'when this page opened'],
    ['Finalized epoch', newest?.finalizedEpoch?.toLocaleString('en-US') ?? '—', 'can no longer change'],
    ['A block every', now?.interval ? `${now.interval.toFixed(2)} s` : '—', 'over the last 50'],
    ['Chain ID', now ? String(now.chainId) : '—', now ? `0x${now.chainId.toString(16)}` : ''],
  ];
  return (
    <div className="not-prose my-6 overflow-hidden rounded-xl border bg-card">
      <div className="flex h-11 items-center justify-between border-b pl-4 pr-2 text-[13px] font-medium">
        <span className="inline-flex items-center gap-2.5">
          <span className={connected ? 'pulse-dot h-1.5 w-1.5 rounded-full bg-bid text-bid' : 'h-1.5 w-1.5 rounded-full bg-foreground/30'} title={connected ? 'Following its blocks' : 'Not connected to its stream'} />
          {network.label} right now
        </span>
        <NetworkPicker />
      </div>
      {error ? (
        <p className="px-4 py-3 text-[12.5px] text-ask">{error}</p>
      ) : (
        <dl className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
          {tiles.map(([label, value, hint]) => (
            <div key={label} className="bg-card px-4 py-3.5">
              <dt className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">{label}</dt>
              <dd className="num mt-1.5 text-xl font-medium tracking-[-0.03em]">
                <RollingNumber instant value={value} />
              </dd>
              <dd className="mt-0.5 text-[11.5px] text-muted-foreground">{hint}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
