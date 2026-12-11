// Backend for the Jira issue panel. The UI calls these with invoke('<name>') from @forge/bridge.
// Each function: read from Jira / storage -> call src/core -> return plain data.

// makeResolver({ name: fn }) is the documented one-step form of new Resolver() + define().
// It is a named export, so this file also loads under plain Node (the class is a CommonJS
// default export, which only the Forge bundler unwraps).
import { makeResolver } from '@forge/resolver';
import { parseDecisionPage, findRelatedDecisions, preliminaryVerdict, presentCandidate } from '../core/index.js';
import { decisionPages } from '../sample-data/index.js';
import { listDecisions, saveDecisions, getVerdict } from '../storage.js';
import { fetchIssue, fetchDecisionPages } from '../atlassian.js';

// Everything the panel shows for the issue being viewed.
async function getPanelData({ context }) {
  // The issue key comes from the platform context (issue panel "extension" data), never the UI.
  const issueKey = context?.extension?.issue?.key;
  if (!issueKey) return { error: 'This panel only works on a Jira issue.' };

  const [issue, decisions, savedVerdict] = await Promise.all([fetchIssue(issueKey), listDecisions(), getVerdict(issueKey)]);
  const candidates = findRelatedDecisions(issue, decisions, { limit: 5 });

  return {
    issueKey,
    decisionCount: decisions.length,
    candidates: candidates.map(presentCandidate),
    preliminary: preliminaryVerdict(issue, candidates),
    savedVerdict: savedVerdict || null, // recorded by the Rovo agent through record_verdict
  };
}

// "Load sample data": 10 example ADRs so a fresh site (like a judge's) has something to check.
// Same ids every time, so pressing it twice just overwrites the same records.
async function loadSampleData() {
  const records = decisionPages.map(parseDecisionPage);
  const saved = await saveDecisions(records);
  return { saved };
}

// "Import from Confluence": pages labelled adr / decision -> decision records.
async function importFromConfluence() {
  const pages = await fetchDecisionPages();
  const records = pages.map(parseDecisionPage).filter((d) => d.statement);
  const saved = await saveDecisions(records);
  return { found: pages.length, saved };
}

// The names here are the ones the UI passes to invoke('...').
export const panelResolver = makeResolver({ getPanelData, loadSampleData, importFromConfluence });
