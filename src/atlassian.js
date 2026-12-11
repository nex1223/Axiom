// Reads from Jira and Confluence through Forge's product fetch API. No logic lives here:
// responses are turned into plain objects and handed to src/core.
//
// Paths are always built with the `route` template tag, which encodes values and blocks
// path tricks like "../" (Forge docs: requestJira / requestConfluence, "Path construction").

import { asApp, asUser, route } from '@forge/api';
import { adfToText } from './core/index.js';

// Labels that mark a Confluence page as a decision record.
export const DECISION_LABELS = ['adr', 'decision'];

// Jira REST API v3: GET /rest/api/3/issue/{key}. Scope: read:jira-work.
// asUser() applies the viewer's permissions; the docs say it only works in UI Kit modules
// (the issue panel). Rovo actions must use asApp() and only for the issue in the platform context.
export async function fetchIssue(issueKey, { useApp = false } = {}) {
  const client = useApp ? asApp() : asUser();
  const res = await client.requestJira(route`/rest/api/3/issue/${issueKey}?fields=summary,description,components,labels`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`Jira returned ${res.status} for ${issueKey}`);
  const body = await res.json();
  const f = body.fields || {};
  return {
    key: body.key || issueKey,
    summary: typeof f.summary === 'string' ? f.summary : '',
    description: adfToText(f.description),
    components: Array.isArray(f.components) ? f.components.map((c) => c?.name).filter(Boolean) : [],
    labels: Array.isArray(f.labels) ? f.labels.filter((l) => typeof l === 'string') : [],
  };
}

async function confluenceJson(path) {
  const res = await asApp().requestConfluence(path, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Confluence returned ${res.status}`);
  return res.json();
}

// The v2 API pages with a "next" link that carries a cursor (UNVERIFIED shape: `_links.next`).
function nextCursor(body) {
  const next = body?._links?.next;
  if (typeof next !== 'string') return '';
  return new URL(next, 'https://placeholder.invalid').searchParams.get('cursor') || '';
}

// Confluence REST API v2: GET /wiki/api/v2/labels (scope read:label:confluence).
// The documented filters are label-id and prefix, not name, so we page through global labels
// and keep the ones we want. Bounded to 20 pages.
async function findLabelIds(names) {
  const wanted = new Set(names.map((n) => n.toLowerCase()));
  const found = [];
  let cursor = '';
  for (let i = 0; i < 20 && found.length < wanted.size; i++) {
    const body = await confluenceJson(
      cursor
        ? route`/wiki/api/v2/labels?prefix=global&limit=250&cursor=${cursor}`
        : route`/wiki/api/v2/labels?prefix=global&limit=250`,
    );
    for (const label of body.results || []) {
      if (wanted.has(String(label.name).toLowerCase())) found.push({ id: label.id, name: label.name });
    }
    cursor = nextCursor(body);
    if (!cursor) break;
  }
  return found;
}

// Confluence REST API v2: GET /wiki/api/v2/labels/{id}/pages?body-format=storage
// (scope read:page:confluence). Returns inputs for parseDecisionPage.
export async function fetchDecisionPages({ labels = DECISION_LABELS, maxPages = 200 } = {}) {
  const pages = new Map(); // pageId -> page, so a page with both labels is read once
  for (const label of await findLabelIds(labels)) {
    let cursor = '';
    for (let i = 0; i < 10 && pages.size < maxPages; i++) {
      const body = await confluenceJson(
        cursor
          ? route`/wiki/api/v2/labels/${label.id}/pages?body-format=storage&limit=50&cursor=${cursor}`
          : route`/wiki/api/v2/labels/${label.id}/pages?body-format=storage&limit=50`,
      );
      const base = typeof body?._links?.base === 'string' ? body._links.base : ''; // UNVERIFIED field
      for (const p of body.results || []) {
        const previous = pages.get(p.id);
        pages.set(p.id, {
          pageId: p.id,
          title: p.title,
          body: p.body, // { storage: { value } }, which parseDecisionPage accepts
          labels: [...(previous?.labels || []), label.name],
          url: p._links?.webui ? base + p._links.webui : '',
          date: typeof p.createdAt === 'string' ? p.createdAt.slice(0, 10) : '',
        });
      }
      cursor = nextCursor(body);
      if (!cursor) break;
    }
  }
  return [...pages.values()];
}
