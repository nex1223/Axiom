// Runs the 20 sample issues through retrieval + the deterministic verdict and prints a table.
// This is the BASELINE (no AI). The Rovo agent's verdicts are measured against the same cases.
//
//   node scripts/eval.js
//
// A case passes when the verdict matches and, where a decision is expected, the decision id
// matches too. Retrieval is scored separately: is the expected decision ranked 1st / in the top 3?

import { parseDecisionPage, findRelatedDecisions, preliminaryVerdict } from '../src/core/index.js';
import { decisionPages, issues } from '../src/sample-data/index.js';

const decisions = decisionPages.map(parseDecisionPage);

const rows = [];
for (const issue of issues) {
  const candidates = findRelatedDecisions(issue, decisions, { limit: 5 });
  const result = preliminaryVerdict(issue, candidates);
  const expected = issue.expected;
  const pass = result.verdict === expected.verdict && (result.decisionId ?? null) === (expected.decisionId ?? null);
  const ranked = candidates.map((c) => c.decisionId);
  rows.push({
    key: issue.key,
    expected: `${expected.verdict}${expected.decisionId ? ' ' + expected.decisionId : ''}`,
    got: `${result.verdict}${result.decisionId ? ' ' + result.decisionId : ''}`,
    top1: expected.decisionId ? (ranked[0] === expected.decisionId ? 'yes' : 'no') : '-',
    top3: expected.decisionId ? (ranked.slice(0, 3).includes(expected.decisionId) ? 'yes' : 'no') : '-',
    result: pass ? 'PASS' : 'FAIL',
    expectedVerdict: expected.verdict,
    pass,
  });
}

const columns = ['key', 'expected', 'got', 'top1', 'top3', 'result'];
const width = Object.fromEntries(columns.map((c) => [c, Math.max(c.length, ...rows.map((r) => String(r[c]).length))]));
const line = (r) => columns.map((c) => String(r[c]).padEnd(width[c])).join('  ');

console.log('Axiom deterministic baseline (retrieval + preliminaryVerdict, no AI)\n');
console.log(line(Object.fromEntries(columns.map((c) => [c, c]))));
console.log(columns.map((c) => '-'.repeat(width[c])).join('  '));
for (const r of rows) console.log(line(r));

const passed = rows.filter((r) => r.pass).length;
const withDecision = rows.filter((r) => r.top1 !== '-');
console.log('');
for (const v of ['conflicts', 'consistent', 'not_enough_evidence']) {
  const group = rows.filter((r) => r.expectedVerdict === v);
  console.log(`${v.padEnd(20)} ${group.filter((r) => r.pass).length}/${group.length}`);
}
console.log(`Retrieval top-1      ${withDecision.filter((r) => r.top1 === 'yes').length}/${withDecision.length}`);
console.log(`Retrieval top-3      ${withDecision.filter((r) => r.top3 === 'yes').length}/${withDecision.length}`);
console.log(`\nTOTAL verdicts: ${passed}/${rows.length} passed`);
