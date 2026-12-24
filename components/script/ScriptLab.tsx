'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight, Check, Copy, RotateCcw, TriangleAlert } from 'lucide-react';
import { EXAMPLES } from '@/lib/script/examples';
import type { Report, RunResult, ScriptInput } from '@/lib/script/run';
import { toHash } from '@/lib/script/share';
import { apps } from '@/lib/shared';
import { cn } from '@/lib/cn';
import { useNetwork } from '@/components/interactive/network';
import { LineTabs, Segment, Shimmer, Slider, Switch } from '@/components/site/controls';
import { Chart } from './Chart';
import { Editor } from './Editor';
import { useRun } from './engine';
import { fmt, intervalName, marketOf, MARKETS, savedOn, signed, toneOf, useSeries, type MarketId, type Series } from './market';

type Side = 'results' | 'trades' | 'settings';

/** True once the element has come near the screen, and from then on. */
export function useNear<T extends Element>(): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);
  return [ref, near];
}

/**
 * QRDX Script, running in the page: the same parser, runner and backtest as QRDX Trade (lib/script is
 * copied from it), over real candles from its public API. `example` starts from one of Trade's own
 * examples, `code` from the page's; `gallery` lets the reader move between the examples.
 */
export function ScriptLab({ example = 'ema-cross', code, title, market: startMarket = 'btc', interval: startInterval = '1h', gallery = false, height = 250, wide = false }: { example?: string; code?: string; title?: string; market?: MarketId; interval?: string; gallery?: boolean; height?: number; wide?: boolean }) {
  const [box, near] = useNear<HTMLDivElement>();
  const [id, setId] = useState(example);
  const start = EXAMPLES.find((e) => e.id === id) ?? EXAMPLES[0];
  const original = `${(code ?? start.source).trim()}\n`;
  const name = title ?? (code ? 'Script' : start.name);
  const [source, setSource] = useState(original);
  const [market, setMarket] = useState<MarketId>(startMarket);
  const [interval, setIntervalId] = useState(startInterval);
  const m = marketOf(market);
  const [inputs, setInputs] = useState<Record<string, number | boolean>>({});
  const [costs, setCosts] = useState<{ fee: number; slippage: number } | null>(null);
  const cost = costs ?? { fee: m.fee, slippage: 0.05 };
  const [side, setSide] = useState<Side>('results');

  const { data, error, retry } = useSeries(market, interval, !near);
  const { result, running } = useRun(source, data?.bars ?? null, { inputs, fee: cost.fee / 100, slippageBps: cost.slippage * 100, shorts: m.shorts, forming: data?.forming });

  const open = (next: string) => {
    setId(next);
    setSource(`${EXAMPLES.find((e) => e.id === next)!.source.trim()}\n`);
    setInputs({});
  };
  const pick = (next: MarketId) => {
    setMarket(next);
    if (!marketOf(next).intervals.includes(interval)) setIntervalId(marketOf(next).intervals[1]);
  };

  return (
    <section ref={box} aria-label={name} className="not-prose my-7 overflow-hidden rounded-xl border bg-card text-sm">
      {gallery && (
        <LineTabs label="Examples" tabs={EXAMPLES.map((e) => ({ id: e.id, label: e.name }))} value={id} onChange={open} className="h-10 border-b px-1" />
      )}
      <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-2">
        <span className="mr-auto min-w-0 truncate text-[13px] font-medium tracking-[-0.01em]">{gallery ? <span className="font-normal text-muted-foreground">{start.about}</span> : name}</span>
        <Segment size="xs" label="Market" value={market} onChange={pick} options={MARKETS.map((x) => ({ value: x.id, label: x.label }))} />
        <Segment size="xs" label="Interval" value={interval} onChange={setIntervalId} options={m.intervals.map((i) => ({ value: i, label: intervalName(i) }))} />
      </div>

      <div className="relative border-b">
        {data ? (
          <Chart key={`${market}${interval}`} bars={data.bars} result={result?.ok ? result : null} height={height} show={wide ? 150 : 110} />
        ) : (
          <div style={{ height }} className="flex items-center justify-center p-6 text-center">
            {error ? (
              <p className="max-w-sm text-[13px] leading-relaxed text-muted-foreground">
                {error}{' '}
                <button type="button" onClick={retry} className="font-medium text-foreground underline underline-offset-4">
                  Try again
                </button>
              </p>
            ) : (
              <Shimmer className="h-full w-full" />
            )}
          </div>
        )}
        {running && <span aria-hidden className="absolute inset-x-0 bottom-0 h-px animate-pulse bg-foreground/60" />}
      </div>

      <div className={cn('flex flex-col md:flex-row', wide && 'lg:min-h-[26rem]')}>
        <div className="flex min-w-0 flex-1 flex-col">
          <Editor source={source} onChange={setSource} result={result} />
        </div>
        <div className="flex shrink-0 flex-col border-t md:w-[17.5rem] md:border-l md:border-t-0">
          <LineTabs
            label="Output"
            tabs={[
              { id: 'results', label: 'Results' },
              { id: 'trades', label: 'Trades', count: result?.report?.list.length },
              { id: 'settings', label: 'Settings', count: result?.inputs.length },
            ]}
            value={side}
            onChange={setSide}
            className="h-9 border-b"
            tabClassName="text-xs"
          />
          <div key={side} className="swap-in max-h-[21rem] min-h-0 flex-1 overflow-y-auto p-3">
            {side === 'settings' ? (
              <Settings inputs={result?.inputs ?? []} set={(k, v) => setInputs((s) => ({ ...s, [k]: v }))} cost={cost} setCost={setCosts} />
            ) : !result ? (
              error ? <p className="text-xs text-muted-foreground">No prices to run on.</p> : <Shimmer className="h-28 w-full" />
            ) : !result.ok ? (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Stopped at line {result.error?.line}. {result.error?.message}
              </p>
            ) : side === 'trades' ? (
              <Trades r={result} />
            ) : (
              <Results r={result} series={data} cost={cost} shorts={m.shorts} interval={interval} />
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t px-3 py-2 text-[11.5px] text-muted-foreground">
        <Source series={data} interval={interval} />
        <span className="ml-auto flex items-center gap-1.5">
          {source !== original && (
            <button type="button" onClick={() => (setSource(original), setInputs({}))} className="press flex h-7 items-center gap-1.5 rounded-full px-2.5 hover:bg-foreground/[0.07] hover:text-foreground">
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          )}
          <CopyText text={source} />
          <OpenInTrade name={source === original ? name : `${name}, edited`} source={source} page={m.page} />
        </span>
      </div>
    </section>
  );
}

/** What the prices are, in the API's words. */
function Source({ series, interval }: { series: Series | null; interval: string }) {
  const { network } = useNetwork();
  if (!series) return <span />;
  return (
    <span className="min-w-0">
      {series.bars.length} bars of {intervalName(interval)}. {series.label}
      {series.saved ? `, saved ${savedOn(series.saved)}: live prices have not answered yet.` : series.reference ? ': outside prices, for reference.' : `, on ${network.label.toLowerCase()}.`}
    </span>
  );
}

function CopyText({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard?.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1200);
      }}
      className="press flex h-7 items-center gap-1.5 rounded-full px-2.5 hover:bg-foreground/[0.07] hover:text-foreground"
    >
      {done ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />} {done ? 'Copied' : 'Copy'}
    </button>
  );
}

/** Opens Trade's chart with this script in its editor. The script travels in the link, after the `#`. */
export function OpenInTrade({ name, source, page, label = 'Open in Trade' }: { name: string; source: string; page: string; label?: ReactNode }) {
  const [href, setHref] = useState(`${apps.trade}${page}`);
  useEffect(() => {
    let gone = false;
    toHash({ name, source }).then(
      (h) => !gone && setHref(`${apps.trade}${page}${h}`),
      () => undefined
    );
    return () => {
      gone = true;
    };
  }, [name, source, page]);
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="press group flex h-7 items-center gap-1 rounded-full bg-primary px-3 font-medium text-primary-foreground">
      {label} <ArrowUpRight className="h-3 w-3 transition-transform duration-500 ease-out-expo group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
    </a>
  );
}

function Results({ r, series, cost, shorts, interval }: { r: RunResult; series: Series | null; cost: { fee: number; slippage: number }; shorts: boolean; interval: string }) {
  const rep = r.report;
  return (
    <div className="space-y-3">
      {r.warnings.map((w) => (
        <p key={w} className="flex gap-2 rounded-lg bg-warn/10 px-2.5 py-2 text-[11px] leading-relaxed">
          <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0 text-warn" /> {w}
        </p>
      ))}
      {!rep ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          Draws {r.plots.length} line{r.plots.length === 1 ? '' : 's'}
          {r.marks.length ? ` and marked ${r.marks.length} bar${r.marks.length === 1 ? '' : 's'}` : ''}. Add <code className="font-mono text-foreground">buy()</code> and <code className="font-mono text-foreground">sell()</code> to test it as a strategy.
        </p>
      ) : (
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
          <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border bg-border text-[11px]">
            {(
              [
                ['Trades', String(rep.trades)],
                ['Won', rep.trades ? `${Math.round((rep.wins / rep.trades) * 100)}%` : 'None'],
                ['Profit factor', rep.profitFactor === null ? 'No losses' : rep.profitFactor.toFixed(2)],
                ['Worst fall', `−${rep.maxDrawdown.toFixed(2)}%`],
                ['Average', signed(rep.avg)],
                ['In a trade', `${Math.round(rep.exposure)}%`],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="bg-card px-2 py-1.5">
                <dt className="truncate text-muted-foreground">{k}</dt>
                <dd className="num mt-0.5 text-[13px] font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            On these {series?.bars.length} bars of {intervalName(interval)}, after {cost.fee}% fees and {cost.slippage}% slippage a fill{shorts ? '' : '; on spot a sell only closes'}.{rep.trades < 30 ? ' Too few trades to judge it by.' : ''}
          </p>
        </>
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

function Trades({ r }: { r: RunResult }) {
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
          <tr key={i} className="border-t text-right" title={`${t.reason}, after ${t.bars} bar${t.bars === 1 ? '' : 's'}`}>
            <td className={cn('py-1.5 text-left', t.side === 'long' ? 'text-bid' : 'text-ask')}>{t.side === 'long' ? 'Long' : 'Short'}</td>
            <td>{fmt(t.entry)}</td>
            <td>{t.open ? <span className="text-muted-foreground">open</span> : fmt(t.exit)}</td>
            <td className={toneOf(t.pct)}>{signed(t.pct)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Settings({ inputs, set, cost, setCost }: { inputs: ScriptInput[]; set: (name: string, v: number | boolean) => void; cost: { fee: number; slippage: number }; setCost: (c: { fee: number; slippage: number }) => void }) {
  return (
    <div className="space-y-4 text-xs">
      {inputs.map((i) => (
        <div key={i.name}>
          <div className="mb-1 flex items-center justify-between">
            <span>{i.name}</span>
            {typeof i.value === 'boolean' ? <Switch checked={i.value} onChange={(v) => set(i.name, v)} label={i.name} /> : <span className="num font-mono text-[11px]">{i.value}</span>}
          </div>
          {typeof i.value === 'number' && (
            // An input without limits still moves: up to four times what it started as.
            <Slider label={i.name} min={i.min ?? 0} max={i.max ?? Math.max(1, Math.abs(Number(i.default)) * 4)} step={Number.isInteger(i.default) && i.max !== undefined ? 1 : 0.1} value={i.value} onChange={(v) => set(i.name, Number(v.toFixed(4)))} />
          )}
        </div>
      ))}
      <div className={cn('space-y-3', inputs.length > 0 && 'border-t pt-3')}>
        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Costs in the test</p>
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
