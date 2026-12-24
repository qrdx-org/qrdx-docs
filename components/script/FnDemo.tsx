'use client';

import type { MarketId } from './market';
import { Shimmer } from '@/components/site/controls';
import { Chart } from './Chart';
import { Tokens } from './Editor';
import { useRun } from './engine';
import { OpenInTrade, useNear } from './ScriptLab';
import { marketOf, noteOf, useSeries } from './market';

/** One function at work: a few lines and what they draw on BTC's last hours. */
export function FnDemo({ code, market = 'btc', interval = '1h', height = 130, show = 90 }: { code: string; market?: MarketId; interval?: string; height?: number; show?: number }) {
  const [box, near] = useNear<HTMLElement>();
  const { data, error } = useSeries(market, interval, !near);
  const { result } = useRun(code, data?.bars ?? null, { shorts: marketOf(market).shorts, fee: 0.0005, slippageBps: 5, forming: data?.forming });
  return (
    <figure ref={box} className="not-prose my-4 overflow-hidden rounded-xl border bg-card">
      <div className="flex items-start justify-between gap-3 border-b px-3 py-2">
        <pre className="no-bar min-w-0 overflow-x-auto whitespace-pre font-mono text-[12px] leading-[19px]">
          <Tokens source={code} />
        </pre>
        <span className="flex shrink-0 items-center gap-3 text-[11.5px]">
          {data && <span className="hidden font-mono text-[10.5px] text-muted-foreground lg:block">{noteOf(data, market, interval)}</span>}
          <OpenInTrade name={/^\w+/.exec(code)?.[0] ?? 'Script'} source={`${code}\n`} page={marketOf(market).page} label="Trade" />
        </span>
      </div>
      {data ? <Chart bars={data.bars} result={result?.ok ? result : null} height={height} show={show} controls={false} /> : <div style={{ height: height + 74 }}>{error ? <p className="p-4 text-xs text-muted-foreground">{error}</p> : <Shimmer className="h-full w-full rounded-none" />}</div>}
    </figure>
  );
}
