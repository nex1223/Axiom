// The "Axiom decisions" Jira issue panel, built with UI Kit (@forge/react).
// It shows: a verdict badge, the related decisions (with reason, owner and source link),
// an "Ask Axiom" button that opens the Rovo agent, and an empty state on a fresh site.
// All text from pages and issues is rendered as plain text by UI Kit, never as HTML.

import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button, EmptyState, Heading, Inline, Link, Lozenge, SectionMessage, Spinner, Stack, Text,
} from '@forge/react';
import { invoke, rovo } from '@forge/bridge';

const AGENT = { type: 'forge', agentName: 'Axiom', agentKey: 'axiom-agent' };

// How each verdict looks. Amber for a conflict: a warning, not an error.
const VERDICT_LOOK = {
  conflicts: { appearance: 'warning', lozenge: 'warning', label: 'Conflicts' },
  consistent: { appearance: 'success', lozenge: 'success', label: 'Consistent' },
  not_enough_evidence: { appearance: 'information', lozenge: 'neutral', label: 'Not enough evidence' },
};

const STATUS_LOOK = {
  accepted: 'success', proposed: 'information', superseded: 'neutral', deprecated: 'neutral', rejected: 'danger', unknown: 'neutral',
};

function VerdictMessage({ verdict, candidates }) {
  const look = VERDICT_LOOK[verdict.verdict] || VERDICT_LOOK.not_enough_evidence;
  const decision = candidates.find((c) => c.decisionId === verdict.decisionId);
  const title = decision ? `${look.label}: ${decision.decisionId} ${decision.statement}` : look.label;
  return (
    <SectionMessage appearance={look.appearance} title={title}>
      <Text>{verdict.reason}</Text>
      <Inline space="space.100" alignBlock="center">
        <Lozenge appearance={look.lozenge}>{look.label}</Lozenge>
        <Text size="small">{verdict.source === 'rovo' ? 'Judged by the Axiom agent (Rovo)' : 'Preliminary check: word matching, no AI'}</Text>
      </Inline>
    </SectionMessage>
  );
}

function DecisionCard({ d }) {
  return (
    <Stack space="space.050">
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Lozenge appearance={STATUS_LOOK[d.status] || 'neutral'}>{d.status}</Lozenge>
        <Text weight="bold">{d.title || d.decisionId}</Text>
      </Inline>
      <Text>{d.statement}</Text>
      {d.reason ? <Text size="small">Why: {d.reason}</Text> : null}
      {d.rejectedOptions.length ? <Text size="small">Rejected: {d.rejectedOptions.join(', ')}</Text> : null}
      <Text size="small">Ask: {d.owner || 'owner not recorded'}{d.date ? ` · decided ${d.date}` : ''}</Text>
      {d.sourceUrl ? <Link href={d.sourceUrl} openNewTab>Open the source page</Link> : null}
      <Text size="small" color="color.text.subtlest">
        Matched: {[...d.rejectedOptionHits.map((o) => `rejected option "${o}"`), ...d.matchedTerms, ...d.matchedComponents].join(', ') || 'none'}
      </Text>
    </Stack>
  );
}

const App = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setError('');
    try {
      const result = await invoke('getPanelData');
      if (result?.error) setError(result.error);
      setData(result);
    } catch (e) {
      setError('Axiom could not load decisions for this issue.');
    }
  };

  useEffect(() => { load(); }, []);

  const run = async (name) => {
    setBusy(true);
    try {
      await invoke(name);
      await load();
    } catch (e) {
      setError(name === 'importFromConfluence'
        ? 'Import failed. Check that Axiom is also installed in Confluence and that pages are labelled "adr" or "decision".'
        : 'Loading sample data failed.');
    }
    setBusy(false);
  };

  const askAxiom = async () => {
    if (!(await rovo.isEnabled())) {
      setError('Rovo is not enabled on this site, so the Axiom agent is unavailable. The preliminary check above still works.');
      return;
    }
    await rovo.open({ ...AGENT, prompt: `Check ${data.issueKey} against our recorded decisions and record your verdict.` });
  };

  if (error && !data) return <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage>;
  if (!data) return <Spinner label="Loading decisions" />;

  // Fresh site: nothing recorded yet.
  if (data.decisionCount === 0) {
    return (
      <EmptyState
        header="No decisions recorded yet"
        description='Axiom checks issues against your team decisions. Import Confluence pages labelled "adr" or "decision", or load 10 sample decisions to try it.'
        isLoading={busy}
        primaryAction={<Button appearance="primary" onClick={() => run('loadSampleData')}>Load sample data</Button>}
        secondaryAction={<Button onClick={() => run('importFromConfluence')}>Import from Confluence</Button>}
      />
    );
  }

  const verdict = data.savedVerdict || data.preliminary;
  return (
    <Stack space="space.200">
      {error ? <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage> : null}
      <VerdictMessage verdict={verdict} candidates={data.candidates} />
      <Inline space="space.100">
        <Button appearance="primary" onClick={askAxiom}>Ask Axiom</Button>
        <Button onClick={load}>Refresh</Button>
      </Inline>
      <Heading size="small">Related decisions</Heading>
      {data.candidates.length
        ? data.candidates.map((d) => <DecisionCard key={d.decisionId} d={d} />)
        : <Text>No recorded decision looks related to this issue ({data.decisionCount} recorded).</Text>}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
