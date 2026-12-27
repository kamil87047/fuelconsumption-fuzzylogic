import { RPM_TERMS, TPS_TERMS, SPD_TERMS } from '../fuzzy.js';
import { state, updateInputs } from '../store.js';
import {
  drawMembershipChart,
  drawOutputChart,
  drawHeatmap,
  drawRpmSensitivityChart,
  attachChartScrub,
  attachHeatmapScrub,
} from '../charts.js';

export function mountMembership(container) {
  container.innerHTML = `
    <div class="card-title-row" style="margin-bottom:14px;">
      <div>
        <h2 class="card-title" style="font-size:17px;">Fuzzy variables &amp; membership functions</h2>
        <div class="card-sub">Drag directly on any input curve or heatmap to test operating points · Fig. 4(a–c) ranges</div>
      </div>
    </div>

    <div class="membership-grid">
      <div class="card">
        <div class="card-title-row">
          <h3 class="card-title">1. Engine Speed — μ_RPM(x₁) <span class="card-sub">(Drag to scrub)</span></h3>
          <span class="mono" style="color:var(--accent);font-weight:700;font-size:12px;" id="ms-rpm-val"></span>
        </div>
        <canvas class="large-chart-canvas" id="ms-rpm-canvas"></canvas>
      </div>

      <div class="card">
        <div class="card-title-row">
          <h3 class="card-title">2. Throttle Angle — μ_TPS(x₂) <span class="card-sub">(Drag to scrub)</span></h3>
          <span class="mono" style="color:var(--accent);font-weight:700;font-size:12px;" id="ms-tps-val"></span>
        </div>
        <canvas class="large-chart-canvas" id="ms-tps-canvas"></canvas>
      </div>

      <div class="card">
        <div class="card-title-row">
          <h3 class="card-title">3. Vehicle Speed — μ_Speed(x₃) <span class="card-sub">(Drag to scrub)</span></h3>
          <span class="mono" style="color:var(--accent);font-weight:700;font-size:12px;" id="ms-spd-val"></span>
        </div>
        <canvas class="large-chart-canvas" id="ms-spd-canvas"></canvas>
      </div>

      <div class="card">
        <div class="card-title-row">
          <h3 class="card-title">4. Fuel Consumption Output — μ_Fuel(z)</h3>
          <span class="mono" style="font-weight:700;font-size:12px;" id="ms-out-val"></span>
        </div>
        <canvas class="large-chart-canvas" id="ms-out-canvas"></canvas>
      </div>

      <div class="card">
        <div class="card-title-row">
          <h3 class="card-title">Control Surface Heatmap (RPM × TPS → km/L)</h3>
          <span class="card-sub">Click / drag anywhere</span>
        </div>
        <canvas class="large-heatmap-canvas" id="ms-heat-canvas"></canvas>
      </div>

      <div class="card">
        <div class="card-title-row">
          <h3 class="card-title">RPM Sensitivity Curve (km/L across 0–7000 RPM)</h3>
          <span class="card-sub mono" id="ms-sens-ctx"></span>
        </div>
        <canvas class="large-chart-canvas" id="ms-sens-canvas" style="height:270px;cursor:default;"></canvas>
      </div>
    </div>
  `;

  const rpmC = container.querySelector('#ms-rpm-canvas');
  const tpsC = container.querySelector('#ms-tps-canvas');
  const spdC = container.querySelector('#ms-spd-canvas');
  const outC = container.querySelector('#ms-out-canvas');
  const heatC = container.querySelector('#ms-heat-canvas');
  const sensC = container.querySelector('#ms-sens-canvas');

  attachChartScrub(rpmC, { min: 0, max: 7000, onScrub: (v) => updateInputs({ rpm: Math.round(v / 50) * 50 }) });
  attachChartScrub(tpsC, { min: 0, max: 100, onScrub: (v) => updateInputs({ tps: Math.round(v) }) });
  attachChartScrub(spdC, { min: 0, max: 120, onScrub: (v) => updateInputs({ mph: Math.round(v * 2) / 2 }) });
  attachHeatmapScrub(heatC, { onScrub: (r, t) => updateInputs({ rpm: r, tps: t }) });

  function sync() {
    const f = state.fuzzy;
    container.querySelector('#ms-rpm-val').textContent = `${Math.round(f.rpm)} rpm`;
    container.querySelector('#ms-tps-val').textContent = `${Math.round(f.tps)}%`;
    container.querySelector('#ms-spd-val').textContent = `${Math.round(f.mph)} mph (${Math.round(f.kmh)} km/h)`;
    const outEl = container.querySelector('#ms-out-val');
    outEl.textContent = `${f.kmL.toFixed(1)} km/L · ${f.rating.label}`;
    outEl.style.color = f.rating.color;
    container.querySelector('#ms-sens-ctx').textContent = `TPS ${Math.round(f.tps)}% · ${Math.round(f.kmh)} km/h`;

    drawMembershipChart(rpmC, {
      terms: RPM_TERMS,
      min: 0,
      max: 7000,
      value: f.rpm,
      unitLabel: 'rpm',
      formatTick: (v) => (v === 0 ? '0' : `${Math.round(v)}`),
    });
    drawMembershipChart(tpsC, {
      terms: TPS_TERMS,
      min: 0,
      max: 100,
      value: f.tps,
      unitLabel: '%',
      formatTick: (v) => `${Math.round(v)}`,
    });
    drawMembershipChart(spdC, {
      terms: SPD_TERMS,
      min: 0,
      max: 120,
      value: f.mph,
      unitLabel: 'mph',
      formatTick: (v) => `${Math.round(v)}`,
    });
    drawOutputChart(outC, f, false);
    drawHeatmap(heatC, { rpm: f.rpm, tps: f.tps, mph: f.mph, rules: state.rules });
    drawRpmSensitivityChart(sensC, { rpm: f.rpm, tps: f.tps, mph: f.mph, rules: state.rules });
  }

  const ro = new ResizeObserver(sync);
  ro.observe(container);
  sync();

  return { update: sync, destroy: () => ro.disconnect() };
}
