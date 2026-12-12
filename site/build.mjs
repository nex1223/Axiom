// Builds site/dist, a static folder that any web host can serve:
//   - bundles src/main.js with esbuild; the 3D model and the 3D pointer become lazy chunks,
//     and src/core is bundled from the repository's own files (nothing is copied by hand)
//   - pre-renders the first state (sample AX-101) into index.html with the same render
//     functions the browser uses, so the page reads complete before any script runs
//
//   npm run build        (inside site/)

import { build } from 'esbuild';
import { readFileSync, writeFileSync, rmSync, mkdirSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

import { parseDecisionPage } from '../src/core/index.js';
import { decisionPages, issues } from '../src/sample-data/index.js';
import { toIssue, check, evaluate, ringLayout, stageState, quietState, WEIGHTS, MIN_SCORE, MIN_TOPIC_FOR_CONFLICT } from './src/model.js';
import { esc, readoutHTML, candidatesHTML, captionHTML, chipsHTML, optionsHTML, tagsHTML, planSVG, evalHTML, moreSummary } from './src/render.js';

const here = fileURLToPath(new URL('.', import.meta.url));
const src = join(here, 'src');
const out = join(here, 'dist');

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const bundle = await build({
  absWorkingDir: here, // metafile paths are relative to this
  entryPoints: [join(src, 'main.js')],
  outdir: out,
  bundle: true,
  splitting: true,
  format: 'esm',
  target: ['es2022'],
  minify: process.env.MINIFY !== '0', // MINIFY=0 keeps names readable, for profiling
  legalComments: 'eof', // keeps the three.js MIT licence notice in the bundle
  chunkNames: 'chunks/[name]-[hash]',
  metafile: true,
  logLevel: 'warning',
});

// The first state, computed by the engine at build time.
const decisions = decisionPages.map(parseDecisionPage);
const byId = new Map(decisions.map((d) => [d.id, d]));
const first = issues.find((i) => i.key === 'AX-101');
const issue = toIssue(first);
const result = check(issue, decisions);
const state = stageState(result, decisions);
const ev = evalHTML(evaluate(issues, decisions));
const statusCounts = Object.entries(
  decisions.reduce((acc, d) => ({ ...acc, [d.status]: (acc[d.status] || 0) + 1 }), {}),
).map(([status, n]) => `${n} ${status}`).join(', ');

// Output files as served paths (dist/chunks/x.js -> chunks/x.js).
const served = (f) => relative(out, join(here, f)).split('\\').join('/');
const outputs = Object.entries(bundle.metafile.outputs).map(([f, o]) => [served(f), o]);
// Start fetching the lazy chunks while the page renders: the 3D model is in the first screen.
// The cursor chunk is left out: it only loads for a mouse or trackpad.
const preload = outputs
  .filter(([f, o]) => f.startsWith('chunks/') && f.endsWith('.js') && !/cursor/.test(o.entryPoint || f))
  .map(([f]) => f);

const slots = {
  '<!-- @chips -->': chipsHTML(),
  '<!-- @options -->': optionsHTML(issues),
  '<!-- @readout -->': readoutHTML(result, byId, first),
  '<!-- @cands -->': candidatesHTML(result, byId),
  '<!-- @cap -->': captionHTML(result),
  '<!-- @tags -->': tagsHTML(decisions, state),
  // Quiet until the model (or, without WebGL, the page script) shows the answer on it.
  '<!-- @plan -->': planSVG(decisions, ringLayout(decisions), quietState(state)),
  '<!-- @eval-title -->': esc(ev.title),
  '<!-- @eval-verdicts -->': esc(ev.figures.verdicts),
  '<!-- @eval-top1 -->': esc(ev.figures.top1),
  '<!-- @eval-classes -->': ev.classes,
  '<!-- @eval-misses -->': ev.misses,
};
const values = {
  'v.summary': issue.summary,
  'v.description': issue.description,
  'v.components': issue.components.join(', '),
  'v.labels': issue.labels.join(', '),
  'v.more': moreSummary(issue),
  'w.keyword': WEIGHTS.keyword,
  'w.component': WEIGHTS.component,
  'w.label': WEIGHTS.label,
  'w.rejectedOption': WEIGHTS.rejectedOption,
  'min.score': MIN_SCORE,
  'min.conflict': MIN_TOPIC_FOR_CONFLICT,
  'count.decisions': decisions.length,
  'count.statuses': statusCounts,
};

let html = readFileSync(join(src, 'index.html'), 'utf8');
for (const [slot, value] of Object.entries(slots)) {
  if (!html.includes(slot)) throw new Error(`index.html has no ${slot}`);
  html = html.replace(slot, () => value);
}
html = html.replace(/\{\{([\w.]+)\}\}/g, (_, k) => {
  if (!(k in values)) throw new Error(`index.html asks for an unknown value {{${k}}}`);
  return esc(values[k]);
});
const preloadTag = '<link rel="modulepreload" href="./main.js">';
if (!html.includes(preloadTag)) throw new Error('index.html has no modulepreload for main.js');
html = html.replace(preloadTag, () => ['main.js', ...preload].map((h) => `<link rel="modulepreload" href="./${h}">`).join('\n'));
writeFileSync(join(out, 'index.html'), html);
for (const f of ['styles.css', 'favicon.svg']) copyFileSync(join(src, f), join(out, f));
// Geist fonts (npm package "geist" by Vercel, OFL-1.1): the two variable files and their licence.
const geist = join(here, 'node_modules', 'geist');
mkdirSync(join(out, 'fonts'));
for (const [from, to] of [
  ['dist/fonts/geist-sans/Geist-Variable.woff2', 'Geist-Variable.woff2'],
  ['dist/fonts/geist-mono/GeistMono-Variable.woff2', 'GeistMono-Variable.woff2'],
  ['LICENSE.txt', 'LICENSE.txt'],
]) copyFileSync(join(geist, from), join(out, 'fonts', to));

const rows = outputs.map(([f, o]) => [f, o.bytes]);
rows.push(['index.html', Buffer.byteLength(html)], ['styles.css', readFileSync(join(out, 'styles.css')).length]);
for (const [f, bytes] of rows) console.log(`${(bytes / 1024).toFixed(1).padStart(7)} KB  ${f}`);
console.log(`built site/dist (first state: ${first.key}, ${result.verdict.verdict} ${result.verdict.decisionId || ''})`);
