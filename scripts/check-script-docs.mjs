/**
 * Runs every QRDX Script in the docs through the language itself, on the candles saved with the site, and
 * checks that the reference explains every function and name it has, with the same pattern.
 * `node scripts/check-script-docs.mjs`; `--list` names each script as it runs.
 */
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// The language as plain JavaScript, in a folder of its own.
const out = mkdtempSync(join(tmpdir(), 'qrdx-script-'));
const parts = [...readdirSync(join(root, 'lib/script'), { recursive: true }).map((f) => `lib/script/${f}`), 'lib/chart/indicators.ts', 'lib/script-pages.ts'].filter((f) => f.endsWith('.ts'));
for (const f of parts) {
  const js = stripTypeScriptTypes(readFileSync(join(root, f), 'utf8'), { mode: 'transform' });
  mkdirSync(dirname(join(out, f)), { recursive: true });
  writeFileSync(join(out, f.replace(/\.ts$/, '.mjs')), js.replace(/(from\s+['"])(\.{1,2}\/[^'"]+)(['"])/g, '$1$2.mjs$3'));
}
const load = (f) => import(join(out, `lib/${f}.mjs`));
const [{ run, FUNCTIONS, VARIABLES }, { EXAMPLES }, { LIBRARIES }, { group }, { pageOf }] = await Promise.all(['script/run', 'script/examples', 'script/library', 'script/feeds', 'script-pages'].map(load));
rmSync(out, { recursive: true });

const saved = (k) => JSON.parse(readFileSync(join(root, `public/candles/${k}.json`), 'utf8')).bars.map(([t, o, h, l, c, v]) => ({ t, o, h, l, c, v }));
const SECONDS = { '15m': 900, '1h': 3600, '1d': 86_400 };
const feeds = {};
for (const a of ['btc', 'eth', 'sol']) for (const [i, s] of Object.entries(SECONDS)) feeds[`${a}-usd|${s}`] = { bars: saved(`${a}-${i}`), asOf: 9e9 };
// Longer bars than are saved are put together from those that are, as the page does.
const own = { '|3600': feeds['btc-usd|3600'], '|14400': { bars: group(feeds['btc-usd|3600'].bars, 14_400, 3_600), asOf: 9e9 }, '|86400': feeds['btc-usd|86400'], '|604800': { bars: group(feeds['btc-usd|86400'].bars, 604_800, 86_400), asOf: 9e9 } };
const chart = (interval) => {
  return { bars: feeds[`btc-usd|${SECONDS[interval]}`].bars, feeds: { ...feeds, ...own } };
};

const dir = join(root, 'content/docs');
const files = readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.mdx'));
/** Names a passage takes from the text around it. */
const GIVEN = 'fast = ema(close, 9)\nslow = ema(close, 21)\nx = close\nturned = false\n';
const EXPECTED = { 'scripting/errors.mdx': /emma/ };
const list = process.argv.includes('--list');
let ran = 0;
const bad = [];
/** What an attribute of a component holds, whichever way it is written. MDX takes two spaces off each line of a template. */
const attribute = (tag, name) => {
  const m = new RegExp(`\\b${name}=(?:\\{\`([\\s\\S]*?)\`\\}|\\{'((?:[^'\\\\]|\\\\.)*)'\\}|"([^"]*)")`).exec(tag);
  if (!m) return null;
  return m[1] !== undefined ? m[1].replace(/\n {1,2}/g, '\n') : m[2] !== undefined ? m[2].replace(/\\n/g, '\n').replace(/\\(['\\])/g, '$1') : m[3];
};
for (const file of files) {
  const text = readFileSync(join(dir, file), 'utf8');
  const at = (k) => `${file}:${text.slice(0, k).split('\n').length}`;
  const found = [
    ...[...text.matchAll(/```qrdx( library)?\n([\s\S]*?)```/g)].map((m) => ({ code: m[2], where: at(m.index), part: true, library: !!m[1] })),
    ...[...text.matchAll(/<(ScriptLab|FnDemo)\b(?:\{`[\s\S]*?`\}|\{'(?:[^'\\]|\\.)*'\}|[^>])*?\/>/g)].flatMap((m) => {
      const id = attribute(m[0], 'example');
      if (id && !EXAMPLES.some((e) => e.id === id)) bad.push(`${at(m.index)} names no example called ${id}`);
      const code = attribute(m[0], 'code');
      const library = attribute(m[0], 'library');
      return code === null ? [] : [{ code, where: at(m.index), interval: attribute(m[0], 'interval') ?? '1h', libraries: library ? { 'my tools': library } : undefined }];
    }),
  ];
  const given = [...text.matchAll(/code=\{/g)].length;
  if (given !== found.filter((f) => !f.part).length) bad.push(`${file} has ${given} scripts, of which ${found.filter((f) => !f.part).length} could be read`);
  for (const { code, where, part, library, interval = '1h', libraries } of found) {
    const { bars, feeds: known } = chart(interval);
    if (EXPECTED[file]?.test(code)) {
      if (run(code, bars).ok) bad.push(`${where} should fail, and runs`);
      continue;
    }
    ran++;
    if (list) console.log(where);
    const r = run(part && !library ? GIVEN + code : code, bars, { shorts: true, fee: 0.0005, slippageBps: 5, feeds: known, libraries: libraries ?? { 'my tools': 'fn middle(bars) = (highest(high, bars) + lowest(low, bars)) / 2\nfn far(x, bars = 50) = (x - ema(x, bars)) / atr(bars)\n' } });
    if (!r.ok) bad.push(`${where} line ${r.error.line - (part && !library ? 4 : 0)}: ${r.error.message}`);
    for (const w of r.warnings) bad.push(`${where} warns: ${w}`);
    const shows = r.plots.some((p) => p.values.some((v) => v !== null)) || r.marks.length || r.signals.length || r.shapes.length || r.stats.length || r.prints.length || r.levels.length || r.paint || r.shades.some((s) => s.colors.some(Boolean)) || r.bands.some((b) => b.colors.some(Boolean));
    if (!part && !shows) bad.push(`${where} shows nothing`);
    // A line over the candles that is nowhere near them: its values were given in the wrong order, or it needs a pane.
    const [low, high] = [Math.min(...bars.map((b) => b.l)) / 2, Math.max(...bars.map((b) => b.h)) * 2];
    for (const p of r.plots) if (!part && p.pane === 'price' && p.values.some((v) => v !== null && (v < low || v > high))) bad.push(`${where} draws “${p.title}” far from the price`);
  }
}

// Every function has a heading and its pattern where links to it lead; every name is in a table there.
const read = new Map();
const page = (url) => {
  const f = `${url.split('#')[0].replace('/docs/', '')}.mdx`;
  if (!read.has(f)) read.set(f, readFileSync(join(dir, f), 'utf8'));
  return read.get(f);
};
for (const f of FUNCTIONS) if (!page(pageOf(f.name)).includes(`### ${f.name}\n\n\`${f.sig}\``)) bad.push(`${pageOf(f.name)} does not give ${f.sig}`);
for (const v of VARIABLES) if (!page(pageOf(v.name)).split(/^## /m).some((s) => s.split('\n')[0].toLowerCase().replaceAll(' ', '-') === pageOf(v.name).split('#')[1] && s.includes(`| \`${v.name}\` |`))) bad.push(`${pageOf(v.name)} does not name ${v.name}`);
for (const [f, text] of read) for (const [, name] of text.matchAll(/^### (\w+)$/gm)) if (!FUNCTIONS.some((x) => x.name === name)) bad.push(`${f} has ${name}, which the language does not`);
// So does every function of the built-in libraries.
const libraries = readFileSync(join(dir, 'scripting/libraries.mdx'), 'utf8');
for (const l of LIBRARIES) for (const [, name] of l.source.matchAll(/^fn (\w+)/gm)) if (!libraries.includes(`| \`${name}(`)) bad.push(`libraries.mdx does not name ${l.name}'s ${name}`);

if (bad.length) {
  console.error(bad.join('\n'));
  process.exit(1);
}
console.log(`${ran} scripts run; ${FUNCTIONS.length} functions and ${VARIABLES.length} names documented`);
