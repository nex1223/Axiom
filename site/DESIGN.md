# Decision Space: design notes

How the page looks and moves, and why. Running it and testing it: [README.md](README.md).

## The idea: a maquette

An architect's maquette is a small, exact model that people stand around to settle an
argument before anything is built. That is Axiom's job too, so the page builds one: each
recorded decision is a block standing around the work item being checked, and the engine's
numbers become physical. How high a decision stands is how much the work item touches its
topic, the collar on each block marks the bar for "consistent", and an option the team
rejected is a pebble that rises when the work item names it. Orange appears only when there is
a conflict, and only on what makes it: that pebble, that decision, its score and the verdict.

Every element in the model stands for something the engine computed. Nothing moves or glows
for decoration.

### Directions weighed

- **Maquette** (chosen): heights against a fixed collar read precisely, the model can be
  turned like a real one, and it has a calm, material look that suits a tool for settled
  decisions.
- **Orrery**: decisions in orbit around the work item, nearer when more related. Distance from
  a centre is harder to compare than height against a mark, and constant orbiting motion would
  carry no information.
- **Ledger**: no 3D at all, a typographic table of decisions and scores. It is not the lead,
  but it remains in the page: the evidence list and the flat plan drawing carry the same
  information where the model cannot run.

### Rules kept

One accent colour with one meaning. No tracked capitals, no 01/02/03 numbering, no
neon-on-navy, no purple gradients, no emoji, no slogans. Sentence-case headings that say
something the reader can check.

## Colour

Day is brushed aluminium and ink; night is graphite. Tokens live in `src/styles.css` as custom
properties using `light-dark()`, and the 3D code reads them from the page, so the model and the
pointer always match the theme.

| Token | Day | Night | Used for | Contrast (day / night, on the page background) |
| --- | --- | --- | --- | --- |
| `--bg` | `#e9eaec` | `#141517` | Page | |
| `--panel` | `#f6f6f7` | `#1d1f22` | Panels; the blocks by day | |
| `--field` | `#dfe1e4` | `#1a1c1f` | Inputs | |
| `--ink` | `#0e0f11` | `#eceef1` | Text, edges, the probe | 15.9 / 15.7 |
| `--ink-2` | `#474a52` | `#b0b4bc` | Secondary text | 7.4 / 8.8 |
| `--ink-3` | `#5f636c` | `#8f949e` | Small text, collars, stems, quiet pebbles | 5.0 / 6.0 |
| `--signal` | `#ff4f00` | `#ff5f1f` | Conflict marks only: dot, bar, ring, lit pebble | 2.7 / 6.0 |
| `--signal-ink` | `#b83800` | `#ff8a57` | Conflict text | 4.8 / 7.9 |
| `--hold` | `#17693f` | `#46c48a` | Consistent | 5.6 / 8.3 |
| `--quiet` | `#5c6371` | `#98a0ae` | Not enough evidence | 5.0 / 6.9 |

All text colours pass WCAG AA (4.5:1) on both the page background and panels. The day orange,
`--signal`, is 2.7:1: it is kept for marks that always sit next to text saying the same thing
("Conflicts", the cited decision's label), and conflict text uses `--signal-ink`.

Under forced colours (Windows contrast themes) the tokens map to system colours (`Canvas`,
`CanvasText`, `GrayText`, `Highlight`, `LinkText`), so the model and the colour-only marks
follow the user's theme instead of disappearing.

## Type

Geist for reading and interface text, Geist Mono for decision ids, scores and code: the two
voices of a decision record, the prose and the reference. Both are variable fonts served with
the page.

- Headline: `clamp(32px, 3vw, 44px)`, weight 500, tight tracking, at most 19 characters a line.
- Verdict: `clamp(32px, 3.2vw, 42px)` in the verdict's colour; section heads
  `clamp(28px, 3vw, 40px)`; figures `clamp(40px, 5vw, 64px)`.
- Body 15 to 17 px; small text 14 px in `--ink-3`.

## Layout

On wide screens the first screen is a bench in two columns: the question, the form and the
answer on the left, the model on the right, held in view while the left column scrolls. Below
900 px it stacks: headline, model, form, answer. Further down, four bands: the evidence for the
current answer, how Axiom works (a dark band: three steps run on this page, two need Jira and
Rovo), the evaluation on the 20 sample work items, and what runs where.

## The model

| Element | Stands for |
| --- | --- |
| Block | A recorded decision, on a ring in id order (ADR-001 front left), like a clock face |
| Block height | The decision's topic score for this work item |
| Collar | The consistency bar (topic score 3) |
| Glass block, dashed edges | A superseded decision |
| Pebbles | The options a decision rejected; one rises when the work item names it, and turns orange only when that makes a conflict |
| Probe (metal sphere) | The work item, at the centre |
| Dimension lines | The related decisions (five at most), each labelled with its score |
| Ring and halo | The decision the verdict cites, in the verdict's colour |

Materials are matte card for decisions and glass for superseded ones, under a sky light and a
single key light with soft shadows. Lit surfaces use neutral tone mapping; lines, rings and
labels keep their exact CSS colours. The probe and the pointer share a small painted "matcap"
metal finish, so neither needs an environment map. Labels are real HTML buttons placed over the
model each frame; when two would overlap, the less important one steps back.

## Motion

- **Easing:** `cubic-bezier(0.2, 0.7, 0.1, 1)` for interface transitions: fast out, soft
  landing.
- **Arrival:** while three.js loads, a flat plan of the same layout stands in. The model takes
  over at the same top-down view and scale, then tilts to the working angle. Labels stay as
  plain ids until the answer lands, so the first thing that colours is the answer.
- **A check (about 1.6 s):** the work item drops onto the plan (0.15 s), a scan sweeps out
  (0.5 s), related decisions rise in turn (from 0.78 s, 70 ms apart), dimension lines draw
  (1.0 s), then the cited decision lights and the labels resolve (1.3 s).
- **Typing:** the model follows 160 ms after the last keystroke, with no sequence.
- **At rest:** a slow sway of a few degrees, so the model reads as 3D; it stops on slow devices.
- **Reduced motion:** none of the above; every change applies at once and the pointer is off.

## The pointer

Personality "product": a small metal orb with a thin orbit ring, for a page with forms and
data. It is an extra, and the page works the same without it.

- **Accuracy first:** a two-tone dot marks the exact hotspot; the orb follows on a stiff spring
  (stiffness 2600, damping 0.8) and is never more than 26 px behind.
- **States:** at rest, a tilted orbit ring; moving, the orb stretches along its path and leaves
  a short trail; over anything clickable, the orb shrinks to a dot and the ring flattens into a
  focus ring; pressed, both dip; a click sends a small ripple. The Check button is magnetic
  (a pull of at most 6 px). Over the model, a short label says what a click would do.
- **Contrast:** over a surface close to its own shade (the dark Check button, a pressed
  sample), it switches between a light and a dark finish.
- **Gives way:** the system cursor over text fields and selects; off for touch, reduced
  motion, forced colours, "more contrast" and Save-Data; a CSS orb without WebGL.

The presets in `src/config.js` are tuned for other kinds of page:

| Preset | Orb | Ring | Spring | Max lag | Trail | Click | Magnet |
| --- | --- | --- | --- | --- | --- | --- | --- |
| product (used) | 7.5 px | 12.5 px | 2600 / 0.8 | 26 px | 0.55 | yes | up to 6 px |
| editorial | 6 px | 10 px | 3200 / 0.95 | 14 px | none | no | none |
| expressive | 10 px | 16 px | 1500 / 0.6 | 60 px | 1 | yes | up to 10 px |
