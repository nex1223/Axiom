import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findRelatedDecisions, scoreDecision, WEIGHTS } from '../src/core/index.js';

// Hand-built records so each test shows exactly which signal it exercises.
const sessions = {
  id: 'ADR-1', title: 'Sessions stay in Postgres', statement: 'We keep user sessions in Postgres.',
  reason: 'One less stateful service on call.', rejectedOptions: ['Redis', 'Stateless JWT sessions'],
  components: ['sessions'], labels: ['adr', 'platform'], owner: 'Platform lead', date: '', status: 'accepted', sourceUrl: '',
};
const api = {
  id: 'ADR-2', title: 'Public API is REST', statement: 'The public API is REST with an OpenAPI spec.',
  reason: 'Partners generate clients from the spec.', rejectedOptions: ['GraphQL'],
  components: ['public-api'], labels: ['adr', 'api'], owner: 'API team lead', date: '', status: 'accepted', sourceUrl: '',
};
const oldFlags = {
  id: 'ADR-3', title: 'Feature flags in environment variables', statement: 'Flags are environment variables.',
  reason: '', rejectedOptions: [], components: [], labels: ['adr'], owner: '', date: '', status: 'superseded', sourceUrl: '',
};
const all = [sessions, api, oldFlags];

test('a mention of a rejected option is the strongest signal and ranks first', () => {
  const issue = { summary: 'Cache sessions in Redis', description: 'Faster reads.' };
  const [top] = findRelatedDecisions(issue, all);
  assert.equal(top.decisionId, 'ADR-1');
  assert.deepEqual(top.rejectedOptionHits, ['Redis']);
  assert.ok(top.score >= WEIGHTS.rejectedOption);
});

test('multi-word rejected options need all their words', () => {
  const partial = scoreDecision({ summary: 'Make the login stateless' }, sessions);
  assert.deepEqual(partial.rejectedOptionHits, []);
  const full = scoreDecision({ summary: 'Switch to stateless JWT sessions' }, sessions);
  assert.deepEqual(full.rejectedOptionHits, ['Stateless JWT sessions']);
});

test('matched terms are shown in the issue\'s own words, not stems', () => {
  const c = scoreDecision({ summary: 'Speed up sessions table in Postgres' }, sessions);
  assert.deepEqual(c.matchedTerms.sort(), ['postgres', 'sessions']);
});

test('component and label overlap add to the score; generic labels like "adr" do not', () => {
  const plain = scoreDecision({ summary: 'Partner onboarding' }, api);
  const tagged = scoreDecision({ summary: 'Partner onboarding', components: ['Public-API'], labels: ['api', 'adr'] }, api);
  assert.deepEqual(tagged.matchedComponents, ['public-api']);
  assert.deepEqual(tagged.matchedLabels, ['api']);
  assert.equal(tagged.score - plain.score, WEIGHTS.component + WEIGHTS.label);
});

test('the rejected option\'s own name does not count as topic overlap', () => {
  // "Redis" also appears in no title here, but if it did it must not prove the topic.
  const c = scoreDecision({ summary: 'Upgrade Redis for the rate limiter' }, { ...sessions, title: 'Sessions stay in Postgres, not Redis' });
  assert.deepEqual(c.rejectedOptionHits, ['Redis']);
  assert.equal(c.topicScore, 0);
});

test('superseded decisions are still listed but marked inactive', () => {
  const results = findRelatedDecisions({ summary: 'Read feature flags from environment variables' }, all);
  const old = results.find((r) => r.decisionId === 'ADR-3');
  assert.ok(old, 'still retrievable, so the UI can show history');
  assert.equal(old.active, false);
});

test('unrelated issues return nothing, and limit/minScore are respected', () => {
  assert.deepEqual(findRelatedDecisions({ summary: 'Fix typo in footer' }, all), []);
  const many = findRelatedDecisions({ summary: 'sessions postgres api rest flags' }, all, { limit: 2 });
  assert.equal(many.length, 2);
  const strict = findRelatedDecisions({ summary: 'sessions' }, all, { minScore: 99 });
  assert.deepEqual(strict, []);
});

test('ranking is deterministic: equal scores are ordered by id', () => {
  const a = { ...api, id: 'B-2' };
  const b = { ...api, id: 'A-1' };
  const ids = findRelatedDecisions({ summary: 'OpenAPI spec' }, [a, b]).map((r) => r.decisionId);
  assert.deepEqual(ids, ['A-1', 'B-2']);
});

test('copes with missing fields and bad input', () => {
  assert.deepEqual(findRelatedDecisions({ summary: 'anything' }, null), []);
  assert.deepEqual(findRelatedDecisions(null, all), []);
  const bare = findRelatedDecisions({ summary: 'postgres' }, [{ id: 'X', title: 'Postgres', status: 'accepted' }]);
  assert.equal(bare[0].decisionId, 'X');
});
