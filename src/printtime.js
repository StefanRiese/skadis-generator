// Rough print time estimate for a Prusa MK3S (0.4 mm nozzle, PLA), from the
// geometry alone. It is not a slicer: expect the real time to differ by
// ±30 % or more. Heat-up and mesh bed leveling are not included.
//
// Model: every part gets a solid shell about 0.85 mm thick on its whole
// surface (2 perimeters, top and bottom layers); the rest of the volume is
// sparse infill. The extruded volume is printed at an average volumetric
// flow typical for the stock profile, plus a few seconds per layer for
// travel and layer changes and some extra time for the slow first layer.

export const PROFILES = [
  { name: "0.20mm QUALITY", layer: 0.2, infill: 0.15, flow: 3.5, perLayer: 3, firstLayer: 90 },
  { name: "0.30mm DRAFT", layer: 0.3, infill: 0.2, flow: 5.5, perLayer: 3, firstLayer: 75 },
];

const SHELL = 0.85; // mm
const PLA_DENSITY = 1.24; // g/cm³

/** Extruded volume (mm³) of one part with the given volume and surface area. */
export function extruded(volume, area, infill) {
  const solid = Math.min(volume, area * SHELL);
  return solid + (volume - solid) * infill;
}

/**
 * parts: [{ volume, area }] (mm³, mm²) of everything on the print plate;
 * height: tallest part on the plate (mm).
 * Returns per profile { name, layer, seconds, grams }.
 */
export function estimatePrint(parts, height) {
  return PROFILES.map((p) => {
    const e = parts.reduce((a, q) => a + extruded(q.volume, q.area, p.infill), 0);
    const layers = Math.ceil(height / p.layer);
    const seconds = e / p.flow + layers * p.perLayer + p.firstLayer;
    return { name: p.name, layer: p.layer, seconds, grams: (e / 1000) * PLA_DENSITY };
  });
}

/** "1 h 25 min" / "40 min", rounded to 5 minutes. */
export function formatDuration(seconds) {
  const min = Math.max(5, Math.round(seconds / 300) * 5);
  const h = Math.floor(min / 60), m = min % 60;
  return h ? `${h} h${m ? ` ${m} min` : ""}` : `${m} min`;
}
