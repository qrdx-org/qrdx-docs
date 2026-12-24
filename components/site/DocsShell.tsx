'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import type * as PageTree from 'fumadocs-core/page-tree';
import { DocsLayout, useNotebookLayout } from 'fumadocs-ui/layouts/notebook';
import { cn } from '@/lib/cn';
import { SECTIONS, sectionOf } from '@/lib/sections';
import { SiteHeader } from './Header';
import { Eyebrow } from './motion';

/**
 * The frame of every docs page: the site's header over a sidebar that holds only the section being
 * read, the page, and its contents. On a phone the sidebar is a drawer, with the sections on top.
 */
export function DocsShell({ tree, children }: { tree: PageTree.Root; children: ReactNode }) {
  return (
    <DocsLayout
      tree={tree}
      tabs={false}
      nav={{ mode: 'top' }}
      slots={{ header: ShellHeader, themeSwitch: false, searchTrigger: false }}
      sidebar={{ collapsible: false, banner: <SectionList />, components: { Item, Separator } }}
    >
      {children}
    </DocsLayout>
  );
}

function ShellHeader() {
  const { slots } = useNotebookLayout();
  const { open } = slots.sidebar.useSidebar();
  return (
    <div className="h-14 [grid-area:header]">
      <SiteHeader
        id="nd-subnav"
        className="fixed inset-x-0 top-0"
        menu={
          <slots.sidebar.trigger aria-label="Menu" aria-expanded={open} className="press relative flex h-9 w-9 items-center justify-center rounded-md hover:bg-foreground/[0.07] md:hidden">
            <span className="absolute h-[1.5px] w-[18px] -translate-y-[3.5px] bg-foreground" />
            <span className="absolute h-[1.5px] w-[18px] translate-y-[3.5px] bg-foreground" />
          </slots.sidebar.trigger>
        }
      />
    </div>
  );
}

/** Where the header has no room for the sections. */
function SectionList() {
  const here = sectionOf(usePathname() ?? '');
  return (
    <div className="lg:hidden">
      <Eyebrow className="mb-2.5 px-2">Sections</Eyebrow>
      <div className="grid grid-cols-2 gap-1.5">
        {SECTIONS.map((s) => (
          <Link key={s.id} href={s.href} className={cn('press rounded-lg border px-3 py-2 text-[13px] last:col-span-2', s.id === here?.id ? 'border-foreground bg-foreground text-background' : 'text-muted-foreground hover:border-foreground/30 hover:text-foreground')}>
            {s.title}
          </Link>
        ))}
      </div>
      <Eyebrow className="mt-6 px-2">{here?.title ?? 'Pages'}</Eyebrow>
    </div>
  );
}

/** A page in the sidebar. An ink bar grows beside the one being read. */
function Item({ item }: { item: PageTree.Item }) {
  const active = usePathname() === item.url;
  return (
    <Link
      href={item.url}
      aria-current={active ? 'page' : undefined}
      {...(item.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className={cn(
        'group relative flex items-center border-l py-[5px] pl-4 pr-2 text-[13.5px] leading-snug transition-colors duration-200 focus-visible:-outline-offset-2',
        active ? 'border-foreground/15 font-medium text-foreground' : 'border-foreground/10 text-muted-foreground hover:text-foreground'
      )}
    >
      <span aria-hidden className={cn('absolute -left-px w-[1.5px] bg-foreground transition-[height,opacity] duration-500 ease-out-expo', active ? 'h-full opacity-100' : 'h-0 opacity-0 group-hover:h-2 group-hover:opacity-50')} />
      {item.name}
    </Link>
  );
}

function Separator({ item }: { item: PageTree.Separator }) {
  return <p className="mb-2 mt-7 px-0.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground first:mt-0">{item.name}</p>;
}
