'use client';

import { useEffect, useMemo, useState } from 'react';
import { run } from '@/lib/script/run';
import { cn } from '@/lib/cn';
import { Segment, Shimmer, Slider } from '@/components/site/controls';
import { Chart } from './Chart';
import { useNear } from './ScriptLab';
import { fmt, noteOf, signed, toneOf, useSeries } from './market';

/** One simulated trade, taken apart: choose its bar, drag its stop and target, and see where each fill comes from. */
export function FillLab() {
  const [box, near] = useNear<HTMLDivElement>();
  const { data, error } = useSeries('btc', '1h', !near);
  const bars = useMemo(() => data?.bars.slice(-80, data.forming ? -1 : undefined) ?? null, [data]);
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [at, setAt] = useState(24);
  const [off, setOff] = useState({ stop: 1, target: 1.6 });
  const [fee, setFee] = useState(0.05);
  const [slip, setSlip] = useState(0.05);
  useEffect(() => {
    if (!bars) return;
    // Lines about as far away as these bars move: 2 and 3 average ranges.
    const range = (100 * bars.reduce((s, b) => s + (b.h - b.l) / b.c, 0)) / bars.length;
    setOff({ stop: range * 2, target: range * 3 });
  }, [bars]);
  if (!bars)
    return (
      <div ref={box} className="not-prose my-7 h-[28rem] overflow-hidden rounded-xl border">
        {error ? <p className="p-4 text-xs text-muted-foreground">{error}</p> : <Shimmer className="h-full w-full rounded-none" />}
      </div>
    );
  const d = side === 'buy' ? 1 : -1;
  const i = Math.min(at, bars.length - 2);
  const base = bars[i].c;
  const stop = base * (1 - (d * off.stop) / 100);
  const target = base * (1 + (d * off.target) / 100);
  const source = `if bar_index == ${i}\n  ${side}("Signal", stop: ${stop}, target: ${target})`;
  const r = run(source, bars, { shorts: true, fee: fee / 100, slippageBps: slip * 100 });
  const t = r.report?.list[0];
  const out = t ? bars.findIndex((b) => b.t === t.exitT) : -1;
  const next = bars[i + 1];
  const both = t && out >= 0 && bars[out].l <= Math.max(stop, target) && bars[out].h >= Math.max(stop, target) && bars[out].l <= Math.min(stop, target);
  const gapped = t && out >= 0 && ((t.reason === 'Stop' && (d > 0 ? bars[out].o < stop : bars[out].o > stop)) || (t.reason === 'Target' && (d > 0 ? bars[out].o > target : bars[out].o < target)));
  const move = (which: 'stop' | 'target') => (p: number) => {
    const pct = ((p - base) / base) * 100 * d * (which === 'stop' ? -1 : 1);
    setOff((o) => ({ ...o, [which]: Math.max(0.05, pct) }));
  };
  const steps: [string, string, string][] = t
    ? [
        ['Signal', fmt(base), `Bar ${i} closes. The script says ${side}.`],
        ['In', fmt(t.entry), `The next bar opens at ${fmt(next.o)}; ${slip}% slippage makes it ${d > 0 ? 'dearer' : 'cheaper'}.`],
        [
          'Out',
          t.open ? 'open' : fmt(t.exit),
          t.open
            ? 'No bar has reached the stop or the target yet, so it is counted at the last close.'
            : t.reason === 'Stop'
              ? `Bar ${out} reached the stop${both ? ' and the target: a bar that reaches both counts as the stop' : ''}. ${gapped ? 'It opened past the stop, so it fills at that open' : 'It fills at the stop'}, less slippage.`
              : `Bar ${out} reached the target. ${gapped ? 'It opened past it, so it fills at that better open.' : 'A target is a resting order: it fills at its price, with no slippage.'}`,
        ],
        ['Net', signed(t.pct, 3), `After ${fee}% on each of the two fills.`],
      ]
    : [];
  return (
    <div ref={box} className="not-prose my-7 overflow-hidden rounded-xl border bg-card text-sm">
      <div className="flex flex-wrap items-center gap-3 border-b px-3 py-2">
        <span className="mr-auto text-[13px] text-muted-foreground">Click a bar to signal there. Drag the stop and the target.</span>
        {data && <span className="hidden font-mono text-[10.5px] text-muted-foreground sm:block">{noteOf(data, 'btc', '1h')}</span>}
        <Segment
          size="xs"
          label="Side"
          value={side}
          onChange={setSide}
          options={[
            { value: 'buy', label: 'buy()' },
            { value: 'sell', label: 'sell()' },
          ]}
        />
      </div>
      <Chart
        bars={bars}
        result={r}
        height={280}
        show={bars.length}
        controls={false}
        picked={i}
        onPick={(b) => setAt(Math.min(b, bars.length - 2))}
        levels={[
          { id: 'stop', price: stop, label: 'Stop', color: 'ask', onMove: move('stop') },
          { id: 'target', price: target, label: 'Target', color: 'bid', onMove: move('target') },
        ]}
      />
      <ol className="grid gap-px border-y bg-border sm:grid-cols-2 lg:grid-cols-4">
        {steps.map(([k, v, why]) => (
          <li key={k} className="bg-card px-3.5 py-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{k}</span>
            <span className={cn('num mt-0.5 block text-[17px] font-medium tracking-[-0.02em]', k === 'Net' && t && toneOf(t.pct))}>{v}</span>
            <span className="mt-1 block text-[11.5px] leading-relaxed text-muted-foreground">{why}</span>
          </li>
        ))}
      </ol>
      <div className="grid gap-x-8 gap-y-2 px-3.5 py-3 text-xs sm:grid-cols-2">
        {(
          [
            ['Fee per fill', fee, setFee],
            ['Slippage', slip, setSlip],
          ] as const
        ).map(([label, v, set]) => (
          <div key={label}>
            <div className="flex justify-between">
              <span>{label}</span>
              <span className="num font-mono text-[11px]">{v}%</span>
            </div>
            <Slider label={label} min={0} max={1} step={0.01} value={v} onChange={set} />
          </div>
        ))}
      </div>
    </div>
  );
}
