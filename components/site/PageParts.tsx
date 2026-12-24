'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { CSSProperties, ReactNode } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { sectionOf } from '@/lib/sections';
import { spotlight } from './motion';

const delay = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

/** The top of a docs page: where it is, its title, what it covers, and the thing itself one click away. */
export function PageHead({ title, description, minutes, open, children }: { title: string; description?: string; minutes: number; open?: { label: string; href: string }; children: ReactNode }) {
  const section = sectionOf(usePathname() ?? '');
  return (
    <header className="mb-4">
      <p className="rise-in flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
        <span className="h-px w-6 shrink-0 bg-foreground" />
        {section && (
          <Link href={section.href} className="transition-colors hover:text-foreground">
            {section.title}
          </Link>
        )}
      </p>
      <h1 className="rise-in mt-5 text-balance text-[2.1rem] font-medium leading-[1.06] tracking-[-0.045em] sm:text-[2.9rem]" style={delay(40)}>
        {title}
      </h1>
      {description && (
        <p className="rise-in mt-4 max-w-2xl text-pretty text-[16.5px] leading-relaxed text-muted-foreground" style={delay(110)}>
          {description}
        </p>
      )}
      <div className="rise-in mt-6 flex flex-wrap items-center gap-2 border-b pb-6 text-xs text-muted-foreground" style={delay(180)}>
        {open && (
          <a href={open.href} target="_blank" rel="noopener noreferrer" className="press group mr-1 inline-flex h-8 items-center gap-1.5 rounded-full bg-primary px-3.5 text-[12.5px] font-medium text-primary-foreground">
            {open.label} <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-500 ease-out-expo group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </a>
        )}
        <span className="page-actions flex items-center gap-2">{children}</span>
        <span className="ml-auto font-mono text-[11px]">{minutes} min read</span>
      </div>
    </header>
  );
}

interface Neighbour {
  url: string;
  name: string;
  description?: string;
}

/** The pages either side of this one, in the sidebar's order. */
export function PageNav({ previous, next }: { previous?: Neighbour; next?: Neighbour }) {
  if (!previous && !next) return null;
  return (
    <nav aria-label="More pages" className="mt-16 grid gap-3 border-t pt-8 sm:grid-cols-2">
      {previous && <Card item={previous} />}
      {next && <Card item={next} forward />}
    </nav>
  );
}

function Card({ item, forward }: { item: Neighbour; forward?: boolean }) {
  const Arrow = forward ? ArrowRight : ArrowLeft;
  return (
    <Link href={item.url} onPointerMove={spotlight} className={cn('spot press group rounded-xl border bg-card p-5 hover:border-foreground/30', forward && 'text-right sm:col-start-2')}>
      <span className={cn('flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground', forward && 'justify-end')}>
        {forward && 'Next'}
        <Arrow className={cn('h-3.5 w-3.5 transition-transform duration-500 ease-out-expo', forward ? 'group-hover:translate-x-1' : 'group-hover:-translate-x-1')} />
        {!forward && 'Before'}
      </span>
      <span className="mt-3 block text-[17px] font-medium tracking-[-0.02em]">{item.name}</span>
      {item.description && <span className="mt-1 line-clamp-2 block text-[13px] leading-relaxed text-muted-foreground">{item.description}</span>}
    </Link>
  );
}
