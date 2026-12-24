'use client';

import { useState } from 'react';
import { CodeRunner } from '@/components/interactive/CodeRunner';
import { RestPlayground } from '@/components/interactive/RestPlayground';
import { RpcPlayground } from '@/components/interactive/RpcPlayground';
import { LineTabs } from '../controls';

const USDC = '0xb945b8f08aa5c90d8ebfe7d13bf6bbba0a4c03b6';
const ASKS = [
  { id: 'block', label: 'The newest block', piece: <RpcPlayground method="eth_getBlockByNumber" params={['latest', false]} autoRun /> },
  { id: 'price', label: 'A price', piece: <RestPlayground path="/get_ticker" query={{ market: `QRDX:${USDC}` }} autoRun /> },
  { id: 'swap', label: 'What a swap would pay', piece: <RestPlayground path="/get_swap_quote" query={{ token_in: 'QRDX', token_out: USDC, amount_in: '1', venue: 'auto' }} autoRun /> },
  { id: 'perp', label: 'A perps market', piece: <RpcPlayground method="perp_getMarket" params={['BTC-USD-PERP']} autoRun /> },
  { id: 'key', label: 'Make a post-quantum key', piece: <CodeRunner example="pq-keys" /> },
] as const;

/** A few questions put to a real node from the reader's browser. */
export function AskNode() {
  const [id, setId] = useState<string>(ASKS[0].id);
  return (
    <div>
      <LineTabs label="Ask" tabs={ASKS.map((a) => ({ id: a.id as string, label: a.label }))} value={id} onChange={setId} className="h-11 border-b" />
      <div key={id} className="swap-in [&>div]:mt-5">
        {ASKS.find((a) => a.id === id)!.piece}
      </div>
    </div>
  );
}
