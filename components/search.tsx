'use client';

import {
  SearchDialog,
  SearchDialogClose,
  SearchDialogContent,
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
  SearchDialogList,
  SearchDialogListItem,
  SearchDialogOverlay,
  type SearchItemType,
  type SharedProps,
} from 'fumadocs-ui/components/dialog/search';
import { useDocsSearch } from 'fumadocs-core/search/client';
import { staticClient } from 'fumadocs-core/search/client/orama-static';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowUpRight, Clock, CornerDownLeft } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNetwork } from '@/components/interactive/network';
import { SECTIONS, sectionOf } from '@/lib/sections';
import { cn } from '@/lib/cn';

const SEEN = 'qrdx-docs:seen';
type Seen = { title: string; href: string };

const OFTEN: Seen[] = [
  { title: 'Quickstart', href: '/docs/get-started/quickstart' },
  { title: 'Your first script', href: '/docs/scripting/first-script' },
  { title: 'Every script function', href: '/docs/scripting/functions' },
  { title: 'JSON-RPC methods', href: '/docs/reference/json-rpc' },
  { title: 'Sign an exchange transaction', href: '/docs/build/exchange-transactions' },
  { title: 'Trade API', href: '/docs/build/trade-api' },
];

function readSeen(): Seen[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN) ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x?.title === 'string' && typeof x?.href === 'string') : [];
  } catch {
    return [];
  }
}

/** Keeps the last few pages read in this browser, for the empty search box. */
export function RememberPage({ title }: { title: string }) {
  const path = usePathname();
  useEffect(() => {
    try {
      localStorage.setItem(SEEN, JSON.stringify([{ title, href: path }, ...readSeen().filter((x) => x.href !== path)].slice(0, 6)));
    } catch {
      // Storage is off: nothing is remembered.
    }
  }, [path, title]);
  return null;
}

/** A block height, a hash or an address someone pasted: the explorer has it, these pages don't. */
function onChain(q: string): { what: string; path: string } | null {
  const s = q.trim();
  if (/^0x[0-9a-f]{64}$/i.test(s)) return { what: 'Look up this hash', path: `/tx/${s}` };
  if (/^0x(PQ|SUBA|UVLT)?[0-9a-z]{40,}$/i.test(s)) return { what: 'Look up this address', path: `/address/${s}` };
  if (/^\d{1,3}(,?\d{3})*$|^\d+$/.test(s) && s.length > 2) return { what: `Look up block ${Number(s.replace(/,/g, '')).toLocaleString('en-US')}`, path: `/block/${s.replace(/,/g, '')}` };
  return null;
}

export default function DefaultSearchDialog(props: SharedProps) {
  const { search, setSearch, query } = useDocsSearch({ client: staticClient({}) });
  const { network } = useNetwork();
  const router = useRouter();
  const path = usePathname();
  const [section, setSection] = useState<string | null>(null);
  const [seen, setSeen] = useState<Seen[]>([]);

  useEffect(() => {
    if (props.open) setSeen(readSeen().filter((x) => x.href !== path).slice(0, 4));
    else setSection(null);
  }, [props.open, path]);

  const { items, groups } = useMemo(() => {
    const groups = new Map<string, string>();
    const link = (id: string, x: Seen, icon: React.ReactNode): SearchItemType => ({
      id,
      type: 'action',
      onSelect: () => router.push(x.href),
      node: (
        <span className="flex items-center gap-3">
          <span className="text-muted-foreground [&_svg]:h-3.5 [&_svg]:w-3.5">{icon}</span>
          <span className="min-w-0 flex-1 truncate font-medium">{x.title}</span>
          <span className="shrink-0 font-mono text-[11px] text-muted-foreground">{sectionOf(x.href)?.label}</span>
        </span>
      ),
    });
    const chain = onChain(search);
    const found: SearchItemType[] = [];
    if (chain) {
      found.push({
        id: 'chain',
        type: 'action',
        onSelect: () => void window.open(network.explorer + chain.path, '_blank', 'noopener'),
        node: (
          <span className="flex items-center gap-3">
            <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate font-medium">{chain.what}</span>
            <span className="shrink-0 font-mono text-[11px] text-muted-foreground">Explorer</span>
          </span>
        ),
      });
    }
    if (query.data === 'empty' || !query.data) {
      if (search.trim()) return { items: chain ? found : query.isLoading ? null : found, groups };
      const recent = seen.map((x) => link(`seen:${x.href}`, x, <Clock />));
      const often = OFTEN.filter((x) => x.href !== path && !seen.some((s) => s.href === x.href)).map((x) => link(`often:${x.href}`, x, <CornerDownLeft />));
      if (recent[0]) groups.set(recent[0].id, 'Read lately');
      if (often[0]) groups.set(often[0].id, 'Good places to start');
      return { items: [...recent, ...often], groups };
    }
    const all = query.data.filter((x) => !section || sectionOf(x.url.split('#')[0])?.id === section);
    return { items: [...found, ...all], groups };
  }, [query.data, query.isLoading, search, seen, section, network.explorer, path, router]);

  const typed = !!search.trim();
  return (
    <SearchDialog search={search} onSearchChange={setSearch} isLoading={query.isLoading} {...props}>
      <SearchDialogOverlay className="bg-background/70 backdrop-blur-sm" />
      <SearchDialogContent className="rounded-2xl border-foreground/15 bg-background shadow-[0_30px_80px_-20px_rgb(0_0_0/0.45)] md:top-[14vh]">
        <SearchDialogHeader className="h-14 gap-3 px-4 py-0">
          <SearchDialogIcon className="size-[18px]" />
          <SearchDialogInput placeholder="A page, a function, a method, an address" className="text-[16px]" />
          <SearchDialogClose className="rounded-md px-1.5 text-[10.5px]" />
        </SearchDialogHeader>
        <SearchDialogList
          items={items}
          Empty={() => (
            <div role="status" className="px-6 py-12 text-center text-sm text-muted-foreground">
              Nothing {section ? `in ${SECTIONS.find((s) => s.id === section)?.label} ` : ''}matches “{search.trim()}”.
              {section && (
                <button type="button" onClick={() => setSection(null)} className="ml-1.5 text-foreground underline underline-offset-4">
                  Look everywhere
                </button>
              )}
            </div>
          )}
          Item={({ item, onClick }) => (
            <>
              {groups.has(item.id) && <p className="px-3 pb-1.5 pt-3 font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">{groups.get(item.id)}</p>}
              <SearchDialogListItem item={item} onClick={onClick} className="px-3 aria-selected:bg-foreground/[0.07]" />
            </>
          )}
        />
        <div className={cn('no-bar flex items-center gap-1 overflow-x-auto px-3 py-2', !typed && 'hidden')} role="group" aria-label="Search in">
          {[{ id: null, label: 'Everywhere' }, ...SECTIONS].map((s) => (
            <button
              key={s.id ?? 'all'}
              type="button"
              aria-pressed={section === s.id}
              onClick={() => setSection(s.id)}
              className={cn('press h-7 shrink-0 rounded-full px-2.5 text-xs font-medium transition-colors', section === s.id ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground')}
            >
              {s.label}
            </button>
          ))}
        </div>
      </SearchDialogContent>
    </SearchDialog>
  );
}
