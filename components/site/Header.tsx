'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight, ChevronDown, Search } from 'lucide-react';
import { useSearchContext } from 'fumadocs-ui/contexts/search';
import { Wordmark } from '@/components/brand/Logo';
import { useNetwork } from '@/components/interactive/network';
import { useLatestBlock } from '@/components/interactive/stream';
import { cn } from '@/lib/cn';
import { SECTIONS, sectionOf } from '@/lib/sections';
import { apps, gitConfig } from '@/lib/shared';
import { Collapse } from './controls';
import { Eyebrow, RollingNumber } from './motion';
import { ThemeToggle } from './ThemeToggle';

const APPS = [
  { href: apps.trade, label: 'Trade', text: 'Spot, perps, pools and scripts' },
  { href: apps.explorer, label: 'Explorer', text: 'Blocks, accounts and markets' },
  { href: apps.wallet, label: 'Wallet', text: 'Web, iPhone and extension' },
  { href: apps.website, label: 'qrdx.org', text: 'What QRDX is, and why' },
  { href: `https://github.com/${gitConfig.user}`, label: 'GitHub', text: 'The source of all of it' },
];
const LINK = 'relative z-[1] flex h-9 items-center gap-1 rounded-md px-3 text-sm transition-colors duration-200 focus-visible:-outline-offset-2';

/**
 * The one header of the site: the home page and every docs page. `menu` replaces its own phone menu
 * where the page brings one (the docs' sidebar drawer).
 */
export function SiteHeader({ menu, className, ...rest }: { menu?: ReactNode; className?: string } & React.ComponentProps<'header'>) {
  const path = usePathname() ?? '';
  const here = sectionOf(path);
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const { setOpenSearch } = useSearchContext();
  return (
    <header {...rest} className={cn('frost sticky top-0 z-40 border-b border-foreground/10', className)}>
      <div className="mx-auto flex h-14 w-full items-center gap-1 px-3 sm:px-5">
        <Link href="/" className="press -ml-1 mr-1 flex items-center rounded-md p-1 sm:mr-3" aria-label="QRDX Docs">
          <Wordmark />
        </Link>
        <Tabs here={here?.id} />
        <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
          <Height />
          <button
            type="button"
            onClick={() => setOpenSearch(true)}
            className="press hidden h-8 w-44 items-center gap-2 rounded-full border border-foreground/10 bg-foreground/[0.03] px-3 text-[13px] text-muted-foreground hover:border-foreground/25 hover:text-foreground md:flex xl:w-56"
          >
            <Search className="h-3.5 w-3.5" /> Search
            <kbd className="ml-auto font-mono text-[10px] tracking-wide opacity-70">⌘K</kbd>
          </button>
          <button type="button" onClick={() => setOpenSearch(true)} aria-label="Search" className="press flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/[0.07] hover:text-foreground md:hidden">
            <Search className="h-[18px] w-[18px]" />
          </button>
          <ThemeToggle />
          <Apps />
          {menu ?? (
            <button type="button" onClick={() => setOpen((o) => !o)} aria-label="Menu" aria-expanded={open} className="press relative flex h-9 w-9 items-center justify-center rounded-md hover:bg-foreground/[0.07] lg:hidden">
              <span className={cn('absolute h-[1.5px] w-[18px] bg-foreground transition-transform duration-500 ease-out-expo', open ? 'rotate-45' : '-translate-y-[3.5px]')} />
              <span className={cn('absolute h-[1.5px] w-[18px] bg-foreground transition-transform duration-500 ease-out-expo', open ? '-rotate-45' : 'translate-y-[3.5px]')} />
            </button>
          )}
        </div>
      </div>
      <span aria-hidden className="scroll-progress absolute inset-x-0 -bottom-px h-px bg-foreground/60" />
      {!menu && (
        <div className="absolute inset-x-0 top-full bg-background lg:hidden">
          <Collapse open={open} className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-b px-5 pb-6">
            <MenuList title="Docs" items={SECTIONS.map((s) => ({ href: s.href, label: s.title, text: s.text }))} />
            <MenuList title="QRDX" items={APPS} />
          </Collapse>
        </div>
      )}
    </header>
  );
}

function MenuList({ title, items }: { title: string; items: { href: string; label: string; text: string }[] }) {
  return (
    <div className="pt-5">
      <Eyebrow>{title}</Eyebrow>
      {items.map((i) => (
        <Link key={i.href} href={i.href} className="flex items-baseline justify-between gap-4 border-b py-3 text-[15px]">
          <span className="shrink-0">{i.label}</span>
          <span className="truncate text-xs text-muted-foreground">{i.text}</span>
        </Link>
      ))}
    </div>
  );
}

/** The sections. A soft plate slides under the pointer, and an ink line under the bar marks where you are. */
function Tabs({ here }: { here?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState<{ x: number; w: number } | null>(null);
  const [line, setLine] = useState<{ x: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const place = () => {
      const el = box.current?.querySelector<HTMLElement>('[data-here]');
      setLine(el?.offsetWidth ? { x: el.offsetLeft, w: el.offsetWidth } : null);
    };
    place();
    const ro = new ResizeObserver(place);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [here]);
  return (
    <nav
      ref={box}
      aria-label="Sections"
      onPointerOver={(e) => {
        const el = (e.target as HTMLElement).closest<HTMLElement>('a');
        if (el) setOver({ x: el.offsetLeft, w: el.offsetWidth });
      }}
      onPointerLeave={() => setOver(null)}
      className="relative hidden h-full items-center lg:flex"
    >
      <span
        aria-hidden
        className={cn('absolute left-0 h-8 rounded-md bg-foreground/[0.06] transition-[transform,width,opacity] duration-500 ease-out-expo', over ? 'opacity-100' : 'opacity-0')}
        style={over ? { width: over.w, transform: `translateX(${over.x}px)` } : undefined}
      />
      {SECTIONS.map((s) => (
        <Link key={s.id} href={s.href} title={s.text} data-here={s.id === here ? '' : undefined} aria-current={s.id === here ? 'true' : undefined} className={cn(LINK, 'xl:px-3.5', s.id === here ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}>
          {s.label}
        </Link>
      ))}
      <span
        aria-hidden
        className={cn('absolute -bottom-px left-0 h-[1.5px] bg-foreground transition-[transform,width,opacity] duration-700 ease-out-expo', line ? 'opacity-100' : 'opacity-0')}
        style={line ? { width: Math.max(0, line.w - 24), transform: `translateX(${line.x + 12}px)` } : undefined}
      />
    </nav>
  );
}

/** The chosen network's height, following its block stream. */
function Height() {
  const { network } = useNetwork();
  const b = useLatestBlock(network);
  if (!b) return null;
  return (
    <a
      href={`${network.explorer}/blocks`}
      target="_blank"
      rel="noopener noreferrer"
      title={`${network.label}: newest block`}
      className="hidden items-center gap-2 rounded-md px-2 py-1 font-mono text-[11px] text-muted-foreground transition-colors hover:text-foreground xl:inline-flex"
    >
      <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-bid text-bid" />
      <RollingNumber instant value={`#${b.height.toLocaleString('en-US')}`} />
    </a>
  );
}

function Apps() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // The mouse opens it at once and may cut a corner on its way to the panel.
  const hover = (to: boolean) => (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    clearTimeout(timer.current);
    if (to) setOpen(true);
    else timer.current = setTimeout(() => setOpen(false), 140);
  };
  return (
    <div
      ref={box}
      onPointerEnter={hover(true)}
      onPointerLeave={hover(false)}
      onBlur={(e) => !box.current?.contains(e.relatedTarget) && setOpen(false)}
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
      className="relative hidden sm:block"
    >
      <button
        type="button"
        aria-expanded={open}
        onPointerDown={(e) => e.pointerType !== 'mouse' && setOpen((o) => !o)}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setOpen((o) => !o))}
        className="press ml-1 flex h-8 items-center gap-1.5 rounded-full bg-primary pl-3.5 pr-2.5 text-[13px] font-medium text-primary-foreground"
      >
        Open app <ChevronDown className={cn('h-3.5 w-3.5 transition-transform duration-500 ease-out-expo', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 pt-2">
          <div className="menu pop pop-up w-72 p-1.5">
            {APPS.map((a) => (
              <a key={a.href} href={a.href} target="_blank" rel="noopener noreferrer" className="group/i block rounded-lg px-3 py-2.5 transition-colors hover:bg-foreground/[0.06] focus-visible:-outline-offset-2">
                <span className="flex items-center justify-between text-sm font-medium">
                  {a.label}
                  <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground transition-transform duration-300 ease-out-expo group-hover/i:-translate-y-0.5 group-hover/i:translate-x-0.5" />
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{a.text}</span>
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
