// Small helpers that sit between Forge and the core logic. Pure, so they are tested too.

import { cleanText } from './text.js';

const ISSUE_KEY = /^[A-Z][A-Z0-9_]{0,19}-[1-9][0-9]{0,9}$/;

// Jira REST API v3 returns descriptions as Atlassian Document Format (a JSON tree).
// This walks the tree and keeps only the text. Depth and size are capped.
export function adfToText(node, { maxChars = 20_000 } = {}) {
  if (typeof node === 'string') return node.slice(0, maxChars);
  const parts = [];
  let length = 0;
  const walk = (n, depth) => {
    if (!n || typeof n !== 'object' || depth > 50 || length > maxChars) return;
    if (typeof n.text === 'string') { parts.push(n.text); length += n.text.length; }
    if (Array.isArray(n.content)) {
      for (const child of n.content) walk(child, depth + 1);
      if (['paragraph', 'heading', 'listItem', 'blockquote', 'codeBlock'].includes(n.type)) parts.push('\n');
    }
  };
  walk(node, 0);
  return parts.join('').replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim().slice(0, maxChars);
}

// Rovo passes both the LLM's inputs and a platform "context". The context is reliable; the
// input may be invented. Use the context's issue key when there is one, and refuse a mismatch.
export function resolveIssueKey(inputKey, contextKey) {
  const fromInput = typeof inputKey === 'string' ? inputKey.trim().toUpperCase() : '';
  const fromContext = typeof contextKey === 'string' ? contextKey.trim().toUpperCase() : '';
  if (fromContext && ISSUE_KEY.test(fromContext)) {
    if (fromInput && fromInput !== fromContext) {
      return { ok: false, error: `issueKey "${fromInput}" does not match the issue being viewed (${fromContext})` };
    }
    return { ok: true, issueKey: fromContext };
  }
  if (ISSUE_KEY.test(fromInput)) return { ok: true, issueKey: fromInput };
  return { ok: false, error: 'a valid issue key like "ABC-123" is required' };
}

// Only plain https links are shown as clickable sources.
export function safeHttpsUrl(url) {
  const u = cleanText(url);
  return /^https:\/\/[^\s"'<>]+$/.test(u) ? u : '';
}

// What the issue panel and the Rovo actions need from a ranked candidate.
export function presentCandidate(c) {
  const d = c.decision || {};
  return {
    decisionId: c.decisionId,
    title: d.title || '',
    statement: d.statement || '',
    reason: d.reason || '',
    rejectedOptions: d.rejectedOptions || [],
    owner: d.owner || '',
    date: d.date || '',
    status: d.status || 'unknown',
    active: Boolean(c.active),
    sourceUrl: safeHttpsUrl(d.sourceUrl),
    score: c.score,
    matchedTerms: c.matchedTerms || [],
    matchedComponents: c.matchedComponents || [],
    rejectedOptionHits: c.rejectedOptionHits || [],
  };
}
