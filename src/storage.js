// Thin wrapper around the Forge Key-Value Store (@forge/kvs). No logic lives here.
//
// Keys:
//   decision:<id>        a decision record (from parseDecisionPage or validateDecisionInput)
//   verdict:<issueKey>   the latest verdict the Rovo agent recorded for that issue
//
// API used (from the Forge KVS docs): kvs.get, kvs.set,
// kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(n).cursor(c).getMany()
// -> { results: [{ key, value }], nextCursor }. A query returns at most 100 per page.

import { kvs, WhereConditions } from '@forge/kvs';

const DECISION = 'decision:';
const VERDICT = 'verdict:';
const PAGE_SIZE = 100;
const MAX_PAGES = 20; // up to 2,000 decisions; far more than a team keeps

export async function listDecisions() {
  const out = [];
  let cursor;
  for (let page = 0; page < MAX_PAGES; page++) {
    // Query objects are immutable: each call returns a new one.
    let query = kvs.query().where('key', WhereConditions.beginsWith(DECISION)).limit(PAGE_SIZE);
    if (cursor) query = query.cursor(cursor);
    const { results, nextCursor } = await query.getMany();
    for (const r of results) out.push(r.value);
    if (!nextCursor) break;
    cursor = nextCursor;
  }
  return out;
}

export function getDecision(id) {
  return kvs.get(DECISION + id);
}

export function saveDecision(record) {
  return kvs.set(DECISION + record.id, record);
}

export async function saveDecisions(records) {
  for (const record of records) await saveDecision(record);
  return records.length;
}

export function getVerdict(issueKey) {
  return kvs.get(VERDICT + issueKey);
}

// The docs say storage cannot hold null, so "no decision" is stored as an empty string.
export function saveVerdict(verdict) {
  return kvs.set(VERDICT + verdict.issueKey, { ...verdict, decisionId: verdict.decisionId || '' });
}
