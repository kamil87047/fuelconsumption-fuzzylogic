import './styles.css';
import { OPERATING_POINTS, KMH_TO_MPH } from './fuzzy.js';
import { state, subscribe, updateInputs, setState } from './store.js';
import { icons } from './icons.js';
import { audio } from './audio.js';
import { mountWorkbench } from './tabs/workbench.js';
import { mountWorkflow } from './tabs/workflow.js';
import { mountMarket } from './tabs/market.js';
import { mountMembership } from './tabs/membership.js';
import { mountRules } from './tabs/rules.js';
import { mountEcoCruiser } from './game/ecoCruiser.js';

const app = document.getElementById('app');

let activeView = null;
let mountedMode = null;
let mountedTab = null;

const TABS = [
  { key: 'workbench', label: 'Workbench' },
  { key: 'workflow', label: 'Project Workflow' },
  { key: 'market', label: 'Market Potential & Strategy' },
  { key: 'membership', label: 'Membership & Surface' },
  { key: 'rules', label: '27-Rule Matrix & Trace' },
];

function applyTheme() {
  document.documentElement.setAttribute('data-theme', state.theme);
}

function destroyActive() {
  if (activeView && activeView.destroy) activeView.destroy();
  activeView = null;
}

function renderSimulatorShell() {
  const showOpBar = ['workbench', 'membership', 'rules'].includes(state.tab);
  const showInlineSliders = ['membership', 'rules'].includes(state.tab);

  app.innerHTML = `
    <div class="sim-shell">
      <header class="sim-header">
        <div class="sim-header-top">
          <div class="brand-group">
            <div class="brand-badge">${icons.logo(18)}</div>
            <div>
              <h1 class="brand-title">Toyota 5A-FE LPI-LPG Fuzzy Simulator</h1>
              <div class="brand-sub">Fuel economy simulator · 27 Mamdani rules</div>
            </div>
          </div>

          <button class="btn-mode-cta" id="btn-launch-game">
            ${icons.swap(15)} 3D Eco-Cruiser Game
          </button>

          <div class="header-controls">
            <button class="btn-ghost" id="btn-theme-toggle">
              ${state.theme === 'dark' ? icons.sun(14) : icons.moon(14)}
              ${state.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            </button>
            <button class="btn-ghost" id="btn-audio-toggle" aria-pressed="${state.audioOn}">
              ${state.audioOn ? icons.volOn(14) : icons.volOff(14)}
              ${state.audioOn ? 'Audio On' : 'Muted'}
            </button>
          </div>
        </div>

        <nav class="sim-nav-wrap" aria-label="Simulator workspace tabs">
          <div class="sim-nav">
            ${TABS.map(
              (t) => `<button class="nav-tab ${state.tab === t.key ? 'active' : ''}" data-tab="${t.key}">${t.label}</button>`
            ).join('')}
          </div>
        </nav>
      </header>

      ${
        showOpBar
          ? `
        <div class="op-bar">
          <div class="op-bar-inner">
            <span class="op-label">Operating Points:</span>
            ${OPERATING_POINTS.map(
              (op) => `<button class="chip-btn" data-op="${op.id}">${op.label}</button>`
            ).join('')}
          </div>
        </div>`
          : ''
      }

      ${
        showInlineSliders
          ? `
        <div class="inline-sliders-bar">
          <div class="inline-sliders-inner">
            <div class="inline-slider-item">
              <div class="inline-slider-head">
                <span>RPM</span>
                <span class="inline-slider-val" id="hdr-rpm-val"></span>
              </div>
              <input id="hdr-rpm-range" type="range" min="0" max="7000" step="50" />
            </div>
            <div class="inline-slider-item">
              <div class="inline-slider-head">
                <span>Throttle (TPS %)</span>
                <span class="inline-slider-val" id="hdr-tps-val"></span>
              </div>
              <input id="hdr-tps-range" type="range" min="0" max="100" step="1" />
            </div>
            <div class="inline-slider-item">
              <div class="inline-slider-head">
                <span>Vehicle Speed</span>
                <span class="inline-slider-val" id="hdr-spd-val"></span>
              </div>
              <input id="hdr-spd-range" type="range" min="0" max="193" step="1" />
            </div>
            <div class="economy-pill" id="hdr-eco-pill"></div>
          </div>
        </div>`
          : ''
      }

      <main class="sim-main" id="sim-main"></main>
    </div>
  `;

  // Header bindings
  app.querySelector('#btn-launch-game').addEventListener('click', () => {
    setState({ mode: 'game' }, 'mode');
  });
  app.querySelector('#btn-theme-toggle').addEventListener('click', () => {
    const next = state.theme === 'dark' ? 'light' : 'dark';
    setState({ theme: next }, 'theme');
  });
  app.querySelector('#btn-audio-toggle').addEventListener('click', () => {
    const next = !state.audioOn;
    audio.setEnabled(next);
    setState({ audioOn: next }, 'audio');
  });
  app.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.unlock();
      audio.playTick(540);
      setState({ tab: btn.dataset.tab }, 'nav');
    });
  });
  app.querySelectorAll('[data-op]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const op = OPERATING_POINTS.find((x) => x.id === btn.dataset.op);
      if (op) updateInputs({ rpm: op.rpm, tps: op.tps, mph: op.mph });
    });
  });

  if (showInlineSliders) {
    app.querySelector('#hdr-rpm-range').addEventListener('input', (e) => updateInputs({ rpm: Number(e.target.value) }));
    app.querySelector('#hdr-tps-range').addEventListener('input', (e) => updateInputs({ tps: Number(e.target.value) }));
    app.querySelector('#hdr-spd-range').addEventListener('input', (e) => updateInputs({ mph: Number(e.target.value) * KMH_TO_MPH }));
  }

  const mainEl = app.querySelector('#sim-main');
  if (state.tab === 'workbench') activeView = mountWorkbench(mainEl);
  else if (state.tab === 'workflow') activeView = mountWorkflow(mainEl);
  else if (state.tab === 'market') activeView = mountMarket(mainEl);
  else if (state.tab === 'membership') activeView = mountMembership(mainEl);
  else if (state.tab === 'rules') activeView = mountRules(mainEl);

  syncHeaderSliders();
}

function syncHeaderSliders() {
  const f = state.fuzzy;
  const rpmEl = app.querySelector('#hdr-rpm-range');
  if (rpmEl) {
    rpmEl.value = Math.round(f.rpm);
    app.querySelector('#hdr-rpm-val').textContent = `${Math.round(f.rpm)} rpm`;
    app.querySelector('#hdr-tps-range').value = Math.round(f.tps);
    app.querySelector('#hdr-tps-val').textContent = `${Math.round(f.tps)}%`;
    app.querySelector('#hdr-spd-range').value = Math.round(f.kmh);
    app.querySelector('#hdr-spd-val').textContent = `${Math.round(f.kmh)} km/h`;
    const pill = app.querySelector('#hdr-eco-pill');
    pill.textContent = `${f.kmL.toFixed(1)} km/L · ${f.rating.label}`;
    pill.style.color = f.rating.color;
    pill.style.borderColor = f.rating.color + '88';
    pill.style.background = f.rating.color + '1c';
  }
}

function render(reason) {
  applyTheme();

  if (reason === 'theme' && state.mode === 'simulator') {
    const tBtn = app.querySelector('#btn-theme-toggle');
    if (tBtn) {
      tBtn.innerHTML = `${state.theme === 'dark' ? icons.sun(14) : icons.moon(14)} ${state.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}`;
    }
    if (activeView && activeView.update) activeView.update();
    syncHeaderSliders();
    return;
  }

  if (reason === 'audio' && state.mode === 'simulator') {
    const aBtn = app.querySelector('#btn-audio-toggle');
    if (aBtn) {
      aBtn.setAttribute('aria-pressed', String(state.audioOn));
      aBtn.innerHTML = `${state.audioOn ? icons.volOn(14) : icons.volOff(14)} ${state.audioOn ? 'Audio On' : 'Muted'}`;
    }
    return;
  }

  const needRemount = mountedMode !== state.mode || (state.mode === 'simulator' && mountedTab !== state.tab);
  if (needRemount) {
    destroyActive();
    mountedMode = state.mode;
    mountedTab = state.tab;
    if (state.mode === 'game') {
      activeView = mountEcoCruiser(app);
    } else {
      renderSimulatorShell();
    }
  } else {
    if (state.mode === 'simulator') {
      syncHeaderSliders();
      audio.updateEngine(state.rpm, state.tps, !state.enginePaused && state.tab === 'workbench', false);
    }
    if (activeView && activeView.update) activeView.update();
  }
}

subscribe((_, reason) => render(reason));
render('init');
