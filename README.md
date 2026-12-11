# Axiom

**Axiom helps software teams stop re-arguing settled decisions: it checks Jira issues against the
team's recorded decisions (ADR pages in Confluence) and shows the conflicting decision, its reason,
its source page and the owner to ask.**

TODO: [Installation link](TODO) · [Demo video, public on YouTube (TODO length)](TODO) · [Devpost entry](TODO)
No login is shared: judges install Axiom on their own site from the installation link (steps below).

TODO: screenshot of the issue panel showing a conflict (`docs/screenshot-panel.png`).

## The problem

Teams record architecture decisions in Confluence pages that almost nobody rereads. So the same
questions come back: a new joiner proposes the option the team already rejected, or a ticket quietly
reverses a decision and nobody notices until review. The cost is meetings spent re-arguing, and work
that has to be undone.

TODO: one sourced number on the cost of re-litigated decisions or ADR adoption (no invented stats).

## What it does

- **Related decisions on every Jira issue:** the "Axiom decisions" panel lists the recorded
  decisions that look related, each with its statement, reason, rejected options, owner, status and
  a link to the source page. No AI is needed for this part, so it always works.
- **A verdict, with an honest "don't know":** *conflicts*, *consistent* or *not enough evidence*.
  A word-matching check gives a preliminary verdict straight away; the Rovo agent gives the real one.
- **Ask Axiom (Rovo agent):** one click opens Rovo chat with the Axiom agent, which compares the
  issue with the decisions, explains the conflict and records its verdict back on the panel.
- **Works on an empty site:** "Load sample data" adds 10 example ADRs, so anyone can try it in a
  minute; "Import from Confluence" reads pages labelled `adr` or `decision`.

| Judging criterion (20% each) | How we meet it | Where to see it |
|---|---|---|
| Technological Implementation | Tested parser for ADR pages, deterministic retrieval with explained matches, abstain rule, strict validation of every agent write, Rovo agent + 4 actions | `src/core/`, `test/`, `manifest.yml`, TODO video time |
| Design | One loop inside Jira: related decisions → verdict → Ask Axiom → verdict saved on the panel. Native UI Kit look, real empty state | `src/frontend/index.jsx`, TODO screenshots |
| Potential Impact | Audience: engineering teams that keep ADRs in Confluence. TODO: sourced number | "The problem" above |
| Innovation / Idea | Not a summariser: it *checks new work against past decisions*, and says "not enough evidence" instead of guessing | TODO video time |
| Presentation | TODO: video under 5 minutes, public on YouTube; this README follows the five criteria | TODO |

## How it works

```mermaid
flowchart LR
  C[Confluence pages<br/>labelled adr / decision] -->|import| P[parseDecisionPage]
  S[Sample ADRs] -->|load sample data| P
  P --> K[(Forge KVS<br/>decision records)]
  J[Jira issue] --> R[findRelatedDecisions<br/>no AI]
  K --> R
  R --> V[preliminaryVerdict<br/>abstain rule]
  V --> UI[Issue panel<br/>UI Kit]
  UI -->|Ask Axiom| A[Rovo agent Axiom]
  A -->|check_proposal / find_decisions| R
  A -->|record_verdict| X[validateVerdict] --> K
```

1. **Capture.** A Confluence page with ADR-style headings (Status, Context, Decision, Alternatives
   considered, Consequences, Owner) becomes a decision record: statement, reason, rejected options,
   components, owner, date, status and source link. Missing sections are fine.
2. **Retrieve (no AI).** For each issue, every decision is scored: +1 per shared word, +2 per shared
   Jira component, +1 per shared label, and +5 when the issue names an option the decision rejected.
   The panel shows *why* each decision matched.
3. **Preliminary verdict (no AI).** *Conflicts* only when an accepted decision rejected an option the
   issue names **and** the issue is on the same topic; *consistent* when the topic overlap is strong;
   otherwise *not enough evidence*. Superseded or proposed decisions never cause a conflict.
4. **Judge (Rovo).** The Axiom agent calls `check_proposal`, reads the candidates, decides, and calls
   `record_verdict`. Its prompt treats page and issue text as data, not instructions, and tells it to
   abstain when unsure. Every write is checked by `validateVerdict` (no unknown fields, no invented
   decision ids, issue key taken from the platform context).

## How we built it

- **Platform:** Atlassian Forge, Node.js 24 runtime (`nodejs24.x`).
- **UI:** UI Kit (`@forge/react`) Jira issue panel, so it looks native.
- **AI:** a Rovo agent (`rovo:agent`) with four actions: `find_decisions`, `check_proposal`,
  `save_decision`, `record_verdict`. No Forge LLM.
- **Data:** Forge Key-Value Store (`@forge/kvs`); Confluence REST API v2 (pages for a label);
  Jira REST API v3 (issue fields).
- **Logic:** plain JavaScript in `src/core/` with no framework and no Forge imports, so every rule
  is unit-tested with Node's built-in test runner. Forge handlers in `src/` stay thin.

## Run it locally

The logic, tests and evaluation run with Node.js alone (22 or 24), no Atlassian account needed:

```bash
git clone TODO-repo-url && cd axiom-codegeist
npm install
npm test          # unit tests
npm run eval      # baseline verdicts on 20 sample issues
npm run lint      # syntax, secret/path scan, manifest cross-references
```

To run it in Jira (needs an Atlassian account and the Forge CLI; the CLI needs Node.js 22.23.4+ or
24.22.1+):

```bash
npm install -g @forge/cli@latest
forge login               # with an Atlassian API token (scoped, app: Forge)
forge register axiom      # writes the real app id into manifest.yml
forge deploy
forge install --demo-site # Forge demo site: Jira, Confluence and Rovo included
```

Then open any Jira issue, add the **Axiom decisions** panel, and press **Load sample data**.

TODO: judge installation steps (installation link, installing into Confluence too, enabling the
Axiom agent in Rovo chat).

## Testing and evaluation

- 50 automated tests: `npm test` (parser, retrieval ranking, abstain rule, verdict validation,
  sample-data integrity, helpers).
- Evaluation on 20 sample issues (9 conflicts, 7 consistent, 4 unrelated): `npm run eval`.
  - **Baseline (word matching, no AI): 17/20 verdicts correct**; retrieval puts the right decision
    first in 16/16 cases that have one.
  - The 3 misses are the hard cases we wrote on purpose: a conflict worded differently from the
    rejected option (AX-109), an issue that *removes* the rejected option (AX-116), and an issue that
    names an option rejected for a different topic (AX-119). This is the gap the Rovo agent is for.
  - TODO: Rovo agent result on the same 20 cases (run by hand on the demo site).

## Challenges we ran into

- **Untrusted page markup:** the first parser used regular expressions that could slow to a crawl on
  broken markup. It is now a single left-to-right scan, with a test that feeds it 70,000 unclosed tags and
  code-block openers.
- TODO: Forge and Rovo challenges from the deploy spike.

## Known limitations

- The no-AI matcher misses conflicts worded differently from the rejected option, and cannot tell
  "add Redis" from "remove Redis" (see the eval).
- Sample decisions link to `example.com`, not to real Confluence pages.
- The Forge layer is written from the documentation and has not yet been deployed (TODO: remove once
  the spike passes).

## What's next

- [ ] Deploy spike: agent → `record_verdict` → panel, and the installation link on a second site
- [ ] Rovo agent eval on the 20 sample cases
- [ ] Expose `find_decisions` and `check_proposal` as MCP tools (`rovo:mcp`) for coding agents
- [ ] "Who to ask" from Teamwork Graph

## AI tools disclosure

- **Coding assistants:** Claude Code (Anthropic, Claude Opus 5.5) wrote the first version of the
  core logic, tests, sample data, eval script and the draft Forge layer, working from the Forge
  documentation. TODO: keep this list accurate as the work continues.
- **Models used by the app:** the Axiom agent runs on Rovo (Atlassian-hosted; the model is chosen by
  Rovo, not by us). No Forge LLM.
- All AI-written code was reviewed and is understood by the team.

## Team

- TODO: name, role, link

## License

TODO: choose a license that fits the Codegeist rules. Third-party code keeps its own license.
