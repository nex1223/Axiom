// Handlers for the four Rovo actions declared in manifest.yml.
//
// Forge calls each one with (payload, context). Per the Forge "Action" docs:
//   - payload holds the action inputs the agent filled in (these can be wrong or invented)
//   - payload.context holds platform identifiers such as context.jira.issueKey (reliable)
// Whatever we return (string or JSON) goes back to the agent, which turns it into an answer.
// Errors are returned as data, so the agent can fix its inputs and try again.

import {
  findRelatedDecisions, preliminaryVerdict, presentCandidate,
  validateVerdict, validateDecisionInput, resolveIssueKey,
  pickInputs, VERDICT_INPUTS, DECISION_INPUTS,
} from '../core/index.js';
import { listDecisions, getDecision, saveDecision as storeDecision, saveVerdict } from '../storage.js';
import { fetchIssue } from '../atlassian.js';

const EMPTY_NOTE = 'No decisions are recorded yet. An admin can import ADR pages or load sample data from the Axiom panel on any Jira issue.';
const MAX_TEXT = 5000;

// Separates the platform's context from the agent's inputs. Rovo also adds fields of its own
// (for example "orgId"), so only the inputs this action declares in manifest.yml are kept.
function split(payload, keys) {
  const platform = payload?.context || {};
  return { inputs: pickInputs(payload, keys), platform };
}

function text(value) {
  return typeof value === 'string' ? value.slice(0, MAX_TEXT) : '';
}

// The issue key from the platform context, if Rovo was opened on a Jira issue.
function contextIssueKey(platform) {
  const key = platform?.jira?.issueKey;
  return typeof key === 'string' ? key : '';
}

// find_decisions: { query }
export async function findDecisions(payload) {
  const { inputs } = split(payload, ['query']);
  const query = text(inputs.query);
  if (!query.trim()) return { decisions: [], errors: ['query is required'] };

  const decisions = await listDecisions();
  if (!decisions.length) return { decisions: [], note: EMPTY_NOTE };

  const ranked = findRelatedDecisions({ summary: query }, decisions, { limit: 5 });
  return {
    decisions: ranked.map(presentCandidate),
    note: ranked.length ? '' : 'No recorded decision matches these words.',
  };
}

// check_proposal: { proposal, issueKey? }
export async function checkProposal(payload) {
  const { inputs, platform } = split(payload, ['proposal', 'issueKey']);
  const proposal = text(inputs.proposal);
  if (!proposal.trim()) return { errors: ['proposal is required'] };

  let issue = { summary: proposal, description: '', components: [], labels: [] };
  // Only read the issue named by the platform context (the one the user is looking at).
  // An issue key typed by the agent is never fetched, so it cannot read other issues as the app.
  const key = resolveIssueKey(inputs.issueKey, contextIssueKey(platform));
  if (key.ok && key.issueKey === contextIssueKey(platform).toUpperCase()) {
    try {
      const fetched = await fetchIssue(key.issueKey, { useApp: true });
      issue = { ...fetched, description: `${fetched.description}\n${proposal}` };
    } catch {
      // Fall back to the proposal text alone.
    }
  }

  const decisions = await listDecisions();
  if (!decisions.length) return { candidates: [], note: EMPTY_NOTE };

  const candidates = findRelatedDecisions(issue, decisions, { limit: 5 });
  return {
    issueKey: key.ok ? key.issueKey : null,
    preliminaryVerdict: preliminaryVerdict(issue, candidates),
    candidates: candidates.map(presentCandidate),
  };
}

// save_decision: { title, statement, reason, rejectedOptions?, owner?, components? }
export async function saveDecision(payload) {
  const { inputs } = split(payload, DECISION_INPUTS);
  const check = validateDecisionInput(inputs);
  if (!check.ok) return { saved: false, errors: check.errors };

  if (await getDecision(check.value.id)) {
    return { saved: false, errors: [`a decision with id ${check.value.id} already exists; use a different title`] };
  }
  const record = { ...check.value, date: new Date().toISOString().slice(0, 10) };
  await storeDecision(record);
  return { saved: true, decision: record };
}

// record_verdict: { issueKey, verdict, decisionId?, reason }
export async function recordVerdict(payload) {
  const { inputs, platform } = split(payload, VERDICT_INPUTS);
  const key = resolveIssueKey(inputs.issueKey, contextIssueKey(platform));
  if (!key.ok) return { saved: false, errors: [key.error] };

  const decisions = await listDecisions();
  const check = validateVerdict({ ...inputs, issueKey: key.issueKey }, { knownDecisionIds: decisions.map((d) => d.id) });
  if (!check.ok) return { saved: false, errors: check.errors };

  await saveVerdict({ ...check.value, recordedAt: new Date().toISOString(), source: 'rovo' });
  return { saved: true, verdict: check.value, message: `Saved. The Axiom panel on ${key.issueKey} now shows this verdict.` };
}
