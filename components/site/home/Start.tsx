'use client';

import Link from 'next/link';
import { useSearchContext } from 'fumadocs-ui/contexts/search';
import { Search } from 'lucide-react';
import { useNetwork } from '@/components/interactive/network';
import { useLatestBlock } from '@/components/interactive/stream';
import { RollingNumber } from '../motion';

const OFTEN = [
  { label: 'Quickstart', href: '/docs/get-started/quickstart' },
  { label: 'Your first script', href: '/docs/scripting/first-script' },
  { label: 'JSON-RPC methods', href: '/docs/reference/json-rpc' },
  { label: 'Trade API', href: '/docs/build/trade-api' },
  { label: 'Sign a transaction', href: '/docs/build/exchange-transactions' },
];

/** The search box, large, with the pages most people come for under it. */
export function HomeSearch() {
  const { setOpenSearch } = useSearchContext();
  return (
    <div className="mx-auto w-full max-w-xl">
      <button
        type="button"
        onClick={() => setOpenSearch(true)}
        className="press group flex h-14 w-full items-center gap-3 rounded-full border border-foreground/15 bg-background/70 pl-5 pr-3 text-left text-[15px] text-muted-foreground backdrop-blur-xl transition-colors hover:border-foreground/45"
      >
        <Search className="h-[18px] w-[18px] shrink-0 text-foreground" />
        <span className="flex-1 truncate">Search the docs</span>
        <kbd className="max-sm:hidden">⌘ K</kbd>
      </button>
      <div className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-2 text-[13px]">
        {OFTEN.map((o) => (
          <Link key={o.href} href={o.href} className="text-muted-foreground underline decoration-foreground/20 underline-offset-[5px] transition-colors hover:text-foreground hover:decoration-foreground">
            {o.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

/** What the water shows. */
export function PondNote() {
  const { network } = useNetwork();
  const b = useLatestBlock(network);
  return (
    <p className="font-mono text-[11px] text-muted-foreground">
      {b ? (
        <>
          Block <RollingNumber instant value={b.height.toLocaleString('en-US')} /> just made that ring. Touch the water.
        </>
      ) : (
        'Each ring is a testnet block as it commits. Touch the water.'
      )}
    </p>
  );
}
