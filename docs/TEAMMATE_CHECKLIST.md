# Axiom: teammate checklist (Codegeist 2026)

You own four jobs: **test the installation link, record the video, upload it, submit on Devpost.**
The app, the code and the docs are done.

**Deadline:** "Tuesday, December 22, 2026 (12:00 pm Pacific Time)" = **Wed 23 Dec, 01:30 IST**.
**Our target:** submitted by **Tue 22 Dec, 18:00 IST**. After the deadline nothing can be changed.

## Read first (15 minutes)

- [README](../README.md): sections "What it does" and "How it works". Judges may ask how it
  works, so you should be able to explain it.
- [docs/INSTALL.md](INSTALL.md): the judges' test steps. You will follow the same steps.

## Links you need

- Repo: https://github.com/nex1223/Axiom
- Privacy policy: https://gist.github.com/nex1223/b4457db5c2594c95768acb7ce852644c#file-privacy-md
- Terms of service: https://gist.github.com/nex1223/b4457db5c2594c95768acb7ce852644c#file-terms-md
- Installation link (copy the whole line, it is long):

```
https://developer.atlassian.com/console/install/f80f9b8b-676d-48cb-bb60-040688d32ea8?signature=AYABeCMwnb8tQCpWIKL6CClFHPAAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBPjRzTK7uzneurKBRBmHMfAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDGwe2Nkz6PpYkwaTrAIBEIA7paKnJKeaDsJ9kFZPXSjs92B66aqzgF0QM%2BnfuNigUCy1xtgJTh8%2Fbq0xb66M0IxemLaP9lf7iVJy%2FzYAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHN7ko4wqVSmJmtPlSdPgBwAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMbsaCdpbTCByUXeK8AgEQgDvpMjY%2B3dAeI2di1ZZxBIWojwV41Kcs012dmKMGQNSgBve5tJ52mpWxQnIOQ9308Ie9BPAMo47BllIC9wAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEATerbegHcD8h%2B3EQEDgfBhcAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAxMG8DWfUr%2FxZCH0ekCARCAO8en7Q2XmCdoU2iV5QzYQA7Mxf7Sk3mY4sLl1AKJnTE%2BkqVTgd39Xu8pDuxjuJEi15Id46B8LdYdD8HOAgAAAAAMAAAQAAAAAAAAAAAAAAAAAM3VnKSCU3TJ%2FQuX173DYfv%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIY5jEdpW%2BbbTjCoRBpHD%2FZh1tl3KjanEBpoThEOrq16VM%2FWTPreiGBLmW21R04FGj8pUN63J92ClEJkqP8iwqNhWI%3D&product=jira
```

## 1. Get your own test site (once, about 15 minutes)

The test only counts on a site the app has never been on, like a judge's. Use a **Forge demo
site**: the same kind judges use, with Jira and Rovo, and you are its admin.

1. Install Node.js 24, version 24.22.1 or newer. Check with `node --version`.
2. `npm install -g @forge/cli`
3. Create an Atlassian API token: https://id.atlassian.com/manage-profile/security/api-tokens
   Keep it private: never paste it in a chat, a file or an AI tool.
4. `forge login` (your Atlassian email and that token)
5. `forge site provision`. When it finishes, it prints your site address. Open it.

Stuck? Message me with the exact error text. Do not skip the install test.

## 2. Test the installation link (about 15 minutes)

Follow [docs/INSTALL.md](INSTALL.md) steps 1 to 4 on your new site.

**Start screen recording before you click "Load sample data".** The empty panel appears only
once per site, and the video needs that shot (script 0:35).

- [ ] The link installs Axiom into Jira on your site
- [ ] A work item → **Apps → Axiom decisions** shows "No decisions recorded yet"
- [ ] **Load sample data** fills the panel
- [ ] New work item "Move session storage to Redis" shows the amber **"Conflicts: ADR-001 ..."**,
      plus related decisions ADR-001, ADR-005, ADR-008
- [ ] **Ask Axiom** opens Rovo with the Axiom agent, and it answers in the
      Verdict / Decision / Why / Rejected options / Who to ask / Source format
- [ ] Back on the panel, **Refresh**: the top message says **"Judged by the Axiom agent (Rovo)"**.
      Never checked live yet: tell me yes or no.
- [ ] Work item "Remove the leftover Redis client from the sessions module" (text in INSTALL.md
      step 5): what does Rovo say? Tell me.

Anything fails: screenshot it, copy the exact text on screen, send it to me. Don't work around it.

## 3. Record the video (target 3:00, must be under 5:00)

Script: [docs/VIDEO_SCRIPT.md](VIDEO_SCRIPT.md). Say it in your own words.

- Show only what works. No "Import from Confluence", no MCP.
- No music (or royalty-free only). No other brands or logos. No names, emails or avatars on
  screen: crop or hide them.
- If you cut Rovo's waiting time, add a caption "sped up".
- 1080p, captions on.
- The "under the hood" shot: show `manifest.yml` and the README on GitHub. A terminal is optional.
- Take 2 screenshots (PNG): the panel with "Conflicts: ADR-001", and Rovo's answer. Send them
  to me. The first one goes on Devpost as the thumbnail.

## 4. Upload to YouTube

- [ ] Visibility **Public**. The rules say "made public": unlisted is not enough.
- [ ] Title, for example: "Axiom: a Forge app that checks Jira work against team decisions"
- [ ] Open the link in a private window to check it plays when logged out
- [ ] Send me the link

## 5. Submit on Devpost

The person who submits is the team's "Representative" in the rules: a prize is sent to the
Representative, who shares it. We agree on the split before you submit.

- [ ] Both of us registered for Codegeist 2026 on Devpost
- [ ] Create the project and add me as a team member
- [ ] Paste every field from [docs/SUBMISSION.md](SUBMISSION.md), one field at a time
- [ ] Links: installation link (above), YouTube, repo, privacy policy, terms of service
- [ ] Category **Apps for Software Teams**; bonus prize **Best Agents (Rovo)**
- [ ] Screenshot as the first image
- [ ] Submit by **Tue 22 Dec, 18:00 IST**, then save a screenshot of the confirmation
- [ ] Send me the Devpost project link

## Don'ts

- Don't run `forge deploy` or change the app. The link installs our production version, and
  judges test it until 3 Feb 2027. Tell me if something needs fixing.
- Don't share your API token with anyone.

## Send me back

1. Install test: pass or fail for each box in step 2
2. Refresh shows "Judged by the Axiom agent (Rovo)": yes or no
3. Two screenshots
4. YouTube link
5. Devpost link
