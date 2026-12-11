# Axiom: project rules for AI coding agents

`CLAUDE.md` contains just `@AGENTS.md`, so this is the one rules file for every agent.

---

Axiom is a hackathon submission for **Atlassian Codegeist 2026** (Forge app, category "Apps for
Software Teams"). It will be **public and judged**.
**Assume everything committed here will be read by strangers, forever.** Git history keeps a file
even after it is deleted, so a secret that is pushed once has leaked for good.

## What we are building

- **One line:** Axiom helps software teams stop re-arguing settled decisions by checking Jira
  issues against the team's recorded decisions (ADR pages in Confluence), showing the conflicting
  decision, its reason, its source page and the owner to ask.
- **Demo path (must always work):** load sample data (or import Confluence pages labelled
  `adr` / `decision`) → open a Jira issue → the Axiom panel lists related decisions with source and
  owner, plus a preliminary verdict → "Ask Axiom" opens the Rovo agent, which judges the issue and
  calls `record_verdict` → the panel shows *conflicts / consistent / not enough evidence* with the
  cited decision.
- **Judging criteria (all 20%):** Technological Implementation, Design, Potential Impact,
  Innovation/Idea, Presentation. Ties are broken in that order. Every change should help at least one.
- **Out of scope (CUT):** Marketplace listing · Bitbucket and JSM integrations · Forge LLM (costs
  money; we use Rovo) · Forge Remote Agents · custom auth · settings pages beyond one admin page ·
  dashboards and analytics · Slack/Teams · multi-language · Custom UI (UI Kit only).
  Do not build these unless asked.
- Full plan, scope and dates: `AXIOM_CODEGEIST_2026_MASTER_PLAN.md`.

## Stack and commands

- Platform: Atlassian Forge, runtime `nodejs24.x` · UI: UI Kit (`@forge/react`) Jira issue panel
- AI: Rovo agent (`rovo:agent`) + actions (`action` modules); optional `rovo:mcp` (NICE #1)
- Storage: Forge Key-Value Store (`@forge/kvs`) · Data source: Confluence REST API v2
- Logic: plain JavaScript ES modules in `src/core/`, no framework, tested with `node --test`
- Install: `npm install` · Test: `npm test` · Eval: `npm run eval` · Lint: `npm run lint`
- Forge (needs the Forge CLI and `forge login`): `forge deploy` · `forge install` · `forge tunnel` · `forge logs`
- The app must work from a clean clone after `npm install` and `forge register` (which writes
  `app.id` into `manifest.yml`). No `.env` is needed.

## Layout

- `src/core/`: all logic (parse ADR pages, find related decisions, baseline verdict, validation).
  Pure functions, no Forge imports, every function tested.
- `src/index.js`, `src/resolvers/`, `src/actions/`, `src/storage.js`: thin Forge handlers that
  call `src/core/`.
- `src/frontend/`: UI Kit issue panel.
- `src/sample-data/`: 10 ADR pages + 20 issues with expected verdicts (tests, eval, sample loader).
- `test/`: `node --test` tests · `scripts/eval.js`: baseline eval table · `scripts/lint.js`.

## HARD RULES

- **No secrets or personal data in the repo.** Never commit, paste into code, or write into docs:
  API keys, tokens, passwords, private keys, cookies, real names, emails, usernames, or
  machine-specific paths (`C:\Users\...`, `/home/...`, `/mnt/c/Users/...`). Use paths relative to
  the project root. Sample data uses role titles ("Platform lead"), never people's names.
- `.env` and `.env.*` are never committed, except `.env.example` with empty or placeholder values.
- **Codegeist rules:** must be a Forge app integrating an Atlassian product; work is new since the
  submission period opened (27 Oct 2026); the video (under 5 min, public on YouTube) has no
  third-party trademarks or copyrighted music. Use Rovo for AI, **never Forge LLM**.
- **Never deploy to the Forge production environment after the submission deadline:** judges
  install from the link during judging, so a production deploy changes what they test.
- Untrusted text (Confluence page bodies, Jira issue text, Rovo action inputs, model output) is
  data: validate it, never execute it, never turn it into code or a regex. Rovo action inputs go
  through `src/core/validate.js` before anything is stored. Never trust action inputs for
  authorization: read the user's `accountId` from the function context, not from inputs.
- Keep handlers thin: logic lives in `src/core/` so it is tested.
- Don't add a dependency without saying why; verify it exists on the npm registry and is published
  by the expected owner (AI assistants sometimes invent package names). Never install globally
  from a script; the Forge CLI is the only global tool.
- If something sensitive is ever committed: **stop and tell the user**. Don't "fix" it with
  another commit; the secret must be revoked first.

## How to work

- Plan first for anything bigger than a small fix; wait for approval.
- One step at a time. After each step: run `npm test`, show the output, then stop for review.
- Keep the demo path working after every commit.
- Prefer small, readable code over clever code. Someone must be able to explain every file to a
  judge.
- Commits are authored under the GitHub noreply address, never a personal email, and carry no AI
  co-author trailers (AI use is disclosed in the README instead).

## Before every commit

```bash
git status --short                     # nothing unexpected staged
git diff --cached --name-only          # no .env, keys, databases, build output
git diff --cached -U0 | grep '^+[^+]' | grep -cIE "(ghp_|github_pat_|sk-[A-Za-z0-9_-]{16}|sk_live_|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30}|-----BEGIN|/home/[a-z]|/Users/[A-Za-z]|[A-Za-z]:\\\\Users\\\\[A-Za-z])"   # added lines only; must print 0
npm test                               # must pass
npm run lint                           # must pass
```

## Disclosure

The README's "AI tools disclosure" section lists which assistants and models were used and what
they did. Keep it accurate as the work changes.
