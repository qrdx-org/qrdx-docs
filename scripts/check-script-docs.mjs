/**
 * Runs every QRDX Script in the docs through the language itself, and checks that the function
 * reference names everything it has, with the same arguments. `node scripts/check-script-docs.mjs`.
 */
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// The language as plain JavaScript, side by side in a folder of its own.
const out = mkdtempSync(join(tmpdir(), 'qrdx-script-'));
for (const f of ['lib/script/run.ts', 'lib/script/lang.ts']) {
  const js = stripTypeScriptTypes(readFileSync(join(root, f), 'utf8'), { mode: 'transform' });
  writeFileSync(join(out, basename(f, '.ts') + '.mjs'), js.replace(/from '(?:@\/lib\/script|\.)\/(\w+)'/g, "from './$1.mjs'"));
}
const { run, FUNCTIONS, VARIABLES } = await import(join(out, 'run.mjs'));
rmSync(out, { recursive: true });

// A made-up walk of prices, for this check only.
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
let price = 100;
const bars = Array.from({ length: 400 }, (_, i) => {
  const o = price;
  const c = (price = Math.max(5, o * (1 + (rnd() - 0.5) * 0.03 + Math.sin(i / 25) * 0.003)));
  return { t: 1_700_000_000 + i * 3600, o, c, h: Math.max(o, c) * (1 + rnd() * 0.006), l: Math.min(o, c) * (1 - rnd() * 0.006), v: rnd() * 10 };
});

const dir = join(root, 'content/docs');
const files = readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.mdx'));
/** Names a passage takes from the text around it. */
const GIVEN = 'fast = ema(close, 9)\nslow = ema(close, 21)\nx = close\nturned = false\n';
const EXPECTED = { 'scripting/errors.mdx': /emma/ };
let ran = 0;
const bad = [];
for (const file of files) {
  const text = readFileSync(join(dir, file), 'utf8');
  const found = [
    ...[...text.matchAll(/```qrdx\n([\s\S]*?)```/g)].map((m) => ({ code: m[1], at: m.index, part: true })),
    ...[...text.matchAll(/code=\{`([\s\S]*?)`\}/g)].map((m) => ({ code: m[1].replace(/\n {1,2}/g, '\n'), at: m.index })), // MDX takes two spaces off each line of these
    ...[...text.matchAll(/code=\{'((?:[^'\\]|\\.)*)'\}/g)].map((m) => ({ code: m[1].replace(/\\n/g, '\n'), at: m.index })),
  ];
  for (const { code, at, part } of found) {
    const where = `${file}:${text.slice(0, at).split('\n').length}`;
    if (EXPECTED[file]?.test(code)) {
      if (run(code, bars).ok) bad.push(`${where} should fail, and runs`);
      continue;
    }
    ran++;
    const r = run(part ? GIVEN + code : code, bars, { shorts: true });
    if (!r.ok) bad.push(`${where} line ${r.error.line}: ${r.error.message}`);
    for (const w of r.warnings) bad.push(`${where} warns: ${w}`);
    if (!part && !r.plots.length && !r.marks.length && !r.signals.length) bad.push(`${where} draws nothing`);
  }
}

const ref = readFileSync(join(dir, 'scripting/functions.mdx'), 'utf8');
for (const f of FUNCTIONS) if (!ref.includes(`### ${f.name}\n\n\`${f.sig}\``)) bad.push(`functions.mdx does not give ${f.sig}`);
for (const v of VARIABLES) if (!ref.includes(`| \`${v.name}\` |`)) bad.push(`functions.mdx does not name ${v.name}`);
for (const [, name] of ref.matchAll(/^### (\w+)$/gm)) if (!FUNCTIONS.some((f) => f.name === name)) bad.push(`functions.mdx has ${name}, which the language does not`);

if (bad.length) {
  console.error(bad.join('\n'));
  process.exit(1);
}
console.log(`${ran} scripts run; ${FUNCTIONS.length} functions and ${VARIABLES.length} names documented`);
