# Demo video script: Axiom

Target length: **3:00**. Hard cap from the rules: under 5:00. Captions: yes.
Upload: **YouTube, public** (the Codegeist rules say "uploaded to YouTube and made public", which
overrides the playbook's "unlisted" default).

The narration below is a draft. Read it aloud with a timer and reword it in your own voice before
recording: judges hear many submissions, and scripted AI wording starts to sound the same.

## Setup before you press record

- Forge demo site with Rovo, Axiom installed from the production installation link.
- Sample data is stored for the whole site, and the app has no "clear data" button. Once it is
  loaded, no work item on that site shows the empty state again. So record the 0:35 shot
  (empty state → "Load sample data") on a site where sample data has never been loaded, for
  example a second demo site installed from the installation link (that also tests the link).
  Shots can be recorded in any order and cut together.
- Work items prepared, text on the clipboard:
  - Summary `Move session storage to Redis`
    Description `Logins feel slow. Let's move user sessions from Postgres to Redis.`
  - Summary `Remove the leftover Redis client from the sessions module`
    Description `Sessions moved to Postgres last quarter, but the Redis client and its config are still in the sessions module. Delete them.`
- A terminal in the project folder with `npm test` and `npm run eval` ready. Set the prompt so it
  does **not** show your user name or machine path (for example `PS1='$ '` in Git Bash, or
  `function prompt { '> ' }` in PowerShell).
- No Node.js on the recording computer? Skip the terminal: show the README's "Run it locally and
  tests" and evaluation sections on GitHub instead (same numbers).
- The architecture diagram from the README rendered on GitHub (or as an image), and `manifest.yml`
  open in an editor at the `modules:` section.

## Script (3:00)

| Time | On screen | Narration (draft) | Criterion |
|---|---|---|---|
| 0:00-0:20 | Title card, plain text: "Settled decisions get re-argued." Under it, small: *Atlassian developer experience survey 2025: "finding information (services, docs, APIs)" is one of the top time-wasters developers report.* (Source: atlassian.com/blog/developer/developer-experience-report-2025) | "Software teams write down their big decisions, like where sessions live or which API style to use. Then nobody rereads them. Months later a ticket proposes the option the team already rejected, and the argument starts again, or nobody notices until review." | Potential Impact |
| 0:20-0:35 | Jira work item with the **Axiom decisions** panel open, showing a conflict (already loaded) | "Axiom is a Forge app for Jira. On every work item it checks the work against the decisions your team already made, and shows the decision, the reason, the source and who to ask." | Innovation/Idea |
| 0:35-0:50 | A work item on the fresh site: panel shows "No decisions recorded yet". Click **Load sample data**. The panel fills. | "A new site starts empty, which is what a judge sees. One click loads ten example decisions, so you can try it in a minute." | Design |
| 0:50-1:25 | Create the work item "Move session storage to Redis" (paste summary and description). Open **Apps → Axiom decisions**. Zoom on the amber message "Conflicts: ADR-001 ...", then the small text "Preliminary check: word matching, no AI", then scroll the related decisions: Why, Rejected, Ask: Platform lead, Matched: rejected option "Redis", postgres, session, user. | "Here's a real proposal: move sessions from Postgres to Redis. Axiom flags it straight away. ADR-001 says sessions stay in Postgres, and Redis is listed as a rejected option. It shows why the team decided, who to ask, a link to the source, and exactly which words matched. This first answer is plain word matching, no AI, and it says so." | Design, Technological Implementation |
| 1:25-2:00 | Click **Ask Axiom**. Rovo chat opens with the Axiom agent. Send the request (or type "Check this issue against our decisions"). Cut the wait and show the caption "sped up". The answer appears: Verdict / Decision / What it says / Why it was decided / Rejected options / Who to ask / Source / next step. If Rovo asks to confirm "Record a verdict", click allow. Back on the panel, click **Refresh**. | "For the real verdict, Ask Axiom opens Rovo with our Axiom agent. It calls our check_proposal action, reads the candidate decisions, and answers in a fixed format: the verdict, the decision, why it was made, the rejected options, who to ask and the source. Then it records the verdict, and the panel shows it, labelled as judged by Rovo." | Technological Implementation, Design |
| 2:00-2:20 | Open the prepared work item "Remove the leftover Redis client from the sessions module". The preliminary check says **Conflicts** (wrong). Ask Axiom and show its answer. **Record only what really happens:** if Rovo also gets it wrong, show that and say so, or cut this row. | "Word matching has limits. This ticket removes Redis, which agrees with the decision, but the word check still calls it a conflict. The agent is told to judge meaning, not shared words, and to say 'not enough evidence' when unsure." | Innovation/Idea, Technological Implementation |
| 2:20-2:45 | Split or quick cuts: the README architecture diagram; `manifest.yml` modules (`jira:issuePanel`, `rovo:agent`, four `action`s); terminal `npm test` → "pass 51"; `npm run eval` → "TOTAL verdicts: 17/20 passed", "Retrieval top-1 16/16"; `test/validate.test.js` with the `orgId` test name highlighted. | "Under the hood: a UI Kit panel, a Rovo agent and four actions. The logic is plain JavaScript with 51 tests, and the no-AI baseline gets 17 of 20 sample issues right. Every agent write is validated. Live testing showed Rovo adds fields like orgId; our strict check refused them, so now we keep only the declared inputs, with a regression test." | Technological Implementation, Presentation |
| 2:45-3:00 | The panel showing the Rovo verdict. End card: "Axiom: stop re-arguing settled decisions." and "Install: see the link on our Devpost page." | "Axiom keeps your team's decisions in the room where the work happens. Next, we want coding agents to ask Axiom the same question before they write code. Install it from the link on our Devpost page." | Potential Impact, Presentation |

Narration: about 360 words in total, 100-150 words per minute in every row, which fits 3:00 at
a calm pace. If a take runs long, shorten 0:35-0:50 first; never cut the 0:50-2:00 flow.

## Rules for what may appear on screen

- **Only show what works on the demo site today.** The rules say the app "must function as
  depicted in the video". Do not show "Import from Confluence" unless it has been checked on a
  Jira-only install; do not show MCP or Teamwork Graph (not built).
- If any Rovo step is sped up or cut, say "sped up" in a caption so nobody thinks latency was
  faked.
- Numbers on screen must match what the terminal printed on recording day. Rerun `npm test` and
  `npm run eval` just before recording.
- Before recording, confirm the 1:25-2:00 shot end to end: Rovo → "Record a verdict" → **Refresh**
  → panel says "Judged by the Axiom agent (Rovo)". This round trip after the `orgId` fix is
  covered by a unit test but is **not yet verified live**.

## Recording checklist

- [ ] Captions on (YouTube auto-captions checked and corrected, or an uploaded caption file)
- [ ] No music, or only royalty-free music you have the right to use. No copyrighted music.
- [ ] No third-party trademarks or logos beyond Atlassian's own products (Jira, Rovo, Confluence,
      Forge). Plain terminal and editor themes; hide browser bookmarks and extensions; close other
      tabs.
- [ ] Demo data only: the sample decisions and the prepared work items. No real company data.
- [ ] No personal details on screen: hide or crop account names, avatars and email addresses in
      Jira and Rovo; terminal prompt shows no user name or machine path.
- [ ] Notifications off; browser zoom 110-125% so text is readable.
- [ ] Problem stated within the first 20 seconds; product on screen by 0:20.
- [ ] Under 5:00 (target 3:00).
- [ ] Exported at 1080p; a local copy kept as a backup.
- [ ] Uploaded to YouTube as **Public**; link checked in a private window while logged out.
- [ ] Link pasted into the Devpost form and into the README (replace the TODO).
