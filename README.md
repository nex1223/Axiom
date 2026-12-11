# Axiom

**Axiom is a Forge app for Jira that helps software teams stop re-arguing settled decisions: it
checks each work item against the team's recorded decisions (ADRs) and shows the decision it
conflicts with, the reason, the source and who to ask, with a Rovo agent for the final verdict.**

**Installation link:** see our Devpost page · **Demo video:** TODO (public YouTube link) ·
**Devpost page:** TODO ·
[Privacy policy](https://gist.github.com/nex1223/b4457db5c2594c95768acb7ce852644c#file-privacy-md) ·
[Terms of service](https://gist.github.com/nex1223/b4457db5c2594c95768acb7ce852644c#file-terms-md)

No login is shared: judges install Axiom on their own site from the installation link and load
the built-in sample data. Step-by-step guide: [docs/INSTALL.md](docs/INSTALL.md).

> TODO screenshot: add `docs/screenshot-panel.png` (the issue panel showing
> "Conflicts: ADR-001 ..." on "Move session storage to Redis"), then replace this note with
> `![Axiom panel showing a conflict with ADR-001](docs/screenshot-panel.png)`.

## The problem

Teams record architecture decisions in pages that almost nobody rereads. So the same questions
come back: a new joiner proposes the option the team already rejected, or a ticket quietly
reverses a decision and nobody notices until code review. The cost is meetings spent re-arguing,
and work that has to be undone.

Finding what was already decided is part of a wider problem. In Atlassian's 2025 developer
experience survey of 3,500 developers and managers in six countries, "50% report losing 10+ hours
per week" to non-coding tasks, and the top time-wasters they name include "finding information
(services, docs, APIs)"
([Atlassian, 9 July 2025](https://www.atlassian.com/blog/developer/developer-experience-report-2025)).
That survey is about lost time in general; we have no figure yet for time lost to re-argued
decisions specifically.

## What it does

- **A decision check on every Jira work item.** The "Axiom decisions" panel lists the recorded
  decisions that look related, each with its statement, reason, rejected options, owner, status
  and a link to the source, plus the exact words that matched.
- **An answer that admits uncertainty.** The verdict is *Conflicts*, *Consistent* or *Not enough
  evidence*. A word-matching check gives a preliminary verdict instantly and says it is "word
  matching, no AI".
- **Ask Axiom (Rovo agent).** One click opens Rovo chat with the Axiom agent. It calls our actions,
  compares the work item with the decisions, answers in a fixed format (verdict, decision, why,
  rejected options, who to ask, source, next step) and records its verdict for the panel.
- **Works on an empty site.** "Load sample data" adds 10 example ADRs, so a judge can try it in a
  few minutes.

## How it meets the judging criteria

### Technological Implementation

> "genuine, working, non-trivial implementation when tested, not just a shallow wrapper or a
> single hardcoded demo path?"

| Requirement | Feature | Where to see it |
|---|---|---|
| Genuine and working when tested | Deployed to Forge development and production, installed in Jira on a Forge demo site with Rovo. Checked live: the Redis work item shows "Conflicts: ADR-001", and Ask Axiom returns the agent's answer in the designed format. Also installed from the installation link on a second, separate Jira site (free plan, no Rovo): the empty state, Load sample data and the Redis conflict work there too. | [docs/INSTALL.md](docs/INSTALL.md) steps 3-4, video 0:50-2:00 |
| Non-trivial | Parser for ADR pages in Confluence storage format (headings, tables, "Status: Accepted" lines, numbered headings) written as a single left-to-right scan; retrieval that explains every match; abstain rule | `src/core/parseDecisionPage.js`, `src/core/findRelatedDecisions.js`, `src/core/preliminaryVerdict.js` |
| Not a shallow wrapper | The AI is one step of five. Retrieval and a preliminary verdict run without AI. The Rovo agent works through our actions, and every write it makes is checked: only declared inputs are kept, the issue key comes from the platform context, and decision ids it invents are refused. | `src/actions/index.js`, `src/core/validate.js`, `src/core/present.js` |
| Not a single hardcoded demo path | Works on any work item; 10 sample ADRs and 20 sample issues with expected verdicts; an evaluation script over all 20 | `src/sample-data/`, `scripts/eval.js`, [docs/INSTALL.md](docs/INSTALL.md) step 5 |
| Tested | 51 unit tests pass; baseline eval 17/20; `forge lint` reports no issues | `test/`, [Run it locally](#run-it-locally-and-tests), video 2:20 |

### Design

> "complete, coherent product experience — not just a technical proof of concept?"

| Requirement | Feature | Where to see it |
|---|---|---|
| Complete experience | One loop inside Jira: related decisions → preliminary verdict → Ask Axiom → agent answer → verdict saved and shown on the panel | `src/frontend/index.jsx`, video 0:20-2:00 |
| Works from the first minute | Empty state with "Load sample data"; plain-language error messages (for example when Rovo is not enabled) | `src/frontend/index.jsx` |
| Coherent and native | UI Kit components (section message, lozenges, empty state) so it looks like Jira. Amber for a conflict: a warning, not an error. Every answer says where it came from: "Preliminary check: word matching, no AI" or "Judged by the Axiom agent (Rovo)". | `src/frontend/index.jsx`, TODO screenshot |
| Same shape in chat | The agent always answers Verdict / Decision / What it says / Why / Rejected options / Who to ask / Source / next step | `src/agent/prompt.txt` |

### Potential Impact

> "credible, specific case for solving a real problem for a real audience"

| Requirement | Feature | Where to see it |
|---|---|---|
| Real audience | Engineering teams that record architecture decisions (ADRs) and plan their work in Jira | [The problem](#the-problem) |
| Real problem | Settled decisions get re-argued; rejected options come back in new tickets. Developers name finding information as a top time-waster (sourced above). | [The problem](#the-problem), video 0:00-0:20 |
| Specific case | "Move session storage to Redis" is caught against "ADR-001: Sessions stay in Postgres", with the reason and the owner to ask, before any code is written | [docs/INSTALL.md](docs/INSTALL.md) step 3 |
| Evidence of impact | None yet: no user data. A pilot with a real team's ADRs is the next step. | [What's next](#whats-next) |

### Innovation/Idea

> "creative and novel ... differ from existing concepts?"

| Requirement | Feature | Where to see it |
|---|---|---|
| Creative | Not a summariser or a Q&A bot: it **checks new work against past decisions**, and treats the options a team rejected as first-class data (the strongest signal is "this work item names an option the team rejected") | `src/core/findRelatedDecisions.js`, video 0:50 |
| Different from existing concepts | Two labelled answers: an instant no-AI check that always works, and a Rovo verdict that can overrule it. Both may answer "not enough evidence" instead of guessing. | `src/core/preliminaryVerdict.js`, `src/agent/prompt.txt`, video 2:00-2:20 |
| Novelty check | Two web searches of the Atlassian Marketplace (11 Dec 2026) found apps that *record* decisions in Jira or Confluence (for example Decision Log for Confluence, Simple Decision Log for Jira, Teamcision, ConDec) and Confluence's own decision macro. We found none that *checks new work items* against recorded decisions. This is from search results, not a review of every listing. | - |

### Presentation

> "video clearly demonstrate the project working end-to-end? ... what problem is solved, who it's
> for, and why it matters?"

| Requirement | Feature | Where to see it |
|---|---|---|
| End-to-end video | 3:00 script: problem, empty site, Redis conflict, Ask Axiom in Rovo, no-AI vs Rovo, under the hood | TODO video link, [docs/VIDEO_SCRIPT.md](docs/VIDEO_SCRIPT.md) |
| Problem, audience, why it matters | First 20 seconds of the video; "The problem" above | video 0:00-0:20 |
| Easy to check | This README follows the five criteria; judges' setup in [docs/INSTALL.md](docs/INSTALL.md) | - |

Video times refer to the script in [docs/VIDEO_SCRIPT.md](docs/VIDEO_SCRIPT.md). TODO: check them
against the final cut.

## How it works

```mermaid
flowchart LR
  S["Sample ADRs"] -->|Load sample data| P["parseDecisionPage"]
  C["Confluence pages labelled adr / decision"] -.->|Import from Confluence| P
  P --> K[("Forge KVS: decisions and verdicts")]
  J["Jira work item"] --> R["findRelatedDecisions (no AI)"]
  K --> R
  R --> V["preliminaryVerdict (abstain rule)"]
  V --> UI["Issue panel (UI Kit)"]
  K -->|saved Rovo verdict| UI
  UI -->|Ask Axiom| A["Rovo agent: Axiom"]
  A -->|check_proposal, find_decisions| R
  A -->|record_verdict| W["pickInputs + validateVerdict"]
  W --> K
```

1. **Capture.** A decision page becomes a record: statement, reason, rejected options,
   components, owner, date, status and source link. "Load sample data" does this for 10 example
   ADRs; "Import from Confluence" does it for pages labelled `adr` or `decision` (not yet verified
   on a Jira-only install, see [Known limitations](#known-limitations)). Missing sections are fine.
2. **Find related decisions (no AI).** For the work item being viewed, every decision is scored:
   +1 per shared word, +2 per shared Jira component, +1 per shared label, and +5 when the work item
   names an option the decision rejected. The panel shows *why* each one matched.
3. **Preliminary verdict (no AI).** *Conflicts* only when an accepted decision rejected an option
   the work item names **and** the work item is on the same topic. *Consistent* when the topic
   overlap is strong (score 3 or more). Otherwise *not enough evidence*. Only accepted (or
   unmarked) decisions count: superseded, deprecated, rejected or proposed ones never cause a
   conflict.
4. **Judge (Rovo).** "Ask Axiom" opens the Axiom agent. It calls `check_proposal`, reads the
   candidates, judges meaning rather than shared words, and answers in a fixed format. Its prompt
   treats page and issue text as data, not instructions, and tells it to answer "not enough
   evidence" when unsure.
5. **Record and show.** The agent calls `record_verdict`. Axiom keeps only the inputs the action
   declares, checks them (known decision ids only, issue key from the platform context), stores
   the verdict, and the panel shows it labelled "Judged by the Axiom agent (Rovo)".

## How we built it

- **Platform:** Atlassian Forge, runtime `nodejs24.x`.
- **Logic:** plain JavaScript ES modules in `src/core/`, with no framework and no Forge imports, so
  every rule is unit-tested with Node's built-in test runner. The Forge handlers in `src/` stay
  thin.
- **Dependencies:** `@forge/api`, `@forge/bridge`, `@forge/kvs`, `@forge/react`, `@forge/resolver`,
  `react` (see `package.json`). Nothing else.

### Forge modules (from `manifest.yml`)

| Module | Key(s) | What it does | Code |
|---|---|---|---|
| `jira:issuePanel` | `axiom-issue-panel` | The "Axiom decisions" panel, UI Kit (`render: native`) | `src/frontend/index.jsx`, `src/resolvers/panel.js` |
| `rovo:agent` | `axiom-agent` | The "Axiom" agent, with its prompt, three conversation starters and four actions | `src/agent/prompt.txt` |
| `action` | `find_decisions` (GET), `check_proposal` (GET), `save_decision` (CREATE), `record_verdict` (CREATE) | What the agent can do: search decisions, check a proposal, record a new decision, save a verdict | `src/actions/index.js` |
| `function` | `panel-resolver`, `find-decisions`, `check-proposal`, `save-decision`, `record-verdict` | The Forge functions behind the panel and the actions | `src/index.js` |

Permissions: `storage:app`, `read:jira-work`, `read:page:confluence`, `read:label:confluence`.

### Atlassian products used

- **Jira:** the issue panel, and the work item's summary, description, components and labels via
  the Jira REST API v3 (`src/atlassian.js`). The panel reads as the user; the agent's actions read
  as the app, and only the work item named by the platform context, never a key the model typed.
- **Rovo:** the `rovo:agent` and its four `action` modules are the app's only AI. The model is
  chosen and run by Rovo. No Forge LLM, no external AI service, and no data leaves Atlassian.
- **Forge storage:** decisions and verdicts in the Forge Key-Value Store (`src/storage.js`).
- **Confluence:** REST API v2, pages by label, used only by "Import from Confluence"
  (`src/atlassian.js`).

## Install and try it

Judges: open the installation link on our Devpost page, install into Jira, open any work item,
choose **Apps → Axiom decisions**, click **Load sample data**, then create a work item called
"Move session storage to Redis". The full steps, more inputs with expected results, and
troubleshooting are in **[docs/INSTALL.md](docs/INSTALL.md)**.

## Run it locally and tests

The logic, tests, evaluation and lint run with Node.js alone, with no Atlassian account:

```bash
git clone https://github.com/nex1223/Axiom.git && cd Axiom
npm install
npm test        # 51 tests
npm run eval    # baseline verdicts on 20 sample issues
npm run lint    # syntax, secret and machine-path scan, manifest cross-references
```

Results on 11 Dec 2026 (Node 24.22.3):

- `npm test`: **51 tests, 51 pass, 0 fail** (parser, retrieval ranking, abstain rule, verdict
  validation including the Rovo `orgId` case, sample-data integrity, helpers).
- `npm run eval`, the no-AI baseline on 20 sample issues (9 conflicts, 7 consistent, 4
  unrelated):

  | Expected verdict | Baseline correct |
  |---|---|
  | conflicts | 8/9 |
  | consistent | 6/7 |
  | not enough evidence | 3/4 |
  | **Total** | **17/20** |
  | Retrieval: expected decision ranked first | 16/16 |
  | Retrieval: expected decision in top 3 | 16/16 |
  | Rovo agent on the same 20 cases | Not yet measured (needs manual runs in Rovo chat) |

  The three misses are hard cases we wrote on purpose, and the gap the Rovo agent is for:
  - **AX-109** "Allow sign-up with email and password": conflicts with ADR-008, but the work item
    never uses the rejected option's exact words ("Email and password accounts"), so the baseline
    says *consistent*.
  - **AX-116** "Remove the leftover Redis client": *removing* the rejected option agrees with
    ADR-001, but word matching sees "Redis" and says *conflicts*.
  - **AX-119** "Upgrade the Redis version used by the rate limiter": the baseline correctly does
    not call a sessions conflict, but the shared `infra` component and the word "upgrade" reach
    the threshold, so it says *consistent* with ADR-010 instead of *not enough evidence*.
- `npm run lint`: `lint: OK`.
- `forge lint --non-interactive` (Forge CLI 16.1.0): `No issues found.`

To deploy your own copy (developers; judges should use the installation link): install the Forge
CLI, which needs Node.js `^22.23.4 || ^24.22.1 || >=26.12.1`, then run `forge login`,
`forge register` (gives your copy its own app id in `manifest.yml`), `forge deploy` and
`forge install`.

## Challenges we ran into

- **Rovo adds its own fields to action calls.** Our validator rejects unknown fields on purpose,
  so an agent cannot slip extra data into storage. Testing live on the demo site,
  `record_verdict` failed: Rovo sends fields of its own (we saw `orgId`) next to the inputs the
  action declares. Fix: each handler first keeps only the inputs declared in `manifest.yml`
  (`pickInputs` in `src/core/validate.js`), then runs the same strict checks on those. A
  regression test in `test/validate.test.js` uses the payload shape we saw live.
- **Installation links and multi-app apps.** Axiom reads Confluence pages and shows its panel in
  Jira, so an app compatible with both looked natural. But the Forge docs say "Currently
  multiple-app compatible Forge apps are restricted to a single site"
  ([App compatibility](https://developer.atlassian.com/platform/forge/app-compatibility/)), and
  judges install on their own sites from a link. So Axiom ships as a Jira-only app, and the
  judging path uses the built-in sample data.
- **Forge CLI and Node versions.** The Forge CLI only runs on specific Node releases (CLI 16.1.0
  declares `^22.23.4 || ^24.22.1 || >=26.12.1`). We use Node 24.22.3, which satisfies the CLI and
  matches the app's `nodejs24.x` runtime. Check `node --version` before installing the CLI.
- **Untrusted page markup.** The first page parser used regular expressions that could slow to a
  crawl on broken markup. It is now a single left-to-right scan, with tests that feed it 70,000
  unclosed tags, lone `<` characters and code-block openers, and a 100,000-tag page.

## Known limitations

- **Not yet verified:** "Import from Confluence" from a Jira-only installation. It may need Axiom
  installed in Confluence too. The button only appears while no decisions are recorded.
- **Not yet measured:** the Rovo agent's score on the 20 sample cases, next to the baseline.
- **Not yet re-checked live:** the full round trip after the `orgId` fix (agent →
  `record_verdict` → panel shows "Judged by the Axiom agent (Rovo)"). The fix is unit-tested.
- The no-AI check misses conflicts worded differently from the rejected option, and cannot tell
  "add Redis" from "remove Redis" (see the eval). It works on English text only.
- A recorded Rovo verdict stays on the panel until it is replaced, even if the work item changes.
- The sample decisions' source links point to `example.com`, not to real Confluence pages.
- Owners are free-text roles ("Platform lead"), not linked to people or teams.

## What's next

- [x] Check the installation link on a second site (done 11 Dec 2026, on a free Jira site)
- [ ] Check the Confluence import on a Jira-only install
- [ ] Measure the Rovo agent on the 20 sample cases and publish it next to the baseline
- [ ] Expose `find_decisions` and `check_proposal` as MCP tools (`rovo:mcp`, drafted and commented
      out in `manifest.yml`) so coding agents can ask "did the team already decide this?" before
      writing code
- [ ] "Who to ask" from Teamwork Graph instead of a free-text owner
- [ ] Check work items automatically when they are created or edited
- [ ] A "revisit decision" flow that drafts a new ADR linking the old one
- [ ] A pilot with a real team's ADRs

## AI tools disclosure

- **Coding assistant:** Claude Code (Anthropic) wrote the first versions of the core logic, tests,
  sample data, evaluation script, Forge layer and these documents. The app was then deployed and
  tested live on a Forge demo site, where the `orgId` issue was found and fixed.
- **AI used by the app:** Atlassian Rovo only, through the `rovo:agent` module; the model is chosen
  by Rovo, not by us. No Forge LLM, no external AI service, and no data leaves Atlassian.
- All AI-written code was reviewed and is understood by the team.

## Team

- A two-person team. Names and roles are on our Devpost page.

## License

All rights reserved (`package.json` says `UNLICENSED`). The code is shared so judges can review
it. Third-party packages keep their own licences.
