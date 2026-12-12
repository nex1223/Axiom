// Decision Space: every tunable value in one place (motion, the 3D model, the pointer).
// Colours are not here: they live in styles.css as custom properties, and the 3D code reads
// them from the page, so the model and the pointer always match the light or dark theme.

export const CONFIG = {
  // Motion. Everything below is skipped when the visitor asks for reduced motion.
  motion: {
    liveDelay: 160, // ms after the last keystroke before the model updates
    checkSequence: 1.0, // speed factor of the full "check" sequence (1 = about 1.6 s)
    idleDrift: true, // the camera sways a few degrees while nothing else moves
  },

  // The 3D decision model.
  stage: {
    fov: 30,
    elevation: 0.6, // radians above the plan
    maxPixelRatio: 2,
    shadows: true,
    slowFrameMs: 24, // average frame time above this drops to the low-cost mode
  },

  // The 3D pointer. Personality "product": a small polished orb with a thin orbit ring,
  // restrained hover states, a short trail and a small click pulse. It suits a product page
  // with forms and data; "editorial" and "expressive" exist for other kinds of pages.
  cursor: {
    enabled: true,
    personality: 'product',
  },
};

export const CURSOR_PERSONALITIES = {
  product: { orb: 7.5, ring: 12.5, hoverRing: 19, stiffness: 2600, damping: 0.8, maxLag: 26, trail: 0.55, burst: true, magnet: 0.2, magnetMax: 6 },
  editorial: { orb: 6, ring: 10, hoverRing: 16, stiffness: 3200, damping: 0.95, maxLag: 14, trail: 0, burst: false, magnet: 0, magnetMax: 0 },
  expressive: { orb: 10, ring: 16, hoverRing: 26, stiffness: 1500, damping: 0.6, maxLag: 60, trail: 1, burst: true, magnet: 0.35, magnetMax: 10 },
};
