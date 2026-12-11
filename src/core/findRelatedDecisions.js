// Finds the recorded decisions that look related to a Jira issue. No AI: plain word matching,
// so it always works, is fast, and every result can be explained ("matched: session, postgres").
//
// issue:     { key?, summary, description?, components?: string[], labels?: string[] }
// decisions: records from parseDecisionPage
// returns:   ranked candidates, best first:
//   { decisionId, title, status, active, score, topicScore,
//     matchedTerms[], matchedComponents[], matchedLabels[], rejectedOptionHits[], decision }

import { tokenizeWithWords, tokenize, normaliseList } from './text.js';

// How much each kind of evidence is worth. Kept as named numbers so the README can quote them.
export const WEIGHTS = {
  keyword: 1, // each distinct shared word
  component: 2, // each shared Jira component / decision component
  label: 1, // each shared label (generic ones like "adr" are ignored)
  rejectedOption: 5, // the issue names an option the decision rejected: the strongest signal
};

// Only "accepted" (or unmarked) decisions are settled. Superseded, deprecated, rejected and
// proposed ones are still listed, but never used to call a conflict.
export const ACTIVE_STATUSES = new Set(['accepted', 'unknown']);

const GENERIC_LABELS = new Set(['adr', 'decision', 'decisions', 'architecture', 'architecture-decision']);

function issueText(issue) {
  return `${issue?.summary ?? ''}\n${issue?.description ?? ''}`;
}

// The words a decision is "about": title, statement, reason and components.
function decisionTerms(decision) {
  return new Set(tokenize([decision.title, decision.statement, decision.reason, ...(decision.components || [])].join(' ')));
}

// A rejected option counts as mentioned when every meaningful word of it appears in the issue.
// "Redis" needs "redis"; "Separate repository per service" needs "separate", "repository", "service".
function rejectedOptionHits(decision, issueStems) {
  const hits = [];
  for (const option of decision.rejectedOptions || []) {
    const stems = tokenize(option);
    if (stems.length && stems.every((s) => issueStems.has(s))) hits.push({ option, stems });
  }
  return hits;
}

export function scoreDecision(issue, decision) {
  const issueTokens = tokenizeWithWords(issueText(issue));
  const issueStems = new Set(issueTokens.map((t) => t.stem));
  // Remember the issue's own spelling of each stem, for display.
  const wordFor = new Map();
  for (const t of issueTokens) if (!wordFor.has(t.stem)) wordFor.set(t.stem, t.word);

  const hits = rejectedOptionHits(decision, issueStems);
  const optionStems = new Set(hits.flatMap((h) => h.stems));

  const terms = decisionTerms(decision);
  const shared = [...issueStems].filter((s) => terms.has(s)).sort();
  // Words that are only the rejected option's name ("redis") don't prove the issue is on topic.
  const topicTerms = shared.filter((s) => !optionStems.has(s));

  const issueComponents = normaliseList(issue?.components);
  const issueLabels = normaliseList(issue?.labels).filter((l) => !GENERIC_LABELS.has(l));
  const matchedComponents = issueComponents.filter((c) => (decision.components || []).includes(c));
  const matchedLabels = issueLabels.filter((l) => (decision.labels || []).includes(l));

  const topicScore =
    topicTerms.length * WEIGHTS.keyword +
    matchedComponents.length * WEIGHTS.component +
    matchedLabels.length * WEIGHTS.label;
  const score = topicScore + (shared.length - topicTerms.length) * WEIGHTS.keyword + hits.length * WEIGHTS.rejectedOption;

  return {
    decisionId: decision.id,
    title: decision.title,
    status: decision.status,
    active: ACTIVE_STATUSES.has(decision.status),
    score,
    topicScore,
    matchedTerms: shared.map((s) => wordFor.get(s) || s),
    matchedComponents,
    matchedLabels,
    rejectedOptionHits: hits.map((h) => h.option),
    decision,
  };
}

export function findRelatedDecisions(issue, decisions, { limit = 5, minScore = 1 } = {}) {
  const list = Array.isArray(decisions) ? decisions : [];
  return list
    .map((d) => scoreDecision(issue, d))
    .filter((c) => c.score >= minScore)
    // Highest score first; ties broken by active-first, then id, so results never flicker.
    .sort((a, b) => b.score - a.score || Number(b.active) - Number(a.active) || String(a.decisionId).localeCompare(String(b.decisionId)))
    .slice(0, limit);
}
