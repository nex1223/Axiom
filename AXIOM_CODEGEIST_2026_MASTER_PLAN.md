# AXIOM · Codegeist 2026 master plan

Status (11 Dec 2026): **plan approved; app built, deployed (development + production), installed on
the demo site and working live; installation link created; docs done.** The teammate now does the
second-site install test, the video, the YouTube upload and the Devpost form
(`docs/TEAMMATE_CHECKLIST.md`). Code side: only small fixes from his test results.
First second-site result (11 Dec 2026): on a free Jira site without Rovo, the installation link,
the empty state, Load sample data and the Redis conflict all work. The Rovo steps still need a
Forge demo site.
Order of work (from the playbook): rules sheet → idea scoring → scope and time plan → approval → code.

---

## 1. Rules sheet: Codegeist 2026

Source of truth: https://codegeist2026.devpost.com/ (overview page, pasted 11 Dec 2026).
Full rules (`/rules`): pasted in by hand on 11 Dec 2026 (Devpost refuses automated fetches).
Questions: support@devpost.com. Forge questions: Atlassian developer community forum.

### Deadlines (with time zone)

| Round | Platform | Deadline | Late allowed? |
|---|---|---|---|
| Submission | Devpost | "Tuesday, December 22, 2026 (12:00 pm Pacific Time)" = **Wed 23 Dec 2026, 01:30 IST** | No: "Once the Submission Period has ended, you may not make any changes" |
| Judging | Devpost | "January 5, 2027 (1:00 pm Pacific Time) – Wednesday, February 3, 2027 (5:00 pm Pacific Time)" | n/a |
| Winners | | "On or around Monday, February 15, 2027" | n/a |

**Our internal deadline: final submit by Tue 22 Dec, 18:00 IST** (7.5 h buffer).

### Required deliverables (quoted from the overview)

- [ ] **Installation link:** "Provide access and include all necessary instructions to an
      installation link for the judges and review team to test your application. To create an
      installation link, follow the instructions to Start sharing your app."
- [ ] **Video:** "Include a video (under 5 minutes) that demonstrates your project and any
      relevant bonus prize specifics. Videos must be uploaded to YouTube and made public."
      → **public, not unlisted** (this overrides the playbook default). Target length 3:00–3:30.
- [ ] **Category and bonus prizes:** "Identify which category and bonus prizes you are submitting
      to. Provide any necessary materials for the bonus prizes."
- [ ] **Explanation:** "Describe how your project meets the main technology requirement."
- [ ] **Form:** "Before the deadline, complete the entire submission form on Devpost."
- [ ] Repo URL: not listed on the overview page → GAP (2025 required one). We publish a public
      repo anyway, as evidence for Technological Implementation, unless the rules say otherwise.

### Main technology requirement (quoted)

"Build an app using Atlassian's Forge platform and integrate with at least one Atlassian product
or platform capability (Jira, Confluence, Jira Service Management, Bitbucket, Teamwork Graph,
Rovo) in one of the following categories."

### Constraints

- Eligibility: age of majority where you live (18 in India). Excluded list: "Brazil, Quebec,
  Russia, Belarus, Crimea, Cuba, Iran, North Korea, Syria, Sudan, Myanmar" + OFAC-designated
  countries. **India is not on it.**
- Teams: allowed, no size limit stated. One "Representative" submits and receives any prize.
  Multiple submissions allowed if "substantially different".
- New vs existing: "newly created by the Entrant, not yet published prior to The Hackathon
  Submission Period" (started 27 Oct 2026). We start fresh.
- Functionality: "must be capable of being successfully installed in a judge's test environment
  via an installation link ... must function as depicted in the video".
- Setup: "Detailed instructions must be provided for all configuration steps".
- Video: "less than five (5) minutes", public on YouTube, "must not include third party
  trademarks, or copyrighted music" without permission → the MCP clip uses a plain terminal,
  no third-party product logos.
- AI tools: no rule. We disclose anyway (playbook rule 9).
- IP: original work, "solely owned by the Entrant". Open source allowed if licences are followed.
  Sponsor gets a non-exclusive licence for judging, plus promotion rights.
- Language: English.
- Changes after the deadline: submission locked. Treat the Forge **production** environment as
  frozen too: judges install from the link during judging, so a production deploy changes what
  they test.
- Forge LLMs (quoted): "Using Forge LLMs is completely optional ... Codegeist does not provide
  credits for Forge LLM usage. Many AI-powered use cases can be built with Rovo instead."
  → **We use Rovo, not Forge LLM** (no cost to us).

### What judges' sites have (forum, Forge Group Product Manager, 11 Nov 2026)

- "Yes judges will be using the same demo sites which include Rovo."
- "The installation link is site agnostic. Judges will use that to install into their own test
  sites so you don't need to worry about expiry."
- "Forge LLM will work as well." (Not needed by us.)
- Source: https://community.developer.atlassian.com/t/codegeist-2026-will-judges-test-sites-have-rovo-enabled-and-is-the-forge-llm-module-available-on-them/103823
- Community reports say free developer sites often lack Rovo → **we build and test on a Forge
  demo site** (`forge site provision`), the same kind judges use.

### Judging criteria → evidence plan (all five weighted 20%)

| Criterion (quoted question) | Evidence we will show | Where |
|---|---|---|
| **Technological Implementation:** "genuine, working, non-trivial implementation when tested, not just a shallow wrapper or a single hardcoded demo path?" | Works on a **fresh** judge site from the install link (sample-data loader, real empty states); deterministic retrieval + Rovo agent verdict + "not enough evidence" abstain; the same actions served to Rovo **and** as MCP tools; small eval table | Video ~2:15, README "Technological Implementation", "Testing" |
| **Design:** "complete, coherent product experience — not just a technical proof of concept?" | One full loop: capture decision → proposal checked → conflict shown with source and owner → revisit or override. Native Atlassian look (UI Kit) | Video 0:20–2:00, screenshots |
| **Potential Impact:** "credible, specific case for solving a real problem for a real audience" | Named audience: engineering teams that keep ADRs in Confluence. Pain: settled decisions re-argued, new joiners re-proposing rejected options. One **sourced** number (TODO: find and verify; no invented stats) | Video 0:00–0:20, README "Potential Impact" |
| **Innovation/Idea:** "creative and novel ... differ from existing concepts?" | Not a summariser: it **checks new proposals against past decisions**, and lets coding agents ask "did the team already decide this?" via MCP. TODO Day 1: 10-minute Marketplace check for similar apps | README "Innovation", video 1:45 |
| **Presentation:** "video clearly demonstrate the project working end-to-end? ... what problem is solved, who it's for, and why it matters?" | 3:00–3:30 video, product on screen by 0:20, one end-to-end flow, captions; README headings mirror these five criteria | YouTube (public), README |

### Prize tracks we're eligible for

| Track | What they want (quoted) | How Axiom qualifies | Ticked? |
|---|---|---|---|
| Category: **Apps for Software Teams** | "Give dev teams the context to ship with confidence." | Decision memory for dev teams, plus coding-agent access | [ ] |
| Best Agents (Rovo) | "use a Forge app including the rovo:agent module ... or apps with reusable rovo:skill and rovo:action modules" | `rovo:agent` "Axiom" + `rovo:action`s | [ ] |
| Best app with Atlassian MCP | "use a Forge app exposing an MCP server" | `rovo:mcp` exposing the same actions (NICE #1) | [ ] |
| Best Teamwork Graph integration | "connects data into the graph and/or consumes data from the TWG API" | Read owner → team and related work for "who to ask" (NICE #2) | [ ] |
| Best Marketplace published app | "must be published to the Marketplace or submitted for listing" | **CUT** unless ahead of schedule on Day 10 | [ ] |

Prize rules: grand prizes are "3 (1 per Category)" for each of 1st/2nd/3rd. "The same
Submission can win up to one Grand Prize and one Bonus Prize." So NICE items are for the main
score, not for stacking bonuses. Judging: Stage One pass/fail (fits theme + uses the required
APIs), Stage Two the five criteria; ties broken in criteria order (Technological Implementation
first).

---

## 2. Idea scoring (playbook 01 §2, 1–5 each)

| Idea | Fits theme | Demo wow in 10 s | Buildable in time | Data/APIs available | Sponsor fit | Total |
|---|---|---|---|---|---|---|
| **A. Axiom: decision memory that catches contradictions** | 5 | 5 | 3 | 4 | 5 | **22** |
| B. Ship-gate: release-readiness agent (PRs, incidents, open issues) | 5 | 4 | 3 | 3 | 4 | 19 |
| C. Handoff briefings when an issue is reassigned | 4 | 3 | 4 | 4 | 4 | 19 |
| D. Triage "prior-art" agent: new bug → duplicates and past fixes | 4 | 4 | 4 | 3 | 4 | 19 |
| E. Regulated-industry defect/CAPA tracer | 4 | 3 | 3 | 2 | 3 | 15 |

Innovation is 20% here, so a novelty note for each:
- B: the brief itself names "deployment awareness", so many entries will look like it. It also
  needs Bitbucket and incident data seeded on the demo site.
- C: "summarise this issue" will be the most common entry of all.
- D: overlaps built-in similar-issue features (unverified).
- E: fewer competitors, but hard to make the impact case credible without domain experience.
- A: the brief literally says teams need to know "what's already been decided", and almost
  nobody *checks* against decisions. The name fits too: an axiom is a statement the team has
  agreed to treat as settled.

### Recommendation: A, Axiom

- **One sentence:** Axiom helps software teams stop re-arguing settled decisions by checking new
  proposals in Jira, and in their coding agents, against the team's recorded decisions, with the
  source and the person to ask.
- **Magic moment:** a Jira issue says "Move session storage to Redis". The Axiom panel turns
  amber: *"Conflicts with ADR-12: Sessions stay in Postgres. Decided 14 Oct. Reason: one less
  service on call. Rejected alternative: Redis. Source: Confluence › Architecture decisions ›
  ADR-12. Ask: platform team lead."* One click opens Rovo chat with Axiom, which explains and
  offers to draft a "revisit ADR-12" proposal.
- **Second beat (MCP):** in a coding agent, "add a Redis cache for sessions" → the agent calls
  Axiom's MCP tool and warns before writing code.
- **So what:** decisions live in pages nobody rereads. The cost is meetings re-arguing them and
  new joiners shipping options the team already rejected.

### How it works (sketch; module details unverified until the Day 2 spike)

1. **Capture:** Confluence pages labelled `decision` / `adr` are imported into a structured
   store (Forge storage): statement, reason, rejected options, owner, date, status, source link.
   The Rovo agent can also log a decision from a conversation.
2. **Retrieve (no AI, always works):** the Jira issue panel finds candidate decisions by keyword,
   component and label overlap and lists them with sources.
3. **Judge (Rovo):** "Ask Axiom" → the Rovo agent compares the proposal with the candidates and
   calls a `record_verdict` action. The panel then shows *conflicts / consistent / not enough
   evidence*, with the cited decision.
4. **Expose:** `rovo:mcp` serves the same actions (`find_decisions`, `check_proposal`) to
   external coding agents.
5. **Context (TWG):** the Teamwork Graph API, read-only via `requestTeamworkGraph`, adds the
   owner's team and related work for "who to ask".

---

## 3. Scope

### MUST (the demo path; without these there is no submission)

1. Decision import from labelled Confluence pages → stored records → list view.
2. Jira issue panel: related decisions with source and owner (deterministic), plus helpful empty
   states on a fresh site.
3. Rovo agent "Axiom" with actions `find_decisions`, `check_proposal`, `save_decision`,
   `record_verdict`; the verdict shows in the panel, and it abstains on weak evidence.
4. **Sample-data loader**, because judges test on their own empty sites and the rubric
   penalises "a single hardcoded demo path".
5. Installation link tested on a second site · public YouTube video · Devpost form.

### NICE (in this order, only after MUST works from the install link)

1. `rovo:mcp` exposure + a coding-agent clip (MCP bonus; cheap because it reuses the actions).
2. Teamwork Graph "who to ask" and related work (TWG bonus).
3. Eval table: scripted retrieval hit-rate + 20 manually-run verdict cases (baseline vs Axiom).
4. Auto-check when an issue is created or commented on (Forge trigger), no click needed.
5. "Revisit decision" flow that drafts a new ADR page linking the old one.

### CUT (said out loud)

Marketplace listing (revisit only if ahead on Day 10) · Bitbucket and JSM integrations · Forge LLM
(costs us money; Rovo instead) · Forge Remote Agents (needs our own hosted model) · custom auth,
settings pages beyond one admin page · dashboards and analytics · Slack/Teams · multi-language ·
Custom UI (UI Kit gives the native Atlassian look for less work).

---

## 4. Time plan (11 days; playbook "one week" plan stretched, freeze at ~65%)

| Day | Date (IST) | Do |
|---|---|---|
| 1 | Fri 11 Dec | Approve the plan. Atlassian developer account, Forge CLI, `forge login`, `forge site provision` (demo site), hello-world Rovo agent visible in Rovo chat. Marketplace novelty check. Repo with noreply email + `.gitignore` + AGENTS.md. |
| 2 | Sat 12 Dec | **Spike the unknowns**, go/no-go for each: (a) action reads Forge storage and returns to the agent; (b) agent calls a write action and the panel shows the result; (c) TWG echo query from Forge; (d) `rovo:mcp` hello world reachable from a coding agent; (e) installation link installs on a second site. |
| 3–4 | Sun 13 – Mon 14 Dec | Skeleton end to end with mock decisions: import → store → panel → Ask Axiom → verdict. Installed on a second site via the link (our "first deploy"). Tag `demo-ok-1`. |
| 5–7 | Tue 15 – Thu 17 Dec | Real pieces: page parsing, retrieval scoring, abstain rule, sample-data loader; then NICE 1–3. |
| 8 | Fri 18 Dec | **Feature freeze** at end of day. |
| 9 | Sat 19 Dec | Polish, empty states, realistic seed data, fresh-site install test, security quick pass. |
| 10 | Sun 20 Dec | Video script, record, edit, captions; screenshots; architecture diagram. |
| 11 | Mon 21 Dec | README mirrors the five criteria; Devpost form filled; video uploaded (public); **complete draft submitted**. |
| — | Tue 22 Dec | Check every link in a private window; final submit by 18:00 IST. Hard deadline 01:30 IST Wed 23 Dec. Then freeze production. |

---

## 5. Links for the submission

- Installation link (production, Jira, sharing with anyone):
  https://developer.atlassian.com/console/install/f80f9b8b-676d-48cb-bb60-040688d32ea8?signature=AYABeCMwnb8tQCpWIKL6CClFHPAAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBPjRzTK7uzneurKBRBmHMfAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDGwe2Nkz6PpYkwaTrAIBEIA7paKnJKeaDsJ9kFZPXSjs92B66aqzgF0QM%2BnfuNigUCy1xtgJTh8%2Fbq0xb66M0IxemLaP9lf7iVJy%2FzYAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHN7ko4wqVSmJmtPlSdPgBwAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMbsaCdpbTCByUXeK8AgEQgDvpMjY%2B3dAeI2di1ZZxBIWojwV41Kcs012dmKMGQNSgBve5tJ52mpWxQnIOQ9308Ie9BPAMo47BllIC9wAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEATerbegHcD8h%2B3EQEDgfBhcAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxMG8DWfUr%2FxZCH0ekCARCAO8en7Q2XmCdoU2iV5QzYQA7Mxf7Sk3mY4sLl1AKJnTE%2BkqVTgd39Xu8pDuxjuJEi15Id46B8LdYdD8HOAgAAAAAMAAAQAAAAAAAAAAAAAAAAAM3VnKSCU3TJ%2FQuX173DYfv%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIY5jEdpW%2BbbTjCoRBpHD%2FZh1tl3KjanEBpoThEOrq16VM%2FWTPreiGBLmW21R04FGj8pUN63J92ClEJkqP8iwqNhWI%3D&product=jira
- Privacy policy: https://gist.github.com/nex1223/b4457db5c2594c95768acb7ce852644c#file-privacy-md
- Terms of service: https://gist.github.com/nex1223/b4457db5c2594c95768acb7ce852644c#file-terms-md
- Production is what the link installs: after the deadline, no production deploys.

## 6. Open questions and assumptions

- Full rules text and schedule (GAP rows above).
- Resolved: commits use the repo owner's GitHub noreply email.
- Resolved: a two-person team. The teammate tests, records, uploads and submits on Devpost. Rules:
  whoever enters the submission is the team's "Representative"; a prize is sent to the
  Representative, who allocates it "as the Representative deems appropriate". Agree the split
  first. NICE items are dropped.
- Resolved: Node 24.22.3 runs the Forge CLI 16.1.0.
- Forge module details (`rovo:agent`, `rovo:action`, `rovo:mcp`, TWG API) come from search results
  pointing at developer.atlassian.com; the Day 2 spike confirms them.
  TWG API is in preview and needs org-admin to install (judges are admins of their test sites;
  unverified). `rovo:mcp` must be switched on per installation by an admin (off by default),
  so the install instructions must say how.
