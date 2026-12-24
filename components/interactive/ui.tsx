'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { Check, ChevronRight, Copy, Loader2, Play, Square } from 'lucide-react';
import { cn } from '@/lib/cn';

/** The card every live piece sits in: a title line with its controls, then the piece. */
export function Frame({ title, badge, right, children, className }: { title: ReactNode; badge?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cn('not-prose my-6 overflow-hidden rounded-xl border bg-card text-sm', className)}>
      <div className="flex min-h-11 flex-wrap items-center gap-x-2.5 gap-y-2 border-b py-2 pl-3.5 pr-2.5">
        {badge}
        <div className="min-w-24 flex-1 truncate font-mono text-[12.5px]">{title}</div>
        <div className="flex items-center gap-1">{right}</div>
      </div>
      {children}
    </div>
  );
}

export function Badge({ children, tone = 'muted' }: { children: ReactNode; tone?: 'muted' | 'primary' | 'bid' | 'ask' | 'warn' }) {
  const tones = {
    muted: 'border-foreground/15 text-muted-foreground',
    primary: 'border-foreground/25 text-foreground',
    bid: 'border-foreground/25 text-foreground',
    ask: 'border-ask/40 text-ask',
    warn: 'border-foreground/25 text-foreground',
  };
  return <span className={cn('inline-flex shrink-0 items-center rounded-full border px-2 py-[2px] font-mono text-[10px] font-medium uppercase tracking-[0.08em]', tones[tone])}>{children}</span>;
}

export function RunButton({ running, onRun, onStop, label = 'Run' }: { running: boolean; onRun: () => void; onStop?: () => void; label?: string }) {
  return running && onStop ? (
    <button type="button" onClick={onStop} className="press inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs font-medium hover:border-foreground/40">
      <Square className="h-2.5 w-2.5 fill-current" /> Stop
    </button>
  ) : (
    <button type="button" onClick={onRun} disabled={running} className="press inline-flex h-7 items-center gap-1.5 rounded-full bg-primary px-3 text-xs font-medium text-primary-foreground disabled:opacity-60">
      {running ? <Loader2 className="h-3 w-3 animate-spin" /> : <Play className="h-2.5 w-2.5 fill-current" />}
      {label}
    </button>
  );
}

export function CopyButton({ text, label, className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1200);
      }}
      className={cn('press inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs text-muted-foreground hover:bg-foreground/[0.07] hover:text-foreground', className)}
      aria-label={label ? `Copy as ${label}` : 'Copy'}
    >
      <span key={String(done)} className="pop">
        {done ? <Check className="h-3.5 w-3.5 text-bid" /> : <Copy className="h-3.5 w-3.5" />}
      </span>
      {label}
    </button>
  );
}

// ─── An answer, as a tree ─────────────────────────────────────────────────────

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
const isNode = (v: Json): v is Json[] | { [k: string]: Json } => typeof v === 'object' && v !== null;
const entriesOf = (v: Json[] | { [k: string]: Json }): [string, Json][] => (Array.isArray(v) ? v.map((x, i) => [String(i), x]) : Object.entries(v));
const pathTo = (path: string, k: string, list: boolean) => (list ? `${path}[${k}]` : /^[A-Za-z_$][\w$]*$/.test(k) ? `${path}${path ? '.' : ''}${k}` : `${path}["${k}"]`);
const FIRST = 40;

/** What is open to begin with: level by level, for as long as it fits in about 28 lines. */
function openAtFirst(root: Json): Set<string> {
  const open = new Set<string>();
  let lines = 1;
  let level: [string, Json][] = [['', root]];
  while (level.length) {
    const next: [string, Json][] = [];
    for (const [p, v] of level) {
      if (!isNode(v)) continue;
      const kids = entriesOf(v);
      if (p && lines + Math.min(kids.length, FIRST) > 28) continue;
      lines += Math.min(kids.length, FIRST);
      open.add(p);
      for (const [k, x] of kids.slice(0, FIRST)) next.push([pathTo(p, k, Array.isArray(v)), x]);
    }
    level = next;
  }
  return open;
}

/** An answer to read: fold it, point at a line for its path, click a value to copy it. */
export function JsonView({ value, maxHeight = 420 }: { value: unknown; maxHeight?: number }) {
  const text = useMemo(() => (typeof value === 'string' ? value : JSON.stringify(value, null, 2)), [value]);
  const first = useMemo(() => openAtFirst(value as Json), [value]);
  const [folds, setFolds] = useState<{ of: unknown; open: Set<string>; all: Set<string> }>({ of: value, open: first, all: new Set() });
  const state = folds.of === value ? folds : { of: value, open: first, all: new Set<string>() };
  const [at, setAt] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const copy = (path: string, v: Json) => {
    void navigator.clipboard?.writeText(typeof v === 'string' ? v : JSON.stringify(v));
    setCopied(path);
    setTimeout(() => setCopied((c) => (c === path ? null : c)), 1100);
  };
  const toggle = (path: string) => {
    const open = new Set(state.open);
    if (!open.delete(path)) open.add(path);
    setFolds({ ...state, open });
  };
  if (typeof value === 'string') return <pre className="overflow-auto whitespace-pre-wrap px-4 py-3 font-mono text-[12px] leading-relaxed" style={{ maxHeight }}>{value}</pre>;

  const row = (k: string | null, v: Json, path: string, depth: number, list: boolean): ReactNode => {
    const node = isNode(v);
    const kids = node ? entriesOf(v) : [];
    const open = node && state.open.has(path);
    const all = state.all.has(path);
    return (
      <div key={path || '.'}>
        <div onPointerEnter={() => setAt(path)} className="group/row flex min-w-max items-start gap-1.5 pr-4 hover:bg-foreground/[0.045]" style={{ paddingLeft: 12 + depth * 16 }}>
          <button type="button" tabIndex={node && kids.length ? 0 : -1} aria-label={open ? 'Fold' : 'Unfold'} aria-expanded={node ? open : undefined} onClick={() => toggle(path)} className={cn('flex h-[21px] w-4 shrink-0 items-center justify-center text-muted-foreground', !(node && kids.length) && 'invisible')}>
            <ChevronRight className={cn('h-3 w-3 transition-transform duration-300 ease-out-expo', open && 'rotate-90')} />
          </button>
          {k !== null && <span className={cn('shrink-0', list ? 'text-muted-foreground/60' : 'text-muted-foreground')}>{k}</span>}
          {node ? (
            <button type="button" onClick={() => toggle(path)} className="text-muted-foreground/70">
              {Array.isArray(v) ? `${kids.length} item${kids.length === 1 ? '' : 's'}` : open ? '' : `{ ${kids.slice(0, 4).map(([n]) => n).join(', ')}${kids.length > 4 ? ', …' : ''} }`}
            </button>
          ) : (
            <button type="button" title="Copy" onClick={() => copy(path, v)} className={cn('max-w-[46rem] cursor-copy break-all text-left', v === null ? 'italic text-muted-foreground/70' : typeof v === 'string' ? 'text-foreground/90' : 'font-medium text-foreground')}>
              {v === null ? 'null' : typeof v === 'string' ? (v === '' ? '""' : v.length > 200 ? `${v.slice(0, 80)}… ${v.length.toLocaleString('en-US')} characters` : v) : String(v)}
              {copied === path && <span className="pop ml-2 rounded bg-foreground px-1.5 py-px font-sans text-[10px] font-medium text-background">Copied</span>}
            </button>
          )}
        </div>
        {open && (all ? kids : kids.slice(0, FIRST)).map(([n, x]) => row(n, x, pathTo(path, n, Array.isArray(v)), depth + 1, Array.isArray(v)))}
        {open && !all && kids.length > FIRST && (
          <button type="button" onClick={() => setFolds({ ...state, all: new Set(state.all).add(path) })} className="py-0.5 text-muted-foreground underline underline-offset-4 hover:text-foreground" style={{ paddingLeft: 34 + (depth + 1) * 16 }}>
            {(kids.length - FIRST).toLocaleString('en-US')} more
          </button>
        )}
      </div>
    );
  };
  return (
    <div onPointerLeave={() => setAt(null)}>
      <div className="overflow-auto py-2 font-mono text-[12px] leading-[21px]" style={{ maxHeight }}>
        {isNode(value as Json) ? entriesOf(value as Json[]).map(([k, v]) => row(k, v, pathTo('', k, Array.isArray(value)), 0, Array.isArray(value))) : row(null, value as Json, '', 0, false)}
      </div>
      <div className="flex h-8 items-center gap-2 border-t pl-4 pr-1 font-mono text-[11px] text-muted-foreground">
        <span className="min-w-0 flex-1 truncate">{at || 'Click a value to copy it'}</span>
        <CopyButton text={text} label="JSON" className="h-6 font-sans text-[11px]" />
      </div>
    </div>
  );
}

export function Status({ ok, status, ms, note }: { ok: boolean; status?: number; ms?: number; note?: string }) {
  return (
    <span className="inline-flex items-center gap-2 font-mono text-[11px] text-muted-foreground">
      <span className={cn('h-1.5 w-1.5 rounded-full', ok ? 'bg-bid' : 'bg-ask')} />
      <span className={ok ? 'text-foreground' : 'text-ask'}>{status ? status : ok ? 'OK' : 'Error'}</span>
      {ms !== undefined && <span className="num">{ms} ms</span>}
      {note && <span>{note}</span>}
    </span>
  );
}

/** The line over an answer. */
export function Answer({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex h-9 items-center justify-between gap-3 border-b px-4 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">
      <span>{children}</span>
      <span className="normal-case tracking-normal">{right}</span>
    </div>
  );
}
