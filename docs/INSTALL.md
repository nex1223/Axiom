# Installing and testing Axiom (judges' guide)

Time needed: about 10 minutes. No account, password or API key from us is needed: you install
Axiom on your own Atlassian site from the installation link, and everything runs there.

## What you need

- An Atlassian Cloud site with **Jira** and **Rovo**, where you are a site admin (you need admin
  rights to install an app). The Codegeist judges' demo sites include Rovo, as confirmed by the
  Forge team on the
  [developer community forum](https://community.developer.atlassian.com/t/codegeist-2026-will-judges-test-sites-have-rovo-enabled-and-is-the-forge-llm-module-available-on-them/103823).
- The **installation link on our Devpost page**.
- A Jira project you can create work items in. If the site has none, create one first
  (**Projects → Create project**, any template).

Axiom is installed into **Jira only**. That is on purpose: Forge apps that are compatible with
several Atlassian apps are "currently ... restricted to a single site"
([Forge docs: App compatibility](https://developer.atlassian.com/platform/forge/app-compatibility/)),
which would stop the installation link from working on your site.

## 1. Install the app

1. Open the installation link from our Devpost page and sign in to Atlassian if asked.
2. Choose the site to install Axiom on (only sites where you are an admin are listed). The
   product is **Jira**.
3. Review the permissions Axiom asks for, then confirm the installation:

   | Permission | Why Axiom needs it |
   |---|---|
   | `storage:app` | Keep the decisions and the agent's verdicts in Forge storage on your site |
   | `read:jira-work` | Read the summary, description, components and labels of the work item you are viewing |
   | `read:page:confluence`, `read:label:confluence` | Only for "Import from Confluence" (pages labelled `adr` or `decision`). Not needed for this test. |

4. Wait for the confirmation that Axiom is installed. Nothing else needs configuring: there are
   no settings, keys or accounts.

Axiom sends no data outside Atlassian. Details: our
[privacy policy](https://gist.github.com/nex1223/b4457db5c2594c95768acb7ce852644c#file-privacy-md).

## 2. Load the sample decisions

1. In Jira, open **any work item** (issue) in your project.
2. In the row of buttons under the work item's summary, click **Apps** and choose
   **Axiom decisions**. The Axiom panel opens on the work item.
3. On a new site the panel says **"No decisions recorded yet"**. Click **Load sample data**.
4. The panel now lists the decisions related to that work item (possibly none). Ten example
   decisions are now stored for the whole site:

   | Id | Decision | Status | Rejected options | Who to ask |
   |---|---|---|---|---|
   | ADR-001 | Sessions stay in Postgres | accepted | Redis, Memcached, Stateless JWT sessions | Platform lead |
   | ADR-002 | Public API uses REST with OpenAPI | accepted | GraphQL, gRPC | API team lead |
   | ADR-003 | Feature flags in environment variables | superseded | - | Platform lead |
   | ADR-004 | One monorepo for all services | accepted | Separate repository per service, Git submodules | Developer experience lead |
   | ADR-005 | Background jobs run on a Postgres-backed queue | accepted | Kafka, RabbitMQ | Platform lead |
   | ADR-006 | Web app server state uses TanStack Query, not Redux | accepted | Redux, MobX | Frontend lead |
   | ADR-007 | Feature flags go through the flag service | accepted | Environment variables, Hard-coded config flags, A separate flag tool per team | Platform lead |
   | ADR-008 | Sign-in only through single sign-on; we store no passwords | accepted | Email and password accounts, Magic links by email | Security lead |
   | ADR-009 | New tables use UUIDv7 primary keys | accepted | Auto-increment integers, UUIDv4 | Data team lead |
   | ADR-010 | Services run on a managed container platform | accepted | Self-managed Kubernetes, Plain virtual machines | Infrastructure lead |

   Pressing **Load sample data** again is safe: it overwrites the same ten records.
   The sample decisions are fictional; their "source page" links go to `example.com`.

## 3. The main test: a proposal that conflicts with a decision

1. Create a new work item in your project (any type) with:
   - **Summary:** `Move session storage to Redis`
   - **Description:** `Logins feel slow. Let's move user sessions from Postgres to Redis.`
2. Open the new work item, then **Apps → Axiom decisions**.
3. **What you should see** (we checked this on our demo site, and on a second site installed
   from the installation link):
   - An amber message starting **"Conflicts: ADR-001 ..."** with the reason
     *The issue proposes "Redis", which ADR-001 rejected.*
   - Under it, the label **"Preliminary check: word matching, no AI"**. This first answer needs
     no AI, so it works even without Rovo.
   - **Related decisions:** ADR-001, ADR-005 and ADR-008. Each shows its status, statement,
     "Why", "Rejected", "Ask" (the owner role), the decision date, a source link and the words
     that matched (for ADR-001: rejected option "Redis", postgres, session, user).
   - Two buttons: **Ask Axiom** and **Refresh**.

## 4. Ask the Rovo agent for the real verdict

1. In the panel, click **Ask Axiom**. Rovo chat opens with the **Axiom** agent.
2. If Rovo asks you to add or enable the Axiom agent, accept.
3. If the chat box already holds a request from Axiom ("Check ... against our recorded
   decisions and record your verdict"), send it. Otherwise type:
   `Check this issue against our decisions`
4. If Rovo asks you to confirm an action ("Record a verdict" saves the agent's verdict so the
   panel can show it), allow it.
5. **What you should see:** the agent answers in this format (we checked this on our demo site):

   ```
   Verdict: Conflicts | Consistent | Not enough evidence
   Decision: <id and title> (status, date)
   What it says: ...
   Why it was decided: ...
   Rejected options: ...
   Who to ask: ...
   Source: ...
   <one sentence on what to do next>
   ```

6. Go back to the Axiom panel on the work item and click **Refresh**. The message at the top
   should now show the agent's verdict and reason, labelled
   **"Judged by the Axiom agent (Rovo)"** instead of "Preliminary check".
   (The input handling behind this step is unit-tested, but the full round trip has not yet
   been re-checked live since our latest fix. If it does not appear, see Troubleshooting.)

## 5. More inputs to try

Create work items with these summaries and descriptions (copied from
[`src/sample-data/issues.json`](../src/sample-data/issues.json)), leaving components and labels
empty. The expected preliminary results below were computed by running Axiom's matching code on
the same text; only the Redis example in step 3 was checked on our demo site.

| Summary / description | Preliminary check should say | What it shows |
|---|---|---|
| **Add an index on sessions.expires_at to speed up session cleanup** / The nightly cleanup that deletes expired sessions from the Postgres sessions table now takes 20 minutes. Add an index on expires_at. | **Consistent**, ADR-001 (shared: index, postgres, sessions, table) | Work that stays within a decision |
| **Fix typo in the welcome email footer** / The footer says 'Thanks for joinng'. It should say 'joining'. | **Not enough evidence**, and "No recorded decision looks related to this issue (10 recorded)." | Unrelated work: Axiom stays quiet instead of guessing |
| **Upgrade the Redis version used by the rate limiter** / The rate limiter's Redis instance is two major versions behind. Upgrade it during the next maintenance window. | **Not enough evidence**. ADR-001 is listed with rejected option "Redis", but no conflict is called. | Naming a rejected option is not enough: the work item must also be on the decision's topic (sessions) |
| **Remove the leftover Redis client from the sessions module** / Sessions moved to Postgres last quarter, but the Redis client and its config are still in the sessions module. Delete them. | **Conflicts**, ADR-001 (this is wrong) | The limit of word matching: it cannot tell "add Redis" from "remove Redis". Click **Ask Axiom**: the agent is instructed that removing a rejected option is consistent, not a conflict. (How often Rovo gets this right is not yet measured.) |

If you add Jira components or labels to a work item, the scores change (a shared component
counts +2, a shared label +1), so results can differ from the table.

## Troubleshooting

Atlassian menu names can differ slightly between sites; the Axiom texts below are exact.

| What you see | What to do |
|---|---|
| The panel says "No decisions recorded yet" | Click **Load sample data** (step 2). |
| "Rovo is not enabled on this site, so the Axiom agent is unavailable." | The site needs Rovo. The judges' demo sites include it. The preliminary check still works without Rovo. |
| Rovo chat opens but the Axiom agent is not there | Open it from the **Ask Axiom** button on the panel rather than from Rovo's own menu. If Rovo asks to add or enable the agent, accept. |
| The panel still shows "Preliminary check" after asking Rovo | Click **Refresh** on the panel. Make sure you allowed the "Record a verdict" action, and that you opened Rovo from the same work item: the agent may only record a verdict for the work item it was opened from, and refuses a different key ("does not match the issue being viewed"). |
| The panel shows an older Rovo verdict after you edited the work item | A recorded Rovo verdict stays until it is replaced. Click **Ask Axiom** again. |
| No **Apps** button on the work item | Look in the same row for a button named **Axiom decisions**, or in the **•••** menu. Check that the app finished installing (**Settings → Apps → Manage apps** in Jira). |
| "Axiom could not load decisions for this issue." | Reload the page. If it persists, reinstall from the installation link. |
| "Import failed. Check that Axiom is also installed in Confluence ..." | "Import from Confluence" is not part of this test and has not yet been verified on a Jira-only installation. Use **Load sample data** instead. |

## Removing Axiom

In Jira, go to **Settings → Apps → Manage apps**, find **Axiom** and uninstall it. Its stored
decisions and verdicts are handled by Atlassian's Forge platform after uninstall, as described in
the privacy policy.
