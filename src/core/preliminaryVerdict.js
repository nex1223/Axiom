// A deterministic first opinion on an issue, before any AI is asked.
// It is the baseline the Rovo agent has to beat, and the fallback when Rovo is not available.
//
// Rules, in order:
//   1. conflicts:  an ACTIVE decision rejected an option the issue names, and the issue is
//                  on the same topic (at least MIN_TOPIC_FOR_CONFLICT topic points).
//   2. consistent: an ACTIVE decision is clearly on the same topic (topic points >= MIN_SCORE)
//                  and the issue names none of the options it rejected.
//   3. not_enough_evidence: everything else. This is the abstain rule: weak overlap is not
//                  treated as an answer.
//
// returns { verdict, decisionId, reason, signals }

export const MIN_SCORE = 3;
export const MIN_TOPIC_FOR_CONFLICT = 1;

function signalsOf(c) {
  if (!c) return { score: 0, topicScore: 0, matchedTerms: [], matchedComponents: [], matchedLabels: [], rejectedOptionHits: [] };
  return {
    score: c.score,
    topicScore: c.topicScore,
    matchedTerms: c.matchedTerms,
    matchedComponents: c.matchedComponents,
    matchedLabels: c.matchedLabels,
    rejectedOptionHits: c.rejectedOptionHits,
  };
}

export function preliminaryVerdict(issue, candidates, { minScore = MIN_SCORE, minTopicForConflict = MIN_TOPIC_FOR_CONFLICT } = {}) {
  const active = (Array.isArray(candidates) ? candidates : []).filter((c) => c.active);

  const conflict = active.find((c) => c.rejectedOptionHits.length > 0 && c.topicScore >= minTopicForConflict);
  if (conflict) {
    const option = conflict.rejectedOptionHits[0];
    return {
      verdict: 'conflicts',
      decisionId: conflict.decisionId,
      reason: `The issue proposes "${option}", which ${conflict.decisionId} rejected. ${conflict.decisionId}: ${conflict.decision.statement}`,
      signals: signalsOf(conflict),
    };
  }

  const best = [...active].sort((a, b) => b.topicScore - a.topicScore || b.score - a.score)[0];
  if (best && best.topicScore >= minScore && best.rejectedOptionHits.length === 0) {
    return {
      verdict: 'consistent',
      decisionId: best.decisionId,
      reason: `On the same topic as ${best.decisionId} (shared: ${best.matchedTerms.join(', ') || 'components'}) and names none of the options it rejected.`,
      signals: signalsOf(best),
    };
  }

  return {
    verdict: 'not_enough_evidence',
    decisionId: null,
    reason: best
      ? `The closest decision, ${best.decisionId}, only overlaps weakly (topic score ${best.topicScore}, needs ${minScore}).`
      : 'No settled decision shares enough with this issue.',
    signals: signalsOf(best),
  };
}
