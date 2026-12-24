/**
 * Keeps a copy of real candles in public/candles, for the script pages to draw while QRDX Trade's API
 * has not answered. They are labelled with the day they were saved. `pnpm candles:save` renews them.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '../public/candles');
mkdirSync(dir, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function save(asset, interval) {
  for (let k = 0; k < 12; k++) {
    if (k) await wait(3_000);
    const res = await fetch(`https://trade.qrdx.org/api/v1-test/perps/${asset}/usd/candles?interval=${interval}&limit=300`).catch(() => null);
    const d = res?.ok ? await res.json() : null;
    // The last one is still forming: leave it out.
    const bars = (d?.kind === 'index' ? d.candles : []).slice(0, -1).map((c) => [c.t, ...[c.o, c.h, c.l, c.c, c.v].map((x) => Number(Number(x).toPrecision(8)))]);
    if (bars.length < 250) continue;
    writeFileSync(join(dir, `${asset}-${interval}.json`), JSON.stringify({ label: d.label, saved: Math.floor(Date.now() / 1000), bars }) + '\n');
    return `${asset} ${interval}: ${bars.length} bars, ${d.label}`;
  }
  throw new Error(`${asset} ${interval}: no full answer`);
}
// `node scripts/save-candles.mjs btc-1d …` renews only those.
const all = ['btc', 'eth', 'sol'].flatMap((a) => ['15m', '1h', '1d'].map((i) => `${a}-${i}`));
const picked = process.argv.slice(2).filter((x) => all.includes(x));
const done = await Promise.allSettled((picked.length ? picked : all).map((x) => save(...x.split('-'))));
for (const r of done) console.log(r.status === 'fulfilled' ? r.value : `FAILED ${r.reason.message}`);
process.exitCode = done.some((r) => r.status === 'rejected') ? 1 : 0;
