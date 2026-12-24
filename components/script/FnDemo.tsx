'use client';

import { useEffect, useState } from 'react';
import { Shimmer } from '@/components/site/controls';
import { feedKey, type Need } from '@/lib/script/core';
import { Chart, panesHeight } from './Chart';
import { Tokens } from './Editor';
import { useRun } from './engine';
import { marketOf, noteOf, useFeeds, useSeries, type MarketId } from './market';
import { Stats } from './Panels';
import { OpenInTrade, useNear } from './ScriptLab';

/** One function at work: a few lines and what they draw, or write, on BTC's last hours. */
export function FnDemo({ code, name, market = 'btc', interval = '1h', height = 130, show = 90 }: { code: string; name?: string; market?: MarketId; interval?: string; height?: number; show?: number }) {
  const [box, near] = useNear<HTMLElement>();
  const { data, error } = useSeries(market, interval, !near);
  const [needs, setNeeds] = useState<Need[]>([]);
  const { feeds, sources } = useFeeds(needs, market, data);
  const { result } = useRun(code, data?.bars ?? null, { shorts: marketOf(market).shorts, fee: 0.0005, slippageBps: 5, forming: data?.forming }, feeds);
  useEffect(() => setNeeds((had) => (result && result.needs.map(feedKey).join() !== had.map(feedKey).join() ? result.needs : had)), [result]);
  // Lines that only write are shown beside what they wrote, without a chart.
  const words = /\b(print|stat)\(/.test(code) && !/\b(plot|fill|hline|mark|shade|paint|line|box|label|buy|sell)\(/.test(code);
  const wait = error ? <p className="p-4 text-xs text-muted-foreground">{error}</p> : <Shimmer className="h-full w-full rounded-none" />;
  return (
    <figure ref={box} className="not-prose my-4 overflow-hidden rounded-xl border bg-card">
      <div className="flex items-start justify-between gap-3 border-b px-3 py-2">
        <pre className="no-bar min-w-0 overflow-x-auto whitespace-pre font-mono text-[12px] leading-[19px]">
          <Tokens source={code} />
        </pre>
        <span className="flex shrink-0 items-center gap-3 text-[11.5px]">
          {data && <span className="hidden font-mono text-[10.5px] text-muted-foreground lg:block">{noteOf(data, market, interval)}</span>}
          <OpenInTrade name={name ?? 'Example'} source={`${code}\n`} page={marketOf(market).page} label="Trade" />
        </span>
      </div>
      {words ? (
        <div className="min-h-10 px-3 py-2.5 font-mono text-[12px] leading-[19px]" style={result ? undefined : { height: 24 + 21 * (code.match(/\b(print|stat)\(/g)?.length ?? 1) }}>
          {!result ? (
            wait
          ) : (
            <>
              {result.prints.slice(-8).map((p, i) => (
                <p key={i} className="flex gap-2">
                  <span aria-hidden className="text-muted-foreground/60">
                    ›
                  </span>
                  {p.text}
                </p>
              ))}
              <Stats r={result} className="max-w-xs font-sans" />
            </>
          )}
        </div>
      ) : data ? (
        <div style={{ minHeight: height + panesHeight(code) }}>
          <Chart bars={data.bars} result={result?.ok ? result : null} height={height} show={show} controls={false} />
        </div>
      ) : (
        <div style={{ height: height + panesHeight(code) }}>{wait}</div>
      )}
      {sources.length > 0 && (
        <figcaption className="border-t px-3 py-1.5 text-[11px] text-muted-foreground">
          Also reads {sources.map((s) => `${s.name}: ${s.state === 'loading' ? 'on its way' : s.note}`).join('; ')}
        </figcaption>
      )}
    </figure>
  );
}
