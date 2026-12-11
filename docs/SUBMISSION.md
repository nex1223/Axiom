# Devpost submission draft: Axiom

Draft text for every field of the Codegeist 2026 Devpost form. Paste it field by field.
Devpost does not resolve relative links: every link pasted into the form must be a full URL.
Replace each TODO before submitting.

Our internal deadline: Tue 22 Dec 2026, 18:00 IST. Hard deadline: "Tuesday, December 22, 2026
(12:00 pm Pacific Time)".

---

## Project name

Axiom

## Elevator pitch / tagline (170 of 200 characters)

Axiom checks Jira work items against your team's recorded decisions and flags conflicts, with the reason, the source and who to ask. A Rovo agent gives the final verdict.

Alternative (188 characters):

A Forge app for Jira that checks each work item against your team's recorded decisions (ADRs) and shows the conflicting decision, why it was made and who to ask, with a Rovo agent verdict.

## Links

| Field | Value |
|---|---|
| Installation link | The production installation link (Jira, "sharing with anyone"): copy it from `docs/TEAMMATE_CHECKLIST.md` or section 5 of `AXIOM_CODEGEIST_2026_MASTER_PLAN.md`. |
| Video demo link | TODO: public YouTube URL (under 5 minutes) |
| Code repository | https://github.com/nex1223/Axiom |
| Privacy policy | https://gist.github.com/nex1223/b4457db5c2594c95768acb7ce852644c#file-privacy-md |
| Terms of service | https://gist.github.com/nex1223/b4457db5c2594c95768acb7ce852644c#file-terms-md |

---

## About the project (story)

### Inspiration

Architecture decision records are a good habit, but a page nobody rereads does not stop the next
ticket from proposing the option the team rejected last spring. The decision exists; it just is
not there when the work is planned. We wanted the decision to show up on the Jira work item
itself, before anyone writes code, with the reason and the person to ask.

The name: an axiom is a statement a group agrees to treat as settled.

### What it does

Axiom adds an "Axiom decisions" panel to every Jira work item.

- It lists the team's recorded decisions that look related to the work item, each with its
  statement, reason, rejected options, owner, status and a link to the source, plus the words
  that matched.
- It gives a verdict: **Conflicts**, **Consistent** or **Not enough evidence**. The first verdict
  is an instant word-matching check that needs no AI and says so on screen.
- **Ask Axiom** opens Rovo chat with our Axiom agent. The agent calls our actions, compares the
  work item with the candidate decisions, and answers in a fixed format: verdict, decision, what
  it says, why it was decided, rejected options, who to ask, source, and a next step. It then
  records its verdict, and the panel shows it labelled "Judged by the Axiom agent (Rovo)".
- On an empty site, **Load sample data** adds 10 example decisions, so anyone can try it in a few
  minutes.

Example from our demo site: a work item "Move session storage to Redis" ("Logins feel slow. Let's
move user sessions from Postgres to Redis.") is flagged straight away: it conflicts with ADR-001,
"Sessions stay in Postgres", which lists Redis as a rejected option.

### How we built it

- **Atlassian Forge**, runtime `nodejs24.x`. Modules: `jira:issuePanel` (the panel, built with
  UI Kit), `rovo:agent` (the Axiom agent), four `action` modules (`find_decisions`,
  `check_proposal`, `save_decision`, `record_verdict`) and the Forge functions behind them.
- **Jira REST API v3** for the work item's summary, description, components and labels.
  **Forge Key-Value Store** for decisions and verdicts.
- **Rovo** is the only AI. No Forge LLM, no external AI service, and no data leaves Atlassian.
- All logic is plain JavaScript in `src/core/` with no Forge imports, so it is unit-tested with
  Node's built-in test runner: an ADR page parser, a scorer that explains every match (+1 per
  shared word, +2 per shared component, +1 per shared label, +5 when the work item names a
  rejected option), a preliminary verdict with an abstain rule, and strict validation of
  everything the agent writes.
- 20 sample work items with expected verdicts drive an evaluation script. The no-AI baseline gets
  17 of 20 right and ranks the expected decision first in 16 of 16 cases.

### Challenges we ran into

- **Rovo adds its own fields to action calls.** Our validator refuses unknown fields on purpose,
  so the agent cannot slip extra data into storage. Testing live, `record_verdict` failed: Rovo
  sends fields of its own, such as `orgId`, next to the declared inputs. We now keep only the
  inputs each action declares in the manifest, then run the same strict checks, and we added a
  regression test with the payload shape we saw live.
- **Installation links and multi-app apps.** Axiom reads Confluence pages and shows a panel in
  Jira, so an app for both looked natural. The Forge docs say "Currently multiple-app compatible
  Forge apps are restricted to a single site", which would break installation on judges' sites.
  So Axiom ships as a Jira-only app, and the judging path uses built-in sample data.
- **Forge CLI and Node versions.** The Forge CLI only runs on specific Node releases (CLI 16.1.0
  declares `^22.23.4 || ^24.22.1 || >=26.12.1`). We use Node 24.22.3, which satisfies the CLI
  and matches the app's `nodejs24.x` runtime.
- **Untrusted page markup.** Our first page parser used regular expressions that could slow to a
  crawl on broken markup. It is now a single left-to-right scan, tested against 70,000 unclosed
  tags and code-block openers.

### Accomplishments that we're proud of

- It runs for real: deployed to Forge production and installed in Jira on a Forge demo site with
  Rovo, where the Redis conflict and the agent's answer were checked live.
- Every answer says where it came from: "word matching, no AI" or "Judged by the Axiom agent
  (Rovo)", and both are allowed to say "not enough evidence" instead of guessing.
- Every write from the agent is checked: only declared inputs are kept, the work item key comes
  from the platform context, and decision ids the model invents are refused.
- 51 passing unit tests and an honest evaluation that shows where the no-AI check fails (a
  conflict worded differently, a ticket that *removes* the rejected option, a shared component
  that looks like agreement).

### What we learned

- Test against the live platform early. The `orgId` field only showed up in a real Rovo call;
  our unit tests had not covered it.
- Platform limits shape the product: the single-site rule for multi-app Forge apps decided that
  Axiom is a Jira app.
- A deterministic baseline is worth building before the AI part. It works without Rovo, it is
  the yardstick for the agent, and it makes the agent's job clear: judge meaning where shared
  words mislead.

### What's next for Axiom

- Measure the Rovo agent on the same 20 sample cases and publish it next to the baseline.
- Expose `find_decisions` and `check_proposal` as MCP tools, so coding agents can ask "did the
  team already decide this?" before writing code.
- "Who to ask" from Teamwork Graph instead of a free-text owner.
- Check work items automatically when they are created or edited.
- A "revisit decision" flow that drafts a new ADR linking the old one.
- A pilot with a real team's decision records.

---

## How the project meets the main technology requirement

The requirement: "Build an app using Atlassian's Forge platform and integrate with at least one
Atlassian product or platform capability (Jira, Confluence, Jira Service Management, Bitbucket,
Teamwork Graph, Rovo)".

Axiom is a Forge app (runtime `nodejs24.x`) and integrates with **Jira** and **Rovo**:

- **Jira:** a `jira:issuePanel` module ("Axiom decisions", UI Kit) on every work item, reading the
  work item through the Jira REST API v3 (scope `read:jira-work`).
- **Rovo:** a `rovo:agent` module ("Axiom") with four `action` modules (`find_decisions`,
  `check_proposal`, `save_decision`, `record_verdict`), backed by Forge functions. The agent's
  recorded verdict appears in the Jira panel.
- **Forge platform:** Forge functions, Forge resolver, UI Kit and the Forge Key-Value Store
  (scope `storage:app`). It is installed from a Forge installation link into Jira.

No Forge LLM and no external services are used.

## Category

**Apps for Software Teams** ("Give dev teams the context to ship with confidence.")

Axiom gives a team the context of its own past decisions at the moment work is planned, so a
ticket that revives a rejected option is caught before code is written.

## Bonus prize

**Best Agents (Rovo).** A submission can win at most one bonus prize, so we enter this one only.

Write-up for the bonus field:

> Axiom's core is a Rovo agent defined with the `rovo:agent` module (key `axiom-agent`). It has
> three conversation starters and four Forge `action` modules: `find_decisions` and
> `check_proposal` (read: search decisions, check a proposal against them) and `save_decision`
> and `record_verdict` (write: record a new decision, save a verdict for a work item). The agent
> is opened from the Jira panel's "Ask Axiom" button with a request that names the work item. It calls
> `check_proposal`, judges whether the work item goes against an accepted decision, answers in a
> fixed format (verdict, decision, why, rejected options, who to ask, source, next step) and calls
> `record_verdict`, so its verdict appears on the Jira panel. Its prompt treats page and issue
> text as data, not instructions, and tells it to say "not enough evidence" when unsure. Every
> write is validated by our code: only the inputs the action declares are kept (Rovo adds fields
> such as `orgId`), the work item key comes from the platform context, and invented decision ids
> are refused. The agent prompt is in `src/agent/prompt.txt` and the action handlers in
> `src/actions/index.js`.

## Built with

atlassian-forge, forge-ui-kit, rovo, jira, jira-rest-api, forge-kvs, javascript, node.js, react

## Testing instructions for judges

Paste this into the testing instructions field:

> No account from us is needed. You need a site with Jira and Rovo where you are an admin (the
> judges' demo sites include Rovo).
>
> 1. Open the installation link above, choose your site and install Axiom into Jira.
> 2. Open any Jira work item, click **Apps → Axiom decisions**, then **Load sample data** (10
>    example decisions).
> 3. Create a work item with the summary `Move session storage to Redis` and the description
>    `Logins feel slow. Let's move user sessions from Postgres to Redis.` Open it, then
>    **Apps → Axiom decisions**. The panel shows "Conflicts: ADR-001 ..." labelled "Preliminary
>    check: word matching, no AI", with related decisions ADR-001, ADR-005 and ADR-008.
> 4. Click **Ask Axiom**. Rovo chat opens with the Axiom agent (accept if Rovo asks to add or
>    enable it). Send the request, or type `Check this issue against our decisions`. Allow the
>    action if Rovo asks. The agent answers with the verdict, the decision, why, rejected
>    options, who to ask and the source.
> 5. Click **Refresh** on the panel to see the agent's verdict.
>
> More inputs with expected results, and troubleshooting:
> https://github.com/nex1223/Axiom/blob/main/docs/INSTALL.md

## AI tools disclosure (if the form asks)

Built with the help of Claude Code (Anthropic) as a coding assistant. The app itself uses
Atlassian Rovo as its only AI; no Forge LLM, no external AI service, and no data leaves
Atlassian.

## Before pressing submit

- [x] Installation link tested on a second site (11 Dec 2026)
- [ ] Installation link pasted
- [ ] Video public on YouTube, under 5 minutes, link checked while logged out
- [ ] Category "Apps for Software Teams" and bonus "Best Agents (Rovo)" selected
- [ ] Repo public; README links and TODOs filled in
- [ ] Team members added on Devpost
- [ ] Screenshot uploaded as the first image (Devpost uses it as the thumbnail)
- [ ] Confirmation screenshot saved; no production deploys after the deadline
