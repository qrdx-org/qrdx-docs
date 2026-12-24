'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { spotlight } from '../motion';

const PATHS = [
  {
    title: 'I want to trade',
    text: 'A wallet, free testnet coins, then an order.',
    steps: [
      { label: 'Set up and place an order', href: '/docs/get-started/quickstart' },
      { label: 'Spot trading', href: '/docs/guides/spot-trading' },
      { label: 'Perpetuals', href: '/docs/guides/perpetuals' },
      { label: 'Read your portfolio', href: '/docs/guides/portfolio' },
    ],
  },
  {
    title: 'I have a strategy',
    text: 'Write it, test it on the chart, get told when it signals.',
    steps: [
      { label: 'Your first script', href: '/docs/scripting/first-script' },
      { label: 'How a script runs', href: '/docs/scripting/execution' },
      { label: 'Test it honestly', href: '/docs/scripting/strategies' },
      { label: 'All the functions', href: '/docs/scripting/functions' },
    ],
  },
  {
    title: 'I am building an app',
    text: 'Read the chain, connect a wallet, sign and send.',
    steps: [
      { label: 'Networks and endpoints', href: '/docs/get-started/networks' },
      { label: 'Connect a wallet', href: '/docs/build/wallet-integration' },
      { label: 'Send an exchange transaction', href: '/docs/build/exchange-transactions' },
      { label: 'Deploy a contract', href: '/docs/build/smart-contracts' },
    ],
  },
  {
    title: 'I want to know how it works',
    text: 'The keys, the exchange inside the protocol, and who agrees on it.',
    steps: [
      { label: 'Post-quantum keys', href: '/docs/concepts/post-quantum' },
      { label: 'The exchange engine', href: '/docs/concepts/exchange' },
      { label: 'Consensus and validators', href: '/docs/concepts/consensus' },
      { label: 'What is protected', href: '/docs/security/post-quantum-cryptography' },
    ],
  },
];

/** Four readers, and the first pages for each, in order. */
export function Paths() {
  return (
    <div className="mt-8 grid gap-3 md:grid-cols-2">
      {PATHS.map((p) => (
        <div key={p.title} onPointerMove={spotlight} className="spot rounded-2xl border bg-card p-6 sm:p-8">
          <h2 className="text-[1.6rem] font-medium leading-tight tracking-[-0.04em]">{p.title}</h2>
          <p className="mt-1.5 text-[14.5px] text-muted-foreground">{p.text}</p>
          <ol className="mt-6">
            {p.steps.map((s, i) => (
              <li key={s.href}>
                <Link href={s.href} className="group flex items-center gap-4 border-t py-3 text-[14.5px] transition-[padding] duration-500 ease-out-expo hover:pl-1.5">
                  <span className="w-4 font-mono text-[11px] text-muted-foreground">{i + 1}</span>
                  {s.label}
                  <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground transition-[transform,color] duration-500 ease-out-expo group-hover:translate-x-0.5 group-hover:text-foreground" />
                </Link>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}
