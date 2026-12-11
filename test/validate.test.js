import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateVerdict, validateDecisionInput, pickInputs, VERDICT_INPUTS, DECISION_INPUTS,
} from '../src/core/index.js';

const good = { issueKey: 'AX-101', verdict: 'conflicts', decisionId: 'ADR-001', reason: 'Proposes Redis, which ADR-001 rejected.' };

test('pickInputs drops the fields Rovo adds (context, orgId) and keeps declared inputs', () => {
  // Shape seen live on 11 Dec 2026: Rovo sent "orgId" next to the inputs and the strict check refused it.
  const rovoPayload = { ...good, context: { jira: { issueKey: 'AX-101' } }, orgId: 'org-123', somethingNew: 1 };
  const inputs = pickInputs(rovoPayload, VERDICT_INPUTS);
  assert.deepEqual(Object.keys(inputs).sort(), ['decisionId', 'issueKey', 'reason', 'verdict']);
  assert.equal(validateVerdict(inputs).ok, true);
  assert.deepEqual(pickInputs({ title: 'x', orgId: 'o' }, DECISION_INPUTS), { title: 'x' });
  assert.deepEqual(pickInputs(null, VERDICT_INPUTS), {});
});

test('accepts a well-formed verdict and trims it', () => {
  const r = validateVerdict({ ...good, issueKey: ' AX-101 ', reason: '  Proposes   Redis. ' });
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, { issueKey: 'AX-101', verdict: 'conflicts', decisionId: 'ADR-001', reason: 'Proposes Redis.' });
});

test('rejects unknown fields (including the platform "context" object: handlers must remove it first)', () => {
  const r = validateVerdict({ ...good, confidence: 'high', context: {} });
  assert.equal(r.ok, false);
  assert.ok(r.errors.includes('unknown field "confidence"'));
  assert.ok(r.errors.includes('unknown field "context"'));
});

test('rejects verdict values outside the enum', () => {
  for (const verdict of ['conflict', 'CONFLICTS', 'maybe', '', undefined, 1]) {
    const r = validateVerdict({ ...good, verdict });
    assert.equal(r.ok, false, `should reject ${String(verdict)}`);
  }
});

test('requires decisionId when the verdict is "conflicts"', () => {
  for (const decisionId of [undefined, null, '', '   ']) {
    const r = validateVerdict({ ...good, decisionId });
    assert.equal(r.ok, false);
    assert.ok(r.errors.some((e) => e.includes('decisionId is required')));
  }
});

test('decisionId is optional for other verdicts; empty text means "not given"', () => {
  const r = validateVerdict({ issueKey: 'AX-117', verdict: 'not_enough_evidence', decisionId: '', reason: 'No decision applies.' });
  assert.equal(r.ok, true);
  assert.equal(r.value.decisionId, null);
});

test('rejects decision ids that are not recorded decisions, when the list is given', () => {
  const r = validateVerdict({ ...good, decisionId: 'ADR-999' }, { knownDecisionIds: ['ADR-001'] });
  assert.equal(r.ok, false);
  assert.ok(r.errors.some((e) => e.includes('not a recorded decision')));
  assert.equal(validateVerdict(good, { knownDecisionIds: ['ADR-001'] }).ok, true);
});

test('rejects bad issue keys, bad ids, missing or oversized reasons, and non-objects', () => {
  assert.equal(validateVerdict({ ...good, issueKey: 'ax-1' }).ok, false);
  assert.equal(validateVerdict({ ...good, issueKey: 'AX-1; DROP' }).ok, false);
  assert.equal(validateVerdict({ ...good, decisionId: '<script>' }).ok, false);
  assert.equal(validateVerdict({ ...good, reason: '' }).ok, false);
  assert.equal(validateVerdict({ ...good, reason: 'x'.repeat(1001) }).ok, false);
  assert.equal(validateVerdict(null).ok, false);
  assert.equal(validateVerdict([good]).ok, false);
  assert.equal(validateVerdict('conflicts').ok, false);
});

test('validateDecisionInput builds a record from comma-separated text', () => {
  const r = validateDecisionInput({
    title: 'Logs are structured JSON', statement: 'All services log JSON lines.', reason: 'Search works across services.',
    rejectedOptions: 'Plain text logs, Per-service formats', owner: 'Platform lead', components: 'Logging, infra',
  });
  assert.equal(r.ok, true);
  assert.equal(r.value.id, 'D-logs-are-structured-json');
  assert.deepEqual(r.value.rejectedOptions, ['Plain text logs', 'Per-service formats']);
  assert.deepEqual(r.value.components, ['logging', 'infra']);
  assert.equal(r.value.status, 'accepted');
});

test('validateDecisionInput rejects missing fields, unknown fields and non-https links', () => {
  assert.equal(validateDecisionInput({ title: 'x', statement: 'y' }).ok, false);
  assert.equal(validateDecisionInput({ title: 'x', statement: 'y', reason: 'z', secret: 1 }).ok, false);
  assert.equal(validateDecisionInput({ title: 'x', statement: 'y', reason: 'z', sourceUrl: 'javascript:alert(1)' }).ok, false);
  assert.equal(validateDecisionInput({ title: 'x', statement: 'y', reason: 'z', sourceUrl: 'https://example.com/a' }).ok, true);
});
