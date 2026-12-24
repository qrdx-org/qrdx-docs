import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { Node } from 'fumadocs-core/page-tree';
import { BlockPond } from '@/components/interactive/BlockPond';
import { ScriptLab } from '@/components/script/ScriptLab';
import { AskNode } from '@/components/site/home/AskNode';
import { PageIndex, type IndexSection } from '@/components/site/home/PageIndex';
import { Paths } from '@/components/site/home/Paths';
import { HomeSearch, PondNote } from '@/components/site/home/Start';
import { Index, RiseText } from '@/components/site/motion';
import { WRAP } from '@/components/site/wrap';
import { cn } from '@/lib/cn';
import { source } from '@/lib/source';

/** The sidebar's own tree, flattened: a section and its pages in reading order. */
function sections(): IndexSection[] {
  const pages = (nodes: Node[]): IndexSection['pages'] =>
    nodes.flatMap((n) => {
      if (n.type === 'folder') return [...(n.index ? pages([n.index]) : []), ...pages(n.children)];
      if (n.type !== 'page' || !n.url.startsWith('/docs') || n.external) return [];
      const page = source.getPages().find((p) => p.url === n.url);
      return page ? [{ url: n.url, title: page.data.title, text: page.data.description ?? '' }] : [];
    });
  const seen = new Set<string>();
  return source.pageTree.children
    .filter((n): n is Extract<Node, { type: 'folder' }> => n.type === 'folder')
    .map((f) => ({ title: String(f.name), pages: pages([f]).filter((p) => !seen.has(p.url) && seen.add(p.url)) }))
    .filter((s) => s.pages.length);
}

export default function HomePage() {
  const all = sections();
  return (
    <main className="flex-1">
      <section className="relative isolate -mt-14 overflow-hidden pt-14">
        <BlockPond className="absolute inset-0 -z-10 h-full w-full" />
        <div className={cn(WRAP, 'flex min-h-[78svh] flex-col items-center justify-center py-20 text-center')}>
          <h1 className="max-w-4xl text-balance text-[2.9rem] font-medium leading-[0.98] tracking-[-0.055em] sm:text-[5.2rem]">
            <RiseText parts={[{ text: 'Read it, then' }, { text: 'run it.', serif: true }]} />
          </h1>
          <p className="rise-in mt-6 max-w-xl text-pretty text-[17px] leading-relaxed text-muted-foreground" style={{ ['--d' as string]: '260ms' }}>
            How QRDX works, how to use it and how to build on it. The examples are live: they talk to testnet from this page.
          </p>
          <div className="rise-in mt-10 w-full" style={{ ['--d' as string]: '360ms' }}>
            <HomeSearch />
          </div>
          <div className="rise-in mt-14" style={{ ['--d' as string]: '520ms' }}>
            <PondNote />
          </div>
        </div>
      </section>

      <section className={cn(WRAP, 'pt-16')}>
        <Index label="Where to begin" />
        <Paths />
      </section>

      <section className={cn(WRAP, 'pt-28')}>
        <Index label="QRDX Script" right={<Link href="/docs/scripting" className="group inline-flex items-center gap-1.5 transition-colors hover:text-foreground">The guide <ArrowRight className="h-3.5 w-3.5 transition-transform duration-500 ease-out-expo group-hover:translate-x-1" /></Link>} />
        <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_1.1fr] lg:items-end">
          <h2 className="text-balance text-4xl font-medium leading-[1.02] tracking-[-0.05em] sm:text-[3.4rem]">
            Have an idea about the chart? <em className="serif">Try it.</em>
          </h2>
          <p className="max-w-lg text-pretty text-[15.5px] leading-relaxed text-muted-foreground lg:justify-self-end">
            A small language for QRDX Trade. Draw an indicator or write a rule, and see what it would have done on real prices, fees included. Pick an example and change a number. It never places an order.
          </p>
        </div>
        <ScriptLab gallery wide height={320} />
      </section>

      <section className={cn(WRAP, 'pt-28')}>
        <Index label="Ask a node" right={<Link href="/docs/build" className="group inline-flex items-center gap-1.5 transition-colors hover:text-foreground">Build on QRDX <ArrowRight className="h-3.5 w-3.5 transition-transform duration-500 ease-out-expo group-hover:translate-x-1" /></Link>} />
        <div className="mt-10 grid gap-10 lg:grid-cols-[18rem_1fr]">
          <div>
            <h2 className="text-balance text-3xl font-medium leading-[1.05] tracking-[-0.045em]">No key, no account. Just ask.</h2>
            <p className="mt-4 text-pretty text-[15px] leading-relaxed text-muted-foreground">Every call here leaves from your browser and is answered by a public testnet node. Change it and press Run, or copy it as curl.</p>
          </div>
          <div className="min-w-0">
            <AskNode />
          </div>
        </div>
      </section>

      <section className={cn(WRAP, 'pt-28')}>
        <Index label="Every page" />
        <div className="mt-6">
          <PageIndex sections={all} />
        </div>
      </section>
    </main>
  );
}
