// Entry point for Forge functions. manifest.yml points at these names (handler: index.<name>).
// Each export is thin: the real work happens in src/core, which is tested without Forge.

export { panelResolver } from './resolvers/panel.js';
export { findDecisions, checkProposal, saveDecision, recordVerdict } from './actions/index.js';
