// Zero-dependency checks, run with `npm run lint`:
//   1. every .js file parses (node --check)
//   2. no secrets, machine paths or emails in the files we write
//   3. manifest.yml cross-references line up (agent -> actions -> functions -> src/index.js exports)
// The .jsx panel is not syntax-checked here (that needs a JSX tool); `forge deploy` bundles it.
// `forge lint` (Forge CLI) checks the manifest against the real schema; this is only a quick guard.

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, extname } from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const SKIP_DIRS = new Set(['node_modules', '.git', '.forge']);
const SKIP_FILES = new Set(['package-lock.json']);
const TEXT_EXT = new Set(['.js', '.jsx', '.json', '.md', '.yml', '.yaml', '.txt', '.gitignore']);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (!SKIP_FILES.has(name)) out.push(full);
  }
  return out;
}

const problems = [];
const files = walk(ROOT);
const rel = (f) => relative(ROOT, f).split('\\').join('/');

// 1. Syntax
for (const f of files.filter((f) => extname(f) === '.js')) {
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  } catch (e) {
    problems.push(`${rel(f)}: syntax error\n${String(e.stderr).trim()}`);
  }
}

// 2. Secrets, machine paths, emails (same patterns as the pre-commit check in AGENTS.md)
const SECRET = /(ghp_|github_pat_|sk-[A-Za-z0-9_-]{16}|sk_live_|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30}|-----BEGIN|\/home\/[a-z]|\/Users\/[A-Za-z]|[A-Za-z]:\\Users\\[A-Za-z])/;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
// The two lines that DEFINE the pattern list (here and in AGENTS.md) would match themselves.
const PATTERN_DEFINITIONS = ['const SECRET = ', 'grep -cIE "(ghp_'];
for (const f of files.filter((f) => TEXT_EXT.has(extname(f)) || f.endsWith('.gitignore'))) {
  const lines = readFileSync(f, 'utf8').split('\n');
  const isCodeOrData = /^(src|test|scripts)\//.test(rel(f)) || rel(f) === 'manifest.yml';
  lines.forEach((line, i) => {
    const definesPatterns = PATTERN_DEFINITIONS.some((p) => line.includes(p));
    if (!definesPatterns && SECRET.test(line)) problems.push(`${rel(f)}:${i + 1}: looks like a secret or a machine path`);
    if (isCodeOrData && EMAIL.test(line) && !line.includes('@forge/')) problems.push(`${rel(f)}:${i + 1}: email address`);
  });
}

// 3. Manifest cross-references (simple text checks, not a YAML parser)
const manifest = readFileSync(join(ROOT, 'manifest.yml'), 'utf8').split('\n').filter((l) => !l.trim().startsWith('#'));
const block = (name) => {
  const start = manifest.findIndex((l) => l.trim() === `${name}:`);
  if (start === -1) return [];
  const indent = manifest[start].search(/\S/);
  const out = [];
  for (const line of manifest.slice(start + 1)) {
    if (line.trim() && line.search(/\S/) <= indent) break;
    out.push(line);
  }
  return out;
};
const keysIn = (lines) => lines.map((l) => l.match(/^\s*- key:\s*(\S+)/)?.[1]).filter(Boolean);
const actionKeys = keysIn(block('action'));
const functionKeys = keysIn(block('function'));
const agentActions = (() => {
  const agent = block('rovo:agent');
  const i = agent.findIndex((l) => l.trim() === 'actions:');
  const out = [];
  for (const line of agent.slice(i + 1)) {
    const m = line.match(/^\s*-\s*(\S+)\s*$/);
    if (!m) break;
    out.push(m[1]);
  }
  return out;
})();
for (const a of agentActions) if (!actionKeys.includes(a)) problems.push(`manifest.yml: agent uses action "${a}" that is not declared`);
for (const fn of block('action').map((l) => l.match(/^\s*function:\s*(\S+)/)?.[1]).filter(Boolean)) {
  if (!functionKeys.includes(fn)) problems.push(`manifest.yml: action function "${fn}" is not declared under function`);
}
const exportsText = readFileSync(join(ROOT, 'src', 'index.js'), 'utf8');
for (const handler of block('function').map((l) => l.match(/handler:\s*index\.(\w+)/)?.[1]).filter(Boolean)) {
  if (!new RegExp(`\\b${handler}\\b`).test(exportsText)) problems.push(`manifest.yml: handler index.${handler} is not exported by src/index.js`);
}
const notes = [];
if (manifest.some((l) => l.includes('REPLACE-ME-RUN-FORGE-REGISTER'))) notes.push('app.id is still the placeholder: run `forge register` before deploying.');

console.log(`Checked ${files.length} files; agent actions: ${agentActions.join(', ') || 'none'}.`);
for (const n of notes) console.log(`note: ${n}`);
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log('lint: OK');
