'use client';

import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { ArrowRight, ArrowUpRight, CircleCheck, CircleX, Info, Lightbulb, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/cn';
import { spotlight } from './motion';

const KINDS = {
  info: { icon: Info, tone: 'text-foreground' },
  tip: { icon: Lightbulb, tone: 'text-foreground' },
  idea: { icon: Lightbulb, tone: 'text-foreground' },
  success: { icon: CircleCheck, tone: 'text-bid' },
  warn: { icon: TriangleAlert, tone: 'text-warn' },
  warning: { icon: TriangleAlert, tone: 'text-warn' },
  error: { icon: CircleX, tone: 'text-ask' },
} as const;

/** A point worth stopping for. Colour only where it warns. */
export function Callout({ type = 'info', title, children }: { type?: keyof typeof KINDS; title?: ReactNode; children?: ReactNode }) {
  const k = KINDS[type] ?? KINDS.info;
  return (
    <aside className="my-6 flex gap-3.5 rounded-xl border bg-foreground/[0.025] px-4 py-3.5 text-[14px] leading-relaxed">
      <k.icon className={cn('mt-[3px] h-4 w-4 shrink-0', k.tone)} />
      <div className="min-w-0 flex-1">
        {title && <p className="my-0! font-medium tracking-[-0.01em]">{title}</p>}
        <div className="prose-no-margin text-muted-foreground [&_strong]:text-foreground">{children}</div>
      </div>
    </aside>
  );
}

export function Cards({ children }: { children: ReactNode }) {
  return <div className="not-prose my-6 grid gap-3 sm:grid-cols-2">{children}</div>;
}

export function Card({ title, description, href, icon, children }: { title: ReactNode; description?: ReactNode; href?: string; icon?: ReactNode; children?: ReactNode }) {
  const external = !!href?.startsWith('http');
  const Arrow = external ? ArrowUpRight : ArrowRight;
  const cls = 'spot group block rounded-xl border bg-card p-4 no-underline transition-[border-color,transform] duration-300 ease-out-expo sm:p-5';
  const body = (
    <>
      <span className="flex items-center gap-2.5 text-[15px] font-medium tracking-[-0.015em] [&_svg]:h-4 [&_svg]:w-4">
        {icon}
        {title}
        {href && <Arrow className="ml-auto shrink-0 text-muted-foreground transition-transform duration-500 ease-out-expo group-hover:translate-x-0.5 group-hover:text-foreground" />}
      </span>
      {description && <span className="mt-1.5 block text-[13px] leading-relaxed text-muted-foreground">{description}</span>}
      {children && <span className="mt-1.5 block text-[13px] leading-relaxed text-muted-foreground">{children}</span>}
    </>
  );
  if (!href)
    return (
      <div onPointerMove={spotlight} className={cls}>
        {body}
      </div>
    );
  return (
    <Link href={href} data-card="" onPointerMove={spotlight} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className={cn(cls, 'press hover:border-foreground/30')}>
      {body}
    </Link>
  );
}
