// QRDX Script lives in qrdx-trade (lib/script). These docs run the same code, copied unchanged:
//   pnpm script:sync            copy it from ../qrdx-trade
//   pnpm script:sync --check    say whether the copy is current (exit 1 if not)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = join(dirname(fileURLToPath(import.meta.url)), '..');
const trade = process.env.QRDX_TRADE ?? join(here, '..', 'qrdx-trade');
const FILES = ['lib/script/lang.ts', 'lib/script/run.ts', 'lib/script/examples.ts', 'lib/script/highlight.ts', 'lib/script/worker.ts', 'lib/script/share.ts', 'lib/chart/indicators.ts'];
const text = (p) => {
  try {
    return readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
  } catch {
    return null;
  }
};

let stale = 0;
for (const f of FILES) {
  const from = text(join(trade, f));
  if (from === null) {
    console.error(`Cannot read ${join(trade, f)}. Set QRDX_TRADE to a qrdx-trade checkout.`);
    process.exit(2);
  }
  if (from === text(join(here, f))) continue;
  stale++;
  if (process.argv.includes('--check')) console.error(`${f} differs from qrdx-trade`);
  else {
    mkdirSync(dirname(join(here, f)), { recursive: true });
    writeFileSync(join(here, f), from);
    console.log(`copied ${f}`);
  }
}
if (!stale) console.log('QRDX Script is current.');
process.exit(stale && process.argv.includes('--check') ? 1 : 0);
