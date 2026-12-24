'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, RotateCcw, TriangleAlert } from 'lucide-react';
import type { Bar } from '@/lib/chart/indicators';
import type { Report, RunResult, ScriptInput } from '@/lib/script/run';
import { valuesOf, type Tried } from '@/lib/script/sweep';
import { cn } from '@/lib/cn';
import { Segment, Slider, Switch } from '@/components/site/controls';
import { css } from './Chart';
import type { TryValues } from './engine';
import { fmt, intervalName, signed, toneOf, type FeedSource, type Series } from './market';

export type Value = ScriptInput['value'];
export interface Cost {
  fee: number;
  slippage: number;
}
const HEAD = 'font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground';
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const said = (v: Value) => (typeof v === 'boolean' ? (v ? 'On' : 'Off') : String(v));

/** Candles the script reads besides the chart's, and where each comes from. */
function Sources({ sources }: { sources: FeedSource[] }) {
  if (!sources.length) return null;
  return (
    <div className="space-y-1 rounded-lg border px-2.5 py-2 text-[11px] leading-relaxed">
      <p className="text-muted-foreground">Also reads</p>
      {sources.map((s) => (
        <p key={s.key} className="flex items-baseline gap-2">
          <span aria-hidden className={cn('h-1.5 w-1.5 shrink-0 -translate-y-px rounded-full', s.state === 'ready' ? 'bg-bid' : s.state === 'none' ? 'bg-ask' : 'animate-pulse bg-foreground/40')} />
          <span className="num shrink-0 font-medium">{s.name}</span>
          <span className="min-w-0 text-muted-foreground">{s.state === 'loading' ? 'On its way' : s.state === 'none' ? `${s.note} What needs it is left empty.` : s.note}</span>
        </p>
      ))}
    </div>
  );
}

/** The figures a script gives with stat(). */
export function Stats({ r, className }: { r: RunResult; className?: string }) {
  if (!r.stats.length) return null;
  return (
    <dl className={cn('grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-[11px]', className)}>
      {r.stats.map((x) => (
        <div key={x.name} className="contents">
          <dt className="truncate text-muted-foreground">{x.name}</dt>
          <dd className="num text-right font-medium" style={{ color: css(x.color) }}>
            {x.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Figures({ list }: { list: [string, string][] }) {
  return (
    <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border bg-border text-[11px]">
      {list.map(([k, v]) => (
        <div key={k} className="bg-card px-2 py-1.5">
          <dt className="truncate text-muted-foreground">{k}</dt>
          <dd className="num mt-0.5 text-[13px] font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Results({ r, series, cost, shorts, interval, sources }: { r: RunResult; series: Series | null; cost: Cost; shorts: boolean; interval: string; sources: FeedSource[] }) {
  const rep = r.report;
  const [more, setMore] = useState(false);
  const drawn = [r.plots.length && plural(r.plots.length, 'line'), r.shapes.length && plural(r.shapes.length, 'shape'), r.marks.length && plural(r.marks.length, 'mark')].filter(Boolean);
  return (
    <div className="space-y-3">
      {r.warnings.map((w) => (
        <p key={w} className="flex gap-2 rounded-lg bg-warn/10 px-2.5 py-2 text-[11px] leading-relaxed">
          <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0 text-warn" /> {w}
        </p>
      ))}
      {rep && (
        <>
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Net result</p>
              <p className={cn('num text-2xl font-medium leading-tight tracking-tight', toneOf(rep.net))}>{signed(rep.net)}</p>
            </div>
            <p className="num text-right text-[11px] leading-snug text-muted-foreground">
              holding instead
              <br />
              <span className="text-foreground">{signed(rep.hold)}</span>
            </p>
          </div>
          <Equity report={rep} />
          <Figures
            list={[
              ['Trades', String(rep.trades)],
              ['Won', rep.trades ? `${Math.round((rep.wins / rep.trades) * 100)}%` : 'None'],
              ['Profit factor', !rep.trades ? 'None' : rep.profitFactor === null ? 'No losses' : rep.profitFactor.toFixed(2)],
              ['Worst fall', signed(-rep.maxDrawdown)],
              ['Average', signed(rep.avg)],
              ['In a trade', `${Math.round(rep.exposure)}%`],
            ]}
          />
          {rep.trades > 0 && (
            <div>
              <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex w-full items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground">
                More about the test <ChevronDown className={cn('h-3 w-3 transition-transform duration-300', more && 'rotate-180')} />
              </button>
              {more && (
                <div className="swap-in mt-2">
                  <Figures
                    list={[
                      ['Average win', rep.avgWin === null ? 'None' : signed(rep.avgWin)],
                      ['Average loss', rep.avgLoss === null ? 'None' : signed(rep.avgLoss)],
                      ['Losses in a row', String(rep.streak)],
                      ['Best trade', signed(rep.best ?? 0)],
                      ['Worst trade', signed(rep.worst ?? 0)],
                      ['Fees paid', `${rep.fees.toFixed(2)}%`],
                      ['Long, short', `${rep.longs}, ${rep.shorts}`],
                      ['First half', rep.halves ? signed(rep.halves[0]) : 'Too short'],
                      ['Second half', rep.halves ? signed(rep.halves[1]) : 'Too short'],
                      ...(rep.sharpe === null ? [] : ([['Sharpe, a year', rep.sharpe.toFixed(2)]] as [string, string][])),
                    ]}
                  />
                </div>
              )}
            </div>
          )}
        </>
      )}
      <Stats r={r} className="rounded-lg border px-2.5 py-2" />
      <Sources sources={sources} />
      {rep ? (
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          On these {series?.bars.length} bars of {intervalName(interval)}, after {cost.fee}% fees and {cost.slippage}% slippage a fill{shorts ? '' : '; on spot a sell only closes'}.{rep.trades < 30 ? ' Too few trades to judge it by.' : ''}
        </p>
      ) : (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {drawn.length ? `Draws ${drawn.join(' and ')}. ` : ''}Add <code className="font-mono text-foreground">buy()</code> and <code className="font-mono text-foreground">sell()</code> to test it as a strategy.
        </p>
      )}
    </div>
  );
}

/** The tested balance over the bars, in percent, against where it started. */
function Equity({ report }: { report: Report }) {
  const [W, H] = [260, 60];
  const [at, setAt] = useState<number | null>(null);
  const pts = report.equity;
  const geo = useMemo(() => {
    if (pts.length < 2) return null;
    let [lo, hi] = [0, 0];
    for (const p of pts) [lo, hi] = [Math.min(lo, p.v), Math.max(hi, p.v)];
    const span = hi - lo || 1;
    const x = (i: number) => (i / (pts.length - 1)) * W;
    const y = (v: number) => 4 + (1 - (v - lo) / span) * (H - 8);
    return { x, y, d: pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.v).toFixed(1)}`).join('') };
  }, [pts, W, H]);
  if (!geo) return null;
  const i = Math.min(at ?? pts.length - 1, pts.length - 1);
  return (
    <figure className="relative m-0">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="h-[60px] w-full touch-pan-y"
        role="img"
        aria-label={`Tested balance, ending ${signed(report.net)}`}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setAt(Math.min(pts.length - 1, Math.max(0, Math.round(((e.clientX - r.left) / r.width) * (pts.length - 1)))));
        }}
        onPointerLeave={() => setAt(null)}
      >
        <line x1={0} x2={W} y1={geo.y(0)} y2={geo.y(0)} className="stroke-foreground/20" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        <path d={`${geo.d}L${W} ${geo.y(0)}L0 ${geo.y(0)}Z`} className="fill-foreground/[0.06]" />
        <path d={geo.d} fill="none" className="stroke-foreground" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
        {at !== null && <line x1={geo.x(i)} x2={geo.x(i)} y1={0} y2={H} className="stroke-foreground/40" vectorEffect="non-scaling-stroke" />}
      </svg>
      {at !== null && <figcaption className="num absolute right-0 top-0 rounded bg-foreground px-1.5 py-0.5 text-[10px] text-background">{signed(pts[i].v)}</figcaption>}
    </figure>
  );
}

export function Trades({ r }: { r: RunResult }) {
  const list = r.report?.list ?? [];
  if (!list.length) return <p className="text-xs text-muted-foreground">{r.report ? 'No signal has led to a trade on these bars.' : 'This script does not signal trades.'}</p>;
  return (
    <table className="num w-full text-[11px]">
      <thead className="text-muted-foreground">
        <tr className="text-right">
          <th className="pb-1.5 text-left font-normal">Side</th>
          <th className="pb-1.5 font-normal">In</th>
          <th className="pb-1.5 font-normal">Out</th>
          <th className="pb-1.5 font-normal">Net</th>
        </tr>
      </thead>
      <tbody>
        {[...list].reverse().map((t, i) => (
          <tr key={i} className="border-t text-right align-top">
            <td className="py-1.5 text-left">
              <span className={t.side === 'long' ? 'text-bid' : 'text-ask'}>{t.side === 'long' ? 'Long' : 'Short'}</span>
              <span className="block max-w-24 truncate text-[10px] text-muted-foreground" title={`${t.reason}, after ${plural(t.bars, 'bar')}`}>
                {t.open ? 'Still open' : t.reason}
                {t.part ? `, ${Math.round(t.part)}%` : ''}
              </span>
            </td>
            <td className="py-1.5">{fmt(t.entry)}</td>
            <td className="py-1.5">{t.open ? <span className="text-muted-foreground">open</span> : fmt(t.exit)}</td>
            <td className={cn('py-1.5', toneOf(t.pct))}>{signed(t.pct)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const stamp = (b: Bar | undefined) => (b ? new Date((b.at ?? b.t) * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) : '');
/** What print() wrote, newest first. Point at a line for its bar. */
export function Console({ r, bars }: { r: RunResult; bars: Bar[] }) {
  if (!r.prints.length)
    return (
      <p className="text-xs leading-relaxed text-muted-foreground">
        <code className="font-mono text-foreground">print(x)</code> writes a value here with its bar, to see what a line works out to.
      </p>
    );
  return (
    <ol className="m-0 list-none space-y-0 p-0 font-mono text-[11px]">
      {[...r.prints].reverse().slice(0, 200).map((p, i) => (
        <li key={i} className="flex gap-3 border-t py-1 first:border-t-0" title={`Bar ${p.bar}, line ${p.line}`}>
          <span className="shrink-0 text-muted-foreground">{stamp(bars[p.bar])}</span>
          <span className="min-w-0 break-words">{p.text}</span>
        </li>
      ))}
    </ol>
  );
}

export function Settings({ r, set, reset, cost, setCost, tryValues, runKey }: { r: RunResult | null; set: (name: string, v: Value) => void; reset: () => void; cost: Cost; setCost: (c: Cost) => void; tryValues: TryValues; runKey: string }) {
  const inputs = r?.inputs ?? [];
  const groups = [...new Set(inputs.map((i) => i.group ?? ''))];
  return (
    <div className="space-y-4 text-xs">
      {groups.map((g) => (
        <section key={g} className="space-y-3">
          {g && <p className={HEAD}>{g}</p>}
          {inputs
            .filter((i) => (i.group ?? '') === g)
            .map((i) => (
              <Setting key={i.name} i={i} set={(v) => set(i.name, v)} tests={!!r?.report} tryValues={tryValues} runKey={runKey} />
            ))}
        </section>
      ))}
      {inputs.some((i) => i.value !== i.default) && (
        <button type="button" onClick={reset} className="press flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground">
          <RotateCcw className="h-3 w-3" /> Back to the script’s own values
        </button>
      )}
      <div className={cn('space-y-3', inputs.length > 0 && 'border-t pt-3')}>
        <p className={HEAD}>Costs in the test</p>
        {(
          [
            ['fee', 'Fee per fill'],
            ['slippage', 'Slippage'],
          ] as const
        ).map(([k, label]) => (
          <div key={k}>
            <div className="mb-1 flex justify-between">
              <span>{label}</span>
              <span className="num font-mono text-[11px]">{cost[k]}%</span>
            </div>
            <Slider label={label} min={0} max={1} step={0.01} value={cost[k]} onChange={(v) => setCost({ ...cost, [k]: v })} />
          </div>
        ))}
      </div>
    </div>
  );
}

function Setting({ i, set, tests, tryValues, runKey }: { i: ScriptInput; set: (v: Value) => void; tests: boolean; tryValues: TryValues; runKey: string }) {
  const [trying, setTrying] = useState(false);
  const { value } = i;
  const values = tests ? valuesOf(i) : [];
  // A few short choices fit side by side; more go in a list.
  const row = i.options && i.options.length <= 5 && i.options.join('').length <= 16;
  return (
    <div>
      <div className="flex min-h-6 items-center justify-between gap-3">
        <span className="min-w-0">{i.name}</span>
        {typeof value === 'boolean' ? (
          <Switch checked={value} onChange={set} label={i.name} />
        ) : i.options ? (
          row ? (
            <Segment size="xs" label={i.name} value={String(value)} options={i.options.map((o) => ({ value: o, label: o }))} onChange={set} />
          ) : (
            <span className="field relative flex h-7 max-w-36 items-center">
              <select aria-label={i.name} value={String(value)} onChange={(e) => set(e.target.value)} className="h-full w-full appearance-none bg-transparent pl-2 pr-6 text-[11px] outline-none [&_option]:bg-popover">
                {i.options.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-1.5 h-3 w-3 text-muted-foreground" />
            </span>
          )
        ) : typeof value === 'string' ? (
          <span className="field flex h-7 w-28 items-center">
            <input
              aria-label={i.name}
              key={value}
              defaultValue={value}
              maxLength={60}
              onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== value && set(e.target.value.trim())}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              className="w-full bg-transparent px-2 text-right text-[11px] outline-none"
            />
          </span>
        ) : (
          <span className="num font-mono text-[11px]">{value}</span>
        )}
      </div>
      {i.about && <p className="mb-1 text-[11px] leading-snug text-muted-foreground">{i.about}</p>}
      {typeof value === 'number' && (
        // An input without limits still moves: up to four times what it started as.
        <Slider label={i.name} min={i.min ?? 0} max={i.max ?? Math.max(1, Math.abs(Number(i.default)) * 4)} step={i.step ?? (Number.isInteger(i.default) && i.max !== undefined ? 1 : 0.1)} value={value} onChange={(v) => set(Number(v.toPrecision(6)))} />
      )}
      {values.length > 1 && (
        <button type="button" aria-expanded={trying} onClick={() => setTrying(!trying)} className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground">
          Try {typeof i.default === 'number' ? 'a range' : 'each'} <ChevronDown className={cn('h-3 w-3 transition-transform duration-300', trying && 'rotate-180')} />
        </button>
      )}
      {trying && <Range i={i} values={values} set={set} tryValues={tryValues} runKey={runKey} />}
    </div>
  );
}

/** The whole test at each value of one setting. Each bar is a run; choosing one sets it. */
function Range({ i, values, set, tryValues, runKey }: { i: ScriptInput; values: Value[]; set: (v: Value) => void; tryValues: TryValues; runKey: string }) {
  const [tried, setTried] = useState<Tried[] | null | 'none'>(null);
  const [at, setAt] = useState<number | null>(null);
  const latest = useRef(tryValues);
  latest.current = tryValues;
  // Setting this one itself changes nothing here.
  const key = JSON.stringify([runKey, i.name, values]);
  useEffect(() => {
    let stop = false;
    const t = setTimeout(async () => {
      const got = await latest.current(i.name, values);
      if (!stop) setTried(got ?? 'none');
    }, 250);
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (tried === 'none') return <p className="mt-1 text-[11px] text-muted-foreground">It could not be tried: the script stops, signals nothing, or takes too long at some values.</p>;
  if (!tried) return <div className="sheen mt-1.5 h-16 rounded-lg" aria-label="Trying each value" />;
  const [lo, hi] = [Math.min(0, ...tried.map((t) => t.net)), Math.max(0, ...tried.map((t) => t.net))];
  const span = hi - lo || 1;
  const nearest = tried.reduce((b, t, k) => (typeof t.value === 'number' && typeof i.value === 'number' ? (Math.abs(t.value - i.value) < Math.abs((tried[b].value as number) - i.value) ? k : b) : t.value === i.value ? k : b), 0);
  const now = tried[at ?? nearest];
  return (
    <div className="mt-1.5 rounded-lg border px-2.5 pb-2 pt-2" onPointerLeave={() => setAt(null)}>
      <p className="num flex flex-wrap justify-between gap-x-2 text-[11px]">
        <span>
          {i.name} {said(now.value)}
        </span>
        <span className="text-muted-foreground">
          <span className={toneOf(now.net)}>{signed(now.net)}</span>, {plural(now.trades, 'trade')}
        </span>
      </p>
      <div className="relative mt-1.5 flex h-14 gap-[2px]" role="group" aria-label={`Net result at each value of ${i.name}`}>
        <span aria-hidden className="absolute inset-x-0 h-px bg-foreground/25" style={{ top: `${(hi / span) * 100}%` }} />
        {tried.map((t, k) => (
          <button
            key={String(t.value)}
            type="button"
            aria-label={`${said(t.value)}: ${signed(t.net)}, ${plural(t.trades, 'trade')}`}
            aria-pressed={k === nearest}
            onPointerEnter={() => setAt(k)}
            onFocus={() => setAt(k)}
            onBlur={() => setAt(null)}
            onClick={() => set(t.value)}
            className={cn('relative min-w-0 flex-1 rounded-sm transition-colors', k === (at ?? nearest) && 'bg-foreground/[0.09]')}
          >
            <span className={cn('absolute inset-x-0 rounded-[2px]', t.net >= 0 ? 'bg-bid' : 'bg-ask', k !== nearest && 'opacity-55')} style={{ top: `${((hi - Math.max(0, t.net)) / span) * 100}%`, height: `max(1px, ${(Math.abs(t.net) / span) * 100}%)` }} />
          </button>
        ))}
      </div>
      <p className="num mt-1 flex justify-between text-[10px] text-muted-foreground">
        <span>{said(tried[0].value)}</span>
        <span>{said(tried[tried.length - 1].value)}</span>
      </p>
      <p className="mt-1 text-[11px] leading-snug text-muted-foreground">Good results next to each other say more than one tall bar on its own.</p>
    </div>
  );
}
