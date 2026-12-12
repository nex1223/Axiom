// Decision Space: the page controller. Runs Axiom's engine on whatever the visitor types, keeps
// the readout, the evidence list and the plan in step, and loads the 3D model and the 3D
// pointer only where they can run well. The page is complete without them.

import { parseDecisionPage } from '../../src/core/index.js';
import { decisionPages, issues } from '../../src/sample-data/index.js';
import { CONFIG } from './config.js';
import { toIssue, check, evaluate, ringLayout, stageState, quietState, VERDICT_LABEL, shortTitle } from './model.js';
import { readoutHTML, sheetHTML, candidatesHTML, captionHTML, tagsHTML, tagLabel, planSVG, evalHTML, moreSummary } from './render.js';

const $ = (sel) => document.querySelector(sel);
const decisions = decisionPages.map(parseDecisionPage);
const byId = new Map(decisions.map((d) => [d.id, d]));
const layout = ringLayout(decisions);
const sampleByKey = new Map(issues.map((i) => [i.key, i]));

const els = {
  form: $('#composer'), summary: $('#summary'), description: $('#description'), components: $('#components'),
  labels: $('#labels'), more: $('#more'), moreSum: $('#more-sum'), chips: document.querySelectorAll('.chip'), all: $('#all-samples'),
  readout: $('#readout'), cands: $('#cands'), stage: $('#stage'), plan: $('#plan'), canvas: $('#gl'),
  tags: $('#tags'), announce: $('#announce'), stageState: $('#stage-state'), cap: $('#stage-cap'),
};

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const DRAFT_KEY = 'axiom-decision-space-draft';

let result = null;
let state = null;
let selected = null;
let stage = null; // the 3D model, once loaded
let lastAnnounced = '';

// ---- Reading the composer ----------------------------------------------------------------

function readIssue() {
  return toIssue({
    summary: els.summary.value, description: els.description.value,
    components: els.components.value, labels: els.labels.value,
  });
}

const norm = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
const sameList = (a, b) => norm((a || []).join(',')) === norm((b || []).join(','));

// The description, components and labels still hold this sample's text, unchanged.
function restIsFrom(sample, issue) {
  return norm(sample.description) === norm(issue.description)
    && sameList(sample.components, issue.components) && sameList(sample.labels, issue.labels);
}

// The sample whose text is in the composer, if any: it carries an expected verdict.
function currentSample(issue) {
  return issues.find((s) => norm(s.summary) === norm(issue.summary) && restIsFrom(s, issue)) || null;
}

// The sample last put in the composer, until the visitor writes their own summary.
let loadedSample = null;

function fill(sample) {
  els.summary.value = sample.summary;
  els.description.value = sample.description || '';
  els.components.value = (sample.components || []).join(', ');
  els.labels.value = (sample.labels || []).join(', ');
  loadedSample = sample;
}

// A new summary starts a new work item: the sample's description, components and labels would
// otherwise keep deciding the verdict out of sight. They stay if the visitor opened or changed them.
function startOwnWorkItem() {
  if (loadedSample && !els.more.open && restIsFrom(loadedSample, readIssue())) {
    els.description.value = '';
    els.components.value = '';
    els.labels.value = '';
  }
  loadedSample = null;
}

function saveDraft(issue) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify({
      summary: issue.summary, description: issue.description, components: issue.components.join(', '), labels: issue.labels.join(', '),
    }));
  } catch { /* storage can be missing or full: the page works without it */ }
}

function restoreDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    if (!d || typeof d.summary !== 'string') return false;
    els.summary.value = d.summary.slice(0, 300);
    els.description.value = String(d.description || '').slice(0, 2000);
    els.components.value = String(d.components || '');
    els.labels.value = String(d.labels || '');
    return true;
  } catch {
    return false;
  }
}

// ---- One check ---------------------------------------------------------------------------

function run({ cinematic = false, initial = false } = {}) {
  const issue = readIssue();
  result = check(issue, decisions);
  state = stageState(result, decisions);
  const sample = currentSample(issue);
  selected = null;

  els.moreSum.textContent = moreSummary(issue);
  showVerdict(sample, !initial);
  els.cap.innerHTML = captionHTML(result);
  els.cands.innerHTML = candidatesHTML(result, byId);
  // The labels are made once (the 3D model holds on to them) and only updated after that.
  if (!els.tags.querySelector('.tag')) els.tags.insertAdjacentHTML('afterbegin', tagsHTML(decisions, state));
  decorateTags();
  for (const chip of els.chips) chip.setAttribute('aria-pressed', String(sample?.key === chip.dataset.key));
  els.all.value = sample ? sample.key : '';

  if (stage) stage.update(state, { cinematic: cinematic && !reduce.matches });
  else drawPlan();

  if (!initial) saveDraft(issue);
  announce();
}

function showVerdict(sample, animate) {
  els.readout.innerHTML = readoutHTML(result, byId, sample);
  if (animate && !reduce.matches) {
    els.readout.classList.remove('swap');
    void els.readout.offsetWidth; // restart the entrance animation
    els.readout.classList.add('swap');
  }
}

function announce() {
  const v = result.verdict;
  const d = v.decisionId ? byId.get(v.decisionId) : null;
  const text = `${VERDICT_LABEL[v.verdict]}${d ? `: ${d.id}, ${shortTitle(d)}` : ''}.`;
  if (text === lastAnnounced) return;
  lastAnnounced = text;
  els.announce.textContent = text;
}

// Tag classes say how each decision relates to the current check.
function decorateTags() {
  const items = new Map(state.items.map((i) => [i.id, i]));
  const anyRelated = state.items.some((i) => i.rank >= 0);
  for (const tag of els.tags.querySelectorAll('.tag')) {
    const it = items.get(tag.dataset.id);
    tag.classList.toggle('rel', it.rank >= 0);
    tag.classList.toggle('far', anyRelated && it.rank < 0);
    tag.classList.toggle('cited', it.cited);
    for (const tone of ['conflict', 'hold', 'quiet']) tag.classList.toggle(`t-${tone}`, it.cited && state.tone === tone);
    tag.setAttribute('aria-pressed', String(selected === it.id));
    tag.setAttribute('aria-label', tagLabel(byId.get(it.id), it, state));
  }
}

// ---- Selecting a decision ----------------------------------------------------------------

function select(id) {
  if (!byId.has(id)) return;
  selected = selected === id ? null : id;
  if (selected) {
    const candidate = result.candidates.find((c) => c.decisionId === selected) || null;
    els.readout.innerHTML = sheetHTML(byId.get(selected), candidate);
  } else {
    showVerdict(currentSample(readIssue()), false);
  }
  decorateTags();
  stage?.select(selected);
}

// Brings the composer and the readout into view (the model stays beside them on wide screens).
function scrollToBench() {
  const controls = $('.controls');
  const top = controls.getBoundingClientRect().top;
  if (top < 0 || top > innerHeight * 0.5) controls.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
}

// ---- The plan drawing (before the 3D model loads, or instead of it) ------------------------

// While the 3D model may still come, the drawing stays quiet and the model delivers the answer;
// once the drawing stands in for the model, it shows the answer itself.
let planStandsIn = false;

function drawPlan() {
  els.plan.innerHTML = planSVG(decisions, layout, planStandsIn ? state : quietState(state));
  els.tags.classList.toggle('pending', !planStandsIn);
  placeTagsOnPlan();
}

function placeTagsOnPlan() {
  const svg = els.plan.querySelector('svg');
  if (!svg || stage) return;
  const host = els.stage.getBoundingClientRect();
  const box = svg.getBoundingClientRect();
  const vb = svg.viewBox.baseVal;
  const scale = Math.min(box.width / vb.width, box.height / vb.height);
  const cx = box.left - host.left + box.width / 2;
  const cy = box.top - host.top + box.height / 2;
  for (const tag of els.tags.querySelectorAll('.tag')) {
    const p = layout[tag.dataset.id];
    tag.style.transform = `translate3d(${(cx + p.x * scale).toFixed(1)}px, ${(cy + p.z * scale - 0.55 * scale).toFixed(1)}px, 0) translate(-50%, -100%)`;
  }
  els.tags.classList.add('ready');
}

// ---- Theme: the 3D code reads the page's own colours -------------------------------------

const TOKENS = ['--bg', '--panel', '--ink', '--ink-3', '--signal', '--hold', '--quiet'];

function readPalette() {
  const probe = document.createElement('i');
  // forced-color-adjust: under forced colours, read the system colours the tokens map to.
  probe.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;forced-color-adjust:none';
  document.body.append(probe);
  const out = {};
  for (const t of TOKENS) {
    probe.style.color = `var(${t})`;
    out[t.slice(2)] = getComputedStyle(probe).color;
  }
  probe.remove();
  out.dark = document.documentElement.dataset.theme
    ? document.documentElement.dataset.theme === 'dark'
    : matchMedia('(prefers-color-scheme: dark)').matches;
  return out;
}

function onThemeChange() {
  const palette = readPalette();
  stage?.setTheme(palette);
  cursor?.setTheme?.(palette);
}
new MutationObserver(onThemeChange).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', onThemeChange);
matchMedia('(forced-colors: active)').addEventListener('change', onThemeChange);

// ---- The 3D model ------------------------------------------------------------------------

// The 3D parts need WebGL 2 and three.js (about 140 KB compressed): skipped with Save-Data on.
const saveData = () => Boolean(navigator.connection?.saveData);
let webgl = null;
function hasWebGL() {
  if (webgl === null) {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      webgl = Boolean(gl);
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      webgl = false;
    }
  }
  return webgl;
}

async function startStage() {
  if (saveData() || !hasWebGL()) {
    stopStage('Plan view');
    return;
  }
  let next = null;
  try {
    const { createStage } = await import('./scene.js');
    next = createStage({
      canvas: els.canvas,
      host: els.stage,
      tags: els.tags,
      decisions,
      layout,
      palette: readPalette(),
      config: CONFIG,
      reduceMotion: () => reduce.matches,
      onSelect: (id) => { if (id) select(id); else if (selected) select(selected); },
      onHint: (label) => dispatchEvent(new CustomEvent('axiom:cursor', { detail: { label } })),
      onLost: () => stopStage('The 3D view stopped, so this is the plan view.'), // before ready: destroyed below
    });
    await next.ready; // the plan drawing stays up while the shaders compile
    if (planStandsIn) { next.destroy(); return; } // lost while compiling
    stage = next;
    stage.update(state, { intro: !reduce.matches });
    els.stage.classList.add('gl-on');
  } catch (err) {
    console.warn('Decision space: showing the plan view, the 3D model did not start.', err);
    if (next && next !== stage) next.destroy();
    stopStage('Plan view');
  }
}

function stopStage(message) {
  stage?.destroy();
  stage = null;
  planStandsIn = true;
  els.stage.classList.remove('gl-on');
  els.stageState.textContent = message;
  drawPlan();
}

// ---- The 3D pointer: only for a fine pointer that can hover, and never with reduced motion --

const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
let cursor = null;
let cursorLoading = null;

// High-contrast setups often come with a larger or recoloured system pointer: keep it.
const highContrast = matchMedia('(forced-colors: active), (prefers-contrast: more)');

async function syncCursor() {
  const want = CONFIG.cursor.enabled && finePointer.matches && !reduce.matches && !highContrast.matches && !saveData();
  if (want && !cursor && !cursorLoading) {
    cursorLoading = import('./cursor.js')
      .then(({ startCursor }) => {
        cursor = startCursor({ personality: CONFIG.cursor.personality, palette: readPalette(), webgl: hasWebGL() });
      })
      .catch((err) => {
        cursor = null;
        document.querySelector('.cur')?.remove();
        console.warn('Decision space: keeping the system pointer, the 3D pointer did not start.', err);
      })
      .finally(() => { cursorLoading = null; });
  } else if (!want && cursor) {
    cursor.destroy();
    cursor = null;
  }
}
finePointer.addEventListener('change', syncCursor);
highContrast.addEventListener('change', syncCursor);
reduce.addEventListener('change', () => { syncCursor(); stage?.setReducedMotion?.(reduce.matches); });

// ---- Events ------------------------------------------------------------------------------

let typingTimer = 0;
els.form.addEventListener('input', (e) => {
  if (e.target === els.summary && loadedSample) startOwnWorkItem();
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => run(), reduce.matches ? 0 : CONFIG.motion.liveDelay);
});
els.form.addEventListener('submit', (e) => {
  e.preventDefault();
  clearTimeout(typingTimer);
  run({ cinematic: true });
});

function loadSample(key, { scroll = false } = {}) {
  const s = sampleByKey.get(key);
  if (!s) return;
  fill(s);
  run({ cinematic: true });
  if (scroll) scrollToBench();
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('.chip, .try, .tag, .cand-name, [data-back]');
  if (!t) return;
  if (t.matches('.chip')) loadSample(t.dataset.key);
  else if (t.matches('.try')) loadSample(t.dataset.key, { scroll: true });
  else if (t.matches('.tag')) select(t.dataset.id);
  else if (t.matches('.cand-name')) { if (selected !== t.dataset.id) select(t.dataset.id); scrollToBench(); }
  else if (t.matches('[data-back]')) select(selected);
});
els.all.addEventListener('change', () => { if (els.all.value) loadSample(els.all.value); });

els.stage.addEventListener('keydown', (e) => {
  if (e.target !== els.stage) return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    stage?.nudge(e.key === 'ArrowLeft' ? -1 : 1);
  }
});
// Escape puts the verdict back, from the model, its labels or the decision record.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !selected) return;
  const at = document.activeElement;
  if (els.stage.contains(at) || els.readout.contains(at)) select(selected);
});

const resizeObserver = new ResizeObserver(() => { if (!stage) placeTagsOnPlan(); });
resizeObserver.observe(els.stage);

// ---- The evaluation: the 20 sample work items, checked again on this visit -----------------
// build.mjs writes the same result into the page so it reads complete before any script runs.
// Here the browser runs all 20 cases through the engine again, and redraws the section only if
// its own result differs (it can only differ if the build is out of date).

function runEvaluation() {
  const result = evaluate(issues, decisions);
  const ev = evalHTML(result);
  const misses = result.rows.filter((r) => !r.pass).map((r) => r.key).join();
  const shown = [...document.querySelectorAll('#misses .try')].map((b) => b.dataset.key).join();
  if ($('#eval-h').textContent === ev.title && $('#fig-top1').textContent === ev.figures.top1 && shown === misses) return;
  $('#eval-h').textContent = ev.title;
  $('#fig-verdicts').textContent = ev.figures.verdicts;
  $('#fig-top1').textContent = ev.figures.top1;
  $('#classes').innerHTML = ev.classes;
  $('#misses').innerHTML = ev.misses;
}

// ---- Start ------------------------------------------------------------------------------

const restored = restoreDraft();
loadedSample = currentSample(readIssue());
run({ initial: !restored });
// The model first, then the pointer, then the evaluation (far below the fold), each in its own
// idle moment: the page reads complete without them.
const whenIdle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 600 }) : setTimeout(fn, 60));
whenIdle(async () => {
  await startStage();
  whenIdle(syncCursor);
  whenIdle(runEvaluation);
});
