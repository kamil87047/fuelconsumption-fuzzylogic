import { DEFAULT_RULES, evaluateFuzzy } from './fuzzy.js';

function cloneRules(rules) {
  return rules.map((r) => ({ ...r }));
}

const listeners = new Set();

export const state = {
  mode: 'game', // 'game' | 'simulator' — matches live site landing view
  tab: 'workbench', // 'workbench' | 'workflow' | 'market' | 'membership' | 'rules'
  theme: 'dark', // 'dark' | 'light'
  audioOn: true,
  speedUnit: 'kmh', // 'kmh' | 'mph'

  // Fuzzy inputs
  rpm: 2400,
  tps: 35,
  mph: 55.3, // ~89 km/h

  // Customizable 27-rule base
  rules: cloneRules(DEFAULT_RULES),

  // Fuel tank widget (Workbench)
  tankCapacityMl: 10000,
  tankMl: 10000,
  drainMultiplier: 10,
  enginePaused: false,

  // Workflow A/B comparison
  savedTestA: null,

  // Active sub-tab in Workbench inspector
  inspectorTab: 'curves', // 'curves' | 'firing' | 'surface'

  // Rule matrix slice view
  ruleSlice: 'all', // 'all' | 'Slow' | 'Medium' | 'Fast'
  showAllRules: false,

  // Market strategy interactive state
  marketPackage: 'engine', // 'engine' | 'bundle'
  marketQty: {
    extraProfiles: 5,
    teamProOnly: 10,
    singleDriving: 0,
    teamProDriving: 5,
  },

  // Cached fuzzy evaluation
  fuzzy: null,
};

state.fuzzy = evaluateFuzzy(state.rpm, state.tps, state.mph, state.rules);

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function notify(reason = 'update') {
  for (const fn of listeners) fn(state, reason);
}

export function updateInputs({ rpm, tps, mph }, reason = 'inputs') {
  if (rpm !== undefined) state.rpm = Math.max(0, Math.min(7000, rpm));
  if (tps !== undefined) state.tps = Math.max(0, Math.min(100, tps));
  if (mph !== undefined) state.mph = Math.max(0, Math.min(120, mph));
  state.fuzzy = evaluateFuzzy(state.rpm, state.tps, state.mph, state.rules);
  notify(reason);
}

export function updateRule(ruleId, newOut) {
  const rule = state.rules.find((r) => r.id === ruleId);
  if (rule) {
    rule.out = newOut;
    state.fuzzy = evaluateFuzzy(state.rpm, state.tps, state.mph, state.rules);
    notify('rules');
  }
}

export function resetRules() {
  state.rules = cloneRules(DEFAULT_RULES);
  state.fuzzy = evaluateFuzzy(state.rpm, state.tps, state.mph, state.rules);
  notify('rules');
}

export function setState(patch, reason = 'state') {
  Object.assign(state, patch);
  notify(reason);
}
