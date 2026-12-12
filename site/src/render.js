// Decision Space: HTML for the parts of the page that change with each check.
// Pure string functions, so build.mjs can pre-render the first state into index.html and the
// browser re-renders the same markup. Every value that comes from data goes through esc():
// decision and work item text is data, never markup (the same rule the Jira panel follows).

import { firstSentence } from '../../src/core/text.js';
import {
  VERDICT_LABEL, VERDICT_TONE, MIN_SCORE, MIN_TOPIC_FOR_CONFLICT, breakdown, ruleFor, nextStep, shortTitle,
  formatDate, pebblePositions,
} from './model.js';

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ENTITIES[ch]);

const STATUS_WORD = {
  accepted: 'accepted', proposed: 'proposed', superseded: 'superseded', deprecated: 'deprecated', rejected: 'rejected', unknown: 'status not recorded',
};

const list = (items) => items.map(esc).join(', ');

function facts(rows) {
  return `<dl class="facts">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}

function rejectedHTML(d, hits) {
  if (!d.rejectedOptions?.length) return 'not recorded';
  return d.rejectedOptions.map((o) => (hits.includes(o) ? `<mark>${esc(o)}</mark>` : esc(o))).join(', ');
}

function sourceHTML(d) {
  if (!d.sourceUrl) return 'not recorded';
  // Sample decisions link to example.com, so the address is shown as text rather than a link.
  return `<span class="src">${esc(d.sourceUrl.replace(/^https:\/\//, ''))}</span> <span class="aside">(sample link)</span>`;
}

// The verdict, in the same order as the Rovo agent's answers: verdict, decision, what it says,
// why, rejected options, who to ask, source, then one sentence on what to do next.
export function readoutHTML(result, byId, sample) {
  const { verdict, cited } = result;
  const v = verdict.verdict;
  const d = cited ? byId.get(cited.decisionId) : null;
  const rows = d
    ? [
        ['What it says', esc(d.statement || 'not recorded')],
        ['Why it was decided', esc(d.reason || 'not recorded')],
        ['Rejected options', rejectedHTML(d, cited.rejectedOptionHits)],
        ['Who to ask', esc(d.owner || 'not recorded') + (d.date ? ` <span class="aside">· decided ${esc(formatDate(d.date))}</span>` : '')],
        ['Source', sourceHTML(d)],
      ]
    : [];
  let expected = '';
  if (sample) {
    const e = sample.expected;
    const same = e.verdict === v && (e.decisionId ?? null) === (verdict.decisionId ?? null);
    const target = `${VERDICT_LABEL[e.verdict]}${e.decisionId ? ` (${e.decisionId})` : ''}`;
    expected = same
      ? `<p class="expect ok">Sample ${esc(sample.key)}: expected ${esc(target)}. The no-AI check agrees.</p>`
      : `<p class="expect miss">Sample ${esc(sample.key)}: expected ${esc(target)}. Word matching gets this one wrong; in Jira, <b>Ask Axiom</b> hands it to the Rovo agent, which judges meaning instead of shared words.</p>`;
  }
  return `<div class="verdict" data-tone="${VERDICT_TONE[v] || 'quiet'}">
<p class="kicker"><span class="dot" aria-hidden="true"></span>Preliminary check: word matching, no AI</p>
<p class="vword" id="vword">${esc(VERDICT_LABEL[v] || v)}</p>
${d ? `<p class="vdec"><span class="id">${esc(d.id)}</span> ${esc(shortTitle(d))}</p>` : ''}
<p class="vreason">${esc(firstSentence(verdict.reason))}</p>
${rows.length ? facts(rows) : ''}
<p class="next">${esc(nextStep(v, d))}</p>
${expected}
<p class="rule">${esc(ruleFor(v))}</p>
</div>`;
}

// The caption on the model: the verdict in a few words, so it shows beside the model on any
// screen. The readout says the same in full, so screen readers skip this one.
export function captionHTML(result) {
  const v = result.verdict;
  const tone = VERDICT_TONE[v.verdict] || 'quiet';
  const tail = v.decisionId ? ` with ${esc(v.decisionId)}` : '';
  return `<span class="dot" data-tone="${tone}"></span><b data-tone="${tone}">${esc(VERDICT_LABEL[v.verdict] || v.verdict)}</b>${tail}`;
}

// A decision picked on the model: its full record, and how it matched this work item.
export function sheetHTML(d, candidate) {
  const match = candidate
    ? `Topic score ${candidate.topicScore}, total score ${candidate.score} for this work item${candidate.rejectedOptionHits.length ? `; it names the rejected option ${list(candidate.rejectedOptionHits)}` : ''}.`
    : 'Not among the 5 decisions related to this work item.';
  return `<div class="sheet">
<p class="kicker">Decision record <button type="button" class="back" data-back>Back to the verdict</button></p>
<p class="vdec big"><span class="id">${esc(d.id)}</span> ${esc(shortTitle(d))}</p>
<p class="aside status">${esc(STATUS_WORD[d.status] || d.status)}${d.date ? ` · decided ${esc(formatDate(d.date))}` : ''}</p>
${facts([
    ['What it says', esc(d.statement || 'not recorded')],
    ['Why it was decided', esc(d.reason || 'not recorded')],
    ['Rejected options', rejectedHTML(d, candidate?.rejectedOptionHits || [])],
    ['Components', d.components?.length ? list(d.components) : 'not recorded'],
    ['Who to ask', esc(d.owner || 'not recorded')],
    ['Source', sourceHTML(d)],
  ])}
<p class="next">${esc(match)}</p>
</div>`;
}

// The ranked candidates, each with its topic score against the two bars the rules use.
export function candidatesHTML(result, byId) {
  if (!result.candidates.length) {
    return `<li class="none">No recorded decision looks related to this work item. Axiom stays quiet instead of guessing.</li>`;
  }
  const max = Math.max(10, ...result.candidates.map((c) => c.topicScore));
  const pct = (n) => `--f:${Math.min(n / max, 1).toFixed(4)}`;
  return result.candidates
    .map((c, i) => {
      const d = byId.get(c.decisionId) || {};
      const cited = c.decisionId === result.verdict.decisionId;
      const tone = cited ? VERDICT_TONE[result.verdict.verdict] : 'none';
      const parts = breakdown(c)
        .filter((p) => p.points)
        .map((p) => `<li class="${p.kind}"><span>${esc(p.label)}</span> ${list(p.items)} <b>+${p.points}</b></li>`)
        .join('');
      return `<li class="cand" data-id="${esc(c.decisionId)}" data-tone="${tone}">
<div class="cand-head">
<button type="button" class="cand-name" data-id="${esc(c.decisionId)}" data-cursor-label="Inspect"><span class="id">${esc(c.decisionId)}</span> ${esc(shortTitle(d))}</button>
<span class="aside">${esc(STATUS_WORD[d.status] || d.status || '')}${cited ? ` · <b class="cites">${esc(VERDICT_LABEL[result.verdict.verdict])}</b>` : ''}</span>
</div>
<div class="meter" role="img" aria-label="Topic score ${c.topicScore}. A conflict needs ${MIN_TOPIC_FOR_CONFLICT} or more and a named rejected option; consistent needs ${MIN_SCORE} or more.">
<span class="fill" style="${pct(c.topicScore)}"></span>
<span class="tick" style="${pct(MIN_TOPIC_FOR_CONFLICT)}" data-n="${MIN_TOPIC_FOR_CONFLICT}"></span>
<span class="tick" style="${pct(MIN_SCORE)}" data-n="${MIN_SCORE}"></span>
<span class="val">${c.topicScore}</span>
</div>
<ul class="parts">${parts}</ul>
<p class="rank aside">Rank ${i + 1} · total score ${c.score}${c.active ? '' : ' · not settled, so it never causes a conflict'}</p>
</li>`;
    })
    .join('');
}

// The closed "Description, components and labels" line says what is filled in.
export function moreSummary(issue) {
  const parts = [];
  if (issue.description.trim()) parts.push('description');
  if (issue.components.length) parts.push(issue.components.join(', '));
  if (issue.labels.length) parts.push(issue.labels.join(', '));
  return parts.join(' · ') || 'none';
}

// Sample buttons: a few telling cases up front, all twenty in a list.
export const FEATURED = [
  ['AX-101', 'Move sessions to Redis'],
  ['AX-110', 'Index sessions.expires_at'],
  ['AX-102', 'Add a GraphQL endpoint'],
  ['AX-117', 'Fix a footer typo'],
  ['AX-119', 'Upgrade the rate limiter Redis'],
  ['AX-116', 'Remove the old Redis client'],
];

export function chipsHTML() {
  return FEATURED.map(([key, text]) => `<button type="button" class="chip" data-key="${esc(key)}">${esc(text)}</button>`).join('');
}

export function optionsHTML(issues) {
  return `<option value="">All 20 sample work items</option>${issues
    .map((i) => `<option value="${esc(i.key)}">${esc(i.key)}: ${esc(i.summary)}</option>`)
    .join('')}`;
}

// The evaluation: the finding as the title, the figures, then the misses with their notes.
export function evalHTML(e) {
  const classes = e.classes
    .map((c) => `<li><span class="lab">${esc(VERDICT_LABEL[c.verdict])}</span><span class="bar"><span style="width:${((c.passed / Math.max(c.total, 1)) * 100).toFixed(1)}%"></span></span><b>${c.passed}/${c.total}</b></li>`)
    .join('');
  const misses = e.rows
    .filter((r) => !r.pass)
    .map(
      (r) => `<li><p class="miss-head"><span class="id">${esc(r.key)}</span> ${esc(r.summary)}</p>
<p class="aside">Expected ${esc(VERDICT_LABEL[r.expected.verdict])}${r.expected.decisionId ? ` (${esc(r.expected.decisionId)})` : ''}; the no-AI check says ${esc(VERDICT_LABEL[r.got.verdict])}${r.got.decisionId ? ` (${esc(r.got.decisionId)})` : ''}. ${esc(r.note)}</p>
<button type="button" class="try" data-key="${esc(r.key)}">Try ${esc(r.key)}</button></li>`,
    )
    .join('');
  return { title: `Without AI, Axiom gets ${e.passed} of ${e.total} sample work items right`, figures: { verdicts: `${e.passed}/${e.total}`, top1: `${e.top1}/${e.rankedTotal}` }, classes, misses };
}

// What a screen reader hears for a decision's label on the model.
export function tagLabel(d, it, state) {
  const role = it?.cited ? `, cited: ${VERDICT_LABEL[state.verdict].toLowerCase()}` : it?.rank >= 0 ? ', related to this work item' : '';
  return `${d.id}: ${shortTitle(d)}. ${STATUS_WORD[d.status] || d.status}${role}`;
}

// One focusable label per decision, placed over the model by the stage code.
export function tagsHTML(decisions, state) {
  const byItem = new Map(state.items.map((i) => [i.id, i]));
  return decisions
    .map((d) => `<button type="button" class="tag" data-id="${esc(d.id)}" data-cursor-label="Inspect" aria-pressed="false" aria-label="${esc(tagLabel(d, byItem.get(d.id), state))}"><span class="id">${esc(d.id)}</span><span class="t">${esc(shortTitle(d))}</span></button>`)
    .join('');
}

// The plan drawing: the same layout seen from above. It shows while the 3D model loads, and
// replaces it where WebGL is not available.
export function planSVG(decisions, layout, state) {
  const byItem = new Map(state.items.map((i) => [i.id, i]));
  const R = Object.values(layout)[0]?.radius || 5.2;
  const ext = R + 1.9;
  const deg = (a) => ((a * 180) / Math.PI).toFixed(2);
  const ring = `<circle cx="0" cy="0" r="${R.toFixed(2)}" class="p-orbit"/>`;
  const lines = state.items
    .filter((i) => i.rank >= 0)
    .map((i) => {
      const p = layout[i.id];
      const k = (R - 0.75) / R;
      return `<line x1="0" y1="0" x2="${(p.x * k).toFixed(3)}" y2="${(p.z * k).toFixed(3)}" class="p-dim${i.cited ? ` t-${state.tone}` : ''}"/>`;
    })
    .join('');
  const blocks = decisions
    .map((d) => {
      const p = layout[d.id];
      const it = byItem.get(d.id);
      const cls = ['p-block', it?.rank >= 0 ? 'lifted' : '', it?.settled === false ? 'ghost' : '', it?.cited ? `cited t-${state.tone}` : ''].join(' ').trim();
      const pebbles = pebblePositions(p, d.rejectedOptions.length)
        .map((q, j) => {
          const hit = it?.hits.includes(d.rejectedOptions[j]);
          return `<circle cx="${q.x.toFixed(3)}" cy="${q.z.toFixed(3)}" r="0.13" class="p-pebble${hit ? (it.cited ? ` hit t-${state.tone}` : ' hit') : ''}"/>`;
        })
        .join('');
      const halo = it?.cited ? `<circle cx="${p.x.toFixed(3)}" cy="${p.z.toFixed(3)}" r="0.98" class="p-halo t-${state.tone}"/>` : '';
      return `${halo}<rect x="-0.5" y="-0.5" width="1" height="1" rx="0.04" class="${cls}" transform="translate(${p.x.toFixed(3)} ${p.z.toFixed(3)}) rotate(${deg(-p.angle)})"/>${pebbles}`;
    })
    .join('');
  return `<svg class="plan-svg" viewBox="${-ext} ${-ext} ${2 * ext} ${2 * ext}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
<g class="p-grid">${Array.from({ length: Math.floor(ext) * 2 + 1 }, (_, i) => i - Math.floor(ext))
    .map((t) => `<line x1="${t}" y1="${-ext}" x2="${t}" y2="${ext}"/><line x1="${-ext}" y1="${t}" x2="${ext}" y2="${t}"/>`)
    .join('')}</g>
${ring}${lines}${blocks}
<circle cx="0" cy="0" r="0.2" class="p-probe"/><circle cx="0" cy="0" r="0.32" class="p-probe-ring"/>
</svg>`;
}
