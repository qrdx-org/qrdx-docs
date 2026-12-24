'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { cn } from '@/lib/cn';
import { FUNCTIONS, VARIABLES } from '@/lib/script/run';
import { LineTabs } from '@/components/site/controls';

const GROUPS = ['All', ...new Set(FUNCTIONS.map((f) => f.group)), 'Each bar'];
const ALL = [...FUNCTIONS.map((f) => ({ ...f, href: `#${f.name}` })), ...VARIABLES.map((v) => ({ ...v, sig: v.name, group: 'Each bar', href: '#each-bar' }))];

/** Every function and name of the language, found by what it is called or what it does. */
export function FnIndex() {
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('All');
  const n = q.trim().toLowerCase();
  const list = useMemo(() => ALL.filter((f) => (group === 'All' || f.group === group) && (!n || `${f.sig} ${f.about} ${f.group}`.toLowerCase().includes(n))), [n, group]);
  return (
    <section aria-label="Find a function" className="not-prose my-7 overflow-hidden rounded-xl border bg-card">
      <div className="p-2">
        <label className="field flex h-9 items-center gap-2 px-3">
          <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="average, cross, volume…" aria-label="Find a function" className="w-full bg-transparent text-[13px] outline-none placeholder:text-muted-foreground" />
        </label>
      </div>
      <LineTabs label="Group" tabs={GROUPS.map((g) => ({ id: g, label: g }))} value={group} onChange={setGroup} className="h-9 border-b px-1" tabClassName="text-xs" />
      <ul className="grid max-h-80 overflow-y-auto sm:grid-cols-2">
        {list.map((f) => (
          <li key={`${f.group}${f.name}`} className="border-b last:border-b-0 sm:odd:border-r">
            <a href={f.href} className="flex h-full flex-col gap-0.5 px-4 py-2.5 transition-colors hover:bg-foreground/[0.04]">
              <code className="truncate font-mono text-[12px] text-foreground">
                <span className="font-medium">{f.name}</span>
                <span className="text-muted-foreground">{f.sig.slice(f.name.length)}</span>
              </code>
              <span className="text-[12.5px] leading-snug text-muted-foreground">{f.about}</span>
            </a>
          </li>
        ))}
      </ul>
      <p aria-live="polite" className={cn('border-t px-4 py-2 font-mono text-[11px] text-muted-foreground', !list.length && 'border-t-0')}>
        {list.length ? `${list.length} of ${ALL.length}` : `Nothing called “${q}”, and nothing that does it.`}
      </p>
    </section>
  );
}
