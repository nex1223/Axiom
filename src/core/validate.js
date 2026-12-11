// Strict checks for data the Rovo agent sends to our actions.
// The agent is an LLM: its inputs can be wrong or invented, so nothing is stored until it passes.
// Each function returns { ok: true, value } or { ok: false, errors: [...] }.

import { cleanText, splitList, normaliseList } from './text.js';

export const VERDICTS = ['conflicts', 'consistent', 'not_enough_evidence'];

// The inputs each action declares in manifest.yml.
export const VERDICT_INPUTS = ['issueKey', 'verdict', 'decisionId', 'reason'];
export const DECISION_INPUTS = ['title', 'statement', 'reason', 'rejectedOptions', 'owner', 'components'];

// Rovo adds its own fields to an action payload (for example "context" and "orgId").
// Keep only the inputs the action declares; the strict checks below then judge those.
export function pickInputs(payload, keys) {
  const out = {};
  if (!isPlainObject(payload)) return out;
  for (const k of keys) if (Object.hasOwn(payload, k)) out[k] = payload[k];
  return out;
}

const ISSUE_KEY = /^[A-Z][A-Z0-9_]{0,19}-[1-9][0-9]{0,9}$/;
const DECISION_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$/;
const MAX_REASON = 1000;

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

// Optional text inputs may arrive as "" from the agent: treat that as "not given".
function absent(v) {
  return v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
}

function unknownFields(obj, allowed) {
  return Object.keys(obj).filter((k) => !allowed.includes(k)).map((k) => `unknown field "${k}"`);
}

// record_verdict input: { issueKey, verdict, decisionId?, reason }
// options.knownDecisionIds: if given, decisionId must be one of them (no invented ADRs).
export function validateVerdict(obj, { knownDecisionIds } = {}) {
  if (!isPlainObject(obj)) return { ok: false, errors: ['verdict must be an object'] };
  const errors = unknownFields(obj, ['issueKey', 'verdict', 'decisionId', 'reason']);

  if (typeof obj.issueKey !== 'string' || !ISSUE_KEY.test(obj.issueKey.trim())) {
    errors.push('issueKey must look like "ABC-123"');
  }
  if (!VERDICTS.includes(obj.verdict)) {
    errors.push(`verdict must be one of: ${VERDICTS.join(', ')}`);
  }
  if (absent(obj.decisionId)) {
    if (obj.verdict === 'conflicts') errors.push('decisionId is required when verdict is "conflicts"');
  } else if (typeof obj.decisionId !== 'string' || !DECISION_ID.test(obj.decisionId.trim())) {
    errors.push('decisionId must be a short id like "ADR-001"');
  } else if (knownDecisionIds && !new Set(knownDecisionIds).has(obj.decisionId.trim())) {
    errors.push(`decisionId "${obj.decisionId.trim()}" is not a recorded decision`);
  }
  if (typeof obj.reason !== 'string' || !obj.reason.trim()) {
    errors.push('reason is required');
  } else if (obj.reason.length > MAX_REASON) {
    errors.push(`reason must be at most ${MAX_REASON} characters`);
  }

  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      issueKey: obj.issueKey.trim(),
      verdict: obj.verdict,
      decisionId: absent(obj.decisionId) ? null : obj.decisionId.trim(),
      reason: cleanText(obj.reason),
    },
  };
}

// save_decision input: { title, statement, reason, rejectedOptions?, owner?, components?, sourceUrl? }
// List fields arrive as comma-separated text, because Rovo action inputs are plain strings.
export function validateDecisionInput(obj) {
  if (!isPlainObject(obj)) return { ok: false, errors: ['decision must be an object'] };
  const allowed = ['title', 'statement', 'reason', 'rejectedOptions', 'owner', 'components', 'sourceUrl'];
  const errors = unknownFields(obj, allowed);

  for (const field of ['title', 'statement', 'reason']) {
    if (typeof obj[field] !== 'string' || !obj[field].trim()) errors.push(`${field} is required`);
    else if (obj[field].length > MAX_REASON) errors.push(`${field} must be at most ${MAX_REASON} characters`);
  }
  for (const field of ['rejectedOptions', 'owner', 'components', 'sourceUrl']) {
    if (!absent(obj[field]) && typeof obj[field] !== 'string') errors.push(`${field} must be text`);
  }
  // Only links to the same kind of place a page would live: https, no scripts.
  if (typeof obj.sourceUrl === 'string' && obj.sourceUrl.trim() && !/^https:\/\/[^\s]+$/.test(obj.sourceUrl.trim())) {
    errors.push('sourceUrl must be an https:// link');
  }
  if (errors.length) return { ok: false, errors };

  const title = cleanText(obj.title);
  return {
    ok: true,
    value: {
      id: `D-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'untitled'}`,
      title,
      statement: cleanText(obj.statement),
      reason: cleanText(obj.reason),
      rejectedOptions: splitList(obj.rejectedOptions),
      components: normaliseList(splitList(obj.components)),
      labels: ['decision'],
      owner: cleanText(obj.owner ?? ''),
      date: '',
      status: 'accepted',
      sourceUrl: cleanText(obj.sourceUrl ?? ''),
    },
  };
}
