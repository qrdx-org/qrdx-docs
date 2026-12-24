'use client';

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import RubberSegment from '@/components/reactbits/RubberSegment';
import SquishSwitch from '@/components/reactbits/SquishSwitch';
import { cn } from '@/lib/cn';

const ink = (pct: number) => `color-mix(in oklab, var(--color-fd-foreground) ${pct}%, transparent)`;

/** One of a few choices: a RubberSegment (React Bits) whose thumb stretches to the next choice and can be dragged across. */
export function Segment<T extends string>({ value, options, onChange, label, size = 'sm', fill, className }: { value: T; options: readonly { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string; size?: 'xs' | 'sm' | 'md'; fill?: boolean; className?: string }) {
  return (
    <RubberSegment
      items={options.map((o) => ({ ...o }))}
      value={value}
      onChange={(v: string) => onChange(v as T)}
      aria-label={label}
      size={size === 'xs' ? 'sm' : size}
      radius={size === 'md' ? 10 : 8}
      inset={size === 'xs' ? 2 : 3}
      trackColor={ink(6)}
      thumbColor="var(--color-fd-foreground)"
      textColor="var(--color-fd-foreground)"
      activeTextColor="var(--color-fd-background)"
      className={cn(size === 'xs' && 'seg-xs', fill && 'seg-fill', className)}
    />
  );
}

/** An on/off setting: a SquishSwitch (React Bits). */
export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <SquishSwitch
      checked={checked}
      onChange={onChange}
      ariaLabel={label}
      width={32}
      height={18}
      radius={9}
      trackColor={ink(16)}
      trackOnColor="var(--color-fd-foreground)"
      thumbColor="var(--color-fd-background)"
      thumbOnColor="var(--color-fd-background)"
      className="shrink-0"
    />
  );
}

/** A range: a hairline with a round handle, filled up to where it stands. */
export function Slider({ value, min, max, step = 1, onChange, label, className }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void; label: string; className?: string }) {
  const at = max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0;
  return (
    <div className={cn('group relative flex h-5 items-center', className)}>
      <span aria-hidden className="absolute inset-x-0 h-[3px] rounded-full bg-foreground/12" />
      <span aria-hidden className="absolute left-0 h-[3px] rounded-full bg-foreground" style={{ width: `calc(${at * 100}% + ${7 - at * 14}px)` }} />
      <span
        aria-hidden
        className="pointer-events-none absolute h-3.5 w-3.5 rounded-full border-[1.5px] border-foreground bg-background transition-[box-shadow,transform] duration-300 group-focus-within:shadow-[0_0_0_5px_color-mix(in_oklab,var(--color-fd-foreground)_12%,transparent)] group-hover:scale-110"
        style={{ left: `calc(${at * 100}% - ${at * 14}px)` }}
      />
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="absolute inset-0 w-full cursor-pointer opacity-0" />
    </div>
  );
}

/** Tabs under a rule: an ink line slides from tab to tab. The strip scrolls sideways when it does not fit. */
export function LineTabs<T extends string>({ tabs, value, onChange, label, className, tabClassName }: { tabs: readonly { id: T; label: ReactNode; count?: number }[]; value: T; onChange: (id: T) => void; label?: string; className?: string; tabClassName?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const [line, setLine] = useState<{ x: number; w: number } | null>(null);
  const key = tabs.map((t) => `${t.id}${t.count ?? ''}`).join();
  useLayoutEffect(() => {
    const place = () => {
      const el = refs.current.get(value);
      if (el?.offsetWidth) setLine({ x: el.offsetLeft, w: el.offsetWidth });
    };
    place();
    const ro = new ResizeObserver(place);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [value, key]);
  useEffect(() => {
    const el = refs.current.get(value);
    const b = box.current;
    if (el && b && (el.offsetLeft < b.scrollLeft || el.offsetLeft + el.offsetWidth > b.scrollLeft + b.clientWidth)) b.scrollTo({ left: el.offsetLeft - 24, behavior: 'smooth' });
  }, [value, key]);
  const move = (e: React.KeyboardEvent) => {
    const i = tabs.findIndex((t) => t.id === value);
    const to = tabs[e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -1];
    if (!to) return;
    e.preventDefault();
    onChange(to.id);
    refs.current.get(to.id)?.focus();
  };
  return (
    <div ref={box} role="tablist" aria-label={label} onKeyDown={move} className={cn('no-bar relative flex items-stretch overflow-x-auto', className)}>
      {tabs.map((t) => (
        <button
          key={t.id}
          ref={(el) => void (el ? refs.current.set(t.id, el) : refs.current.delete(t.id))}
          type="button"
          role="tab"
          aria-selected={t.id === value}
          tabIndex={t.id === value ? 0 : -1}
          onClick={() => onChange(t.id)}
          className={cn('relative flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3 text-[13px] font-medium transition-colors duration-200 focus-visible:-outline-offset-2', t.id === value ? 'text-foreground' : 'text-muted-foreground hover:text-foreground', tabClassName)}
        >
          {t.label}
          {!!t.count && <span className="num rounded-full bg-foreground/10 px-1.5 text-[10px] leading-4">{t.count}</span>}
        </button>
      ))}
      {line && (
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-0 left-0 h-[1.5px] bg-foreground transition-[transform,width] duration-500 ease-out-expo"
          style={{ width: Math.max(0, line.w - 24), transform: `translateX(${line.x + 12}px)` }}
        />
      )}
    </div>
  );
}

/** Opens to its content's height and closes again. */
export function Collapse({ open, children, className }: { open: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={cn('grid transition-[grid-template-rows,opacity] duration-500 ease-out-expo', open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0')} inert={!open}>
      <div className="min-h-0 overflow-hidden">
        <div className={className}>{children}</div>
      </div>
    </div>
  );
}

export function Shimmer({ className }: { className?: string }) {
  return <div aria-hidden className={cn('sheen rounded-md', className)} />;
}
