# Axiom privacy policy

Last updated: 11 December 2026

Axiom is a Forge app for Jira, built for the Atlassian Codegeist 2026 hackathon. It checks Jira
work items against a team's recorded decisions. This page explains what data it uses.

## Where Axiom runs

Axiom runs entirely on Atlassian's Forge platform. It has no servers of its own and sends no data
outside Atlassian. It uses no analytics, tracking or advertising.

## What Axiom reads

- The summary, description, components and labels of the Jira work item you are viewing, to find
  related decisions.
- Confluence pages labelled `adr` or `decision`, only when someone clicks "Import from
  Confluence".

## What Axiom stores

Axiom stores two kinds of records in Forge storage on your Atlassian site:

- **Decisions:** title, statement, reason, rejected options, owner (a role such as "Platform
  lead"), components, labels, date and a link to the source page.
- **Verdicts:** the work item key, the verdict, the decision it refers to, a short reason and the
  time it was recorded.

Axiom does not store Atlassian account IDs, email addresses or passwords. The owner field is free
text: enter a role, not a person's name.

## AI

When you ask the Axiom agent in Rovo, Atlassian's Rovo AI reads the decisions and the work item
text that Axiom returns. Rovo is operated by Atlassian under Atlassian's own terms and privacy
policy. Axiom does not use any other AI service.

## Sharing and selling

Axiom does not share, sell or transfer your data to anyone.

## Deleting data

Data stays in Forge storage on your site until it is deleted or the app is uninstalled; storage
of uninstalled apps is handled by Atlassian under its Forge policies. To ask a question or request
deletion, use the support contact listed on the app's installation page.

## Changes

This is a hackathon project. If this policy changes, the date at the top will change.
