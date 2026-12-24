'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { Bar, Plot, Shape } from '@/lib/chart/indicators';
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
/** How tall the panes a script draws in will be, before it has run: the page then does not move under the reader. */
export const panesHeight = (source: string) => PANE * new Set([...source.matchAll(/\bpane: "(?!price")([^"]+)"/g)].map((m) => m[1])).size;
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

/** `mix:bid:ask:0.4`: four tenths of the way from one colour to the other. */
const MIX = /^mix:([^:]+):([^:]+):([\d.]+)$/;
/** A script's colour as "r, g, b": a name of the theme's, a hex code, or a blend of two. */
function rgb(name: string, inks: Inks): string {
  const known = inks[name as keyof Inks];
  if (known) return known;
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(name);
  if (hex) return hex.slice(1).map((h) => parseInt(h, 16)).join(', ');
  const mix = MIX.exec(name);
  if (!mix) return inks.fg;
  const [a, b] = [mix[1], mix[2]].map((c) => rgb(c, inks).split(',').map(Number));
  return a.map((v, k) => Math.round(v + (b[k] - v) * Number(mix[3]))).join(', ');
}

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
  const plots = useMemo(() => result?.plots ?? [], [result]);
  const panes = useMemo(() => [...new Set([...plots, ...(result?.levels ?? []), ...(result?.bands ?? []), ...(result?.shapes ?? []), ...(result?.shades ?? [])].map((p) => p.pane))].filter((p): p is string => !!p && p !== 'price'), [plots, result]);
  // Boxes and labels may stand a little past the newest bar.
  const past = Math.min(20, Math.max(0, ...(result?.shapes ?? []).map((x) => x.to.bar + 2 - n)));
  const [view, setView] = useState<{ from: number; to: number }>({ from: Math.max(0, n - show), to: n + past });
  const first = bars[0]?.t;
  useEffect(() => setView({ from: Math.max(0, n - show), to: n + past }), [n, first, show, past]);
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

  const index = useMemo(() => new Map(bars.map((b, i) => [b.t, i])), [bars]);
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
    for (let i = Math.max(0, Math.floor(view.from)); i < Math.min(n, view.to); i++) {
      for (const p of plots) if (p.pane === 'price') near(p.values[i]);
      for (const b of result?.bands ?? []) if (b.pane === 'price') (near(b.a[i]), near(b.b[i]));
    }
    levels.forEach((l) => near(l.price));
    if (!Number.isFinite(lo)) [lo, hi] = [0, 1];
    const h = height - FOOT - 30;
    const span = hi - lo || Math.abs(hi) * 0.01 || 1;
    // An arrow and its word, under or over a bar, stay inside the chart: room for them only where they are.
    let [below, above] = [0.08 * span, 0.08 * span];
    const word = (26 / Math.max(60, h * 0.72)) * span;
    const marked = (i: number | undefined, over: boolean) => {
      if (i === undefined || i < view.from || i >= view.to) return;
      if (over) above = Math.max(above, word - (hi - bars[i].h));
      else below = Math.max(below, word - (bars[i].l - lo));
    };
    for (const m of result?.marks ?? []) marked(index.get(m.t), m.above);
    if (trades) for (const s of result?.signals ?? []) marked(s.bar, s.side !== 'buy');
    return { lo: lo - below, hi: hi + above, top: 30, h };
    // Levels do not rescale while one is being moved.
  }, [bars, n, view, plots, result, height, trades, index, hold ? null : levels.map((l) => l.price).join()]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!c || !g || !inks || width < 20 || !n) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(width * dpr);
    c.height = Math.round(total * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, width, total);
    const ink = (name: string, a = 1) => `rgba(${rgb(name, inks)}, ${a})`;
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
    const main = { x, y: (v: number) => yOf(scale, v), ink, step, from, to, w: plotW };
    under(g, result, 'price', main, 0, height - FOOT);

    // Time spent in a trade, from its entry to its exit.
    const list = trades ? (result?.report?.list ?? []) : [];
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
      g.fillStyle = ink(result?.paint?.[i] ?? (up ? 'bid' : 'ask'), picked !== undefined && picked !== i && until === undefined ? 0.62 : 0.95);
      const [yh, yl, yo, yc] = [b.h, b.l, b.o, b.c].map((v) => yOf(scale, v));
      g.fillRect(cx, yh, 1, Math.max(1, yl - yh));
      if (w > 1) g.fillRect(cx - Math.floor(w / 2), Math.min(yo, yc), w, Math.max(1, Math.abs(yc - yo)));
    }

    for (const p of plots) if (p.pane === 'price') line(g, p, from, to, x, (v) => yOf(scale, v), ink, step, yOf(scale, scale.lo));
    for (const l of result?.levels ?? []) if (l.pane === 'price') level(g, l.value, l.title, ink(l.color, 0.8), scale, plotW);
    over(g, result, 'price', main);

    const taken: [number, number, number][] = [];
    // Marks, then signals: an arrow under the bar for a buy, over it for a sell.
    for (const m of result?.marks ?? []) {
      const i = index.get(m.t);
      if (i === undefined || i < from || i >= to) continue;
      const y = m.above ? yOf(scale, bars[i].h) - 10 : yOf(scale, bars[i].l) + 10;
      g.fillStyle = ink(m.color);
      mark(g, m.shape, x(i), y);
      if (m.text && step > 5) label(g, m.text, x(i), m.above ? y - 10 : y + 10, ink('muted'), plotW, taken);
    }
    // An order that waits is not a trade yet: a dot where it was given, an arrow where it filled.
    const filled = new Set((result?.signals ?? []).filter((s) => !s.waits && s.side !== 'close').map((s) => bars[s.bar + 1]?.t));
    for (const t of list) {
      const i = index.get(t.entryT);
      if (i === undefined || i < from || i >= to || filled.has(t.entryT)) continue;
      filled.add(t.entryT);
      const long = t.side === 'long';
      g.fillStyle = ink(long ? 'bid' : 'ask');
      mark(g, long ? 'up' : 'down', x(i), long ? yOf(scale, bars[i].l) + 10 : yOf(scale, bars[i].h) - 10);
    }
    for (const s of trades ? (result?.signals ?? []) : []) {
      if (s.bar < from || s.bar >= to) continue;
      if (s.waits) {
        const low = s.side === 'buy' || (s.side === 'close' && s.closes === 'short');
        const y = low ? yOf(scale, bars[s.bar].l) + 8 : yOf(scale, bars[s.bar].h) - 8;
        g.fillStyle = ink(s.side === 'close' ? 'fg' : low ? 'bid' : 'ask', 0.8);
        g.beginPath();
        g.arc(x(s.bar), y, 1.6, 0, Math.PI * 2);
        g.fill();
        continue;
      }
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
      for (const b of result?.bands ?? [])
        if (b.pane === name)
          for (let i = from; i < Math.min(n, view.to); i++)
            for (const v of [b.a[i], b.b[i]]) if (v != null) [lo, hi] = [Math.min(lo, v), Math.max(hi, v)];
      for (const p of mine)
        for (let i = from; i < Math.min(n, view.to); i++) {
          const v = p.values[i];
          if (v === null || v === undefined) continue;
          [lo, hi] = [Math.min(lo, v), Math.max(hi, v)];
          if (p.kind === 'histogram' || p.kind === 'area') [lo, hi] = [Math.min(lo, 0), Math.max(hi, 0)];
        }
      marks.forEach((l) => ([lo, hi] = [Math.min(lo, l.value), Math.max(hi, l.value)]));
      g.strokeStyle = ink('fg', 0.1);
      g.beginPath();
      g.moveTo(0, top + 0.5);
      g.lineTo(width, top + 0.5);
      g.stroke();
      const s: Scale = !Number.isFinite(lo) ? { lo: 0, hi: 1, top: top + 12, h: PANE - 20 } : { lo, hi: hi === lo ? lo + 1 : hi, top: top + 12, h: PANE - 20 };
      const own = { ...main, y: (v: number) => yOf(s, v) };
      g.save();
      g.beginPath();
      g.rect(0, top + 1, plotW, PANE - 1);
      g.clip();
      under(g, result, name, own, top + 1, PANE - 1);
      g.fillStyle = ink('muted');
      g.fillText(name, 10, top + 12);
      for (const l of marks) level(g, l.value, undefined, ink(l.color, 0.5), s, plotW);
      for (const p of mine) line(g, p, from, to, x, (v) => yOf(s, v), ink, step, yOf(s, Math.max(s.lo, Math.min(s.hi, 0))));
      over(g, result, name, own);
      g.restore();
      if (!Number.isFinite(lo)) return;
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
  }, [bars, n, width, total, height, inks, view, scale, plots, panes, result, levels, at, hold, picked, until, end, grown, trades, plotW, step, x, index]);

  // ── the pointer ──
  const zoom = useCallback(
    (by: number, about = 0.85) =>
      setView((v) => {
        const now = v.to - v.from;
        const next = Math.min(n + 4 + past, Math.max(12, now * by));
        const pin = v.from + now * about;
        const from = Math.max(Math.min(0, n - next), Math.min(n + 4 + past - next, pin - next * about));
        return { from, to: from + next };
      }),
    [n, past]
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
          if (d && (d.moved || Math.abs(px - d.x) > 5) && span < n + 4 + past) {
            if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId);
            d.moved = true;
            const from = Math.max(Math.min(0, n - span), Math.min(n + 4 + past - span, d.from - (px - d.x) / step));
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
              <i className="mr-1 inline-block h-[2px] w-2.5 align-middle" style={{ background: css(p.colors?.[seen] ?? p.color) }} />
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

/** The same colours for the page's own elements. */
export function css(c: string): string {
  const mix = MIX.exec(c);
  if (mix) return `color-mix(in srgb, ${css(mix[2])} ${Number(mix[3]) * 100}%, ${css(mix[1])})`;
  return c.startsWith('#') ? c : (NAMED[c] ?? NAMED.fg);
}
const NAMED: Record<string, string> = { fg: 'var(--color-fd-foreground)', muted: 'var(--color-fd-muted-foreground)', bid: 'var(--color-bid)', ask: 'var(--color-ask)', warn: 'var(--color-warn)' };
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
  if (p.kind === 'dots') {
    for (let i = from; i < to; i++) {
      const v = p.values[i];
      if (v == null) continue;
      g.fillStyle = ink(p.colors?.[i] ?? p.color);
      g.beginPath();
      g.arc(x(i), y(v), (p.width ?? 1) * 0.6 + 0.7, 0, Math.PI * 2);
      g.fill();
    }
    return;
  }
  const steps = p.kind === 'step';
  if (p.kind === 'area') {
    // Filled a run at a time: a gap in the line is a gap in the area.
    for (let i = from; i < to; i++) {
      if (p.values[i] == null) continue;
      let k = i;
      const c = p.colors?.[i] ?? p.color;
      while (k + 1 < to && p.values[k + 1] != null && (p.colors?.[k + 1] ?? p.color) === c) k++;
      // On to the next colour's first bar, so that no seam shows.
      const last = k + 1 < to && p.values[k + 1] != null ? k + 1 : k;
      g.fillStyle = ink(c, 0.14);
      g.beginPath();
      g.moveTo(x(i), base);
      for (let j = i; j <= last; j++) g.lineTo(x(j), y(p.values[j]!));
      g.lineTo(x(last), base);
      g.fill();
      i = k;
    }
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
    if (steps) g.lineTo(x(i), y(a));
    g.lineTo(x(i), y(b));
  }
  if (open) g.stroke();
  g.setLineDash([]);
  g.lineWidth = 1;
}

interface Place {
  x: (i: number) => number;
  y: (v: number) => number;
  ink: Ink;
  step: number;
  from: number;
  to: number;
  w: number;
}
/** What a script lays under the candles: backgrounds, the space between lines, and boxes. */
function under(g: CanvasRenderingContext2D, r: RunResult | null | undefined, pane: string, { x, y, ink, step, from, to, w }: Place, top: number, h: number) {
  for (const s of r?.shades ?? []) {
    if (s.pane !== null && s.pane !== pane) continue;
    // Bars of one colour in a row are one rectangle: no seams between them.
    for (let i = from; i < to; i++) {
      const c = s.colors[i];
      if (!c) continue;
      let k = i;
      while (k + 1 < to && s.colors[k + 1] === c) k++;
      g.fillStyle = ink(c, s.opacity);
      const [a, b] = [Math.round(x(i) - step / 2), Math.round(x(k) + step / 2)];
      g.fillRect(a, top, b - a, h);
      i = k;
    }
  }
  for (const f of r?.bands ?? []) {
    if (f.pane !== pane) continue;
    for (let i = Math.max(0, from - 1); i < to - 1; i++) {
      const c = f.colors[i + 1];
      if (!c || f.a[i] == null || f.b[i] == null) continue;
      let k = i;
      while (k + 1 < to && f.colors[k + 1] === c && f.a[k + 1] != null && f.b[k + 1] != null) k++;
      if (k === i) continue;
      g.fillStyle = ink(c, f.opacity);
      g.beginPath();
      for (let j = i; j <= k; j++) g.lineTo(x(j), y(f.a[j]!));
      for (let j = k; j >= i; j--) g.lineTo(x(j), y(f.b[j]!));
      g.fill();
      i = k - 1;
    }
  }
  for (const s of r?.shapes ?? []) {
    if (s.kind !== 'box' || s.pane !== pane) continue;
    const [x1, x2, y1, y2] = [x(s.from.bar) - step / 2, s.extend ? w + 2 : x(s.to.bar) + step / 2, y(s.from.v), y(s.to.v)];
    if (x2 < 0 || x1 > w) continue;
    const [a, b] = [Math.min(y1, y2), Math.abs(y2 - y1)];
    g.fillStyle = ink(s.color, s.opacity);
    g.fillRect(x1, a, x2 - x1, Math.max(1, b));
    // Thin rows, as of a volume profile, are clearer without an edge.
    if (b < 14 && !s.text) continue;
    g.strokeStyle = ink(s.color, Math.min(1, s.opacity * 3));
    g.lineWidth = 1;
    g.strokeRect(x1 + 0.5, a + 0.5, x2 - x1 - 1, Math.max(0, b - 1));
  }
}
/** And over them: lines and texts. */
function over(g: CanvasRenderingContext2D, r: RunResult | null | undefined, pane: string, { x, y, ink, step, w }: Place) {
  const words = (s: Shape, tx: number, ty: number, align: CanvasTextAlign, back = true) => {
    g.textAlign = align;
    if (back) {
      const tw = g.measureText(s.text).width + 8;
      g.fillStyle = ink('card', 0.86);
      g.beginPath();
      g.roundRect(align === 'center' ? tx - tw / 2 : tx - tw + 4, ty - 8, tw, 16, 4);
      g.fill();
    }
    g.fillStyle = ink(s.color);
    g.fillText(s.text, tx, ty + 0.5);
    g.textAlign = 'left';
  };
  for (const s of r?.shapes ?? []) {
    if (s.pane !== pane) continue;
    let [x1, y1, x2, y2] = [x(s.from.bar), y(s.from.v), x(s.to.bar), y(s.to.v)];
    if (s.kind === 'line') {
      if (s.extend && x2 !== x1) [x2, y2] = [w + 2, y1 + ((y2 - y1) * (w + 2 - x1)) / (x2 - x1)];
      if (Math.max(x1, x2) < 0 || Math.min(x1, x2) > w) continue;
      g.strokeStyle = ink(s.color, s.opacity);
      g.lineWidth = s.width;
      g.setLineDash(s.dash ? [4, 4] : []);
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
      g.setLineDash([]);
      g.lineWidth = 1;
      if (s.text) words(s, Math.min(x2, w - 6), y2 - 9, 'right');
    } else if (s.kind === 'box') {
      const [a, b] = [Math.min(y1, y2), Math.max(y1, y2)];
      // Inside a thin box; over a tall one, clear of the candles in it.
      if (s.text && x1 < w && (s.extend || x2 + step / 2 > 0)) words(s, Math.max(x1 - step / 2, 0) + (b - a < 20 ? 5 : 1), b - a < 20 ? (a + b) / 2 : a - 8, 'left', false);
    } else if (x1 > -80 && x1 < w + 80) words(s, x1, y1 + (s.above ? -13 : 13), 'center');
  }
}

/** A mark's shape, centred on a point. */
function mark(g: CanvasRenderingContext2D, shape: 'dot' | 'up' | 'down' | 'square', x: number, y: number) {
  g.beginPath();
  if (shape === 'square') g.rect(x - 3, y - 3, 6, 6);
  else if (shape === 'dot') g.arc(x, y, 2.8, 0, Math.PI * 2);
  else {
    const d = shape === 'up' ? 1 : -1;
    g.moveTo(x, y - 4 * d);
    g.lineTo(x - 4.5, y + 3 * d);
    g.lineTo(x + 4.5, y + 3 * d);
  }
  g.fill();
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
