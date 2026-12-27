import { OUTPUT_META, cycleOutputLevel } from '../fuzzy.js';
import { state, updateRule, resetRules } from '../store.js';

const SLICES = [
  { key: 'Slow', title: 'Vehicle Speed: Slow (0–40 km/h)' },
  { key: 'Medium', title: 'Vehicle Speed: Medium (29–134 km/h)' },
  { key: 'Fast', title: 'Vehicle Speed: Fast (129–193 km/h)' },
];
const RPM_ROWS = [
  { key: 'Low', label: 'Low RPM' },
  { key: 'Medium', label: 'Med RPM' },
  { key: 'High', label: 'High RPM' },
];
const TPS_COLS = [
  { key: 'Small', label: 'Small' },
  { key: 'Medium', label: 'Med' },
  { key: 'High', label: 'High' },
];

export function mountRules(container) {
  container.innerHTML = `
    <div class="card-title-row" style="margin-bottom:12px;">
      <h2 class="card-title" style="font-size:16px;">Rule base</h2>
      <span class="card-sub">Click any FAM matrix cell to cycle consequent output (VL / LW / MD / HI / VH)</span>
    </div>

    <div class="rules-layout">
      <div class="card">
        <div class="card-title-row" style="margin-bottom:8px;">
          <div class="seg-group" id="rm-slice-tabs">
            <button class="seg-btn ${state.ruleSlice === 'all' ? 'active' : ''}" data-slice="all">All 3 Slices</button>
            <button class="seg-btn ${state.ruleSlice === 'Slow' ? 'active' : ''}" data-slice="Slow">Slow</button>
            <button class="seg-btn ${state.ruleSlice === 'Medium' ? 'active' : ''}" data-slice="Medium">Medium</button>
            <button class="seg-btn ${state.ruleSlice === 'Fast' ? 'active' : ''}" data-slice="Fast">Fast</button>
          </div>
          <button class="btn-ghost" id="rm-reset-btn">Reset Rules</button>
        </div>

        <div class="legend-row">
          <span style="color:var(--vl);font-weight:700;">VL: 6.5</span>
          <span style="color:var(--lw);font-weight:700;">LW: 10.0</span>
          <span style="color:var(--md);font-weight:700;">MD: 13.5</span>
          <span style="color:var(--hi);font-weight:700;">HI: 17.5</span>
          <span style="color:var(--vh);font-weight:700;">VH: 21.5 km/L</span>
        </div>

        <div id="rm-fam-container"></div>
      </div>

      <div class="card">
        <div class="card-title-row">
          <h3 class="card-title">27 IF–THEN Rules (Mamdani MIN)</h3>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <button class="btn-ghost" id="rm-filter-btn">${state.showAllRules ? 'Showing All 27' : 'Show All 27 Rules'}</button>
            <span class="badge badge-amber mono" id="rm-active-badge">Active: 1 / 27</span>
          </div>
        </div>

        <div class="rules-table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Rule</th>
                <th>RPM</th>
                <th>Throttle</th>
                <th>Speed</th>
                <th>Output (km/L)</th>
                <th>Firing Strength (α)</th>
              </tr>
            </thead>
            <tbody id="rm-table-body"></tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('#rm-slice-tabs button').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.ruleSlice = btn.dataset.slice;
      container.querySelectorAll('#rm-slice-tabs button').forEach((b) =>
        b.classList.toggle('active', b === btn)
      );
      sync();
    });
  });

  container.querySelector('#rm-reset-btn').addEventListener('click', () => {
    resetRules();
  });

  container.querySelector('#rm-filter-btn').addEventListener('click', (e) => {
    state.showAllRules = !state.showAllRules;
    e.currentTarget.textContent = state.showAllRules ? 'Showing Firing Only' : 'Show All 27 Rules';
    // Toggle shows firing-only when clicked once (matching live site UX)
    sync();
  });

  const famContainer = container.querySelector('#rm-fam-container');
  const tbody = container.querySelector('#rm-table-body');

  famContainer.addEventListener('click', (e) => {
    const cell = e.target.closest('[data-rule-id]');
    if (!cell) return;
    const id = Number(cell.dataset.ruleId);
    const rule = state.rules.find((r) => r.id === id);
    if (rule) {
      updateRule(id, cycleOutputLevel(rule.out));
    }
  });

  function sync() {
    const f = state.fuzzy;
    container.querySelector('#rm-active-badge').textContent = `Active: ${f.firingRules.length} / 27`;

    const visibleSlices =
      state.ruleSlice === 'all' ? SLICES : SLICES.filter((s) => s.key === state.ruleSlice);

    famContainer.innerHTML = visibleSlices
      .map((s) => {
        const muSlice = f.muSpd[s.key];
        const rowsHtml = RPM_ROWS.map((rr) => {
          const cells = TPS_COLS.map((tc) => {
            const rule = f.rules.find((r) => r.spd === s.key && r.rpm === rr.key && r.tps === tc.key);
            const firing = rule.alpha > 1e-6;
            return `
              <td class="fam-cell ${firing ? 'active-firing' : ''}" data-rule-id="${rule.id}" title="R${rule.id}: click to cycle output">
                <div class="fam-code" style="color:${rule.meta.color}">${rule.meta.short}</div>
                <div class="fam-alpha">${rule.alpha.toFixed(2)}</div>
              </td>
            `;
          }).join('');
          return `<tr><th class="row-hdr">${rr.label}</th>${cells}</tr>`;
        }).join('');

        return `
          <div class="fam-slice-card">
            <div class="fam-slice-head">
              <span>${s.title}</span>
              <span class="mono" style="color:${muSlice > 0 ? 'var(--accent)' : 'var(--text-muted)'}">μ = ${muSlice.toFixed(2)}</span>
            </div>
            <table class="fam-table">
              <thead>
                <tr>
                  <th class="row-hdr">RPM \\ TPS</th>
                  ${TPS_COLS.map((c) => `<th>${c.label}</th>`).join('')}
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </div>
        `;
      })
      .join('');

    const rowsToShow = state.showAllRules ? f.firingRules : f.rules;
    container.querySelector('#rm-filter-btn').textContent = state.showAllRules
      ? 'Showing Firing Only'
      : 'Show All 27 Rules';

    tbody.innerHTML = rowsToShow
      .map((r) => {
        const firing = r.alpha > 1e-6;
        return `
          <tr class="${firing ? 'is-firing' : ''}">
            <td><strong>R${r.id}</strong></td>
            <td>${r.rpm}</td>
            <td>${r.tps}</td>
            <td>${r.spd}</td>
            <td style="color:${r.meta.color};font-weight:700;">${r.meta.label} (${r.meta.peak.toFixed(1)})</td>
            <td>
              <div class="inline-alpha">
                <div class="inline-alpha-bar"><div class="inline-alpha-fill" style="width:${r.alpha * 100}%;background:${firing ? r.meta.color : 'var(--border-strong)'}"></div></div>
                <span style="min-width:34px;text-align:right;font-weight:${firing ? 700 : 400};color:${firing ? 'var(--text)' : 'var(--text-dim)'}">${r.alpha.toFixed(2)}</span>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  sync();
  return { update: sync, destroy: () => {} };
}
