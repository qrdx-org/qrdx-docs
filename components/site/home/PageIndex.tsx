'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';

export interface IndexSection {
  title: string;
  pages: { url: string; title: string; text: string }[];
}

/** Every page of the docs, by section; typing keeps the ones that match. */
export function PageIndex({ sections }: { sections: IndexSection[] }) {
  const [q, setQ] = useState('');
  const n = q.trim().toLowerCase();
  const total = sections.reduce((s, x) => s + x.pages.length, 0);
  const shown = useMemo(() => sections.map((s) => ({ ...s, pages: s.pages.filter((p) => !n || `${p.title} ${p.text} ${s.title}`.toLowerCase().includes(n)) })).filter((s) => s.pages.length), [sections, n]);
  const count = shown.reduce((s, x) => s + x.pages.length, 0);
  return (
    <div>
      <label className="flex h-14 items-center gap-3 border-b border-foreground/20 transition-colors focus-within:border-foreground">
        <Search className="h-4 w-4 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Fees, keys, staking…" aria-label="Filter the pages" className="w-full bg-transparent text-lg tracking-[-0.02em] outline-none placeholder:text-muted-foreground/60" />
        <span aria-live="polite" className="num shrink-0 font-mono text-[11px] text-muted-foreground">
          {n ? `${count} of ${total}` : `${total} pages`}
        </span>
      </label>
      {shown.map((s) => (
        <section key={s.title} className="grid gap-x-8 gap-y-3 border-b py-8 md:grid-cols-[12rem_1fr]">
          <h3 className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground md:pt-1">{s.title}</h3>
          <ul className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
            {s.pages.map((p) => (
              <li key={p.url}>
                <Link href={p.url} title={p.text} className="group block rounded-lg px-3 py-2 -mx-3 transition-colors hover:bg-foreground/[0.05]">
                  <span className="text-[15px] font-medium tracking-[-0.015em]">{p.title}</span>
                  <span className="mt-0.5 line-clamp-1 block text-[13px] text-muted-foreground">{p.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!shown.length && <p className="py-10 text-sm text-muted-foreground">No page is about “{q}”. The search at the top looks inside the pages too.</p>}
    </div>
  );
}
