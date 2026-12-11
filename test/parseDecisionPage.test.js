import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDecisionPage, normaliseStatus } from '../src/core/index.js';

const classicAdr = {
  title: 'ADR-12: Sessions stay in Postgres',
  labels: ['ADR', 'Sessions', 'adr'],
  url: 'https://example.com/wiki/ADR-12',
  author: 'Platform lead',
  date: '2026-10-14',
  body:
    '<h2>Status</h2><p>Accepted</p>' +
    '<h2>Context</h2><p>Sessions are read on every request. A cache cluster is one more thing to run.</p>' +
    '<h2>Decision</h2><p>We keep sessions in Postgres. We do this because one less service is on call.</p>' +
    '<h2>Alternatives considered</h2><ul><li><p>Redis: fast, but another stateful service.</p></li><li>Memcached - loses data on restart</li></ul>' +
    '<h2>Consequences</h2><p>One extra query per request.</p>' +
    '<h2>Owner</h2><p>Platform lead</p>' +
    '<h2>Components</h2><p>sessions, Auth</p>',
};

test('parses a classic ADR with headings', () => {
  const d = parseDecisionPage(classicAdr);
  assert.equal(d.id, 'ADR-12');
  assert.equal(d.title, 'ADR-12: Sessions stay in Postgres');
  assert.equal(d.statement, 'We keep sessions in Postgres.');
  assert.equal(d.reason, 'One less service is on call.');
  assert.deepEqual(d.rejectedOptions, ['Redis', 'Memcached']);
  assert.deepEqual(d.components, ['sessions', 'auth']);
  assert.deepEqual(d.labels, ['adr', 'sessions']);
  assert.equal(d.owner, 'Platform lead');
  assert.equal(d.date, '2026-10-14');
  assert.equal(d.status, 'accepted');
  assert.equal(d.sourceUrl, 'https://example.com/wiki/ADR-12');
});

test('returns exactly the documented fields', () => {
  const d = parseDecisionPage(classicAdr);
  assert.deepEqual(Object.keys(d).sort(), [
    'components', 'date', 'id', 'labels', 'owner', 'reason', 'rejectedOptions', 'sourceUrl', 'statement', 'status', 'title',
  ]);
});

test('reads a page-properties table (th/td rows) and a Rationale section', () => {
  const d = parseDecisionPage({
    title: 'ADR-2: Public API is REST',
    body:
      '<ac:structured-macro ac:name="details"><ac:parameter ac:name="id">props</ac:parameter><ac:rich-text-body><table><tbody>' +
      '<tr><th><p>Status</p></th><td><p>Approved</p></td></tr>' +
      '<tr><th><p>Owner</p></th><td><p>API team lead</p></td></tr>' +
      '<tr><th><p>Decision date</p></th><td><p>2026-02-03</p></td></tr>' +
      '</tbody></table></ac:rich-text-body></ac:structured-macro>' +
      '<h2>Decision</h2><p>The public API is REST.</p>' +
      '<h2>Rationale</h2><p>Partners can generate clients. Logs are readable.</p>' +
      '<h2>Rejected options</h2><ul><li>GraphQL - hard to rate limit</li><li>gRPC - poor browser support</li></ul>',
  });
  assert.equal(d.status, 'accepted');
  assert.equal(d.owner, 'API team lead');
  assert.equal(d.date, '2026-02-03');
  assert.equal(d.reason, 'Partners can generate clients.');
  assert.deepEqual(d.rejectedOptions, ['GraphQL', 'gRPC']);
});

test('reads "Key: value" lines, numbered headings and a plain-paragraph options list', () => {
  const d = parseDecisionPage({
    title: 'ADR-9: UUIDv7 keys',
    body:
      '<p><strong>Status:</strong> Superseded by ADR-11</p><p>Owner: Data team lead</p><p>Components: database, api</p>' +
      '<h1>1. Context</h1><p>Integer ids leak volume.</p>' +
      '<h1>2. Decision</h1><p>New tables use UUIDv7 keys.</p>' +
      '<h1>3. Options considered</h1><p>Auto-increment integers; UUIDv4</p>',
  });
  assert.equal(d.status, 'superseded');
  assert.equal(d.owner, 'Data team lead');
  assert.deepEqual(d.components, ['database', 'api']);
  assert.deepEqual(d.rejectedOptions, ['Auto-increment integers', 'UUIDv4']);
  assert.equal(d.reason, 'Integer ids leak volume.', 'falls back to the first sentence of Context');
});

test('skips the chosen option and strips "Option N:" prefixes', () => {
  const d = parseDecisionPage({
    title: 'Monorepo',
    body: '<h2>Decision</h2><p>One repo.</p><h2>Options considered</h2><ol><li>Option 1: One monorepo (chosen)</li><li>Option 2: Repo per service - slower changes</li></ol>',
  });
  assert.deepEqual(d.rejectedOptions, ['Repo per service']);
});

test('is tolerant of missing sections', () => {
  const d = parseDecisionPage({ title: 'ADR-7: Use the flag service', body: '<p>Just some notes, no headings.</p>' });
  assert.equal(d.id, 'ADR-7');
  assert.equal(d.statement, 'Use the flag service', 'falls back to the title without the ADR prefix');
  assert.equal(d.reason, '');
  assert.deepEqual(d.rejectedOptions, []);
  assert.deepEqual(d.components, []);
  assert.deepEqual(d.labels, []);
  assert.equal(d.owner, '');
  assert.equal(d.status, 'unknown');
});

test('handles an empty page and no arguments', () => {
  const d = parseDecisionPage();
  assert.equal(d.id, 'untitled');
  assert.equal(d.statement, '');
  assert.equal(d.status, 'unknown');
});

test('uses the author as owner when the page names none, and slugifies ids without an ADR number', () => {
  const d = parseDecisionPage({ title: 'Logging: structured JSON only', author: 'Platform lead', body: '<h2>Decision</h2><p>Logs are JSON.</p>' });
  assert.equal(d.owner, 'Platform lead');
  assert.equal(d.id, 'logging-structured-json-only');
});

test('accepts the Confluence REST API body shape { storage: { value } }', () => {
  const d = parseDecisionPage({ id: '98765', title: 'Anything', body: { storage: { value: '<h2>Decision</h2><p>We ship weekly.</p>', representation: 'storage' } } });
  assert.equal(d.id, '98765');
  assert.equal(d.statement, 'We ship weekly.');
});

test('decodes entities and never keeps markup or code as instructions', () => {
  const d = parseDecisionPage({
    title: 'ADR-3: Caching and sessions',
    body:
      '<h2>Decision</h2><p>We use Postgres &mdash; not a cache &amp; not cookies.</p>' +
      '<script>alert(1)</script>' +
      '<h2>Context</h2><ac:structured-macro ac:name="code"><ac:plain-text-body><![CDATA[if (a < b) { run(); }]]></ac:plain-text-body></ac:structured-macro>',
  });
  assert.equal(d.statement, 'We use Postgres - not a cache & not cookies.');
  assert.ok(!JSON.stringify(d).includes('alert'), 'script content is dropped');
  assert.equal(d.reason, 'if (a < b) { run(); }', 'code text is kept as plain text');
});

test('cuts very large bodies instead of hanging', () => {
  const huge = '<h2>Decision</h2><p>Small decision.</p>' + '<p>'.repeat(100_000);
  const start = Date.now();
  const d = parseDecisionPage({ title: 'Big', body: huge });
  assert.equal(d.statement, 'Small decision.');
  assert.ok(Date.now() - start < 2000, 'parsing stays fast');
});

test('stays fast on broken markup (unclosed tags, lone "<", unclosed code blocks)', () => {
  const hostile = '<h2>Decision</h2><p>Keep it.</p>' + '<h2'.repeat(30_000) + '<'.repeat(30_000) + '<![CDATA['.repeat(10_000);
  const start = Date.now();
  const d = parseDecisionPage({ title: 'Hostile', body: hostile });
  assert.equal(d.statement, 'Keep it.');
  assert.ok(Date.now() - start < 2000, 'parsing stays fast');
});

test('formatting inside a word does not split it', () => {
  const d = parseDecisionPage({ title: 'x', body: '<h2>Decision</h2><p>We use Post<em>gres</em> for <strong>sessions</strong>.</p>' });
  assert.equal(d.statement, 'We use Postgres for sessions.');
});

test('normaliseStatus maps common words', () => {
  assert.equal(normaliseStatus('Approved'), 'accepted');
  assert.equal(normaliseStatus('Accepted (supersedes ADR-3)'), 'accepted');
  assert.equal(normaliseStatus('Superseded by ADR-7'), 'superseded');
  assert.equal(normaliseStatus('Draft'), 'proposed');
  assert.equal(normaliseStatus('Deprecated'), 'deprecated');
  assert.equal(normaliseStatus('Rejected'), 'rejected');
  assert.equal(normaliseStatus('???'), 'unknown');
  assert.equal(normaliseStatus(''), 'unknown');
});
