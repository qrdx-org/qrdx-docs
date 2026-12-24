'use client';

import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/cn';

/** A small mono label over a title or a figure. */
export function Eyebrow({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <p className={cn('font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground', className)} style={style}>
      {children}
    </p>
  );
}

/**
 * A headline that arrives word by word, each lifting out of a blur (`.rise-word` in global.css).
 * Parts marked `serif` are set in the italic serif: one or two words of a headline, never all of it.
 */
export function RiseText({ parts, className }: { parts: { text: string; serif?: boolean }[]; className?: string }) {
  let i = 0;
  return (
    <span className={className}>
      {parts.map((p, pi) => (
        <span key={pi}>
          {p.text
            .split(' ')
            .filter(Boolean)
            .map((w, wi, all) => (
              <span key={wi}>
                <span className={cn('rise-word', p.serif && 'serif pr-[0.06em]')} style={{ '--i': i++ } as CSSProperties}>
                  {w}
                </span>
                {wi < all.length - 1 && ' '}
              </span>
            ))}
          {pi < parts.length - 1 && ' '}
        </span>
      ))}
    </span>
  );
}

const DIGITS = '0123456789';

/**
 * A live figure whose digits roll to their new value like a mechanical counter. `instant` switches
 * the last digit at once, for a figure that ticks faster than a roll lasts (the block height).
 */
export function RollingNumber({ value, instant, className }: { value: string; instant?: boolean; className?: string }) {
  return (
    <span className={cn('num inline-block whitespace-nowrap', className)} aria-label={value} role="text">
      {Array.from(value).map((ch, i) => {
        const d = DIGITS.indexOf(ch);
        // Keyed from the right, so a new leading digit does not reset every column after it.
        const key = value.length - i;
        if (d < 0)
          return (
            <span key={`s${key}`} aria-hidden>
              {ch}
            </span>
          );
        return (
          <span key={`d${key}`} aria-hidden className="relative inline-block overflow-hidden align-bottom">
            <span className="invisible">0</span>
            <span
              className="absolute inset-x-0 top-0 flex flex-col transition-transform duration-500 ease-out-expo motion-reduce:transition-none"
              style={{ transform: `translateY(${-d * 10}%)`, ...(instant && key === 1 ? { transitionDuration: '0ms' } : {}) }}
            >
              {DIGITS.split('').map((n) => (
                <span key={n} className="text-center">
                  {n}
                </span>
              ))}
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** Pointer handler for `.spot` surfaces: moves their light to the pointer. */
export function spotlight(e: PointerEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
}

/** A section's mono label with a rule drawn across as it scrolls in. */
export function Index({ label, right, className }: { label: ReactNode; right?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-6 flex items-center gap-4 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground', className)}>
      <span>{label}</span>
      <span className="rule-draw h-px flex-1 bg-foreground/15" />
      {right}
    </div>
  );
}

/** The page's own way on: a pill whose arrow leans forward. */
export function Pill({ href, onClick, children, variant = 'primary', arrow = false, icon, small, className }: { href?: string; onClick?: () => void; children: ReactNode; variant?: 'primary' | 'outline'; arrow?: boolean; icon?: ReactNode; small?: boolean; className?: string }) {
  const cls = cn(
    'press group inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium',
    small ? 'h-8 px-3.5 text-[12.5px] [&_svg]:h-3.5 [&_svg]:w-3.5' : 'h-10 px-5 text-sm [&_svg]:h-4 [&_svg]:w-4',
    variant === 'primary' ? 'bg-primary text-primary-foreground hover:shadow-[0_0_0_4px_color-mix(in_oklab,var(--color-signal)_16%,transparent)]' : 'border border-foreground/15 hover:border-foreground/40',
    className
  );
  const body = (
    <>
      {icon}
      {children}
      {arrow && <ArrowRight className="transition-transform duration-500 ease-out-expo group-hover:translate-x-0.5" />}
    </>
  );
  if (!href)
    return (
      <button type="button" onClick={onClick} className={cls}>
        {body}
      </button>
    );
  return href.startsWith('http') ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
      {body}
    </a>
  ) : (
    <Link href={href} className={cls}>
      {body}
    </Link>
  );
}
