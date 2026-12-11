import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adfToText, resolveIssueKey, safeHttpsUrl, presentCandidate, parseDecisionPage } from '../src/core/index.js';

test('adfToText keeps the text of a Jira ADF description', () => {
  const adf = {
    type: 'doc', version: 1,
    content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'Move sessions ' }, { type: 'text', text: 'to Redis', marks: [{ type: 'strong' }] }] },
      { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'faster reads' }] }] }] },
    ],
  };
  assert.equal(adfToText(adf), 'Move sessions to Redis\nfaster reads');
  assert.equal(adfToText(null), '');
  assert.equal(adfToText('plain text already'), 'plain text already');
});

test('adfToText survives very deep or very large documents', () => {
  let deep = { type: 'text', text: 'bottom' };
  for (let i = 0; i < 500; i++) deep = { type: 'paragraph', content: [deep] };
  assert.equal(adfToText(deep), '', 'stops at the depth cap instead of overflowing the stack');
  const big = { type: 'doc', content: Array.from({ length: 5000 }, () => ({ type: 'text', text: 'x'.repeat(100) })) };
  assert.ok(adfToText(big, { maxChars: 1000 }).length <= 1000);
});

test('resolveIssueKey prefers the platform context and refuses a mismatch', () => {
  assert.deepEqual(resolveIssueKey('AX-1', 'AX-1'), { ok: true, issueKey: 'AX-1' });
  assert.deepEqual(resolveIssueKey(undefined, 'AX-7'), { ok: true, issueKey: 'AX-7' });
  assert.deepEqual(resolveIssueKey('ax-3', undefined), { ok: true, issueKey: 'AX-3' });
  assert.equal(resolveIssueKey('AX-2', 'AX-1').ok, false);
  assert.equal(resolveIssueKey('not a key', undefined).ok, false);
  assert.equal(resolveIssueKey('../../evil', undefined).ok, false);
});

test('safeHttpsUrl only lets plain https links through', () => {
  assert.equal(safeHttpsUrl('https://example.com/wiki/1'), 'https://example.com/wiki/1');
  assert.equal(safeHttpsUrl('javascript:alert(1)'), '');
  assert.equal(safeHttpsUrl('http://example.com'), '');
  assert.equal(safeHttpsUrl('https://example.com/"onmouseover'), '');
  assert.equal(safeHttpsUrl(undefined), '');
});

test('presentCandidate flattens a candidate for the UI and strips unsafe links', () => {
  const decision = parseDecisionPage({ title: 'ADR-1: X', url: 'javascript:alert(1)', body: '<h2>Decision</h2><p>Do X.</p>' });
  const shown = presentCandidate({ decisionId: 'ADR-1', active: true, score: 4, matchedTerms: ['x'], decision });
  assert.equal(shown.sourceUrl, '');
  assert.equal(shown.statement, 'Do X.');
  assert.equal(shown.active, true);
  assert.ok(!('decision' in shown), 'the full record is not sent twice');
});

test('page ids are used when the title has no ADR number', () => {
  assert.equal(parseDecisionPage({ pageId: '4242', title: 'Logging format' }).id, 'page-4242');
  assert.equal(parseDecisionPage({ pageId: '4242', title: 'ADR-15: Logging format' }).id, 'ADR-15');
});
