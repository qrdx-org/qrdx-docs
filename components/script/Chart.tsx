'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { Bar, Plot } from '@/lib/chart/indicators';
import type { RunResult } from '@/lib/script/run';
import { reducedMotion, rgbOf } from '@/components/interactive/stream';
import { cn } from '@/lib/cn';
import { fmt } from './market';

/** A price line that can be taken hold of and moved. */
export interface Level {
  id: string;
  price: number;
  label: string;
  color: string;
  onMove?: (price: number) => void;
}

const AXIS = 58;
const FOOT = 20;
const PANE = 74;
const INKS = ['fg', 'muted', 'bid', 'ask', 'warn'] as const;
type Inks = Record<(typeof INKS)[number] | 'bg' | 'card', string>;
const readInks = (el: Element): Inks => ({
  fg: rgbOf('var(--color-fd-foreground)', el),
  muted: rgbOf('var(--color-fd-muted-foreground)', el),
  bid: rgbOf('var(--color-bid)', el),
  ask: rgbOf('var(--color-ask)', el),
  warn: rgbOf('var(--color-warn)', el),
  bg: rgbOf('var(--color-fd-background)', el),
  card: rgbOf('var(--color-fd-card)', el),
});

interface Scale {
  lo: number;
  hi: number;
  top: number;
  h: number;
}
const yOf = (s: Scale, v: number) => s.top + (1 - (v - s.lo) / (s.hi - s.lo || 1)) * s.h;

/**
 * Candles with what a script draws over them: its lines, panes, levels, marks, and the trades its
 * signals led to. Drag to move through time, pinch or Ctrl-scroll (or the buttons) to zoom, point at a
 * bar for its values.
 */
export function Chart({
  bars,
  result,
  height = 280,
  show = 110,
  until,
  levels = [],
  picked,
  onPick,
  trades = true,
  legend = true,
  controls = true,
  className,
}: {
  bars: Bar[];
  result?: RunResult | null;
  height?: number;
  /** Bars in view to begin with. */
  show?: number;
  /** Draw nothing after this bar: what a script has seen so far. */
  until?: number;
  levels?: Level[];
  picked?: number;
  onPick?: (bar: number) => void;
  trades?: boolean;
  legend?: boolean;
  controls?: boolean;
  className?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [inks, setInks] = useState<Inks | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const [hold, setHold] = useState<string | null>(null);
  const n = bars.length;
  const [view, setView] = useState<{ from: number; to: number }>({ from: Math.max(0, n - show), to: n });
  const first = bars[0]?.t;
  useEffect(() => setView({ from: Math.max(0, n - show), to: n }), [n, first, show]);

  const plots = useMemo(() => result?.plots ?? [], [result]);
  const panes = useMemo(() => [...new Set([...plots.map((p) => p.pane), ...(result?.levels ?? []).map((l) => l.pane)])].filter((p) => p !== 'price'), [plots, result]);
  const total = height + panes.length * PANE;

  // The first drawing runs in from the left.
  const [grown, setGrown] = useState(0);
  useEffect(() => {
    if (!n || !width) return;
    if (reducedMotion()) return setGrown(1);
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 800);
      setGrown(1 - (1 - k) ** 3);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [first, n, width > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    setInks(readInks(el));
    const theme = new MutationObserver(() => setInks(readInks(el)));
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => {
      ro.disconnect();
      theme.disconnect();
    };
  }, []);

  const plotW = Math.max(1, width - AXIS);
  const span = Math.max(1, view.to - view.from);
  const step = plotW / span;
  const x = useCallback((i: number) => (i - view.from + 0.5) * step, [view.from, step]);
  const end = Math.min(n, until === undefined ? n : until + 1);

  // Words under and over the bars need a little more room.
  const wordy = !!(result?.marks.length || result?.signals.length);
  const scale = useMemo<Scale>(() => {
    let [lo, hi] = [Infinity, -Infinity];
    for (let i = Math.max(0, Math.floor(view.from)); i < Math.min(n, view.to); i++) {
      lo = Math.min(lo, bars[i].l);
      hi = Math.max(hi, bars[i].h);
    }
    const room = hi - lo;
    // A script's line stretches the scale only if it is near the price: a line at 0 would flatten the candles.
    const near = (v: number | null | undefined) => {
      if (v == null || v < lo - room || v > hi + room) return;
      [lo, hi] = [Math.min(lo, v), Math.max(hi, v)];
    };
    for (const p of plots) if (p.pane === 'price') for (let i = Math.max(0, Math.floor(view.from)); i < Math.min(n, view.to); i++) near(p.values[i]);
    levels.forEach((l) => near(l.price));
    if (!Number.isFinite(lo)) [lo, hi] = [0, 1];
    const pad = (hi - lo || Math.abs(hi) * 0.01 || 1) * (wordy ? 0.14 : 0.08);
    return { lo: lo - pad, hi: hi + pad, top: 30, h: height - FOOT - 30 };
    // Levels do not rescale while one is being moved.
  }, [bars, n, view, plots, height, wordy, hold ? null : levels.map((l) => l.price).join()]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!c || !g || !inks || width < 20 || !n) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(width * dpr);
    c.height = Math.round(total * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, width, total);
    const ink = (name: string, a = 1) => (name.startsWith('#') ? name : `rgba(${inks[name as keyof Inks] ?? inks.fg}, ${a})`);
    const mono = getComputedStyle(c).fontFamily;
    g.font = `10px ${mono}`;
    g.textBaseline = 'middle';
    const from = Math.max(0, Math.floor(view.from));
    const to = Math.min(end, Math.ceil(view.to), Math.ceil(from + (view.to - from) * grown));

    // Grid and prices.
    const ticks = niceTicks(scale.lo, scale.hi, Math.max(2, Math.floor(scale.h / 52)));
    for (const v of ticks) {
      const y = Math.round(yOf(scale, v)) + 0.5;
      g.strokeStyle = ink('fg', 0.06);
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(plotW, y);
      g.stroke();
      g.fillStyle = ink('muted', 0.9);
      g.fillText(fmt(v), plotW + 8, y);
    }
    // Times.
    const every = Math.max(1, Math.ceil(92 / step));
    g.textAlign = 'center';
    for (let i = Math.ceil(from / every) * every; i < Math.min(n, view.to); i += every) {
      if (x(i) < 30 || x(i) > plotW - 24) continue;
      g.fillStyle = ink('muted', 0.75);
      g.fillText(when(bars, i), x(i), height - FOOT / 2);
    }
    g.textAlign = 'left';

    g.save();
    g.beginPath();
    g.rect(0, 0, plotW, height - FOOT);
    g.clip();

    // Time spent in a trade, from its entry to its exit.
    const list = trades ? (result?.report?.list ?? []) : [];
    const index = new Map(bars.map((b, i) => [b.t, i]));
    for (const t of list) {
      const [a, b] = [index.get(t.entryT) ?? 0, Math.min(end - 1, index.get(t.exitT) ?? n - 1)];
      if (a >= to || b < from) continue;
      const good = t.pct > 0;
      const [x0, x1] = [x(a), x(Math.min(b, to - 1))];
      g.fillStyle = ink(good ? 'bid' : 'ask', 0.09);
      const [y0, y1] = [yOf(scale, t.entry), yOf(scale, t.exit)];
      g.fillRect(x0, Math.min(y0, y1), Math.max(1, x1 - x0), Math.max(1, Math.abs(y1 - y0)));
      g.strokeStyle = ink(good ? 'bid' : 'ask', 0.7);
      g.setLineDash([3, 3]);
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
      g.setLineDash([]);
    }

    // Candles.
    const w = Math.max(1, Math.min(13, Math.floor(step * 0.68)));
    for (let i = from; i < to; i++) {
      const b = bars[i];
      const up = b.c >= b.o;
      const cx = Math.round(x(i));
      g.fillStyle = ink(up ? 'bid' : 'ask', picked !== undefined && picked !== i && until === undefined ? 0.62 : 0.95);
      const [yh, yl, yo, yc] = [b.h, b.l, b.o, b.c].map((v) => yOf(scale, v));
      g.fillRect(cx, yh, 1, Math.max(1, yl - yh));
      if (w > 1) g.fillRect(cx - Math.floor(w / 2), Math.min(yo, yc), w, Math.max(1, Math.abs(yc - yo)));
    }

    for (const p of plots) if (p.pane === 'price') line(g, p, from, to, x, (v) => yOf(scale, v), ink, step, yOf(scale, scale.lo));
    for (const l of result?.levels ?? []) if (l.pane === 'price') level(g, l.value, l.title, ink(l.color, 0.8), scale, plotW);

    const taken: [number, number, number][] = [];
    // Marks, then signals: an arrow under the bar for a buy, over it for a sell.
    for (const m of result?.marks ?? []) {
      const i = index.get(m.t);
      if (i === undefined || i < from || i >= to) continue;
      const y = m.above ? yOf(scale, bars[i].h) - 10 : yOf(scale, bars[i].l) + 10;
      g.fillStyle = ink(m.color);
      g.beginPath();
      g.arc(x(i), y, 2.8, 0, Math.PI * 2);
      g.fill();
      if (m.text && step > 5) label(g, m.text, x(i), m.above ? y - 10 : y + 10, ink('muted'), plotW, taken);
    }
    for (const s of trades ? (result?.signals ?? []) : []) {
      if (s.bar < from || s.bar >= to) continue;
      const buy = s.side === 'buy';
      const y = buy ? yOf(scale, bars[s.bar].l) + 7 : yOf(scale, bars[s.bar].h) - 7;
      const d = buy ? 1 : -1;
      g.fillStyle = ink(s.side === 'close' ? 'fg' : buy ? 'bid' : 'ask');
      g.beginPath();
      g.moveTo(x(s.bar), y);
      g.lineTo(x(s.bar) - 4.5, y + 7 * d);
      g.lineTo(x(s.bar) + 4.5, y + 7 * d);
      g.fill();
      if (step > 6) label(g, s.label, x(s.bar), y + 15 * d, ink('fg', 0.85), plotW, taken);
    }

    if (picked !== undefined && picked < n) {
      g.fillStyle = ink('fg', 0.1);
      g.fillRect(x(picked) - Math.max(step, 5) / 2, 0, Math.max(step, 5), height - FOOT);
    }
    g.restore();

    // The other panes.
    panes.forEach((name, k) => {
      const top = height + k * PANE;
      const mine = plots.filter((p) => p.pane === name);
      const marks = (result?.levels ?? []).filter((l) => l.pane === name);
      let [lo, hi] = [Infinity, -Infinity];
      for (const p of mine)
        for (let i = from; i < Math.min(n, view.to); i++) {
          const v = p.values[i];
          if (v === null || v === undefined) continue;
          [lo, hi] = [Math.min(lo, v), Math.max(hi, v)];
          if (p.kind === 'histogram') [lo, hi] = [Math.min(lo, 0), Math.max(hi, 0)];
        }
      marks.forEach((l) => ([lo, hi] = [Math.min(lo, l.value), Math.max(hi, l.value)]));
      g.strokeStyle = ink('fg', 0.1);
      g.beginPath();
      g.moveTo(0, top + 0.5);
      g.lineTo(width, top + 0.5);
      g.stroke();
      g.fillStyle = ink('muted');
      g.fillText(name, 10, top + 12);
      if (!Number.isFinite(lo)) return;
      const s: Scale = { lo, hi: hi === lo ? lo + 1 : hi, top: top + 12, h: PANE - 20 };
      g.save();
      g.beginPath();
      g.rect(0, top, plotW, PANE);
      g.clip();
      for (const l of marks) level(g, l.value, undefined, ink(l.color, 0.5), s, plotW);
      for (const p of mine) line(g, p, from, to, x, (v) => yOf(s, v), ink, step, yOf(s, Math.max(s.lo, Math.min(s.hi, 0))));
      g.restore();
      g.fillStyle = ink('muted', 0.9);
      const marked = marks.length ? marks.map((l) => l.value) : [s.lo, s.hi];
      for (const v of marked) g.fillText(short(v), plotW + 8, Math.min(top + PANE - 7, Math.max(top + 8, yOf(s, v))));
    });

    // Lines to take hold of.
    for (const l of levels) {
      const y = Math.round(yOf(scale, l.price)) + 0.5;
      g.strokeStyle = ink(l.color, hold && hold !== l.id ? 0.4 : 0.9);
      g.setLineDash(l.onMove ? [] : [2, 3]);
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(plotW, y);
      g.stroke();
      g.setLineDash([]);
      const text = `${l.label} ${fmt(l.price)}`;
      const tw = g.measureText(text).width + 14;
      g.fillStyle = ink(l.color);
      g.beginPath();
      g.roundRect(8, y - 9, tw, 18, 5);
      g.fill();
      g.fillStyle = ink('bg');
      g.fillText(text, 15, y + 0.5);
    }

    if (at !== null && at < end) {
      g.strokeStyle = ink('fg', 0.28);
      g.beginPath();
      g.moveTo(Math.round(x(at)) + 0.5, 0);
      g.lineTo(Math.round(x(at)) + 0.5, total);
      g.stroke();
      const t = when(bars, at, true);
      const tw = g.measureText(t).width + 12;
      const tx = Math.min(plotW - tw, Math.max(0, x(at) - tw / 2));
      g.fillStyle = ink('fg');
      g.beginPath();
      g.roundRect(tx, height - FOOT + 1, tw, 17, 4);
      g.fill();
      g.fillStyle = ink('bg');
      g.fillText(t, tx + 6, height - FOOT + 10);
    }
  }, [bars, n, width, total, height, inks, view, scale, plots, panes, result, levels, at, hold, picked, until, end, grown, trades, plotW, step, x]);

  // ── the pointer ──
  const zoom = useCallback(
    (by: number, about = 0.85) =>
      setView((v) => {
        const now = v.to - v.from;
        const next = Math.min(n + 4, Math.max(12, now * by));
        const pin = v.from + now * about;
        const from = Math.max(Math.min(0, n - next), Math.min(n + 4 - next, pin - next * about));
        return { from, to: from + next };
      }),
    [n]
  );
  const drag = useRef<{ x: number; from: number; moved: boolean; level?: Level } | null>(null);
  const pinch = useRef(new Map<number, number>());
  const place = (e: React.PointerEvent | PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return { px: e.clientX - r.left, py: e.clientY - r.top };
  };
  const barAt = (px: number) => Math.min(end - 1, Math.max(0, Math.floor(view.from + px / step)));
  const priceAt = (py: number) => scale.lo + (1 - (py - scale.top) / scale.h) * (scale.hi - scale.lo);
  const levelAt = (py: number, reach: number) => levels.filter((l) => l.onMove && Math.abs(yOf(scale, l.price) - py) < reach).sort((a, b) => Math.abs(yOf(scale, a.price) - py) - Math.abs(yOf(scale, b.price) - py))[0];

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    // Only with Ctrl or a pinch, so the page still scrolls past the chart. Passive listeners cannot stop the browser's own zoom.
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoom(Math.exp(e.deltaY * 0.004), Math.min(1, (e.clientX - r.left) / plotW));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [zoom, plotW]);

  const seen = at !== null && at < end ? at : end - 1;
  const b = bars[seen];
  return (
    <div className={cn('relative select-none', className)}>
      <div
        ref={box}
        className={cn('relative w-full font-mono', hold ? 'cursor-ns-resize' : onPick ? 'cursor-pointer' : 'cursor-crosshair')}
        style={{ height: total, touchAction: hold ? 'none' : 'pan-y' }}
        onPointerDown={(e) => {
          const { px, py } = place(e);
          pinch.current.set(e.pointerId, px);
          const l = levelAt(py, e.pointerType === 'mouse' ? 8 : 18);
          drag.current = { x: px, from: view.from, moved: false, level: l };
          if (l) {
            setHold(l.id);
            setAt(null);
            e.currentTarget.setPointerCapture(e.pointerId);
          }
        }}
        onPointerMove={(e) => {
          const { px, py } = place(e);
          const d = drag.current;
          const two = pinch.current;
          if (two.has(e.pointerId) && two.size === 2) {
            const [a, z] = [...two.values()];
            two.set(e.pointerId, px);
            const [a2, z2] = [...two.values()];
            zoom(Math.abs(a - z) / Math.max(20, Math.abs(a2 - z2)), Math.min(1, (a2 + z2) / 2 / plotW));
            return;
          }
          if (d?.level) {
            d.moved = true;
            d.level.onMove!(priceAt(Math.min(height - FOOT, Math.max(0, py))));
            return;
          }
          if (d && (d.moved || Math.abs(px - d.x) > 5) && span < n + 4) {
            if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
            d.moved = true;
            const from = Math.max(Math.min(0, n - span), Math.min(n + 4 - span, d.from - (px - d.x) / step));
            setView({ from, to: from + span });
          }
          if (px <= plotW) setAt(barAt(px));
          if (!d) setHold(null);
          e.currentTarget.style.cursor = levelAt(py, 8) ? 'ns-resize' : '';
        }}
        onPointerUp={(e) => {
          pinch.current.delete(e.pointerId);
          const d = drag.current;
          drag.current = null;
          setHold(null);
          const { px } = place(e);
          if (d && !d.moved && !d.level && onPick && px <= plotW) onPick(barAt(px));
        }}
        onPointerCancel={(e) => {
          pinch.current.delete(e.pointerId);
          drag.current = null;
          setHold(null);
        }}
        onPointerLeave={(e) => {
          pinch.current.delete(e.pointerId);
          setAt(null);
        }}
      >
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" role="img" aria-label={`Chart of ${n} bars${plots.length ? ` with ${plots.map((p) => p.title).join(', ')}` : ''}`} />
      </div>
      {legend && b && (
        <div className="num pointer-events-none absolute left-2.5 top-2 flex max-w-[calc(100%-9rem)] flex-wrap gap-x-3 font-mono text-[10.5px] leading-[15px] text-muted-foreground">
          <span className="hidden sm:inline">
            O <b className="font-normal text-foreground">{fmt(b.o)}</b> H <b className="font-normal text-foreground">{fmt(b.h)}</b> L <b className="font-normal text-foreground">{fmt(b.l)}</b>
          </span>
          <span>
            C <b className={cn('font-normal', b.c >= b.o ? 'text-bid' : 'text-ask')}>{fmt(b.c)}</b>
          </span>
          {plots.slice(0, 6).map((p) => (
            <span key={p.id}>
              <i className="mr-1 inline-block h-[2px] w-2.5 align-middle" style={{ background: css(p.color) }} />
              {p.title} <b className="font-normal text-foreground">{p.values[seen] == null ? 'na' : fmt(p.values[seen]!)}</b>
            </span>
          ))}
        </div>
      )}
      {controls && (
        <div className="absolute right-[64px] top-1.5 flex gap-0.5">
          {(
            [
              ['Fewer bars', 0.7, Plus],
              ['More bars', 1.4, Minus],
            ] as const
          ).map(([name, by, Icon]) => (
            <button key={name} type="button" aria-label={name} title={name} onClick={() => zoom(by)} className="press flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/[0.08] hover:text-foreground">
              <Icon className="h-3 w-3" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const css = (c: string) => (c.startsWith('#') ? c : { fg: 'var(--color-fd-foreground)', muted: 'var(--color-fd-muted-foreground)', bid: 'var(--color-bid)', ask: 'var(--color-ask)', warn: 'var(--color-warn)' }[c] ?? 'var(--color-fd-foreground)');
const short = (v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : Number(v.toPrecision(3)).toString());

function when(bars: Bar[], i: number, long = false): string {
  const b = bars[i];
  const d = new Date((b.at ?? b.t) * 1000);
  const day = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });
  const daily = bars.length > 1 && !b.at && bars[1].t - bars[0].t >= 86_400;
  return daily ? day : long ? `${day} ${time} UTC` : time === '00:00' ? day : `${day} ${time}`;
}

function niceTicks(lo: number, hi: number, want: number): number[] {
  const raw = (hi - lo) / want;
  if (!(raw > 0)) return [];
  const mag = 10 ** Math.floor(Math.log10(raw));
  const s = [1, 2, 2.5, 5, 10].find((m) => m * mag >= raw)! * mag;
  const out = [];
  for (let v = Math.ceil(lo / s) * s; v <= hi; v += s) out.push(v);
  return out;
}

type Ink = (name: string, a?: number) => string;
function line(g: CanvasRenderingContext2D, p: Plot, from: number, to: number, x: (i: number) => number, y: (v: number) => number, ink: Ink, step: number, base: number) {
  if (p.kind === 'histogram') {
    const w = Math.max(1, Math.floor(step * 0.6));
    for (let i = from; i < to; i++) {
      const v = p.values[i];
      if (v == null) continue;
      g.fillStyle = ink(p.colors?.[i] ?? p.color, 0.75);
      g.fillRect(Math.round(x(i) - w / 2), Math.min(base, y(v)), w, Math.max(1, Math.abs(y(v) - base)));
    }
    return;
  }
  g.lineWidth = p.width === 1 ? 1.4 : p.width === 2 ? 2 : 3;
  g.lineJoin = 'round';
  g.setLineDash(p.dash ? [5, 4] : []);
  // A line may change colour from bar to bar, and stops where it has no value.
  let colour = '';
  let open = false;
  for (let i = Math.max(1, from); i < to; i++) {
    const [a, b] = [p.values[i - 1], p.values[i]];
    if (a == null || b == null) {
      if (open) g.stroke();
      open = false;
      continue;
    }
    const c = ink(p.colors?.[i] ?? p.color);
    if (!open || c !== colour) {
      if (open) g.stroke();
      g.strokeStyle = colour = c;
      g.beginPath();
      g.moveTo(x(i - 1), y(a));
      open = true;
    }
    g.lineTo(x(i), y(b));
  }
  if (open) g.stroke();
  g.setLineDash([]);
  g.lineWidth = 1;
}

function level(g: CanvasRenderingContext2D, v: number, title: string | undefined, color: string, s: Scale, w: number) {
  const y = Math.round(yOf(s, v)) + 0.5;
  g.strokeStyle = color;
  g.setLineDash([4, 4]);
  g.beginPath();
  g.moveTo(0, y);
  g.lineTo(w, y);
  g.stroke();
  g.setLineDash([]);
  if (title) {
    g.fillStyle = color;
    g.fillText(title, w - g.measureText(title).width - 6, y - 7);
  }
}

/** A short text centred on x, left out where it would land on one already written. */
function label(g: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, w: number, taken: [number, number, number][]) {
  const tw = g.measureText(text).width;
  const left = Math.min(w - tw - 4, Math.max(4, x - tw / 2));
  if (taken.some(([a, b, c]) => left < b + 4 && left + tw + 4 > a && Math.abs(y - c) < 11)) return;
  taken.push([left, left + tw, y]);
  g.fillStyle = color;
  g.fillText(text, left, y);
}
