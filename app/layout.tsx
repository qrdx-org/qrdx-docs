import type { Metadata } from 'next';
import { Geist, Geist_Mono, Instrument_Serif } from 'next/font/google';
import { Provider } from '@/components/provider';
import { siteUrl } from '@/lib/shared';
import './global.css';

const sans = Geist({ subsets: ['latin'], variable: '--font-geist' });
const mono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' });
const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: 'italic', variable: '--font-instrument' });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { template: '%s · QRDX Docs', default: 'QRDX Docs' },
  description:
    'Documentation for QRDX: a post-quantum blockchain with a native exchange. Guides for the wallet, trading, chart scripting and the explorer, and live, runnable references for the node, the trade API and wallet integration.',
  icons: { icon: '/logo.png' },
  openGraph: { siteName: 'QRDX Docs', type: 'website' },
  twitter: { card: 'summary_large_image', creator: '@qrdx_org' },
};

export default function Layout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${sans.className} ${sans.variable} ${mono.variable} ${serif.variable}`} suppressHydrationWarning>
      <body className="flex min-h-screen flex-col">
        <Provider>{children}</Provider>
      </body>
    </html>
  );
}
