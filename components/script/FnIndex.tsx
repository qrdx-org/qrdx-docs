'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { cn } from '@/lib/cn';
import { means } from '@/lib/script/assist';
import { FUNCTIONS, GROUPS, VARIABLES } from '@/lib/script/run';
import { movedTo, pageOf } from '@/lib/script-pages';
import { LineTabs } from '@/components/site/controls';

const NAMES = 'Each bar';
const TABS = ['All', ...GROUPS, NAMES] as const;
type Tab = (typeof TABS)[number];
const ALL = [...FUNCTIONS.map((f) => ({ name: f.name, sig: f.sig, about: f.about, group: f.group as Tab })), ...VARIABLES.map((v) => ({ name: v.name, sig: v.name, about: v.about, group: NAMES as Tab }))].map((f) => ({ ...f, href: pageOf(f.name)! }));

/**
 * Every function and name of the language, found by what it is called or what it does. A link such as
 * `/docs/scripting/functions#ema`, which QRDX Trade and older pages use, goes on to where that is now.
 */
export function FnIndex() {
  const router = useRouter();
  useEffect(() => {
    const go = () => {
      const to = movedTo(window.location.hash);
      if (to) router.replace(to);
    };
    go();
    window.addEventListener('hashchange', go);
    return () => window.removeEventListener('hashchange', go);
  }, [router]);
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<Tab>('All');
  const n = q.trim().toLowerCase();
  const list = useMemo(() => {
    const got = ALL.filter((f) => (group === 'All' || f.group === group) && means(f.name, `${f.sig} ${f.about} ${f.group}`, n));
    // What is called that comes before what only mentions it.
    const rank = (f: (typeof ALL)[number]) => (f.name === n ? 0 : f.name.startsWith(n) ? 1 : 2);
    return n ? got.sort((a, b) => rank(a) - rank(b)) : got;
  }, [n, group]);
  return (
    <section aria-label="Find a function" className="not-prose my-7 overflow-hidden rounded-xl border bg-card">
      <div className="p-2">
        <label className="field flex h-9 items-center gap-2 px-3">
          <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="average, cross, volume, list…" aria-label="Find a function" className="w-full bg-transparent text-[13px] outline-none placeholder:text-muted-foreground" />
        </label>
      </div>
      <LineTabs label="Group" tabs={TABS.map((g) => ({ id: g, label: g }))} value={group} onChange={setGroup} className="h-9 border-b px-1" tabClassName="text-xs" />
      <ul className="m-0 grid max-h-[26rem] list-none overflow-y-auto p-0 sm:grid-cols-2">
        {list.map((f) => (
          <li key={`${f.group}${f.name}`} className="min-w-0 border-b sm:odd:border-r">
            <Link href={f.href} className="flex h-full flex-col gap-0.5 px-4 py-2.5 transition-colors hover:bg-foreground/[0.04]">
              <code className="truncate font-mono text-[12px] text-foreground">
                <span className="font-medium">{f.name}</span>
                <span className="text-muted-foreground">{f.sig.slice(f.name.length)}</span>
              </code>
              <span className="text-[12.5px] leading-snug text-muted-foreground">{f.about}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p aria-live="polite" className={cn('border-t px-4 py-2 font-mono text-[11px] text-muted-foreground', !list.length && 'border-t-0')}>
        {list.length ? `${list.length} of ${ALL.length}` : `Nothing called “${q}”, and nothing that does it.`}
      </p>
    </section>
  );
}
