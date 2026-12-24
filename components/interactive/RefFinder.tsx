'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { RestPlayground } from './RestPlayground';
import { RpcPlayground } from './RpcPlayground';

const PQ = '0xPQF024d7895096D4Cd86fD4bC68e526FbdE8373e83C78F2CaEeE9279249201aCbc';
const USDC = '0xb945b8f08aa5c90d8ebfe7d13bf6bbba0a4c03b6';
/** Something real on testnet for the parameters many methods share, so that one press shows an answer. */
const KNOWN: Record<string, unknown> = {
  address: PQ, owner: PQ, delegator: PQ, trader: PQ, user: PQ,
  block_number: 'latest', newest_block: 'latest', block_count: 5, block: 'latest', include_transactions: false,
  token: USDC, token_address: USDC, token_in: 'QRDX', token_out: USDC, token_a: 'QRDX', token_b: USDC, amount_in: '1',
  market: `QRDX:${USDC}`, market_id: 'BTC-USD-PERP', name: 'alice.qrdx', years: 1, limit: 5, index: 0, kind: 'pq',
};

interface Call {
  key: number;
  kind: 'rpc' | 'rest';
  method: string;
  need: string[];
  may: string[];
}

/**
 * On a page of tables: finds rows as you type, and hides what does not match. With `kind`, the first
 * column is a list of calls: press one and it runs in a panel at the foot of the window.
 */
export function RefFinder({ kind, label = 'Find a row' }: { kind?: 'rpc' | 'rest'; label?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<{ n: number; of: number } | null>(null);
  const [call, setCall] = useState<Call | null>(null);

  // "/" goes to the box, as it does on many references.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName) && !(e.target as HTMLElement).isContentEditable && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        input.current?.focus();
      }
      if (e.key === 'Escape') setCall(null);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  useEffect(() => {
    const prose = box.current?.closest<HTMLElement>('.prose');
    if (!prose) return;
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    let [n, of] = [0, 0];
    let head: Element | null = null;
    const found = new Set<Element>([box.current!]);
    for (const el of Array.from(prose.children)) {
      if (/^H[23]$/.test(el.tagName)) head = el;
      for (const table of el.matches('.doc-table') ? [el] : []) {
        let any = false;
        for (const tr of Array.from(table.querySelectorAll<HTMLElement>('tbody tr'))) {
          const hit = words.every((w) => tr.textContent!.toLowerCase().includes(w));
          tr.hidden = !hit;
          of++;
          if (hit) (n++, (any = true));
        }
        if (any) (found.add(table), head && found.add(head));
      }
    }
    prose.toggleAttribute('data-finding', words.length > 0);
    for (const el of Array.from(prose.children)) el.toggleAttribute('data-found', found.has(el));
    setHits({ n, of });
  }, [q]);

  useEffect(() => {
    const prose = box.current?.closest<HTMLElement>('.prose');
    if (!prose || !kind) return;
    const cells = Array.from(prose.querySelectorAll<HTMLElement>('.doc-table tbody td:first-child > code:first-child')).filter((c) => kind === 'rpc' || c.textContent!.startsWith('GET '));
    const press = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Enter' && e.key !== ' ') return;
      const code = (e.target as HTMLElement).closest('code');
      if (!code || !cells.includes(code)) return;
      e.preventDefault();
      const params = Array.from(code.closest('tr')!.cells[1]?.querySelectorAll('code') ?? []).map((c) => c.textContent!);
      setCall({ key: Date.now(), kind, method: code.textContent!.replace(/^GET /, ''), need: params.filter((p) => !p.endsWith('?')), may: params.filter((p) => p.endsWith('?')).map((p) => p.slice(0, -1)) });
    };
    for (const c of cells) {
      c.tabIndex = 0;
      c.setAttribute('role', 'button');
      c.setAttribute('data-call', '');
      c.title = 'Run it';
    }
    prose.addEventListener('click', press);
    prose.addEventListener('keydown', press);
    return () => {
      prose.removeEventListener('click', press);
      prose.removeEventListener('keydown', press);
    };
  }, [kind]);

  const known = call?.need.every((p) => p in KNOWN);
  const query = useMemo(() => Object.fromEntries((call ? [...call.need, ...call.may] : []).map((p) => [p, call!.need.includes(p) && p in KNOWN ? String(KNOWN[p]) : ''])), [call]);
  return (
    <>
      <div ref={box} data-found="" className="not-prose sticky top-[calc(3.5rem+1px)] z-20 -mx-2 my-6 bg-background px-2 py-2 max-xl:top-[calc(3.5rem+40px)]">
        <label className="field flex h-11 items-center gap-2.5 px-3.5">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && (setQ(''), e.currentTarget.blur())} placeholder={label} aria-label={label} spellCheck={false} className="w-full min-w-0 bg-transparent text-[14px] outline-none placeholder:text-muted-foreground" />
          {q ? (
            <button type="button" aria-label="Clear" onClick={() => (setQ(''), input.current?.focus())} className="press shrink-0 rounded p-1 text-muted-foreground hover:text-foreground">
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="max-sm:hidden">/</kbd>
          )}
          <span aria-live="polite" className="num shrink-0 border-l pl-3 font-mono text-[11px] text-muted-foreground">
            {hits ? (q ? `${hits.n} of ${hits.of}` : `${hits.of} ${kind === 'rpc' ? 'methods' : kind === 'rest' ? 'endpoints' : 'rows'}`) : ''}
          </span>
        </label>
        {kind && <p className="mt-2 px-1 text-[12.5px] text-muted-foreground">Press {kind === 'rpc' ? 'a method' : 'an endpoint'} in the first column to run it here.</p>}
      </div>
      {call && createPortal(
        <div role="dialog" aria-label={`Run ${call.method}`} className="menu pop pop-up fixed inset-x-3 bottom-3 z-50 mx-auto max-h-[70dvh] max-w-3xl overflow-y-auto rounded-2xl p-2">
          <div className="flex items-center justify-between gap-3 px-2 pb-1 pt-0.5 text-[12.5px] text-muted-foreground">
            <span className="min-w-0 truncate">
              {call.need.length === 0 && call.may.length === 0
                ? 'Takes no parameters.'
                : [call.need.length ? `Needs ${call.need.join(', ')}` : '', call.may.length ? `${call.need.length ? 'may take' : 'May take'} ${call.may.join(', ')}` : ''].filter(Boolean).join('; ') + '.'}
            </span>
            <button type="button" aria-label="Close" onClick={() => setCall(null)} className="press shrink-0 rounded-md p-1.5 hover:bg-foreground/[0.07] hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className={cn('[&>div]:my-0')}>
            {call.kind === 'rpc' ? <RpcPlayground key={call.key} editable method={call.method} params={call.need.map((p) => KNOWN[p] ?? `<${p}>`)} autoRun={known} /> : <RestPlayground key={call.key} path={call.method} query={query} autoRun={known} />}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
