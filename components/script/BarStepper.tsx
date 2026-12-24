'use client';

import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { run } from '@/lib/script/run';
import { cn } from '@/lib/cn';
import { Shimmer, Slider } from '@/components/site/controls';
import { Chart } from './Chart';
import { Tokens } from './Editor';
import { useNear } from './ScriptLab';
import { fmt, noteOf, useSeries } from './market';

const LINES = ['fast = ema(close, 5)', 'slow = ema(close, 12)', '', 'if crossover(fast, slow)', '  buy("Up")', 'if crossunder(fast, slow)', '  exit("Down")'];
/** The same script, printing what it knows: each plot is one value a bar, straight from the runner. */
const WATCH = `${LINES.join('\n')}
plot(fast, "fast")
plot(slow, "slow", color: "muted")
plot(crossover(fast, slow) ? 1 : 0, "over", pane: "x")
plot(crossunder(fast, slow) ? 1 : 0, "under", pane: "x")
plot(position, "position", pane: "x")
plot(entry_price, "entry", pane: "x")`;

/** A script, one bar at a time: which lines run, what each holds, and when a signal turns into a trade. */
export function BarStepper() {
  const [box, near] = useNear<HTMLDivElement>();
  const { data, error } = useSeries('btc', '1h', !near);
  const bars = useMemo(() => data?.bars.slice(-90, data.forming ? -1 : undefined) ?? null, [data]);
  const result = useMemo(() => (bars ? run(WATCH, bars, { shorts: false }) : null), [bars]);
  const get = (title: string, i: number) => result?.plots.find((p) => p.title === title)?.values[i] ?? null;
  const last = bars ? bars.length - 1 : 0;
  // Start two bars before the first signal, so the first steps show one being made and filled.
  const begin = Math.max(0, (result?.signals.find((s) => s.side === 'buy')?.bar ?? 14) - 2);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => setI(begin), [begin]);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setI((n) => (n >= last ? n : n + 1)), 420);
    return () => clearInterval(t);
  }, [playing, last]);
  useEffect(() => {
    if (i >= last) setPlaying(false);
  }, [i, last]);

  if (!bars || !result)
    return (
      <div ref={box} className="not-prose my-7 h-[26rem] overflow-hidden rounded-xl border">
        {error ? <p className="p-4 text-xs text-muted-foreground">{error}</p> : <Shimmer className="h-full w-full rounded-none" />}
      </div>
    );

  const [over, under] = [get('over', i) === 1, get('under', i) === 1];
  const pos = get('position', i) ?? 0;
  const before = result.signals.find((s) => s.bar === i - 1);
  const now = result.signals.find((s) => s.bar === i);
  const val = (v: number | null) => (v === null ? 'na' : fmt(v));
  const notes: (string | null)[] = [val(get('fast', i)), val(get('slow', i)), null, String(over), over ? 'runs' : 'skipped', String(under), under ? 'runs' : 'skipped'];
  const said = before
    ? before.side === 'buy'
      ? `Before the script ran, the buy signalled on the last bar was filled at this bar’s open: ${fmt(bars[i].o)}.`
      : `Before the script ran, the exit signalled on the last bar was filled at this bar’s open: ${fmt(bars[i].o)}.`
    : now
      ? `The averages crossed on this bar, so it signals “${now.label}”. Nothing is traded yet: it fills when the next bar opens.`
      : get('slow', i) === null
        ? 'The slow average needs 12 bars before it has a value. Until then it is na, and nothing can cross it.'
        : pos
          ? `In a trade since ${fmt(get('entry', i) ?? 0)}. No line signals on this bar.`
          : 'Every line runs once. Nothing crossed, so nothing is signalled.';
  const result2 = { ...result, plots: result.plots.filter((p) => p.pane === 'price'), marks: [], signals: result.signals.filter((s) => s.bar <= i), report: null };

  return (
    <div ref={box} className="not-prose my-7 overflow-hidden rounded-xl border bg-card text-sm">
      <div className="border-b">
        <Chart bars={bars} result={result2} height={210} show={bars.length} until={i} picked={i} onPick={(b) => (setPlaying(false), setI(b))} controls={false} legend={false} />
      </div>
      <div className="flex items-center gap-2 border-b px-3 py-2">
        {(
          [
            ['Back one bar', SkipBack, () => setI((n) => Math.max(0, n - 1))],
            [playing ? 'Pause' : 'Play', playing ? Pause : Play, () => (i >= last && setI(0), setPlaying((p) => !p))],
            ['On one bar', SkipForward, () => setI((n) => Math.min(last, n + 1))],
          ] as const
        ).map(([name, Icon, go], k) => (
          <button key={k} type="button" aria-label={name} title={name} onClick={go} className={cn('press flex h-8 w-8 shrink-0 items-center justify-center rounded-full', k === 1 ? 'bg-primary text-primary-foreground' : 'border hover:border-foreground/40')}>
            <Icon className="h-3.5 w-3.5" />
          </button>
        ))}
        <Slider label="Bar" min={0} max={last} value={i} onChange={(v) => (setPlaying(false), setI(v))} className="mx-2 flex-1" />
        <span className="num shrink-0 font-mono text-[11px] text-muted-foreground">
          bar {i} of {last}
        </span>
      </div>
      <div className="grid md:grid-cols-[1.25fr_1fr]">
        <div className="overflow-x-auto py-3 font-mono text-[12.5px] leading-[24px]">
          {LINES.map((l, k) => (
            <div key={k} className={cn('flex items-center gap-4 border-l-[1.5px] px-4 transition-colors duration-300', (k === 4 && over) || (k === 6 && under) ? 'border-foreground bg-foreground/[0.07]' : 'border-transparent', (k === 4 && !over) || (k === 6 && !under) ? 'opacity-45' : '')}>
              <span className="whitespace-pre">
                <Tokens source={l || ' '} />
              </span>
              {notes[k] !== null && <span className={cn('num ml-auto shrink-0 text-[11.5px]', notes[k] === 'true' || notes[k] === 'runs' ? 'font-medium text-foreground' : 'text-muted-foreground')}>{notes[k]}</span>}
            </div>
          ))}
        </div>
        <div className="flex flex-col justify-between gap-4 border-t p-4 md:border-l md:border-t-0">
          <p className="min-h-[4.5rem] text-[13px] leading-relaxed" aria-live={playing ? 'off' : 'polite'}>
            {said}
          </p>
          <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-lg border bg-border text-[11px]">
            {[
              ['close', fmt(bars[i].c)],
              ['position', String(pos)],
              ['entry_price', val(get('entry', i))],
            ].map(([k, v]) => (
              <div key={k} className="bg-card px-2.5 py-2">
                <dt className="truncate font-mono text-muted-foreground">{k}</dt>
                <dd className="num mt-0.5 text-[13px] font-medium">{v}</dd>
              </div>
            ))}
          </dl>
          {data && <p className="font-mono text-[10.5px] text-muted-foreground">{noteOf(data, 'btc', '1h')}</p>}
        </div>
      </div>
    </div>
  );
}
