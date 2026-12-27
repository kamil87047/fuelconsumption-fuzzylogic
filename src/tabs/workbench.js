import {
  MPH_TO_KMH,
  KMH_TO_MPH,
  RPM_TERMS,
  TPS_TERMS,
  SPD_TERMS,
} from '../fuzzy.js';
import { state, updateInputs, setState } from '../store.js';
import { icons } from '../icons.js';
import { Engine3DViewer } from '../engine3d.js';
import {
  drawMembershipChart,
  drawOutputChart,
  drawHeatmap,
  FuelTankAnimator,
  attachChartScrub,
  attachHeatmapScrub,
} from '../charts.js';

export function mountWorkbench(container) {
  const f = state.fuzzy;
  let engineViewMode = 'exploded';
  let highlights = { valves: false, pistons: false, crankshaft: false };
  let slowMo = false;
  let showLabels = false;
  let expanded3D = false;

  container.innerHTML = `
    <div class="metrics-grid">
      <div class="metric-card">
        <div class="metric-head">
          <span>Fuel Economy</span>
          <span class="badge" id="wb-eco-badge"></span>
        </div>
        <div class="metric-value"><span id="wb-eco-val">13.8</span><span class="metric-unit">km/L</span></div>
        <div class="metric-bar"><div class="metric-bar-fill" id="wb-eco-bar"></div></div>
        <div class="metric-sub" id="wb-eco-sub">Centroid: 13.5 km/L</div>
      </div>

      <div class="metric-card">
        <div class="metric-head">
          <span>LPI-LPG AFR</span>
          <span class="badge badge-amber">λ ≈ 1.0</span>
        </div>
        <div class="metric-value"><span id="wb-afr-val">15.6</span><span class="metric-unit">:1</span></div>
        <div class="metric-bar"><div class="metric-bar-fill" id="wb-afr-bar" style="background:#22c55e"></div></div>
        <div class="metric-sub" id="wb-afr-sub">Stoichiometric Range</div>
      </div>

      <div class="metric-card">
        <div class="metric-head">
          <span>Engine Speed</span>
          <span class="mono" style="font-size:11px;color:var(--text-dim)">DOHC 16V</span>
        </div>
        <div class="metric-value"><span id="wb-rpm-val">2400</span><span class="metric-unit">rpm</span></div>
        <div class="metric-bar"><div class="metric-bar-fill" id="wb-rpm-bar" style="background:var(--accent)"></div></div>
        <div class="metric-sub">5A-FE Inline-4 (1-3-4-2)</div>
      </div>

      <div class="metric-card">
        <div class="metric-head">
          <span>Vehicle Speed</span>
          <span class="mono" style="font-size:11px;color:var(--text-dim)">Drag Load</span>
        </div>
        <div class="metric-value"><span id="wb-spd-val">89</span><span class="metric-unit" id="wb-spd-unit">km/h</span></div>
        <div class="metric-bar"><div class="metric-bar-fill" id="wb-spd-bar" style="background:#38bdf8"></div></div>
        <div class="metric-sub" id="wb-spd-sub">55 mph</div>
      </div>
    </div>

    <div class="workbench-grid">
      <div class="wb-left">
        <div class="card engine-card" id="engine-card">
          <div class="engine-topbar">
            <div class="seg-group" id="eng-view-modes">
              <button class="seg-btn" data-mode="full">Full view</button>
              <button class="seg-btn" data-mode="xray">X-ray</button>
              <button class="seg-btn active" data-mode="exploded">Exploded</button>
              <button class="seg-btn" data-mode="incar">In car</button>
            </div>
            <div class="toolbar-group">
              <button class="tb-btn" id="eng-slowmo">Slow-Mo: OFF</button>
              <button class="tb-btn" id="eng-labels">${icons.tag(12)} Labels: OFF</button>
              <button class="tb-btn" id="eng-pause">${icons.pause(12)} Pause</button>
            </div>
          </div>

          <div class="engine-stage" id="engine-stage">
            <div class="engine-overlay-tl">Drag to orbit · Scroll to zoom · Firing 1-3-4-2</div>
            <div class="engine-labels-layer" id="engine-labels-layer"></div>
            <div class="engine-overlay-bl" id="eng-highlights">
              <button class="tb-btn" data-hl="valves">Valves</button>
              <button class="tb-btn" data-hl="pistons">Pistons</button>
              <button class="tb-btn" data-hl="crankshaft">Crankshaft</button>
            </div>
          </div>

          <div class="engine-bottombar">
            <div class="toolbar-group" id="eng-presets">
              <button class="tb-btn" data-cam="front">Front</button>
              <button class="tb-btn active" data-cam="iso">Isometric</button>
              <button class="tb-btn" data-cam="chambers">Chambers</button>
              <button class="tb-btn" data-cam="top">Top</button>
            </div>
            <div class="toolbar-group">
              <button class="tb-btn" id="eng-zoom-reset">${icons.camera(12)} Camera &amp; Zoom</button>
              <button class="tb-btn" id="eng-expand">${icons.expand(12)} Expand 3D</button>
            </div>
          </div>
        </div>

        <div class="card tank-card">
          <div class="tank-head">
            <div class="tank-title">Fuel Tank</div>
            <div class="tank-vol" id="tank-vol-label">10000 mL · 100%</div>
          </div>
          <div class="tank-visual-wrap">
            <canvas class="tank-canvas" id="tank-canvas"></canvas>
          </div>
          <div>
            <div class="tank-rate" id="tank-rate-label">2.13 mL/s (21.3 @10×)</div>
            <div style="font-size:11px;color:var(--text-muted);text-align:center;margin:8px 0 4px;">Drain Speed</div>
            <div class="drain-pills" id="drain-pills">
              ${[1, 5, 10, 25, 50]
                .map((m) => `<button class="drain-pill ${state.drainMultiplier === m ? 'active' : ''}" data-mult="${m}">${m}×</button>`)
                .join('')}
            </div>
            <button class="btn-primary-sm" id="btn-refill-tank" style="width:100%;margin-top:10px;">
              ${icons.fuel(13)} Refill 10.0 L
            </button>
          </div>
        </div>
      </div>

      <div class="wb-right">
        <div class="card">
          <div class="card-title-row" style="margin-bottom:10px;">
            <h2 class="card-title">Engine Inputs</h2>
            <span class="card-sub mono">Setiyo &amp; Munahar (2017)</span>
          </div>

          <div class="slider-block">
            <div class="slider-top">
              <label class="slider-label" for="wb-rpm-range">Engine Speed (RPM)</label>
              <div class="slider-input-wrap">
                <input class="num-input" id="wb-rpm-num" type="number" min="0" max="7000" step="50" value="${Math.round(state.rpm)}" />
                <span class="card-sub mono">rpm</span>
              </div>
            </div>
            <input id="wb-rpm-range" type="range" min="0" max="7000" step="50" value="${Math.round(state.rpm)}" />
            <div class="mu-readout" id="wb-rpm-mu"></div>
          </div>

          <div class="slider-block">
            <div class="slider-top">
              <label class="slider-label" for="wb-tps-range">Throttle Angle (TPS %)</label>
              <div class="slider-input-wrap">
                <input class="num-input" id="wb-tps-num" type="number" min="0" max="100" step="1" value="${Math.round(state.tps)}" />
                <span class="card-sub mono">%</span>
              </div>
            </div>
            <input id="wb-tps-range" type="range" min="0" max="100" step="1" value="${Math.round(state.tps)}" />
            <div class="mu-readout" id="wb-tps-mu"></div>
          </div>

          <div class="slider-block">
            <div class="slider-top">
              <label class="slider-label" for="wb-spd-range">
                Vehicle Speed
                <span class="unit-toggle" id="wb-unit-toggle">
                  <button data-unit="kmh" class="${state.speedUnit === 'kmh' ? 'active' : ''}">km/h</button>
                  <button data-unit="mph" class="${state.speedUnit === 'mph' ? 'active' : ''}">mph</button>
                </span>
              </label>
              <div class="slider-input-wrap">
                <input class="num-input" id="wb-spd-num" type="number" step="1" />
                <span class="card-sub mono" id="wb-spd-input-unit">km/h</span>
              </div>
            </div>
            <input id="wb-spd-range" type="range" step="1" />
            <div class="mu-readout" id="wb-spd-mu"></div>
          </div>
        </div>

        <div class="card">
          <div class="card-title-row">
            <div>
              <h2 class="card-title">Live Inference Inspector</h2>
              <div class="card-sub">Drag curves or heatmap to test points</div>
            </div>
            <span class="badge badge-amber mono" id="wb-firing-badge">${f.firingRules.length} / 27 firing</span>
          </div>

          <div class="seg-group" id="wb-inspector-tabs" style="margin-bottom:10px;width:100%;display:grid;grid-template-columns:repeat(3,1fr);">
            <button class="seg-btn ${state.inspectorTab === 'curves' ? 'active' : ''}" data-itab="curves">Live Curves</button>
            <button class="seg-btn ${state.inspectorTab === 'firing' ? 'active' : ''}" data-itab="firing">Firing Rules</button>
            <button class="seg-btn ${state.inspectorTab === 'surface' ? 'active' : ''}" data-itab="surface">Surface</button>
          </div>

          <div id="wb-itab-curves" style="display:${state.inspectorTab === 'curves' ? 'block' : 'none'}">
            <div class="curves-grid-2x2">
              <div class="mini-chart-box">
                <div class="mini-chart-title"><span>μ_RPM(x₁)</span><span class="mono" id="mc-rpm-lbl"></span></div>
                <canvas class="mini-chart-canvas" id="mc-rpm"></canvas>
              </div>
              <div class="mini-chart-box">
                <div class="mini-chart-title"><span>μ_TPS(x₂)</span><span class="mono" id="mc-tps-lbl"></span></div>
                <canvas class="mini-chart-canvas" id="mc-tps"></canvas>
              </div>
              <div class="mini-chart-box">
                <div class="mini-chart-title"><span>μ_Speed(x₃) · Drag</span><span class="mono" id="mc-spd-lbl"></span></div>
                <canvas class="mini-chart-canvas" id="mc-spd"></canvas>
              </div>
              <div class="mini-chart-box">
                <div class="mini-chart-title"><span>Output μ_Fuel</span><span class="mono" id="mc-out-lbl"></span></div>
                <canvas class="mini-chart-canvas" id="mc-out"></canvas>
              </div>
            </div>
          </div>

          <div id="wb-itab-firing" style="display:${state.inspectorTab === 'firing' ? 'block' : 'none'}">
            <div class="firing-list" id="wb-firing-list"></div>
            <div class="firing-summary" id="wb-firing-summary"></div>
            <button class="btn-accent-outline" id="wb-goto-matrix" style="width:100%;margin-top:9px;justify-content:center;">
              Edit 27-Rule FAM Matrix ${icons.arrowRight(13)}
            </button>
          </div>

          <div id="wb-itab-surface" style="display:${state.inspectorTab === 'surface' ? 'block' : 'none'}">
            <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-muted);margin-bottom:5px;">
              <span>RPM × TPS → km/L</span>
              <span>Click / drag to steer</span>
            </div>
            <canvas class="heatmap-canvas" id="wb-heatmap"></canvas>
          </div>
        </div>
      </div>
    </div>
  `;

  // Initialize 3D viewer
  const stage = container.querySelector('#engine-stage');
  const labelsLayer = container.querySelector('#engine-labels-layer');
  const viewer = new Engine3DViewer(stage, labelsLayer);

  // Fuel tank animator loop
  const tankCanvas = container.querySelector('#tank-canvas');
  const tankAnim = new FuelTankAnimator(tankCanvas);
  let lastTick = performance.now();
  let tankRaf = null;
  let disposed = false;

  function renderTankFrame(now) {
    if (disposed) return;
    tankRaf = requestAnimationFrame(renderTankFrame);
    const dt = Math.min(0.1, (now - lastTick) / 1000);
    lastTick = now;

    const rate = state.enginePaused ? 0 : state.fuzzy.drainMlSec;
    if (!state.enginePaused && state.tankMl > 0) {
      state.tankMl = Math.max(0, state.tankMl - rate * state.drainMultiplier * dt);
    }
    const pct = state.tankMl / state.tankCapacityMl;
    tankAnim.render(pct, rate, state.enginePaused);

    const volEl = container.querySelector('#tank-vol-label');
    if (volEl) volEl.textContent = `${Math.round(state.tankMl)} mL · ${Math.round(pct * 100)}%`;
    const rateEl = container.querySelector('#tank-rate-label');
    if (rateEl) {
      rateEl.textContent = state.enginePaused
        ? '0.00 mL/s (Paused)'
        : `${rate.toFixed(2)} mL/s (${(rate * state.drainMultiplier).toFixed(1)} @${state.drainMultiplier}×)`;
    }
  }
  tankRaf = requestAnimationFrame(renderTankFrame);

  // Chart scrub bindings
  const mcRpm = container.querySelector('#mc-rpm');
  const mcTps = container.querySelector('#mc-tps');
  const mcSpd = container.querySelector('#mc-spd');
  const mcOut = container.querySelector('#mc-out');
  const wbHeat = container.querySelector('#wb-heatmap');

  attachChartScrub(mcRpm, {
    min: 0,
    max: 7000,
    padLeft: 24,
    padRight: 8,
    onScrub: (v) => updateInputs({ rpm: Math.round(v / 50) * 50 }),
  });
  attachChartScrub(mcTps, {
    min: 0,
    max: 100,
    padLeft: 24,
    padRight: 8,
    onScrub: (v) => updateInputs({ tps: Math.round(v) }),
  });
  attachChartScrub(mcSpd, {
    min: 0,
    max: 120,
    padLeft: 24,
    padRight: 8,
    onScrub: (v) => updateInputs({ mph: Math.round(v * 2) / 2 }),
  });
  attachHeatmapScrub(wbHeat, {
    onScrub: (r, t) => updateInputs({ rpm: r, tps: t }),
  });

  // Wire sliders & numeric inputs
  const rpmRange = container.querySelector('#wb-rpm-range');
  const rpmNum = container.querySelector('#wb-rpm-num');
  const tpsRange = container.querySelector('#wb-tps-range');
  const tpsNum = container.querySelector('#wb-tps-num');
  const spdRange = container.querySelector('#wb-spd-range');
  const spdNum = container.querySelector('#wb-spd-num');

  const onRpm = (v) => updateInputs({ rpm: Number(v) || 0 });
  const onTps = (v) => updateInputs({ tps: Number(v) || 0 });
  const onSpd = (v) => {
    const num = Number(v) || 0;
    updateInputs({ mph: state.speedUnit === 'kmh' ? num * KMH_TO_MPH : num });
  };
  rpmRange.addEventListener('input', (e) => onRpm(e.target.value));
  rpmNum.addEventListener('input', (e) => onRpm(e.target.value));
  tpsRange.addEventListener('input', (e) => onTps(e.target.value));
  tpsNum.addEventListener('input', (e) => onTps(e.target.value));
  spdRange.addEventListener('input', (e) => onSpd(e.target.value));
  spdNum.addEventListener('input', (e) => onSpd(e.target.value));

  // Unit toggle
  container.querySelectorAll('#wb-unit-toggle button').forEach((btn) => {
    btn.addEventListener('click', () => {
      setState({ speedUnit: btn.dataset.unit });
    });
  });

  // Drain speed pills & Refill
  container.querySelectorAll('#drain-pills button').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.drainMultiplier = Number(btn.dataset.mult);
      container.querySelectorAll('#drain-pills button').forEach((b) =>
        b.classList.toggle('active', b === btn)
      );
    });
  });
  container.querySelector('#btn-refill-tank').addEventListener('click', () => {
    state.tankMl = state.tankCapacityMl;
  });

  // Engine controls
  container.querySelectorAll('#eng-view-modes button').forEach((btn) => {
    btn.addEventListener('click', () => {
      engineViewMode = btn.dataset.mode;
      container.querySelectorAll('#eng-view-modes button').forEach((b) =>
        b.classList.toggle('active', b === btn)
      );
      viewer.setState({ viewMode: engineViewMode });
    });
  });
  container.querySelectorAll('#eng-highlights button').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.hl;
      highlights[k] = !highlights[k];
      btn.classList.toggle('active', highlights[k]);
      viewer.setState({ highlights });
    });
  });
  container.querySelectorAll('#eng-presets button').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#eng-presets button').forEach((b) =>
        b.classList.toggle('active', b === btn)
      );
      viewer.setCameraPreset(btn.dataset.cam);
    });
  });
  container.querySelector('#eng-zoom-reset').addEventListener('click', () => {
    viewer.setCameraPreset('iso');
  });
  container.querySelector('#eng-expand').addEventListener('click', (e) => {
    expanded3D = !expanded3D;
    container.querySelector('#engine-card').classList.toggle('expanded', expanded3D);
    e.currentTarget.innerHTML = `${icons.expand(12)} ${expanded3D ? 'Exit 3D' : 'Expand 3D'}`;
    setTimeout(() => viewer.onResize(), 40);
  });
  container.querySelector('#eng-slowmo').addEventListener('click', (e) => {
    slowMo = !slowMo;
    e.currentTarget.classList.toggle('active', slowMo);
    e.currentTarget.textContent = `Slow-Mo: ${slowMo ? 'ON' : 'OFF'}`;
    viewer.setState({ slowMo });
  });
  container.querySelector('#eng-labels').addEventListener('click', (e) => {
    showLabels = !showLabels;
    e.currentTarget.classList.toggle('active', showLabels);
    e.currentTarget.innerHTML = `${icons.tag(12)} Labels: ${showLabels ? 'ON' : 'OFF'}`;
    viewer.setState({ showLabels });
  });
  container.querySelector('#eng-pause').addEventListener('click', (e) => {
    state.enginePaused = !state.enginePaused;
    e.currentTarget.classList.toggle('active', state.enginePaused);
    e.currentTarget.innerHTML = state.enginePaused
      ? `${icons.play(12)} Resume`
      : `${icons.pause(12)} Pause`;
    viewer.setState({ paused: state.enginePaused });
  });

  // Inspector sub-tabs
  container.querySelectorAll('#wb-inspector-tabs button').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.inspectorTab = btn.dataset.itab;
      container.querySelectorAll('#wb-inspector-tabs button').forEach((b) =>
        b.classList.toggle('active', b === btn)
      );
      container.querySelector('#wb-itab-curves').style.display = state.inspectorTab === 'curves' ? 'block' : 'none';
      container.querySelector('#wb-itab-firing').style.display = state.inspectorTab === 'firing' ? 'block' : 'none';
      container.querySelector('#wb-itab-surface').style.display = state.inspectorTab === 'surface' ? 'block' : 'none';
      sync();
    });
  });

  container.querySelector('#wb-goto-matrix').addEventListener('click', () => {
    setState({ tab: 'rules' }, 'nav');
  });

  function sync() {
    const fz = state.fuzzy;
    viewer.setState({
      rpm: fz.rpm,
      tps: fz.tps,
      paused: state.enginePaused,
      theme: state.theme,
    });

    // Metric cards
    const ecoBadge = container.querySelector('#wb-eco-badge');
    ecoBadge.className = `badge badge-${fz.rating.key}`;
    ecoBadge.textContent = fz.rating.label;
    container.querySelector('#wb-eco-val').textContent = fz.kmL.toFixed(1);
    const ecoBar = container.querySelector('#wb-eco-bar');
    ecoBar.style.width = `${Math.max(4, Math.min(100, ((fz.kmL - 4.5) / 19) * 100))}%`;
    ecoBar.style.background = fz.rating.color;
    container.querySelector('#wb-eco-sub').textContent = `Centroid: ${fz.centroid.toFixed(1)} km/L`;

    container.querySelector('#wb-afr-val').textContent = fz.afr.toFixed(1);
    const afrBar = container.querySelector('#wb-afr-bar');
    afrBar.style.width = `${((fz.afr - 12.5) / 5.5) * 100}%`;
    afrBar.style.background = fz.afrStatus === 'Stoichiometric Range' ? '#22c55e' : '#f59e0b';
    container.querySelector('#wb-afr-sub').textContent = fz.afrStatus;

    container.querySelector('#wb-rpm-val').textContent = Math.round(fz.rpm);
    container.querySelector('#wb-rpm-bar').style.width = `${(fz.rpm / 7000) * 100}%`;

    const isKmh = state.speedUnit === 'kmh';
    container.querySelector('#wb-spd-val').textContent = Math.round(isKmh ? fz.kmh : fz.mph);
    container.querySelector('#wb-spd-unit').textContent = isKmh ? 'km/h' : 'mph';
    container.querySelector('#wb-spd-bar').style.width = `${(fz.mph / 120) * 100}%`;
    container.querySelector('#wb-spd-sub').textContent = isKmh
      ? `${Math.round(fz.mph)} mph`
      : `${Math.round(fz.kmh)} km/h`;

    // Sliders & spinboxes
    rpmRange.value = Math.round(fz.rpm);
    if (document.activeElement !== rpmNum) rpmNum.value = Math.round(fz.rpm);
    tpsRange.value = Math.round(fz.tps);
    if (document.activeElement !== tpsNum) tpsNum.value = Math.round(fz.tps);

    spdRange.min = 0;
    spdRange.max = isKmh ? 193 : 120;
    const dispSpd = Math.round(isKmh ? fz.kmh : fz.mph);
    spdRange.value = dispSpd;
    if (document.activeElement !== spdNum) spdNum.value = dispSpd;
    container.querySelector('#wb-spd-input-unit').textContent = isKmh ? 'km/h' : 'mph';
    container.querySelectorAll('#wb-unit-toggle button').forEach((b) =>
      b.classList.toggle('active', b.dataset.unit === state.speedUnit)
    );

    // Live μ readouts
    container.querySelector('#wb-rpm-mu').textContent =
      `Low ${fz.muRpm.Low.toFixed(2)} · Med ${fz.muRpm.Medium.toFixed(2)} · High ${fz.muRpm.High.toFixed(2)}`;
    container.querySelector('#wb-tps-mu').textContent =
      `Small ${fz.muTps.Small.toFixed(2)} · Med ${fz.muTps.Medium.toFixed(2)} · High ${fz.muTps.High.toFixed(2)}`;
    container.querySelector('#wb-spd-mu').textContent =
      `Slow ${fz.muSpd.Slow.toFixed(2)} · Med ${fz.muSpd.Medium.toFixed(2)} · Fast ${fz.muSpd.Fast.toFixed(2)}`;

    // Inspector badge & active panel
    container.querySelector('#wb-firing-badge').textContent = `${fz.firingRules.length} / 27 firing`;

    if (state.inspectorTab === 'curves') {
      container.querySelector('#mc-rpm-lbl').textContent = `${Math.round(fz.rpm)} rpm`;
      container.querySelector('#mc-tps-lbl').textContent = `${Math.round(fz.tps)}%`;
      container.querySelector('#mc-spd-lbl').textContent = `${Math.round(fz.mph)} mph`;
      container.querySelector('#mc-out-lbl').textContent = `${fz.kmL.toFixed(1)} km/L`;

      drawMembershipChart(mcRpm, {
        terms: RPM_TERMS,
        min: 0,
        max: 7000,
        value: fz.rpm,
        formatTick: (v) => (v === 0 ? '0' : `${(v / 1000).toFixed(1)}k`),
        compact: true,
      });
      drawMembershipChart(mcTps, {
        terms: TPS_TERMS,
        min: 0,
        max: 100,
        value: fz.tps,
        formatTick: (v) => `${Math.round(v)}%`,
        compact: true,
      });
      drawMembershipChart(mcSpd, {
        terms: SPD_TERMS,
        min: 0,
        max: 120,
        value: fz.mph,
        formatTick: (v) => `${Math.round(v)}`,
        compact: true,
      });
      drawOutputChart(mcOut, fz, true);
    } else if (state.inspectorTab === 'firing') {
      const sorted = [...fz.firingRules].sort((a, b) => b.alpha - a.alpha);
      container.querySelector('#wb-firing-list').innerHTML = sorted
        .map(
          (r) => `
        <div class="firing-item">
          <div class="firing-item-top">
            <span><strong>R${r.id}</strong> · ${r.rpm} RPM · ${r.tps} TPS · ${r.spd} Spd</span>
            <span class="mono" style="color:${r.meta.color};font-weight:700">${r.meta.label} (${r.meta.peak.toFixed(1)}) · α=${r.alpha.toFixed(2)}</span>
          </div>
          <div class="alpha-track">
            <div class="alpha-fill" style="width:${r.alpha * 100}%;background:${r.meta.color}"></div>
          </div>
        </div>`
        )
        .join('');
      const parts = sorted.map((r) => `R${r.id}(${r.alpha.toFixed(2)}→${r.meta.peak.toFixed(1)})`).join(', ');
      container.querySelector('#wb-firing-summary').textContent = `Firing: ${parts} ⇒ ${fz.kmL.toFixed(1)} km/L`;
    } else if (state.inspectorTab === 'surface') {
      drawHeatmap(wbHeat, { rpm: fz.rpm, tps: fz.tps, mph: fz.mph, rules: state.rules });
    }
  }

  sync();

  return {
    update: sync,
    destroy: () => {
      disposed = true;
      if (tankRaf) cancelAnimationFrame(tankRaf);
      viewer.dispose();
    },
  };
}
