// QRDX Script lives in qrdx-trade (lib/script). These docs run the same code, copied unchanged:
//   pnpm script:sync            copy it from ../qrdx-trade
//   pnpm script:sync --check    say whether the copy is current (exit 1 if not)
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = join(dirname(fileURLToPath(import.meta.url)), '..');
const trade = process.env.QRDX_TRADE ?? join(here, '..', 'qrdx-trade');
/** What only these docs have there. */
const OWN = ['lib/script/grammar.ts'];

const scripts = (root) =>
  readdirSync(join(root, 'lib/script'), { recursive: true })
    .map((f) => `lib/script/${f.replaceAll('\\', '/')}`)
    .filter((f) => f.endsWith('.ts'));
let from;
try {
  from = [...scripts(trade), 'lib/chart/indicators.ts'];
} catch {
  console.error(`Cannot read ${join(trade, 'lib/script')}. Set QRDX_TRADE to a qrdx-trade checkout.`);
  process.exit(2);
}
const text = (p) => {
  try {
    return readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
  } catch {
    return null;
  }
};

const check = process.argv.includes('--check');
let stale = 0;
for (const f of from) {
  const now = text(join(trade, f));
  if (now === text(join(here, f))) continue;
  stale++;
  if (check) console.error(`${f} differs from qrdx-trade`);
  else {
    mkdirSync(dirname(join(here, f)), { recursive: true });
    writeFileSync(join(here, f), now);
    console.log(`copied ${f}`);
  }
}
for (const f of scripts(here)) {
  if (from.includes(f) || OWN.includes(f)) continue;
  stale++;
  if (check) console.error(`${f} is no longer in qrdx-trade`);
  else {
    rmSync(join(here, f));
    console.log(`removed ${f}`);
  }
}
if (!stale) console.log('QRDX Script is current.');
process.exit(stale && check ? 1 : 0);
