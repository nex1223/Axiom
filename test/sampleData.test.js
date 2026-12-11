import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDecisionPage, VERDICTS } from '../src/core/index.js';
import { decisionPages, issues } from '../src/sample-data/index.js';

const decisions = decisionPages.map(parseDecisionPage);

test('there are 10 sample decisions and 20 sample issues', () => {
  assert.equal(decisions.length, 10);
  assert.equal(issues.length, 20);
});

test('every sample page parses into a complete record', () => {
  for (const d of decisions) {
    assert.match(d.id, /^ADR-\d{3}$/, d.title);
    assert.ok(d.statement.length > 10, `${d.id} has a statement`);
    assert.ok(d.reason.length > 10, `${d.id} has a reason`);
    assert.ok(d.owner, `${d.id} has an owner`);
    assert.notEqual(d.status, 'unknown', `${d.id} has a status`);
  }
  assert.equal(new Set(decisions.map((d) => d.id)).size, 10, 'ids are unique');
});

test('every expected verdict is valid and points at a real decision', () => {
  const ids = new Set(decisions.map((d) => d.id));
  for (const issue of issues) {
    assert.ok(VERDICTS.includes(issue.expected.verdict), issue.key);
    if (issue.expected.verdict === 'not_enough_evidence') assert.equal(issue.expected.decisionId, null, issue.key);
    else assert.ok(ids.has(issue.expected.decisionId), `${issue.key} -> ${issue.expected.decisionId}`);
  }
});

test('sample data has no emails and no real-looking links', () => {
  const text = JSON.stringify({ decisionPages, issues });
  assert.doesNotMatch(text, /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  for (const p of decisionPages) assert.ok(p.url.startsWith('https://example.com/'), p.url);
});
