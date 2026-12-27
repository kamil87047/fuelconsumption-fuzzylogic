import { WORKFLOW_PRESETS, MPH_TO_KMH, KMH_TO_MPH, OUTPUT_META } from '../fuzzy.js';
import { state, updateInputs, setState } from '../store.js';
import { icons } from '../icons.js';
import { drawOutputChart } from '../charts.js';

export function mountWorkflow(container) {
  let openAcc = { 1: true, 2: true, 3: false };

  container.innerHTML = `
    <div class="section-hero">
      <div class="eyebrow">TOYOTA 5A-FE · LPI-LPG</div>
      <h1 class="section-h1">Project Workflow</h1>
      <p class="section-desc">Change the engine settings and see why the fuel economy estimate changes.</p>
    </div>

    <div class="accordion-list">
      <!-- 01 Logic Design -->
      <div class="accordion-card">
        <button class="accordion-head" data-acc="1">
          <div class="acc-num">01</div>
          <div class="acc-info">
            <div class="acc-title">Logic Design</div>
            <div class="acc-sub">3 inputs · 27 rules · 1 fuel economy estimate</div>
          </div>
          ${icons.chevronDown(18)}
        </button>
        <div class="acc-body" id="wf-body-1">
          <div class="kv-grid">
            <div class="kv-box">
              <div class="kv-k">Inputs</div>
              <div class="kv-v">Engine speed (RPM), Throttle (TPS %), Vehicle speed</div>
            </div>
            <div class="kv-box">
              <div class="kv-k">Rules</div>
              <div class="kv-v mono">3 × 3 × 3 = 27</div>
            </div>
            <div class="kv-box">
              <div class="kv-k">Output</div>
              <div class="kv-v">Fuel economy (4.5 – 23.5 km/L)</div>
            </div>
            <div class="kv-box">
              <div class="kv-k">Rule Base Highlight</div>
              <div class="kv-v mono">R13 (HI) · R14 (MD) · R15 (LW)</div>
            </div>
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;align-items:center;">
            <button class="btn-accent-outline" id="wf-goto-rules">View all 27 rules ${icons.arrowRight(13)}</button>
            <button class="btn-ghost" id="wf-goto-curves">View membership curves ${icons.arrowRight(13)}</button>
            <a class="btn-ghost" href="https://doi.org/10.14203/j.mev.2017.v8.50-59" target="_blank" rel="noopener noreferrer">
              Setiyo &amp; Munahar (2017), Fig. 4 ↗
            </a>
          </div>

          <details class="clean-details">
            <summary>▸ Fuzzy variables &amp; membership functions (Trapezoid [a, b, c, d] &amp; Triangle [a, b, c])</summary>
            <div class="formula-block">
              μ_trapezoid(x) = max(0, min((x − a)/(b − a), 1, (d − x)/(d − c)))
            </div>
            <div class="kv-grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));margin-top:10px;">
              <div class="kv-box">
                <div class="kv-k">Engine Speed (0–7,000 rpm)</div>
                <div class="mono" style="font-size:11.5px;margin-top:5px;">
                  Low: [-100, 0, 1200, 1400]<br/>
                  Medium: [1200, 1500, 3000, 3200]<br/>
                  High: [2800, 3400, 7000, 7200]
                </div>
              </div>
              <div class="kv-box">
                <div class="kv-k">Throttle Angle (0–100%)</div>
                <div class="mono" style="font-size:11.5px;margin-top:5px;">
                  Small: [-5, 0, 20, 25]<br/>
                  Medium: [18, 25, 50, 55]<br/>
                  High: [50, 60, 100, 105]
                </div>
              </div>
              <div class="kv-box">
                <div class="kv-k">Vehicle Speed (0–120 mph)</div>
                <div class="mono" style="font-size:11.5px;margin-top:5px;">
                  Slow: [-5, 0, 0, 25]<br/>
                  Medium: [18, 30, 70, 83]<br/>
                  Fast: [80, 90, 120, 125]
                </div>
              </div>
              <div class="kv-box">
                <div class="kv-k">Fuel Economy Triangles (km/L)</div>
                <div class="mono" style="font-size:11.5px;margin-top:5px;">
                  VL: [3.7, 6.5, 9.3]<br/>
                  LW: [7.0, 10.0, 13.0]<br/>
                  MD: [10.5, 13.5, 16.5]<br/>
                  HI: [14.5, 17.5, 20.5]<br/>
                  VH: [18.7, 21.5, 24.3]
                </div>
              </div>
            </div>
          </details>
        </div>
      </div>

      <!-- 02 The Logic App -->
      <div class="accordion-card">
        <button class="accordion-head" data-acc="2">
          <div class="acc-num">02</div>
          <div class="acc-info">
            <div class="acc-title">The Logic App</div>
            <div class="acc-sub">Open the live Logic Dashboard and follow the fuzzy steps.</div>
          </div>
          ${icons.chevronDown(18)}
        </button>
        <div class="acc-body" id="wf-body-2">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:14px;">
            <span class="op-label" style="margin-right:4px;">Test Case Presets:</span>
            ${WORKFLOW_PRESETS.map(
              (p) => `<button class="chip-btn" data-preset="${p.id}" title="${p.note}">${p.label}</button>`
            ).join('')}
          </div>

          <div class="grid-3" style="margin-top:12px;">
            <div class="slider-block" style="margin:0;">
              <div class="slider-top">
                <span class="slider-label">RPM</span>
                <span class="inline-slider-val" id="wf-rpm-lbl"></span>
              </div>
              <input id="wf-rpm" type="range" min="0" max="7000" step="50" />
            </div>
            <div class="slider-block" style="margin:0;">
              <div class="slider-top">
                <span class="slider-label">Throttle (TPS %)</span>
                <span class="inline-slider-val" id="wf-tps-lbl"></span>
              </div>
              <input id="wf-tps" type="range" min="0" max="100" step="1" />
            </div>
            <div class="slider-block" style="margin:0;">
              <div class="slider-top">
                <span class="slider-label">Vehicle Speed</span>
                <span class="inline-slider-val" id="wf-spd-lbl"></span>
              </div>
              <input id="wf-spd" type="range" min="0" max="120" step="1" />
            </div>
          </div>

          <div class="ab-bar">
            <div id="wf-ab-status">No baseline saved yet. Click "Save test A" to compare two settings.</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="btn-accent-outline" id="wf-save-a">Save test A</button>
              <button class="btn-ghost" id="wf-download-csv">${icons.download(13)} Download comparison CSV</button>
              <button class="btn-ghost" id="wf-clear-a">Clear</button>
            </div>
          </div>

          <div class="steps-grid">
            <div class="step-box">
              <h4><span>Step 1 · Fuzzification</span><span class="mono" style="font-size:11px;color:var(--text-muted)">μ ∈ [0, 1]</span></h4>
              <div class="card-sub">Convert crisp engine measurements into linguistic membership degrees.</div>
              <div class="formula-block" id="wf-step-1"></div>
            </div>

            <div class="step-box">
              <h4><span>Step 2 · Rule Evaluation</span><span class="mono" style="font-size:11px;color:var(--text-muted)">Mamdani MIN</span></h4>
              <div class="card-sub">α = min(μ_RPM, μ_throttle, μ_speed) across all 27 IF–THEN rules.</div>
              <div class="formula-block" id="wf-step-2" style="max-height:118px;overflow-y:auto;"></div>
            </div>

            <div class="step-box">
              <h4><span>Step 3 · Aggregation</span><span class="mono" style="font-size:11px;color:var(--text-muted)">141 samples</span></h4>
              <div class="card-sub">Clip output triangles at α and combine using pointwise MAX across 4–24 km/L.</div>
              <div style="margin-top:8px;">
                <canvas id="wf-agg-canvas" style="width:100%;height:145px;display:block;border-radius:6px;background:var(--bg-card);border:1px solid var(--border);"></canvas>
              </div>
            </div>

            <div class="step-box">
              <h4><span>Step 4 · Defuzzification</span><span class="mono" style="font-size:11px;color:var(--text-muted)">Centroid + Adjust</span></h4>
              <div class="card-sub">Center of gravity of the aggregated fuzzy shape yields estimated fuel economy.</div>
              <div class="formula-block" id="wf-step-4"></div>
            </div>
          </div>

          <details class="clean-details">
            <summary>▸ How the simulator adjusts the centroid</summary>
            <div class="formula-block">
              RPM effect      = −1.6 × (rpm − 2500) / 4500<br/>
              Throttle effect = −1.8 × (TPS − 40) / 60<br/>
              Speed effect    = +1.4 × (mph − 50) / 70<br/>
              Final estimate  = clamp(z_centroid + RPM_eff + TPS_eff + Spd_eff, 4.5, 23.5) km/L<br/>
              Rating bounds   : VL &lt; 8.5 · LW &lt; 12.0 · MD &lt; 15.5 · HI &lt; 19.2 · VH ≥ 19.2 km/L
            </div>
          </details>
        </div>
      </div>

      <!-- 03 Pitch Video -->
      <div class="accordion-card">
        <button class="accordion-head" data-acc="3">
          <div class="acc-num">03</div>
          <div class="acc-info">
            <div class="acc-title">Pitch Video</div>
            <div class="acc-sub">Fuel consumption demo for engine testing</div>
          </div>
          ${icons.chevronDown(18)}
        </button>
        <div class="acc-body" id="wf-body-3">
          <div class="grid-3" style="margin-top:14px;">
            <div class="kv-box">
              <div class="kv-k">01 · Show Baseline</div>
              <div class="kv-v" style="font-weight:500;font-size:12.5px;margin-top:6px;color:var(--text-muted);">
                Load <strong>Test A</strong> (2400 rpm, 30% TPS, 50 mph → 13.84 km/L) on the Workbench and show the single R14 firing rule with 3D pistons in exploded view.
              </div>
            </div>
            <div class="kv-box">
              <div class="kv-k">02 · Sweep &amp; Compare</div>
              <div class="kv-v" style="font-weight:500;font-size:12.5px;margin-top:6px;color:var(--text-muted);">
                Switch to <strong>Test B</strong> (3100 rpm) to show R14 &amp; R17 splitting 50/50 and fuel economy dropping by −2.00 km/L to 11.84 km/L before booking dynamometer time.
              </div>
            </div>
            <div class="kv-box">
              <div class="kv-k">03 · Drive Real Roads</div>
              <div class="kv-v" style="font-weight:500;font-size:12.5px;margin-top:6px;color:var(--text-muted);">
                Launch the <strong>3D Eco-Cruiser Game</strong> to experience live Kuala Lumpur stop-and-go vs highway driving using the same 27-rule engine in real time.
              </div>
            </div>
          </div>
          <div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap;">
            <button class="btn-primary-sm" id="wf-try-demo">Try the demo ${icons.arrowRight(13)}</button>
            <button class="btn-accent-outline" id="wf-goto-market">View market strategy ${icons.arrowRight(13)}</button>
          </div>
        </div>
      </div>
    </div>
  `;

  function applyAccordions() {
    [1, 2, 3].forEach((n) => {
      container.querySelector(`#wf-body-${n}`).style.display = openAcc[n] ? 'block' : 'none';
    });
  }
  applyAccordions();

  container.querySelectorAll('.accordion-head').forEach((btn) => {
    btn.addEventListener('click', () => {
      const n = Number(btn.dataset.acc);
      openAcc[n] = !openAcc[n];
      applyAccordions();
      if (openAcc[2]) sync();
    });
  });

  container.querySelector('#wf-goto-rules').addEventListener('click', () => setState({ tab: 'rules' }, 'nav'));
  container.querySelector('#wf-goto-curves').addEventListener('click', () => setState({ tab: 'membership' }, 'nav'));
  container.querySelector('#wf-try-demo').addEventListener('click', () => setState({ tab: 'workbench' }, 'nav'));
  container.querySelector('#wf-goto-market').addEventListener('click', () => setState({ tab: 'market' }, 'nav'));

  container.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = WORKFLOW_PRESETS.find((x) => x.id === btn.dataset.preset);
      if (p) {
        updateInputs({ rpm: p.rpm, tps: p.tps, mph: p.mph });
        container.querySelectorAll('[data-preset]').forEach((b) => b.classList.toggle('active', b === btn));
      }
    });
  });

  const wfRpm = container.querySelector('#wf-rpm');
  const wfTps = container.querySelector('#wf-tps');
  const wfSpd = container.querySelector('#wf-spd');
  wfRpm.addEventListener('input', (e) => updateInputs({ rpm: Number(e.target.value) }));
  wfTps.addEventListener('input', (e) => updateInputs({ tps: Number(e.target.value) }));
  wfSpd.addEventListener('input', (e) => updateInputs({ mph: Number(e.target.value) }));

  container.querySelector('#wf-save-a').addEventListener('click', () => {
    const f = state.fuzzy;
    state.savedTestA = { rpm: f.rpm, tps: f.tps, mph: f.mph, kmL: f.kmL, rating: f.rating.label };
    sync();
  });
  container.querySelector('#wf-clear-a').addEventListener('click', () => {
    state.savedTestA = null;
    sync();
  });
  container.querySelector('#wf-download-csv').addEventListener('click', () => {
    const f = state.fuzzy;
    const rows = [
      ['Test', 'RPM', 'TPS_%', 'Speed_mph', 'Speed_kmh', 'Centroid_kmL', 'Final_kmL', 'Rating', 'Firing_Rules'],
    ];
    if (state.savedTestA) {
      const a = state.savedTestA;
      rows.push(['A', Math.round(a.rpm), Math.round(a.tps), a.mph.toFixed(1), (a.mph * MPH_TO_KMH).toFixed(1), '-', a.kmL.toFixed(2), a.rating, '-']);
    }
    rows.push([
      'Now',
      Math.round(f.rpm),
      Math.round(f.tps),
      f.mph.toFixed(1),
      f.kmh.toFixed(1),
      f.centroid.toFixed(2),
      f.kmL.toFixed(2),
      f.rating.label,
      f.firingRules.map((r) => `R${r.id}:${r.alpha.toFixed(2)}`).join(' '),
    ]);
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'toyota-5afe-fuzzy-comparison.csv';
    a.click();
    URL.revokeObjectURL(url);
  });

  function sync() {
    const f = state.fuzzy;
    wfRpm.value = Math.round(f.rpm);
    wfTps.value = Math.round(f.tps);
    wfSpd.value = Math.round(f.mph);

    container.querySelector('#wf-rpm-lbl').textContent = `${Math.round(f.rpm)} rpm`;
    container.querySelector('#wf-tps-lbl').textContent = `${Math.round(f.tps)}%`;
    container.querySelector('#wf-spd-lbl').textContent = `${Math.round(f.mph)} mph (${Math.round(f.kmh)} km/h)`;

    const abEl = container.querySelector('#wf-ab-status');
    const saveBtn = container.querySelector('#wf-save-a');
    if (state.savedTestA) {
      const a = state.savedTestA;
      const diff = f.kmL - a.kmL;
      const sign = diff >= 0 ? '+' : '';
      const diffColor = diff >= 0 ? 'var(--hi)' : 'var(--vl)';
      abEl.innerHTML = `A · ${Math.round(a.rpm)} rpm · ${Math.round(a.tps)}% · ${Math.round(a.mph)} mph · <strong>${a.kmL.toFixed(2)} km/L</strong> → Now <strong>${f.kmL.toFixed(2)} km/L</strong> (<span style="color:${diffColor};font-weight:700">${sign}${diff.toFixed(2)} km/L</span>)`;
      saveBtn.textContent = 'Replace test A';
    } else {
      abEl.textContent = `Current: ${Math.round(f.rpm)} rpm · ${Math.round(f.tps)}% · ${Math.round(f.mph)} mph → ${f.kmL.toFixed(2)} km/L (${f.rating.label})`;
      saveBtn.textContent = 'Save test A';
    }

    container.querySelector('#wf-step-1').innerHTML =
      `RPM (${Math.round(f.rpm)}): Low=${f.muRpm.Low.toFixed(2)} · Med=${f.muRpm.Medium.toFixed(2)} · High=${f.muRpm.High.toFixed(2)}<br/>` +
      `TPS (${Math.round(f.tps)}%): Small=${f.muTps.Small.toFixed(2)} · Med=${f.muTps.Medium.toFixed(2)} · High=${f.muTps.High.toFixed(2)}<br/>` +
      `Spd (${Math.round(f.mph)} mph): Slow=${f.muSpd.Slow.toFixed(2)} · Med=${f.muSpd.Medium.toFixed(2)} · Fast=${f.muSpd.Fast.toFixed(2)}`;

    const sorted = [...f.firingRules].sort((a, b) => b.alpha - a.alpha);
    container.querySelector('#wf-step-2').innerHTML =
      sorted.length === 0
        ? 'No firing rules.'
        : sorted
            .map(
              (r) =>
                `R${r.id}: min(${r.aRpm.toFixed(2)}, ${r.aTps.toFixed(2)}, ${r.aSpd.toFixed(2)}) = <strong>${r.alpha.toFixed(2)}</strong> → <span style="color:${r.meta.color}">${r.meta.short} (${r.meta.peak.toFixed(1)})</span>`
            )
            .join('<br/>');

    const aggCanvas = container.querySelector('#wf-agg-canvas');
    if (aggCanvas && openAcc[2]) {
      drawOutputChart(aggCanvas, f, false);
    }

    container.querySelector('#wf-step-4').innerHTML =
      `z_centroid = Σ(z·μ(z)·Δz) / Σ(μ(z)·Δz) = <strong>${f.centroid.toFixed(2)} km/L</strong><br/>` +
      `RPM eff: ${f.rpmEffect >= 0 ? '+' : ''}${f.rpmEffect.toFixed(2)} · TPS eff: ${f.tpsEffect >= 0 ? '+' : ''}${f.tpsEffect.toFixed(2)} · Spd eff: ${f.spdEffect >= 0 ? '+' : ''}${f.spdEffect.toFixed(2)}<br/>` +
      `Estimate: <strong style="color:${f.rating.color}">${f.kmL.toFixed(2)} km/L (${f.rating.label})</strong>${f.clampedFlag ? ' [clamped 4.5–23.5]' : ''}`;
  }

  sync();
  return { update: sync, destroy: () => {} };
}
