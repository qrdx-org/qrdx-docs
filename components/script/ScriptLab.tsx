'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight, Check, Copy, RotateCcw } from 'lucide-react';
import { EXAMPLES, USES } from '@/lib/script/examples';
import { LIBRARIES } from '@/lib/script/library';
import { feedKey, type Need } from '@/lib/script/core';
import { toHash } from '@/lib/script/share';
import { apps } from '@/lib/shared';
import { cn } from '@/lib/cn';
import { useNetwork } from '@/components/interactive/network';
import { LineTabs, Segment, Shimmer } from '@/components/site/controls';
import { Chart, panesHeight } from './Chart';
import { Editor, KNOWN } from './Editor';
import { useRun } from './engine';
import { intervalName, marketOf, MARKETS, savedOn, useFeeds, useSeries, type MarketId, type Series } from './market';
import { Console, Results, Settings, Trades, type Cost, type Value } from './Panels';

type Side = 'results' | 'trades' | 'settings' | 'console';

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
 * examples, `code` from the page's; `gallery` lets the reader move between the examples, by what they are
 * for. `library` is the text of a script it may `use` as "my tools", beside the built-in ones.
 */
export function ScriptLab({ example = 'ema-cross', code, title, library, side: startSide = 'results', market: startMarket = 'btc', interval: startInterval = '1h', gallery = false, height = 250, wide = false }: { example?: string; code?: string; title?: string; library?: string; side?: Side; market?: MarketId; interval?: string; gallery?: boolean; height?: number; wide?: boolean }) {
  const [box, near] = useNear<HTMLDivElement>();
  const [id, setId] = useState(example);
  const start = EXAMPLES.find((e) => e.id === id) ?? EXAMPLES[0];
  const original = `${(code ?? start.source).trim()}\n`;
  const name = title ?? (code ? 'Script' : start.name);
  const [source, setSource] = useState(original);
  const [market, setMarket] = useState<MarketId>(startMarket);
  const [interval, setIntervalId] = useState(startInterval);
  const m = marketOf(market);
  const [inputs, setInputs] = useState<Record<string, Value>>({});
  const [costs, setCosts] = useState<Cost | null>(null);
  const cost = costs ?? { fee: m.fee, slippage: 0.05 };
  const [side, setSide] = useState<Side>(startSide);
  const libraries = useMemo(() => (library ? { 'my tools': `${library.trim()}\n` } : undefined), [library]);
  const known = useMemo(() => (libraries ? { ...KNOWN, libraries: [{ name: 'my tools', about: 'The library on this page', source: libraries['my tools'] }, ...LIBRARIES] } : KNOWN), [libraries]);

  const { data, error, retry } = useSeries(market, interval, !near);
  const [needs, setNeeds] = useState<Need[]>([]);
  const { feeds, sources } = useFeeds(needs, market, data);
  const { result, running, tryValues } = useRun(source, data?.bars ?? null, { inputs, libraries, fee: cost.fee / 100, slippageBps: cost.slippage * 100, shorts: m.shorts, forming: data?.forming }, feeds);
  // The first run names the candles it lacks; they are fetched, and it runs again.
  useEffect(() => setNeeds((had) => (result && result.needs.map(feedKey).join() !== had.map(feedKey).join() ? result.needs : had)), [result]);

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
        <>
          <LineTabs label="What for" tabs={USES.map((u) => ({ id: u, label: u }))} value={start.use} onChange={(u) => open(EXAMPLES.find((e) => e.use === u)!.id)} className="h-10 border-b px-1" />
          <div className="no-bar flex gap-1.5 overflow-x-auto border-b px-3 py-2" role="group" aria-label="Examples">
            {EXAMPLES.filter((e) => e.use === start.use).map((e) => (
              <button key={e.id} type="button" aria-pressed={e.id === id} onClick={() => open(e.id)} className={cn('press h-7 shrink-0 rounded-full border px-3 text-[12px]', e.id === id ? 'border-foreground bg-foreground text-background' : 'hover:border-foreground/40')}>
                {e.name}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-2 border-b px-3 py-2">
        <span className={cn('mr-auto min-w-0 text-[13px] tracking-[-0.01em]', gallery ? 'flex-1 basis-56 text-pretty leading-snug text-muted-foreground' : 'truncate font-medium')}>{gallery ? start.about : name}</span>
        <span className="flex flex-wrap gap-x-3 gap-y-2">
          <Segment size="xs" label="Market" value={market} onChange={pick} options={MARKETS.map((x) => ({ value: x.id, label: x.label }))} />
          <Segment size="xs" label="Interval" value={interval} onChange={setIntervalId} options={m.intervals.map((i) => ({ value: i, label: intervalName(i) }))} />
        </span>
      </div>

      <div className="relative border-b" style={result ? undefined : { minHeight: height + panesHeight(source) }}>
        {data ? (
          <Chart key={`${market}${interval}`} bars={data.bars} result={result?.ok ? result : null} height={height} show={wide ? 150 : 110} />
        ) : (
          <div style={{ height: height + panesHeight(source) }} className="flex items-center justify-center p-6 text-center">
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
          <Editor source={source} onChange={setSource} result={result} known={known} />
        </div>
        <div className="flex shrink-0 flex-col border-t md:w-[19rem] md:border-l md:border-t-0">
          <LineTabs
            label="Output"
            tabs={[
              { id: 'results', label: 'Results' },
              { id: 'trades', label: 'Trades', count: result?.report?.list.length },
              { id: 'settings', label: 'Settings' },
              { id: 'console', label: 'Console', count: result?.prints.length },
            ]}
            value={side}
            onChange={setSide}
            className="h-9 border-b"
            tabClassName="px-2 text-xs"
          />
          <div key={side} className="swap-in max-h-[21rem] min-h-0 flex-1 overflow-y-auto p-3">
            {side === 'settings' ? (
              <Settings r={result} set={(k, v) => setInputs((s) => ({ ...s, [k]: v }))} reset={() => setInputs({})} cost={cost} setCost={setCosts} tryValues={tryValues} runKey={JSON.stringify([source, cost, market, interval, data?.asOf])} />
            ) : !result ? (
              error ? <p className="text-xs text-muted-foreground">No prices to run on.</p> : <Shimmer className="h-28 w-full" />
            ) : !result.ok ? (
              <p className="text-xs leading-relaxed text-muted-foreground">
                Stopped at line {result.error?.line}. {result.error?.message}
              </p>
            ) : side === 'trades' ? (
              <Trades r={result} />
            ) : side === 'console' ? (
              <Console r={result} bars={data?.bars ?? []} />
            ) : (
              <Results r={result} series={data} cost={cost} shorts={m.shorts} interval={interval} sources={sources} />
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
          <OpenInTrade name={source === original ? name : `${name}, edited`} source={source} page={m.page} libs={libraries} />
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
export function OpenInTrade({ name, source, page, libs, label = 'Open in Trade' }: { name: string; source: string; page: string; libs?: Record<string, string>; label?: ReactNode }) {
  const [href, setHref] = useState(`${apps.trade}${page}`);
  useEffect(() => {
    let gone = false;
    toHash({ name, source, libs }).then(
      (h) => !gone && setHref(`${apps.trade}${page}${h}`),
      () => undefined
    );
    return () => {
      gone = true;
    };
  }, [name, source, page, libs]);
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="press group flex h-7 items-center gap-1 rounded-full bg-primary px-3 font-medium text-primary-foreground">
      {label} <ArrowUpRight className="h-3 w-3 transition-transform duration-500 ease-out-expo group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
    </a>
  );
}
