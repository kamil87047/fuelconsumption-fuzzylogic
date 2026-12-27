// Toyota 5A-FE LPI-LPG 27-Rule Mamdani Fuzzy Inference Engine
// Based on Setiyo & Munahar (2017), Fig. 4 — doi:10.14203/j.mev.2017.v8.50-59

export const MPH_TO_KMH = 1.60934;
export const KMH_TO_MPH = 1 / MPH_TO_KMH;

export const RPM_RANGE = [0, 7000];
export const TPS_RANGE = [0, 100];
export const MPH_RANGE = [0, 120];
export const KMH_RANGE = [0, 193];
export const OUT_RANGE = [4, 24];
export const OUT_SAMPLES = 141; // 4 to 24 km/L

export const OUTPUT_LEVELS = ['VL', 'LW', 'MD', 'HI', 'VH'];

export const OUTPUT_META = {
  VL: { key: 'VL', label: 'Very Low', short: 'VL', peak: 6.5, tri: [3.7, 6.5, 9.3], color: '#ef4444' },
  LW: { key: 'LW', label: 'Low', short: 'LW', peak: 10.0, tri: [7.0, 10.0, 13.0], color: '#f97316' },
  MD: { key: 'MD', label: 'Medium', short: 'MD', peak: 13.5, tri: [10.5, 13.5, 16.5], color: '#f5b82e' },
  HI: { key: 'HI', label: 'High', short: 'HI', peak: 17.5, tri: [14.5, 17.5, 20.5], color: '#4ade80' },
  VH: { key: 'VH', label: 'Very High', short: 'VH', peak: 21.5, tri: [18.7, 21.5, 24.3], color: '#22c55e' },
};

export const RPM_TERMS = [
  { key: 'Low', label: 'Low', trap: [-100, 0, 1200, 1400], color: '#22c55e' },
  { key: 'Medium', label: 'Med', trap: [1200, 1500, 3000, 3200], color: '#f5b82e' },
  { key: 'High', label: 'High', trap: [2800, 3400, 7000, 7200], color: '#ef4444' },
];

export const TPS_TERMS = [
  { key: 'Small', label: 'Small', trap: [-5, 0, 20, 25], color: '#22c55e' },
  { key: 'Medium', label: 'Med', trap: [18, 25, 50, 55], color: '#f5b82e' },
  { key: 'High', label: 'High', trap: [50, 60, 100, 105], color: '#ef4444' },
];

export const SPD_TERMS = [
  { key: 'Slow', label: 'Slow', trap: [-5, 0, 0, 25], color: '#ef4444' },
  { key: 'Medium', label: 'Med', trap: [18, 30, 70, 83], color: '#f5b82e' },
  { key: 'Fast', label: 'Fast', trap: [80, 90, 120, 125], color: '#22c55e' },
];

// R1–R27: Speed (Slow/Medium/Fast) -> RPM (Low/Medium/High) -> TPS (Small/Medium/High)
export const DEFAULT_RULES = [
  // Slow Speed (R1-R9)
  { id: 1, rpm: 'Low', tps: 'Small', spd: 'Slow', out: 'MD' },
  { id: 2, rpm: 'Low', tps: 'Medium', spd: 'Slow', out: 'LW' },
  { id: 3, rpm: 'Low', tps: 'High', spd: 'Slow', out: 'VL' },
  { id: 4, rpm: 'Medium', tps: 'Small', spd: 'Slow', out: 'LW' },
  { id: 5, rpm: 'Medium', tps: 'Medium', spd: 'Slow', out: 'VL' },
  { id: 6, rpm: 'Medium', tps: 'High', spd: 'Slow', out: 'VL' },
  { id: 7, rpm: 'High', tps: 'Small', spd: 'Slow', out: 'VL' },
  { id: 8, rpm: 'High', tps: 'Medium', spd: 'Slow', out: 'VL' },
  { id: 9, rpm: 'High', tps: 'High', spd: 'Slow', out: 'VL' },
  // Medium Speed (R10-R18)
  { id: 10, rpm: 'Low', tps: 'Small', spd: 'Medium', out: 'VH' },
  { id: 11, rpm: 'Low', tps: 'Medium', spd: 'Medium', out: 'HI' },
  { id: 12, rpm: 'Low', tps: 'High', spd: 'Medium', out: 'MD' },
  { id: 13, rpm: 'Medium', tps: 'Small', spd: 'Medium', out: 'HI' },
  { id: 14, rpm: 'Medium', tps: 'Medium', spd: 'Medium', out: 'MD' },
  { id: 15, rpm: 'Medium', tps: 'High', spd: 'Medium', out: 'LW' },
  { id: 16, rpm: 'High', tps: 'Small', spd: 'Medium', out: 'MD' },
  { id: 17, rpm: 'High', tps: 'Medium', spd: 'Medium', out: 'LW' },
  { id: 18, rpm: 'High', tps: 'High', spd: 'Medium', out: 'VL' },
  // Fast Speed (R19-R27)
  { id: 19, rpm: 'Low', tps: 'Small', spd: 'Fast', out: 'VH' },
  { id: 20, rpm: 'Low', tps: 'Medium', spd: 'Fast', out: 'VH' },
  { id: 21, rpm: 'Low', tps: 'High', spd: 'Fast', out: 'HI' },
  { id: 22, rpm: 'Medium', tps: 'Small', spd: 'Fast', out: 'VH' },
  { id: 23, rpm: 'Medium', tps: 'Medium', spd: 'Fast', out: 'HI' },
  { id: 24, rpm: 'Medium', tps: 'High', spd: 'Fast', out: 'MD' },
  { id: 25, rpm: 'High', tps: 'Small', spd: 'Fast', out: 'HI' },
  { id: 26, rpm: 'High', tps: 'Medium', spd: 'Fast', out: 'MD' },
  { id: 27, rpm: 'High', tps: 'High', spd: 'Fast', out: 'LW' },
];

export const OPERATING_POINTS = [
  { id: 'mid-accel', label: 'Paper Figs. 6–7 · Mid-Accel', rpm: 3200, tps: 38, mph: 82 },
  { id: 'high-speed', label: 'Paper Figs. 9–11 · High-Speed', rpm: 4200, tps: 38, mph: 110 },
];

export const WORKFLOW_PRESETS = [
  { id: 'single-rule', label: 'Single rule', rpm: 2400, tps: 35, mph: 55, note: 'One rule fires at α = 1.00 (R14).' },
  { id: 'test-a', label: 'Test A', rpm: 2400, tps: 30, mph: 50, note: 'Baseline comparison point.' },
  { id: 'test-b', label: 'Test B', rpm: 3100, tps: 30, mph: 50, note: '50/50 split between R14 and R17.' },
  { id: 'city', label: 'City', rpm: 1800, tps: 25, mph: 20, note: 'Stop-and-go urban traffic.' },
  { id: 'open-road', label: 'Open road', rpm: 2400, tps: 30, mph: 55, note: 'Steady highway cruise.' },
  { id: 'eight-rules', label: 'Eight rules', rpm: 1300, tps: 22, mph: 21, note: 'All 3 inputs in overlap zones → 8 active rules.' },
  { id: 'lower-limit', label: 'Lower limit', rpm: 5800, tps: 85, mph: 45, note: 'Hard acceleration hits 4.5 km/L clamp.' },
];

export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function trapezoid(x, [a, b, c, d]) {
  if (x <= a || x >= d) return 0;
  if (x >= b && x <= c) return 1;
  if (x < b) return (x - a) / (b - a);
  return (d - x) / (d - c);
}

export function triangle(x, [a, b, c]) {
  if (x <= a || x >= c) return 0;
  if (x === b) return 1;
  if (x < b) return (x - a) / (b - a);
  return (c - x) / (c - b);
}

export function getRating(kmL) {
  if (kmL < 8.5) return OUTPUT_META.VL;
  if (kmL < 12.0) return OUTPUT_META.LW;
  if (kmL < 15.5) return OUTPUT_META.MD;
  if (kmL < 19.2) return OUTPUT_META.HI;
  return OUTPUT_META.VH;
}

export function evaluateFuzzy(rpm, tps, mph, rules = DEFAULT_RULES) {
  const clampedRpm = clamp(rpm, RPM_RANGE[0], RPM_RANGE[1]);
  const clampedTps = clamp(tps, TPS_RANGE[0], TPS_RANGE[1]);
  const clampedMph = clamp(mph, MPH_RANGE[0], MPH_RANGE[1]);

  const muRpm = {};
  for (const t of RPM_TERMS) muRpm[t.key] = trapezoid(clampedRpm, t.trap);

  const muTps = {};
  for (const t of TPS_TERMS) muTps[t.key] = trapezoid(clampedTps, t.trap);

  const muSpd = {};
  for (const t of SPD_TERMS) muSpd[t.key] = trapezoid(clampedMph, t.trap);

  const ruleResults = rules.map((r) => {
    const aRpm = muRpm[r.rpm];
    const aTps = muTps[r.tps];
    const aSpd = muSpd[r.spd];
    const alpha = Math.min(aRpm, aTps, aSpd);
    return {
      ...r,
      aRpm,
      aTps,
      aSpd,
      alpha,
      meta: OUTPUT_META[r.out],
    };
  });

  const firingRules = ruleResults.filter((r) => r.alpha > 1e-6);

  // Sample aggregated output membership function across 4–24 km/L (141 points)
  const zs = new Float64Array(OUT_SAMPLES);
  const aggregated = new Float64Array(OUT_SAMPLES);
  const dz = (OUT_RANGE[1] - OUT_RANGE[0]) / (OUT_SAMPLES - 1);

  let numerator = 0;
  let denominator = 0;

  for (let i = 0; i < OUT_SAMPLES; i++) {
    const z = OUT_RANGE[0] + i * dz;
    zs[i] = z;
    let maxMu = 0;
    for (let j = 0; j < firingRules.length; j++) {
      const fr = firingRules[j];
      const base = triangle(z, fr.meta.tri);
      const clipped = Math.min(fr.alpha, base);
      if (clipped > maxMu) maxMu = clipped;
    }
    aggregated[i] = maxMu;
    numerator += z * maxMu * dz;
    denominator += maxMu * dz;
  }

  const centroid = denominator > 1e-9 ? numerator / denominator : 13.5;

  // Fine continuous simulator adjustments around centroid
  const rpmEffect = -1.6 * (clampedRpm - 2500) / 4500;
  const tpsEffect = -1.8 * (clampedTps - 40) / 60;
  const spdEffect = 1.4 * (clampedMph - 50) / 70;
  const adjustedRaw = centroid + rpmEffect + tpsEffect + spdEffect;
  const kmL = clamp(adjustedRaw, 4.5, 23.5);
  const clampedFlag = adjustedRaw < 4.5 || adjustedRaw > 23.5;

  // Approximate LPI-LPG Air-Fuel Ratio (stoichiometric LPG ~15.5–15.7:1)
  let afr = 15.6 - (clampedTps - 35) * 0.025 - Math.max(0, clampedRpm - 4000) * 0.00045;
  afr = clamp(afr, 12.6, 17.8);
  const afrStatus =
    afr < 14.5 ? 'Rich Power Mixture' : afr > 16.2 ? 'Lean Cruise Mixture' : 'Stoichiometric Range';

  // Fuel drain rate in mL/s (realistic flow around 2.13 mL/s at 2400rpm/35%/89km/h)
  const kmPerSec = (clampedMph * MPH_TO_KMH) / 3600;
  const baseFlowFromSpeed = kmPerSec > 0.001 ? (kmPerSec / kmL) * 1000 : 0;
  const rpmFactor = 0.55 + (clampedRpm / 7000) * 1.4;
  const tpsFactor = 0.55 + (clampedTps / 100) * 1.2;
  const idleFlow = 0.22 + (clampedRpm / 7000) * 0.65;
  const rawDrainMlSec =
    clampedMph > 5
      ? baseFlowFromSpeed * (0.88 + 0.14 * rpmFactor) + 0.15 * tpsFactor
      : Math.max(idleFlow, idleFlow * tpsFactor);
  // Blend cleanly so default (2400, 35, 55mph) yields ~2.13 mL/s
  const drainMlSec = clampedRpm <= 100 ? 0 : Math.max(0.2, rawDrainMlSec * 1.07);

  // Dominant rule
  let dominant = firingRules[0] || ruleResults[13];
  for (const r of firingRules) {
    if (r.alpha > (dominant?.alpha ?? -1)) dominant = r;
  }

  return {
    rpm: clampedRpm,
    tps: clampedTps,
    mph: clampedMph,
    kmh: clampedMph * MPH_TO_KMH,
    muRpm,
    muTps,
    muSpd,
    rules: ruleResults,
    firingRules,
    dominant,
    zs,
    aggregated,
    dz,
    centroid,
    rpmEffect,
    tpsEffect,
    spdEffect,
    adjustedRaw,
    kmL,
    clampedFlag,
    rating: getRating(kmL),
    afr,
    afrStatus,
    drainMlSec,
    numerator,
    denominator,
  };
}

export function cycleOutputLevel(current) {
  const idx = OUTPUT_LEVELS.indexOf(current);
  return OUTPUT_LEVELS[(idx + 1) % OUTPUT_LEVELS.length];
}
