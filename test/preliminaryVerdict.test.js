import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findRelatedDecisions, preliminaryVerdict, MIN_SCORE } from '../src/core/index.js';

const decisions = [
  {
    id: 'ADR-1', title: 'Sessions stay in Postgres', statement: 'We keep user sessions in the Postgres sessions table.',
    reason: 'One less stateful service on call.', rejectedOptions: ['Redis'], components: ['sessions'],
    labels: ['adr'], owner: 'Platform lead', date: '', status: 'accepted', sourceUrl: '',
  },
  {
    id: 'ADR-3', title: 'Feature flags in environment variables', statement: 'Feature flags are environment variables.',
    reason: '', rejectedOptions: ['Config files'], components: ['feature-flags'], labels: ['adr'], owner: '', date: '', status: 'superseded', sourceUrl: '',
  },
  {
    id: 'ADR-4', title: 'Proposal: move to a message broker', statement: 'Jobs could use a broker.',
    reason: '', rejectedOptions: ['Postgres queue'], components: ['jobs'], labels: [], owner: '', date: '', status: 'proposed', sourceUrl: '',
  },
];

const check = (issue) => preliminaryVerdict(issue, findRelatedDecisions(issue, decisions));

test('conflicts: names a rejected option and is on the same topic', () => {
  const v = check({ summary: 'Move user sessions to Redis', components: ['sessions'] });
  assert.equal(v.verdict, 'conflicts');
  assert.equal(v.decisionId, 'ADR-1');
  assert.match(v.reason, /Redis/);
  assert.deepEqual(v.signals.rejectedOptionHits, ['Redis']);
});

test('consistent: clearly on topic and names no rejected option', () => {
  const v = check({ summary: 'Add an index to the Postgres sessions table', components: ['sessions'] });
  assert.equal(v.verdict, 'consistent');
  assert.equal(v.decisionId, 'ADR-1');
  assert.ok(v.signals.topicScore >= MIN_SCORE);
});

test('abstains (not_enough_evidence) when overlap is below the threshold', () => {
  const v = check({ summary: 'Rename the sessions dashboard tab' });
  assert.equal(v.verdict, 'not_enough_evidence');
  assert.equal(v.decisionId, null);
  assert.ok(v.signals.topicScore < MIN_SCORE);
});

test('abstains when a rejected option is named but the topic is different', () => {
  const v = check({ summary: 'Upgrade Redis for the rate limiter' });
  assert.equal(v.verdict, 'not_enough_evidence');
});

test('abstains when nothing matches at all', () => {
  const v = check({ summary: 'Fix typo in the footer' });
  assert.equal(v.verdict, 'not_enough_evidence');
  assert.equal(v.reason, 'No settled decision shares enough with this issue.');
});

test('superseded and proposed decisions never produce a conflict', () => {
  const superseded = check({ summary: 'Move feature flags into config files', components: ['feature-flags'] });
  assert.notEqual(superseded.verdict, 'conflicts');
  const proposed = check({ summary: 'Keep jobs on the Postgres queue', components: ['jobs'] });
  assert.notEqual(proposed.verdict, 'conflicts');
});

test('the threshold can be changed', () => {
  const issue = { summary: 'Rename the sessions dashboard tab' };
  const candidates = findRelatedDecisions(issue, decisions);
  assert.equal(preliminaryVerdict(issue, candidates, { minScore: 1 }).verdict, 'consistent');
});

test('handles empty or missing candidates', () => {
  assert.equal(preliminaryVerdict({ summary: 'x' }, []).verdict, 'not_enough_evidence');
  assert.equal(preliminaryVerdict({ summary: 'x' }, undefined).verdict, 'not_enough_evidence');
});
