import Link from 'next/link';
import { Wordmark } from '@/components/brand/Logo';
import { cn } from '@/lib/cn';
import { SECTIONS } from '@/lib/sections';
import { apps, gitConfig } from '@/lib/shared';
import { WRAP } from '@/components/site/wrap';

const COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  { title: 'Docs', links: SECTIONS.map((s) => ({ label: s.title, href: s.href })) },
  {
    title: 'Often read',
    links: [
      { label: 'Quickstart', href: '/docs/get-started/quickstart' },
      { label: 'Your first script', href: '/docs/scripting/first-script' },
      { label: 'Trade API', href: '/docs/build/trade-api' },
      { label: 'JSON-RPC methods', href: '/docs/reference/json-rpc' },
      { label: 'Status and roadmap', href: '/docs/roadmap' },
    ],
  },
  {
    title: 'Products',
    links: [
      { label: 'QRDX Trade', href: apps.trade },
      { label: 'QRDX Wallet', href: apps.wallet },
      { label: 'QRDX Explorer', href: apps.explorer },
      { label: 'qrdx.org', href: apps.website },
      { label: 'Whitepaper', href: `${apps.website}/whitepaper` },
    ],
  },
  {
    title: 'For machines',
    links: [
      { label: 'llms.txt', href: '/llms.txt' },
      { label: 'All pages as text', href: '/llms-full.txt' },
      { label: 'GitHub', href: `https://github.com/${gitConfig.user}` },
      { label: 'Report a vulnerability', href: '/docs/security/reporting' },
    ],
  },
];
const SOCIAL = [
  { href: 'https://x.com/qrdx_org', label: 'X' },
  { href: 'https://t.me/qrdx_official', label: 'Telegram' },
  { href: 'https://github.com/qrdx-org', label: 'GitHub' },
];
const LINK = 'text-sm text-muted-foreground transition-colors hover:text-foreground';

/** The home page's footer, as qrdx.org's. */
export function SiteFooter() {
  return (
    <footer className="relative mt-28 overflow-hidden border-t">
      <div className={cn(WRAP, 'grid gap-12 py-16 sm:grid-cols-2 md:grid-cols-[1.5fr_repeat(4,1fr)]')}>
        <div className="sm:col-span-2 md:col-span-1">
          <Wordmark />
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-muted-foreground">Guides and references for a blockchain secured by post-quantum signatures, with an exchange built into the protocol.</p>
          <div className="mt-6 flex gap-4 text-sm">
            {SOCIAL.map((s) => (
              <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" className="text-muted-foreground underline decoration-foreground/20 underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground">
                {s.label}
              </a>
            ))}
          </div>
        </div>
        {COLUMNS.map((c) => (
          <div key={c.title}>
            <h3 className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">{c.title}</h3>
            <ul className="mt-5 space-y-3">
              {c.links.map((l) => (
                <li key={l.href}>
                  {l.href.startsWith('/docs') ? (
                    <Link href={l.href} className={LINK}>
                      {l.label}
                    </Link>
                  ) : (
                    <a href={l.href} target="_blank" rel="noopener noreferrer" className={LINK}>
                      {l.label}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {/* The name, cut off by the page's edge: a sign-off, not a logo. */}
      <div aria-hidden className={cn(WRAP, 'pointer-events-none -mb-[0.2em] select-none text-[27vw] font-semibold leading-[0.8] tracking-[-0.07em] text-foreground/[0.045] lg:text-[19rem]')}>
        QRDX
      </div>
      <div className="relative border-t bg-background">
        <div className={cn(WRAP, 'flex flex-col gap-2 py-6 text-xs text-muted-foreground sm:flex-row sm:justify-between')}>
          <span>© {new Date().getFullYear()} QRDX Foundation</span>
          <span>Examples run on testnet. Testnet tokens have no value.</span>
        </div>
      </div>
    </footer>
  );
}
