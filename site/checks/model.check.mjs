// Checks for site/src/model.js, run with `npm test` inside site/ (Node's built-in test runner).
// The page must show the engine's real output, so these compare it with src/core directly.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDecisionPage, findRelatedDecisions, preliminaryVerdict } from '../../src/core/index.js';
import { decisionPages, issues } from '../../src/sample-data/index.js';
import {
  toIssue, check, breakdown, evaluate, ringLayout, pebblePositions, stageState, quietState, liftFor, collarHeight,
  shortTitle, formatDate, ruleFor, nextStep, PANEL_LIMIT, MIN_SCORE, LIFT,
} from '../src/model.js';

const decisions = decisionPages.map(parseDecisionPage);
const redis = issues.find((i) => i.key === 'AX-101');

test('toIssue splits comma lists and keeps arrays', () => {
  assert.deepEqual(toIssue({ summary: 'x', components: 'sessions, auth ;', labels: ['a'] }), {
    key: '', summary: 'x', description: '', components: ['sessions', 'auth'], labels: ['a'],
  });
});

test('check returns exactly what the panel resolver computes', () => {
  for (const issue of issues) {
    const ours = check(issue, decisions);
    const candidates = findRelatedDecisions(issue, decisions, { limit: PANEL_LIMIT });
    assert.deepEqual(ours.candidates, candidates);
    assert.deepEqual(ours.verdict, preliminaryVerdict(issue, candidates));
  }
});

test('the Redis proposal conflicts with ADR-001 because it names a rejected option', () => {
  const { verdict, cited } = check(redis, decisions);
  assert.equal(verdict.verdict, 'conflicts');
  assert.equal(verdict.decisionId, 'ADR-001');
  assert.deepEqual(cited.rejectedOptionHits, ['Redis']);
});

test('breakdown parts add up to the score for every candidate of every sample', () => {
  for (const issue of issues) {
    for (const c of check(issue, decisions).candidates) {
      const sum = breakdown(c).reduce((s, p) => s + p.points, 0);
      assert.equal(sum, c.score, `${issue.key} / ${c.decisionId}`);
    }
  }
});

test('evaluate matches the baseline numbers the README reports', () => {
  const e = evaluate(issues, decisions);
  assert.equal(e.total, 20);
  assert.equal(e.passed, 17);
  assert.deepEqual(e.classes.map((c) => `${c.passed}/${c.total}`), ['8/9', '6/7', '3/4']);
  assert.equal(`${e.top1}/${e.rankedTotal}`, '16/16');
  assert.equal(`${e.top3}/${e.rankedTotal}`, '16/16');
  assert.deepEqual(e.rows.filter((r) => !r.pass).map((r) => r.key), ['AX-109', 'AX-116', 'AX-119']);
});

test('ringLayout places every decision once, on one circle, in id order', () => {
  const layout = ringLayout(decisions);
  const ids = Object.keys(layout);
  assert.equal(ids.length, decisions.length);
  assert.deepEqual(ids, [...ids].sort());
  for (const id of ids) {
    const { x, z, radius } = layout[id];
    assert.ok(Math.abs(Math.hypot(x, z) - radius) < 1e-9);
  }
  assert.ok(layout['ADR-001'].x < 0 && layout['ADR-001'].z > 0, 'ADR-001 starts front left');
});

test('pebbles sit outside the ring and do not overlap', () => {
  const spot = ringLayout(decisions)['ADR-007'];
  const ps = pebblePositions(spot, 3);
  for (const p of ps) assert.ok(Math.hypot(p.x, p.z) > spot.radius + 0.9);
  assert.ok(Math.hypot(ps[0].x - ps[1].x, ps[0].z - ps[1].z) > 0.3);
});

test('stageState lifts candidates by topic score and marks the cited decision', () => {
  const s = stageState(check(redis, decisions), decisions);
  assert.equal(s.tone, 'conflict');
  const adr1 = s.items.find((i) => i.id === 'ADR-001');
  assert.equal(adr1.cited, true);
  assert.equal(adr1.rank, 0);
  assert.deepEqual(adr1.hits, ['Redis']);
  assert.equal(adr1.lift, liftFor(adr1.topicScore));
  const quiet = s.items.filter((i) => i.rank === -1);
  assert.ok(quiet.length >= decisions.length - PANEL_LIMIT);
  for (const i of quiet) assert.equal(i.lift, LIFT.base);
});

test('quietState keeps every decision and drops the answer', () => {
  const s = stageState(check(redis, decisions), decisions);
  const q = quietState(s);
  assert.equal(q.citedId, null);
  assert.deepEqual(q.items.map((i) => [i.id, i.status, i.settled]), s.items.map((i) => [i.id, i.status, i.settled]));
  for (const i of q.items) {
    assert.equal(i.rank, -1);
    assert.equal(i.cited, false);
    assert.deepEqual(i.hits, []);
    assert.equal(i.lift, LIFT.base);
  }
  assert.equal(s.citedId, 'ADR-001', 'the original state is not changed');
});

test('the collar sits at the consistency threshold', () => {
  assert.equal(collarHeight(), liftFor(MIN_SCORE));
  assert.equal(liftFor(-4), LIFT.base);
  assert.equal(liftFor(999), LIFT.max);
});

test('text helpers', () => {
  assert.equal(shortTitle({ id: 'ADR-001', title: 'ADR-001: Sessions stay in Postgres' }), 'Sessions stay in Postgres');
  assert.equal(shortTitle({ id: 'X-1', title: 'Plain title' }), 'Plain title');
  assert.equal(formatDate('2026-03-14'), '14 Mar 2026');
  assert.equal(formatDate('soon'), 'soon');
  assert.match(ruleFor('not_enough_evidence'), /Abstain rule/);
  assert.match(nextStep('conflicts', { id: 'ADR-001', owner: 'Platform lead' }), /revisit ADR-001.*Platform lead/);
  assert.match(nextStep('not_enough_evidence', null), /No settled decision/);
});
