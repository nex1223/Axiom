# Decision Space

A web page that runs Axiom's real matching engine in the browser and draws its answer as a 3D
model of the team's decisions. Type a work item and the page shows, within a fraction of a
second, which recorded decisions it touches, which rejected option it brings back, and whether
the no-AI check calls it a conflict.

It is a companion to the Forge app, for the demo video, for this repository's readers, and for
anyone without a Jira site to install Axiom on. **It is not part of the Forge app**: it never
talks to Jira, Confluence or Rovo, and it changes nothing in `manifest.yml` or `src/`.

Design notes: [DESIGN.md](DESIGN.md).

## Run it

```bash
cd site
npm install
npm run build      # writes site/dist, a static folder any web host can serve
npm run serve      # http://127.0.0.1:4173 (local only)
npm test           # checks the page's model layer with Node, no browser needed
```

`MINIFY=0 npm run build` keeps readable names, for profiling.

## What is real on this page

| On the page | Where it comes from |
| --- | --- |
| Related decisions, scores, the verdict | `src/core` (`parseDecisionPage`, `findRelatedDecisions`, `preliminaryVerdict`), imported directly: the same functions the Jira panel's resolver calls, with the same limit of 5 |
| The ten decisions and twenty work items | `src/sample-data`, the fictional set the tests and `npm run eval` use |
| "Without AI, Axiom gets 17 of 20…" | The 20 sample work items run through the engine when the page is built, and again in the browser on every visit. Same cases and scoring as `npm run eval` |
| "Judge" and "Record" steps | Not run here. They need Jira and the Rovo agent, and the page labels them "In Jira, with Rovo" |

No AI runs on this page, and it makes no request beyond its own files: no analytics, no CDN,
no third-party fonts.

## How it is built

| File | Role |
| --- | --- |
| `src/index.html` | The page, with slots that `build.mjs` fills with the first state (sample AX-101) and the evaluation, so it reads complete before any script runs |
| `src/main.js` | Page controller: runs a check on what the visitor types, keeps the readout, evidence list and plan drawing in step, loads the 3D parts only where they can run well |
| `src/model.js` | Pure: engine output → what the page draws (layout, heights, evaluation). Tested by `npm test` |
| `src/render.js` | Pure HTML string functions, shared by the build-time pre-render and the browser. Every data value goes through `esc()` |
| `src/scene.js` | The 3D decision model (three.js), a lazy chunk |
| `src/cursor.js` | The 3D pointer, a lazy chunk |
| `src/matcap.js` | The painted metal finish of the work item probe and the pointer |
| `src/config.js` | Every tunable value: motion, model, pointer personalities |
| `src/styles.css` | Design tokens and layout. The 3D code reads its colours from these tokens |
| `build.mjs` | esbuild bundle with code splitting, pre-render, fonts |
| `serve.mjs` | A small static server bound to 127.0.0.1, for local checks |
| `checks/model.check.mjs` | `node --test` checks of the model layer |

Loading order: the pre-rendered HTML and CSS paint first. `main.js` (11 KB gzipped) runs the
live check. When the browser is idle, the 3D model loads (three.js is the bulk of the page:
139 KB gzipped), then the pointer, then the evaluation re-run. Until the model's shaders are
compiled, a flat plan drawing of the same layout stands in, and the model takes over without
the labels jumping.

## Fallbacks and accessibility

- **No WebGL, or Save-Data on:** the plan drawing (SVG) stays as the model, with the evidence
  lines and the cited decision. Without WebGL the pointer is a CSS orb; with Save-Data there is
  no custom pointer.
- **Reduced motion:** no intro, no camera sway, no custom pointer; every change applies at once.
- **Touch and other coarse pointers:** no custom pointer.
- **Forced colours (Windows contrast themes) and "more contrast":** the design tokens map to
  system colours, so the model, verdict dots, score bars and the pressed sample follow the
  theme, and the system pointer stays.
- **Keyboard:** each decision on the model is a real button: Tab to it, Enter to inspect,
  Escape to go back. The left and right arrow keys turn the model when it has focus.
- **Screen readers:** decision labels carry their title, status and role ("cited: conflicts");
  each new verdict is announced once, through a polite live region.
- **Crowded labels:** when labels would overlap, the less important one steps back (the
  answer first, then what is pointed at or focused, then related decisions). Focus or hover
  brings it back.
- **Slow devices:** if frames average over 24 ms, the model drops resolution, then shadows, then
  the idle sway.

## The 3D pointer

Personality "product" (see `CURSOR_PERSONALITIES` in `src/config.js`): a small metal orb on a
stiff spring, never more than 26 px behind the real pointer, with a dot on the exact hotspot.
It stretches along fast motion, its orbit ring flattens into a focus ring over anything
clickable, the Check button pulls it in slightly (magnetic), clicks send a small ripple, and it
switches to a light or dark finish over surfaces that would hide it. Over the model it names
what a click would do ("Inspect ADR-001", "Drag to turn"). Over text fields and selects the
system cursor comes back. It never intercepts a click (every listener is passive), it fades
when the pointer leaves the window, and it stops drawing at rest.

## Performance

Measured on this page with headless Chrome 159 on a Windows laptop (integrated AMD graphics,
WebGL 2), local server, 1440×900 viewport, three runs:

- DOMContentLoaded 182–198 ms. 816 KB transferred uncompressed (about 325 KB with gzip,
  fonts included).
- Long tasks during start-up: the script start (136–156 ms), the 3D model start (81–220 ms),
  nothing else over 73 ms.
- Frame interval over the first 5 s, intro included: median 14–15 ms, 95th percentile 19–20 ms.

An earlier version lit the model with a generated environment map and physically based
materials; that cost two start-up tasks of about half a second each. The model now uses matte
materials, a sky light and a painted metal matcap, which removed both.

## QA

Run during development, not in CI:

- `npm test` here: 11 of 11 pass. In the repository root: `npm test` 51 of 51,
  `npm run lint` OK, `npm run eval` 17 of 20 (the page shows the same result).
- Browser checks with headless Chrome driven over the DevTools Protocol (throwaway scripts,
  not in this folder), each also checking that the console stays empty:
  - first load at 1440×900, 720×900 and 400×800; the plan-to-model handoff moves labels by
    6 px at most; no horizontal overflow;
  - typing a new work item, Check, the samples, hovering and selecting a decision on the model,
    Escape, dragging, the evidence list, the "Try AX-116" buttons;
  - the pointer over text, fields, buttons, the model and outside the window; the magnetic
    pull and its release;
  - dark theme, reduced motion, touch emulation, WebGL disabled, forced colours (light and
    dark) and "more contrast";
  - no visible label overlapping another after the intro, at all three sizes;
  - the page served with wrong evaluation figures puts the engine's own result back.
- Not tested: Safari, Firefox, real phones and tablets, screen readers (NVDA, JAWS,
  VoiceOver), real Windows contrast themes (only Chrome's emulation), slow networks.

## Limitations

- **Not inside Jira.** The Axiom panel is built with UI Kit, which has no canvas, WebGL or
  custom pointer. Bringing the model into Jira would need Custom UI, which the project scope
  leaves out (see `AGENTS.md`). The panel and this page share the engine, not the interface.
- **Sample data only.** The page cannot read a Confluence space; it checks against the same
  ten fictional decisions the tests use.
- **Not deployed.** `dist/` works on any static host; where to host it is the team's choice.

## Dependencies

All three are build-time only (`devDependencies`); the built page loads nothing from npm or a CDN.

| Package | Licence | Why |
| --- | --- | --- |
| `three` 0.187.0 | MIT (mrdoob/three.js) | WebGL rendering for the model and the pointer |
| `esbuild` 0.28.2 | MIT (evanw/esbuild) | Bundling, with the 3D parts split into lazy chunks |
| `geist` 1.10.0 | OFL-1.1 (vercel/geist-font) | The Geist and Geist Mono variable fonts, served with the page; the licence ships in `dist/fonts/LICENSE.txt` |

## AI use

This folder was written with an AI coding assistant (Claude Code, Claude Opus 5.5): code,
these notes, and the browser checks listed above. The root README's AI tools disclosure should
say so too if this folder is merged.
