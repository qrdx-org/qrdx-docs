/** The docs' sections, in the order a reader meets them. The header's tabs, the menu and the home page read this. */
export interface Section {
  id: string;
  label: string;
  title: string;
  text: string;
  href: string;
  /** Paths under /docs that belong to it. */
  under: string[];
}

export const SECTIONS: Section[] = [
  { id: 'start', label: 'Start', title: 'Start here', text: 'What QRDX is, a wallet, testnet and a first trade.', href: '/docs', under: ['/docs/get-started', '/docs/roadmap'] },
  { id: 'use', label: 'Use', title: 'Use QRDX', text: 'The wallet, trading, pools, staking, names and the explorer.', href: '/docs/guides/wallet', under: ['/docs/guides'] },
  { id: 'script', label: 'Script', title: 'QRDX Script', text: 'Write indicators and strategies, and test them on the chart.', href: '/docs/scripting', under: ['/docs/scripting'] },
  { id: 'learn', label: 'Concepts', title: 'Concepts', text: 'Post-quantum accounts, native tokens, the exchange and consensus.', href: '/docs/concepts/post-quantum', under: ['/docs/concepts'] },
  { id: 'build', label: 'Build', title: 'Build on QRDX', text: 'JSON-RPC, REST, streams, signing, contracts and the trade API.', href: '/docs/build', under: ['/docs/build'] },
  { id: 'reference', label: 'Reference', title: 'Reference', text: 'Every method, operation and error, with requests you can run.', href: '/docs/reference/json-rpc', under: ['/docs/reference'] },
  { id: 'security', label: 'Security', title: 'Security', text: 'What ML-DSA-65 protects, and keeping a wallet safe.', href: '/docs/security/post-quantum-cryptography', under: ['/docs/security'] },
];

export function sectionOf(path: string): Section | undefined {
  if (path === '/docs' || path === '/docs/') return SECTIONS[0];
  return SECTIONS.find((s) => s.under.some((u) => path === u || path.startsWith(`${u}/`)));
}
