// Decision Space, the pure part: runs Axiom's engine (src/core) and turns its output into what
// the page draws. No DOM and no three.js here, so `npm test` in site/ checks it with Node.
//
// Nothing is re-implemented: retrieval and the verdict come from the same functions the Jira
// panel's resolver calls (src/resolvers/panel.js), with the same limit of 5 related decisions.

import { findRelatedDecisions, preliminaryVerdict, WEIGHTS, MIN_SCORE, MIN_TOPIC_FOR_CONFLICT } from '../../src/core/index.js';
import { splitList } from '../../src/core/text.js';

export { WEIGHTS, MIN_SCORE, MIN_TOPIC_FOR_CONFLICT };

export const PANEL_LIMIT = 5;

export const VERDICT_LABEL = {
  conflicts: 'Conflicts',
  consistent: 'Consistent',
  not_enough_evidence: 'Not enough evidence',
};

// The page's colour role for each verdict: orange is used for conflicts and nothing else.
export const VERDICT_TONE = { conflicts: 'conflict', consistent: 'hold', not_enough_evidence: 'quiet' };

// What a person types becomes the issue shape the engine expects.
export function toIssue({ key = '', summary = '', description = '', components = '', labels = '' } = {}) {
  const list = (v) => (Array.isArray(v) ? v.map(String) : splitList(v));
  return { key, summary: String(summary), description: String(description), components: list(components), labels: list(labels) };
}

// One check, exactly as the panel runs it: related decisions, then the no-AI verdict.
export function check(issue, decisions) {
  const candidates = findRelatedDecisions(issue, decisions, { limit: PANEL_LIMIT });
  const verdict = preliminaryVerdict(issue, candidates);
  const cited = candidates.find((c) => c.decisionId === verdict.decisionId) || null;
  return { issue, candidates, verdict, cited };
}

// Where a candidate's score comes from. The parts always add up to candidate.score.
export function breakdown(c) {
  return [
    { kind: 'rejected', label: 'Rejected option named', points: c.rejectedOptionHits.length * WEIGHTS.rejectedOption, items: c.rejectedOptionHits },
    { kind: 'words', label: 'Shared words', points: c.matchedTerms.length * WEIGHTS.keyword, items: c.matchedTerms },
    { kind: 'components', label: 'Shared components', points: c.matchedComponents.length * WEIGHTS.component, items: c.matchedComponents },
    { kind: 'labels', label: 'Shared labels', points: c.matchedLabels.length * WEIGHTS.label, items: c.matchedLabels },
  ];
}

// The rule in src/core/preliminaryVerdict.js that produced the verdict, in words.
export function ruleFor(verdict) {
  if (verdict === 'conflicts') {
    return `Conflict rule: an accepted decision rejected an option this work item names, and the work item shares its topic (topic score ${MIN_TOPIC_FOR_CONFLICT} or more).`;
  }
  if (verdict === 'consistent') {
    return `Consistency rule: an accepted decision shares the topic strongly (topic score ${MIN_SCORE} or more) and none of its rejected options is named.`;
  }
  return `Abstain rule: no accepted decision clears either bar, so Axiom says so instead of guessing.`;
}

// One sentence on what to do next, in the same spirit as the Rovo agent's answers.
export function nextStep(verdict, decision) {
  const id = decision?.id;
  if (verdict === 'conflicts' && id) {
    return `Follow ${id}, or raise a "revisit ${id}" proposal with the ${decision.owner || 'decision owner'} before any code is written.`;
  }
  if (verdict === 'consistent' && id) return `Go ahead: this work stays within ${id}.`;
  return 'No settled decision clearly applies. If this work makes a new decision, record it.';
}

// "ADR-001: Sessions stay in Postgres" -> "Sessions stay in Postgres".
export function shortTitle(d) {
  const title = String(d?.title || '');
  const id = String(d?.id || '');
  if (id && title.startsWith(id)) return title.slice(id.length).replace(/^[\s:.\-–]+/, '') || id;
  return title || id;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "2026-03-14" -> "14 Mar 2026", read from the string itself (a Date would shift it by time zone).
export function formatDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!m || +m[2] < 1 || +m[2] > 12) return String(iso || '');
  return `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}`;
}

// The 20 sample issues through the same check, scored like scripts/eval.js.
export function evaluate(issues, decisions) {
  const rows = issues.map((issue) => {
    const { candidates, verdict } = check(issue, decisions);
    const expected = { verdict: issue.expected.verdict, decisionId: issue.expected.decisionId ?? null };
    const got = { verdict: verdict.verdict, decisionId: verdict.decisionId ?? null };
    const ranked = candidates.map((c) => c.decisionId);
    return {
      key: issue.key,
      summary: issue.summary,
      note: issue.note || '',
      expected,
      got,
      pass: got.verdict === expected.verdict && got.decisionId === expected.decisionId,
      top1: expected.decisionId ? ranked[0] === expected.decisionId : null,
      top3: expected.decisionId ? ranked.slice(0, 3).includes(expected.decisionId) : null,
    };
  });
  const classes = Object.keys(VERDICT_LABEL).map((v) => {
    const group = rows.filter((r) => r.expected.verdict === v);
    return { verdict: v, passed: group.filter((r) => r.pass).length, total: group.length };
  });
  const ranked = rows.filter((r) => r.top1 !== null);
  return {
    rows,
    classes,
    passed: rows.filter((r) => r.pass).length,
    total: rows.length,
    top1: ranked.filter((r) => r.top1).length,
    top3: ranked.filter((r) => r.top3).length,
    rankedTotal: ranked.length,
  };
}

// Where each decision stands on the plan: a ring around the work item being checked, in id
// order like a clock face, starting front left. Scene units; the 3D model and the 2D plan share it.
export function ringLayout(decisions, { start = -0.3 * Math.PI } = {}) {
  const ids = decisions.map((d) => d.id).sort((a, b) => String(a).localeCompare(String(b), 'en', { numeric: true }));
  const n = Math.max(ids.length, 1);
  const radius = Math.max(5.2, n * 0.55);
  const out = {};
  ids.forEach((id, i) => {
    const angle = start + (i / n) * Math.PI * 2;
    out[id] = { x: Math.sin(angle) * radius, z: Math.cos(angle) * radius, angle, radius };
  });
  return out;
}

// Rejected options lie just outside their decision, side by side along the ring.
export function pebblePositions(spot, count) {
  const r = spot.radius + 1.05;
  const tx = Math.cos(spot.angle);
  const tz = -Math.sin(spot.angle);
  return Array.from({ length: count }, (_, j) => {
    const t = (j - (count - 1) / 2) * 0.42;
    return { x: Math.sin(spot.angle) * r + tx * t, z: Math.cos(spot.angle) * r + tz * t };
  });
}

// Block height on the model: topic score lifts a decision, and the collar marks MIN_SCORE.
export const LIFT = { base: 0.34, perPoint: 0.3, max: 3.4 };

export function liftFor(topicScore) {
  return Math.min(LIFT.base + Math.max(0, topicScore) * LIFT.perPoint, LIFT.max);
}

export function collarHeight() {
  return LIFT.base + MIN_SCORE * LIFT.perPoint;
}

// Everything the stage (3D or 2D) needs for one check, decision by decision.
export function stageState(result, decisions) {
  const { candidates, verdict } = result;
  const rankOf = new Map(candidates.map((c, i) => [c.decisionId, i]));
  return {
    verdict: verdict.verdict,
    tone: VERDICT_TONE[verdict.verdict] || 'quiet',
    citedId: verdict.decisionId || null,
    items: decisions.map((d) => {
      const rank = rankOf.has(d.id) ? rankOf.get(d.id) : -1;
      const c = rank >= 0 ? candidates[rank] : null;
      return {
        id: d.id,
        status: d.status,
        settled: d.status === 'accepted' || d.status === 'unknown',
        rank,
        score: c ? c.score : 0,
        topicScore: c ? c.topicScore : 0,
        lift: c ? liftFor(c.topicScore) : LIFT.base,
        hits: c ? c.rejectedOptionHits : [],
        cited: d.id === verdict.decisionId,
      };
    }),
  };
}

// The same decisions before any answer: the plan drawing shown while the 3D model loads, so the
// model can deliver the answer itself instead of repeating one already on screen.
export function quietState(state) {
  return {
    ...state,
    citedId: null,
    items: state.items.map((i) => ({ ...i, rank: -1, score: 0, topicScore: 0, lift: LIFT.base, hits: [], cited: false })),
  };
}
