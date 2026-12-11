// Turns an ADR-style Confluence page into a plain decision record.
//
// Input:  { id?, pageId?, title, body, labels?, url?, author?, owner?, date?, components? }
//         body is Confluence "storage format" (XHTML) as a string. The Confluence
//         REST API shape { storage: { value } } is accepted too.
// Output: { id, title, statement, reason, rejectedOptions[], components[], labels[],
//           owner, date, status, sourceUrl }
//
// How it works, in three steps:
//   1. Flatten the XHTML into lines tagged as heading, list item, table row or paragraph.
//   2. Group the lines into sections under each heading.
//   3. Match headings like "Decision" or "Alternatives considered" to record fields.
// Missing sections are fine: every field has a fallback or an empty value.

import { decodeEntities, cleanText, splitList, firstSentence, normaliseList } from './text.js';

// Pages bigger than this are cut, so one huge page cannot slow every check down.
export const MAX_BODY_CHARS = 200_000;

// Content inside these tags is ignored: macro settings (panel colours, ids) and code that
// should never be in a page anyway.
const SKIPPED_TAGS = new Set(['ac:parameter', 'script', 'style']);
// Closing (or self-closing) any of these ends the current line.
const LINE_BREAK_TAGS = new Set(['p', 'div', 'br', 'ul', 'ol', 'table', 'tbody', 'thead', 'blockquote', 'pre']);
// Formatting inside a word ("Post<em>gres</em>") must not split it.
const INLINE_TAGS = new Set(['strong', 'b', 'em', 'i', 'u', 's', 'span', 'a', 'code', 'sup', 'sub', 'mark', 'del', 'ins', 'small']);

// Which heading text means which field. Numbering like "2. Context" is removed first.
const SECTION_PATTERNS = [
  ['status', /^(status|state)$/],
  ['context', /^(context|background|problem|problem statement|context and problem statement)$/],
  ['decision', /^(decision|decision outcome|outcome|the decision|what we decided|we decided)$/],
  ['reason', /^(reason|reasons|rationale|why|justification)$/],
  ['consequences', /^(consequences|implications|trade-?offs)$/],
  ['alternatives', /^(alternatives|alternatives considered|considered alternatives|rejected options|rejected alternatives|options considered|considered options|other options)$/],
  ['owner', /^(owner|owners|decision owner|driver|decider|deciders|contact|who to ask)$/],
  ['components', /^(components?|scope|affected components|areas?)$/],
  ['date', /^(date|decision date|decided on|date decided)$/],
];

// Status words we understand, mapped to one of six values.
const STATUS_WORDS = [
  ['accepted', /\b(accepted|approved|agreed|decided|adopted|active)\b/],
  ['superseded', /\b(superseded|replaced)\b/],
  ['deprecated', /\b(deprecated|retired|obsolete)\b/],
  ['rejected', /\b(rejected|declined)\b/],
  ['proposed', /\b(proposed|draft|in review|under discussion|open)\b/],
];

function classifyHeading(text) {
  const h = cleanText(text).toLowerCase().replace(/^[0-9.\s)-]+/, '').replace(/[:\s]+$/, '');
  for (const [kind, pattern] of SECTION_PATTERNS) {
    if (pattern.test(h)) return kind;
  }
  return null;
}

export function normaliseStatus(text) {
  const t = cleanText(text).toLowerCase();
  if (!t) return 'unknown';
  for (const [status, pattern] of STATUS_WORDS) {
    if (pattern.test(t)) return status;
  }
  return 'unknown';
}

// Step 1: XHTML string -> [{ kind: 'heading'|'item'|'row'|'para', text, cells? }]
// One pass from left to right with indexOf, so the time grows in step with the page size
// even for broken or hostile markup (no regex that can backtrack over the whole page).
export function toLines(xhtml) {
  const s = String(xhtml ?? '').slice(0, MAX_BODY_CHARS);
  const lines = [];
  let buf = ''; // text of the line being built
  let kind = 'para'; // what that line is
  let cells = null; // inside a table row: the finished cells
  let cell = null; // inside a table cell: its text
  let skipDepth = 0; // inside a skipped tag: ignore text

  const endLine = (reset = false) => {
    const text = cleanText(buf);
    if (text) lines.push({ kind, text });
    buf = '';
    if (text || reset) kind = 'para';
  };
  const addText = (text) => {
    if (skipDepth > 0) return;
    if (cell !== null) cell += text;
    else buf += text;
  };
  const endCell = () => {
    if (cell !== null && cells !== null) {
      const text = cleanText(cell);
      if (text) cells.push(text);
    }
    cell = null;
  };

  let i = 0;
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    if (lt === -1) { addText(decodeEntities(s.slice(i))); break; }
    if (lt > i) addText(decodeEntities(s.slice(i, lt)));

    // Code blocks: keep the text as it is, "<" inside is not a tag.
    if (s.startsWith('<![CDATA[', lt)) {
      const end = s.indexOf(']]>', lt + 9);
      addText(` ${s.slice(lt + 9, end === -1 ? s.length : end)} `);
      i = end === -1 ? s.length : end + 3;
      continue;
    }
    const gt = s.indexOf('>', lt + 1);
    if (gt === -1) { addText(decodeEntities(s.slice(lt))); break; } // a lone "<" is just text

    const raw = s.slice(lt + 1, gt);
    i = gt + 1;
    const m = raw.match(/^(\/?)\s*([a-zA-Z][\w:-]*)/);
    if (!m) continue; // comments, <!DOCTYPE>, junk
    const closing = m[1] === '/';
    const selfClosing = raw.endsWith('/');
    const name = m[2].toLowerCase();

    if (SKIPPED_TAGS.has(name)) {
      if (closing) skipDepth = Math.max(0, skipDepth - 1);
      else if (!selfClosing) skipDepth += 1;
    } else if (/^h[1-6]$/.test(name)) {
      endLine(true);
      if (!closing) kind = 'heading';
    } else if (name === 'li') {
      endLine(true);
      if (!closing) kind = 'item';
    } else if (name === 'tr') {
      endCell();
      if (closing) {
        if (cells && cells.length) lines.push({ kind: 'row', text: cells.join(' '), cells });
        cells = null;
      } else {
        endLine(true);
        cells = [];
      }
    } else if (name === 'td' || name === 'th') {
      endCell();
      if (!closing && cells !== null) cell = '';
    } else if (LINE_BREAK_TAGS.has(name) && (closing || selfClosing || name === 'br')) {
      if (cell !== null) cell += ' ';
      else endLine();
    } else if (!INLINE_TAGS.has(name)) {
      addText(' '); // other tags (macros, sections) still separate words
    }
  }
  endCell();
  endLine();
  return lines;
}

// Step 2: lines -> sections. Text before the first heading goes in a "preamble" section.
export function toSections(lines) {
  const sections = [];
  let current = { heading: '', kind: 'preamble', paras: [], items: [], rows: [] };
  for (const line of lines) {
    if (line.kind === 'heading') {
      sections.push(current);
      // "Status: Accepted" written as a heading: the part after the colon is content.
      const colon = line.text.indexOf(':');
      const head = colon > 0 ? line.text.slice(0, colon) : line.text;
      const rest = colon > 0 ? cleanText(line.text.slice(colon + 1)) : '';
      current = { heading: line.text, kind: classifyHeading(head) || classifyHeading(line.text), paras: [], items: [], rows: [] };
      if (rest && current.kind) current.paras.push(rest);
    } else if (line.kind === 'item') current.items.push(line.text);
    else if (line.kind === 'row') current.rows.push(line.cells);
    else current.paras.push(line.text);
  }
  sections.push(current);
  return sections;
}

// "Owner: Platform lead" lines and two-column table rows, from anywhere on the page.
function collectKeyValues(sections) {
  const kv = {};
  const remember = (key, value) => {
    const kind = classifyHeading(key);
    const v = cleanText(value);
    if (kind && v && kv[kind] === undefined) kv[kind] = v;
  };
  for (const section of sections) {
    for (const cells of section.rows) {
      if (cells.length >= 2) remember(cells[0], cells.slice(1).join(' '));
    }
    for (const text of [...section.paras, ...section.items]) {
      const m = text.match(/^([A-Za-z][A-Za-z ]{1,30}):\s*(.+)$/);
      if (m) remember(m[1], m[2]);
    }
  }
  return kv;
}

function sectionText(sections, kind) {
  const found = sections.filter((s) => s.kind === kind);
  return cleanText(found.flatMap((s) => [...s.paras, ...s.items, ...s.rows.map((r) => r.join(' '))]).join(' '));
}

// "Redis: adds another service to run" -> "Redis". "Option 2: Redis" -> "Redis".
function optionName(text) {
  let t = cleanText(text);
  let m = t.match(/^option\s+\w+\s*[:.-]\s*(.+)$/i);
  if (m) t = m[1];
  const cut = t.search(/\s[-–—]\s|:|\(/);
  if (cut > 0) t = t.slice(0, cut);
  return cleanText(t.replace(/[.;,]+$/, ''));
}

function rejectedOptionsFrom(sections, kv) {
  const alt = sections.filter((s) => s.kind === 'alternatives');
  let raw = alt.flatMap((s) => s.items);
  if (!raw.length) raw = alt.flatMap((s) => s.paras.flatMap((p) => p.split(/;/)));
  if (!raw.length && kv.alternatives) raw = splitList(kv.alternatives);
  const names = [];
  for (const entry of raw) {
    // Skip the option that was actually chosen, if the page lists it here.
    if (/\b(chosen|selected|accepted|our choice)\b/i.test(entry)) continue;
    const name = optionName(entry);
    if (name && name.length <= 80 && !names.some((n) => n.toLowerCase() === name.toLowerCase())) names.push(name);
  }
  return names;
}

// The "why": an explicit Reason section, else a "because ..." clause, else the context.
function reasonFrom(sections, kv, decisionText) {
  const explicit = sectionText(sections, 'reason') || kv.reason || '';
  if (explicit) return firstSentence(explicit);
  const because = decisionText.match(/\bbecause\s+(.+?[.!?])(\s|$)/i);
  if (because) return cleanText(because[1].charAt(0).toUpperCase() + because[1].slice(1));
  const context = sectionText(sections, 'context');
  if (context) return firstSentence(context);
  return '';
}

// Id order: an explicit id, then "ADR-12" from the title, then the Confluence page id, then a slug.
function idFrom(page) {
  if (page.id !== undefined && page.id !== null && String(page.id).trim()) return cleanText(page.id);
  const m = String(page.title ?? '').match(/\bADR[-\s_]?(\d{1,5})\b/i);
  if (m) return `ADR-${m[1]}`;
  if (page.pageId !== undefined && page.pageId !== null && String(page.pageId).trim()) return `page-${cleanText(page.pageId)}`;
  const slug = cleanText(page.title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return slug.slice(0, 60) || 'untitled';
}

// The title without an "ADR-12:" prefix, used when a page has no Decision section.
function titleStatement(title) {
  return cleanText(String(title ?? '').replace(/^\s*ADR[-\s_]?\d+\s*[:.\-–—]?\s*/i, ''));
}

// Step 3: put it together.
export function parseDecisionPage(page = {}) {
  const body = typeof page.body === 'string' ? page.body : page.body?.storage?.value ?? '';
  const sections = toSections(toLines(body));
  const kv = collectKeyValues(sections);

  const decisionText = sectionText(sections, 'decision') || kv.decision || '';
  const statement = decisionText ? firstSentence(decisionText) : titleStatement(page.title);

  const componentText = sectionText(sections, 'components') || kv.components || '';

  return {
    id: idFrom(page),
    title: cleanText(page.title),
    statement,
    reason: reasonFrom(sections, kv, decisionText),
    rejectedOptions: rejectedOptionsFrom(sections, kv),
    components: normaliseList([...splitList(componentText), ...(page.components || [])]),
    labels: normaliseList(page.labels),
    owner: cleanText(kv.owner || firstSentence(sectionText(sections, 'owner')) || page.owner || page.author || ''),
    date: cleanText(kv.date || sectionText(sections, 'date') || page.date || ''),
    status: normaliseStatus(kv.status || sectionText(sections, 'status')),
    sourceUrl: cleanText(page.url || ''),
  };
}
