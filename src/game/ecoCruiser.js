import * as THREE from 'three';
import { evaluateFuzzy, KMH_TO_MPH, clamp } from '../fuzzy.js';
import { state, setState } from '../store.js';
import { icons } from '../icons.js';
import { audio } from '../audio.js';

const PETRONAS_STATIONS = [
  { id: 'city', name: 'PETRONAS City Flagship', x: 0, z: -260, street: 'Jalan Merdeka', elev: 23 },
  { id: 'timur', name: 'R&R Timur', x: 340, z: -40, street: 'MRR2 East', elev: 31 },
  { id: 'selatan', name: 'R&R Selatan', x: 40, z: 340, street: 'MEX Highway', elev: 19 },
  { id: 'barat', name: 'R&R Barat', x: -340, z: 20, street: 'Federal Highway', elev: 26 },
  { id: 'foothills', name: 'PETRONAS Foothills', x: 260, z: -320, street: 'Genting Pass', elev: 118 },
  { id: 'coastal', name: 'PETRONAS Coastal', x: -280, z: 320, street: 'Port Klang Rd', elev: 6 },
];

const FAST_TRAVEL = [
  { name: 'Dataran Merdeka', x: 0, z: 25, rot: 0, street: 'Jalan Merdeka', elev: 23 },
  { name: 'SMART · Sungai Besi', x: 160, z: 160, rot: Math.PI / 2, street: 'SMART Tunnel', elev: 18 },
  { name: 'MEX · Salak Flyover', x: 0, z: 250, rot: Math.PI, street: 'MEX Highway', elev: 34 },
  { name: 'Genting Highland Pass', x: 260, z: -260, rot: -0.6, street: 'Genting Pass', elev: 142 },
  { name: 'PLUS Ring Expressway R&R', x: 310, z: 0, rot: 0, street: 'PLUS Ring', elev: 29 },
  { name: 'Coastal Kampung & Port', x: -260, z: 260, rot: 2.2, street: 'Port Klang Rd', elev: 5 },
];

const JOBS = [
  { id: 1, title: 'Eco-Ride Taxi', route: 'KLCC Plaza → Coastal Kampung', pickup: 'KLCC Twin Towers Drop-Off', reward: 38, bonus: 22, mesra: 65, tx: -260, tz: 260 },
  { id: 2, title: 'Express Courier', route: 'Dataran Merdeka → R&R Timur', pickup: 'Central Post Hub', reward: 45, bonus: 18, mesra: 50, tx: 340, tz: -40 },
  { id: 3, title: 'Hill Climb Check', route: 'City Center → Genting Foothills', pickup: 'Jalan Ampang Station', reward: 60, bonus: 35, mesra: 90, tx: 260, tz: -320 },
  { id: 4, title: 'Night Commuter', route: 'MEX Flyover → R&R Barat', pickup: 'Salak South Plaza', reward: 42, bonus: 20, mesra: 55, tx: -340, tz: 20 },
];

const GEAR_RATIOS = { R: -3.2, 1: 3.16, 2: 1.9, 3: 1.31, 4: 0.97, 5: 0.81 };
const GEAR_LIST = ['R', '1', '2', '3', '4', '5'];
const TANK_OPTIONS = [5, 15, 30, 45, 60, Infinity];
const CAM_MODES = ['Chase', 'Hood', 'Top'];
const GFX_MODES = ['Balanced', 'High', 'Eco'];

function drawAnalogGauge(canvas, { value, max, stepMajor, label, sublabel, redFrom, accentColor, isSpeed }) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2 + 4;
  const r = Math.min(w, h) / 2 - 6;

  ctx.clearRect(0, 0, w, h);

  // Dial bg
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0e1013';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.stroke();

  const aStart = Math.PI * 0.78;
  const aEnd = Math.PI * 2.22;
  const span = aEnd - aStart;

  // Redline arc
  if (redFrom !== undefined) {
    ctx.beginPath();
    ctx.arc(cx, cy, r - 6, aStart + (redFrom / max) * span, aEnd);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // Ticks & numerals
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let v = 0; v <= max; v += stepMajor) {
    const a = aStart + (v / max) * span;
    const ix = cx + Math.cos(a) * (r - 12);
    const iy = cy + Math.sin(a) * (r - 12);
    const ox = cx + Math.cos(a) * (r - 3);
    const oy = cy + Math.sin(a) * (r - 3);
    ctx.beginPath();
    ctx.moveTo(ix, iy);
    ctx.lineTo(ox, oy);
    ctx.strokeStyle = redFrom !== undefined && v >= redFrom ? '#ef4444' : '#e5e7eb';
    ctx.lineWidth = 2;
    ctx.stroke();

    const lx = cx + Math.cos(a) * (r - 22);
    const ly = cy + Math.sin(a) * (r - 22);
    ctx.fillStyle = redFrom !== undefined && v >= redFrom ? '#f87171' : '#cbd5e1';
    ctx.font = '700 9px JetBrains Mono, monospace';
    ctx.fillText(isSpeed ? String(v) : String(v / 1000), lx, ly);
  }

  // Labels
  ctx.fillStyle = '#9ca3af';
  ctx.font = '600 6.5px JetBrains Mono, monospace';
  ctx.fillText(label, cx, cy - 10);
  ctx.fillStyle = '#f5b82e';
  ctx.font = '700 7.5px JetBrains Mono, monospace';
  ctx.fillText(sublabel, cx, cy + 28);

  // Needle
  const clamped = Math.max(0, Math.min(max, value));
  const na = aStart + (clamped / max) * span;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(na) * (r - 10), cy + Math.sin(na) * (r - 10));
  ctx.strokeStyle = accentColor || '#f5b82e';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#f3f4f6';
  ctx.fill();
}

function drawFuelGauge(canvas, pct, liters) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h - 14;
  const r = 34;

  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 1.08, Math.PI * 1.92);
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 6;
  ctx.stroke();

  const end = Math.PI * (1.08 + Math.max(0, Math.min(1, pct)) * 0.84);
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 1.08, end);
  ctx.strokeStyle = pct < 0.2 ? '#ef4444' : '#f5b82e';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = '#ef4444';
  ctx.font = '700 9px JetBrains Mono, monospace';
  ctx.fillText('E', cx - r + 2, cy - 2);
  ctx.fillStyle = '#4ade80';
  ctx.fillText('F', cx + r - 8, cy - 2);

  ctx.fillStyle = '#e5e7eb';
  ctx.font = '700 9.5px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(Number.isFinite(liters) ? `${liters.toFixed(2)} L` : '∞ L', cx, cy - 10);
  ctx.textAlign = 'left';
}

export function mountEcoCruiser(container) {
  // Persisted driver profile
  let profile = { name: 'Driver', plate: 'WAE 1500' };
  try {
    const saved = localStorage.getItem('eco_cruiser_profile');
    if (saved) profile = { ...profile, ...JSON.parse(saved) };
  } catch {}

  const g = {
    x: 0,
    z: 18,
    heading: 0, // 0 faces -Z
    speedKmh: 0,
    rpm: 850,
    tps: 0,
    cruiseTps: 0,
    gearIdx: 1, // '1'
    steerAngle: 0,
    wallet: 1095.0,
    mesraPts: 120,
    tokens: 0,
    tankCap: 15,
    fuelL: 15.0,
    drainMult: 1,
    tripKm: 0,
    odoKm: 0,
    dfcoSaved: 0,
    pumpedL: 0,
    ecoStreak: 0,
    jobsDone: 0,
    jobIdx: 0,
    activeJob: null,
    peninsulaRun: false,
    gpsPin: null,
    dusk: false,
    monsoon: false,
    lightsOn: false,
    camModeIdx: 0,
    gfxIdx: 0,
    kmLTrace: [14.3, 14.3, 14.3],
    modal: null, // 'map' | 'leaderboard' | 'setup' | null
    showTelemetry: false,
    showJobs: false,
    showControls: false,
    toast: 'RM 1,000 added to your wallet',
    toastTimer: 4.5,
  };

  container.innerHTML = `
    <div class="game-shell">
      <div class="game-canvas-wrap" id="game-canvas-wrap"></div>

      <!-- Top Bar -->
      <div class="game-topbar">
        <div class="hud-bar-group">
          <button class="hud-pill active" id="gm-drive">Drive 3D</button>
          <button class="hud-pill" id="gm-cam">${icons.camera(13)} <span id="gm-cam-lbl">Chase</span></button>
          <button class="hud-pill" id="gm-map">${icons.map(13)} Map</button>
        </div>

        <button class="hud-pill hud-pill-cta" id="gm-open-sim">
          ${icons.swap(14)} Fuzzy Logic Simulator 27-Rule Lab
        </button>

        <div class="hud-bar-group">
          <button class="hud-pill" id="gm-dusk">${icons.moon(13)} Dusk</button>
          <button class="hud-pill" id="gm-monsoon">${icons.rain(13)} Monsoon</button>
          <button class="hud-pill ${state.audioOn ? 'active' : ''}" id="gm-audio">
            ${state.audioOn ? icons.volOn(13) : icons.volOff(13)} <span id="gm-audio-lbl">${state.audioOn ? 'Audio On' : 'Muted'}</span>
          </button>
          <button class="hud-pill" id="gm-leader">${icons.trophy(13)} Leaderboard</button>
          <button class="hud-pill" id="gm-gfx">Graphics · <span id="gm-gfx-lbl">Balanced</span></button>
          <button class="hud-pill" id="gm-setup">${icons.sliders(13)} Setup</button>
        </div>
      </div>

      <!-- Left HUD Stack -->
      <div class="game-left-stack">
        <div class="hud-card">
          <div style="font-size:11px;color:#9ca3af;font-weight:600;">WALLET</div>
          <div class="wallet-amount" id="gm-wallet">RM 1095.00</div>
          <div style="margin-top:6px;padding-top:6px;border-top:1px solid rgba(255,255,255,0.1);">
            <div style="font-size:11.5px;font-weight:700;color:#f5b82e;">Peninsula Run</div>
            <div style="font-size:10.5px;color:#cbd5e1;">COROLLA 1.5 / 5A-FE · KLCC to the coast on the least fuel</div>
            <button class="btn-primary-sm" id="gm-start-run" style="margin-top:6px;padding:5px 10px;font-size:11.5px;width:100%;">Start run</button>
          </div>
        </div>

        <div class="hud-card street-row">
          <span class="sig-dot" id="gm-sig-dot" style="color:#22c55e;background:#22c55e;"></span>
          <span id="gm-sig-txt">GREEN</span>
          <span style="color:#6b7280;">·</span>
          <span id="gm-elev">23 m</span>
          <span style="color:#6b7280;">·</span>
          <span id="gm-street" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Jalan Merdeka</span>
        </div>

        <div class="toast-banner" id="gm-toast">RM 1,000 added to your wallet</div>
      </div>

      <!-- Bottom-Left Fuzzy Economy Card -->
      <div class="game-bl-fuzzy hud-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <span style="font-size:11.5px;font-weight:700;color:#cbd5e1;">Fuzzy economy</span>
          <div style="display:flex;gap:4px;">
            <button class="tb-btn" id="gm-27rules" style="padding:3px 7px;font-size:10.5px;color:#f5b82e;border-color:rgba(245,184,46,0.45);">27 rules</button>
            <button class="tb-btn" id="gm-telem-btn" style="padding:3px 7px;font-size:10.5px;">Telemetry</button>
          </div>
        </div>
        <div class="mono" style="font-size:13.5px;font-weight:800;margin-top:4px;" id="gm-fz-headline">
          14.3 km/L · DFCO off · Rule #1 → MD
        </div>
        <div class="mono" style="font-size:10.5px;color:#9ca3af;margin-top:3px;" id="gm-pts-bar">
          RM 1095.00 · 120 Mesra Pts · Tokens 0/20
        </div>

        <div id="gm-telem-drawer" class="telemetry-drawer" style="display:none;"></div>
      </div>

      <!-- Top-Right Radar, Jobs & Controls -->
      <div class="game-right-stack">
        <div class="hud-card" style="padding:8px;">
          <div style="display:flex;justify-content:space-between;font-size:10.5px;color:#cbd5e1;margin-bottom:5px;font-weight:600;">
            <span>Open-world radar</span>
            <span class="mono" style="color:#14b8a6;" id="gm-radar-dist">0.29 km</span>
          </div>
          <canvas class="minimap-canvas" id="gm-minimap" width="224" height="138"></canvas>
          <div style="font-size:10px;color:#9ca3af;margin-top:4px;text-align:center;" id="gm-radar-sub">KL City Center Fuel · 0.29 km</div>
        </div>

        <div class="hud-card" style="padding:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <button class="tb-btn" id="gm-jobs-toggle" style="flex:1;justify-content:space-between;">
              <span>${icons.car(12)} Jobs</span><span id="gm-jobs-arrow">▾</span>
            </button>
            <button class="tb-btn" id="gm-ctrl-toggle" style="margin-left:5px;">
              ${icons.help(12)} Controls
            </button>
          </div>
          <div id="gm-jobs-drawer" style="display:none;margin-top:8px;font-size:11.5px;"></div>
          <div id="gm-ctrl-drawer" style="display:none;margin-top:8px;font-size:11px;"></div>
        </div>
      </div>

      <!-- Bottom-Center Corolla 1.5 / 5A-FE Instrument Cluster -->
      <div class="cluster-wrap" aria-label="Corolla instrument cluster">
        <canvas class="cluster-canvas" id="gm-tach" width="110" height="110"></canvas>
        <canvas class="cluster-canvas cluster-gauge-small" id="gm-fuelg" width="84" height="62"></canvas>
        <div class="cluster-center">
          <div class="cluster-spd-num" id="gm-spd-num">0</div>
          <div style="font-size:10px;color:#9ca3af;font-family:var(--font-mono);">km/h</div>
          <div class="cluster-gear" id="gm-gear-badge">M 1</div>
          <div class="mono" style="font-size:10px;color:#cbd5e1;margin-top:3px;" id="gm-tps-badge">TPS 0%</div>
          <button class="tb-btn" id="gm-reset-trip" style="margin-top:4px;padding:2px 6px;font-size:9.5px;">Reset trip</button>
        </div>
        <canvas class="cluster-canvas" id="gm-speedo" width="110" height="110"></canvas>
      </div>

      <!-- Bottom-Right Quick Nav -->
      <div class="game-br-card hud-card" style="padding:8px 11px;">
        <div class="mono" style="font-size:11px;color:#cbd5e1;">
          <div>Lim <strong>60</strong></div>
          <div style="color:#14b8a6;" id="gm-br-dist">PETRONAS 0.29 km</div>
        </div>
        <button class="btn-primary-sm" id="gm-find-petronas" style="padding:6px 10px;font-size:11.5px;background:#0d9488;color:#fff;">
          ${icons.compass(13)} Find PETRONAS
        </button>
      </div>

      <!-- Modal container -->
      <div id="gm-modal-root"></div>
    </div>
  `;

  // ---------- Three.js Open-World Setup ----------
  const wrap = container.querySelector('#game-canvas-wrap');
  let scene, camera, renderer, carGroup, wheels = [], headlights = [], rainPoints = null;
  let trafficCars = [], signalMats = [];
  let skyBgDay = new THREE.Color(0x6ba7d6);
  let skyBgDusk = new THREE.Color(0x282138);
  let skyBgRain = new THREE.Color(0x3a4752);
  let sunLight, hemiLight, ambientLight;
  let webglOk = true;

  try {
    scene = new THREE.Scene();
    scene.background = skyBgDay.clone();
    scene.fog = new THREE.FogExp2(0x6ba7d6, 0.0022);

    camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.3, 1200);
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    wrap.appendChild(renderer.domElement);

    ambientLight = new THREE.AmbientLight(0xffffff, 0.55);
    scene.add(ambientLight);
    hemiLight = new THREE.HemisphereLight(0xcbe8ff, 0x3b4d36, 0.65);
    scene.add(hemiLight);
    sunLight = new THREE.DirectionalLight(0xfff6dc, 1.5);
    sunLight.position.set(160, 220, 120);
    scene.add(sunLight);

    // Terrain ground
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(1400, 1400),
      new THREE.MeshStandardMaterial({ color: 0x2f4e2f, roughness: 0.96 })
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    // Coastal sea corner (South-West)
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(460, 460),
      new THREE.MeshStandardMaterial({ color: 0x0e6b87, roughness: 0.2, metalness: 0.35 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(-480, 0.04, 480);
    scene.add(water);

    // Roads (Cross highways + Ring loop)
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.88 });
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xf5c842 });
    const addRoad = (w, l, x, z, rotY = 0) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), roadMat);
      m.rotation.x = -Math.PI / 2;
      m.rotation.z = rotY;
      m.position.set(x, 0.08, z);
      scene.add(m);
      const count = Math.floor(l / 18);
      for (let i = 0; i < count; i++) {
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 6), dashMat);
        dash.rotation.x = -Math.PI / 2;
        dash.rotation.z = rotY;
        const off = -l / 2 + 9 + i * 18;
        dash.position.set(x + Math.sin(rotY) * off, 0.1, z + Math.cos(rotY) * off);
        scene.add(dash);
      }
    };
    addRoad(18, 920, 0, 0, 0); // North-South spine
    addRoad(18, 920, 0, 0, Math.PI / 2); // East-West spine
    addRoad(16, 700, 340, 0, 0); // East ring
    addRoad(16, 700, -340, 0, 0); // West ring
    addRoad(16, 700, 0, -340, Math.PI / 2); // North ring
    addRoad(16, 700, 0, 340, Math.PI / 2); // South ring

    // Petronas Twin Towers landmark near KLCC (North-West of spine)
    const towerMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.78, roughness: 0.22 });
    const makeTower = (x, z) => {
      const grp = new THREE.Group();
      const t1 = new THREE.Mesh(new THREE.CylinderGeometry(11, 14, 105, 16), towerMat);
      t1.position.y = 52;
      const t2 = new THREE.Mesh(new THREE.CylinderGeometry(7, 10, 42, 16), towerMat);
      t2.position.y = 120;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.2, 34, 8), towerMat);
      spire.position.y = 156;
      grp.add(t1, t2, spire);
      grp.position.set(x, 0, z);
      scene.add(grp);
    };
    makeTower(-56, -110);
    makeTower(-24, -110);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(32, 4.5, 6), towerMat);
    bridge.position.set(-40, 68, -110);
    scene.add(bridge);

    // City skyline buildings
    const bldgPalette = [0x334155, 0x475569, 0x1e293b, 0x3b3f4a];
    for (let i = 0; i < 42; i++) {
      const ang = (i / 42) * Math.PI * 2;
      const dist = 60 + (i % 5) * 32;
      const bx = Math.cos(ang) * dist;
      const bz = Math.sin(ang) * dist;
      if (Math.abs(bx) < 28 || Math.abs(bz) < 28) continue;
      const h = 20 + ((i * 19) % 72);
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(16 + (i % 10), h, 16 + ((i * 3) % 10)),
        new THREE.MeshStandardMaterial({
          color: bldgPalette[i % bldgPalette.length],
          metalness: 0.35,
          roughness: 0.65,
        })
      );
      b.position.set(bx, h / 2, bz);
      scene.add(b);
    }

    // Genting Hills (NE quadrant)
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x2a5430, roughness: 0.95 });
    for (let i = 0; i < 9; i++) {
      const r = 45 + (i % 4) * 24;
      const h = new THREE.Mesh(new THREE.ConeGeometry(r, r * 0.9, 10), hillMat);
      h.position.set(220 + (i % 3) * 80, r * 0.25, -240 - Math.floor(i / 3) * 75);
      scene.add(h);
    }

    // Palm trees along roads
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x1e7e34, roughness: 0.8 });
    for (let i = -360; i <= 360; i += 44) {
      for (const side of [-14, 14]) {
        const t = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 8.5, 6), trunkMat);
        trunk.position.y = 4.2;
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(3.1, 0), leafMat);
        crown.position.y = 8.6;
        crown.scale.y = 0.65;
        t.add(trunk, crown);
        t.position.set(side, 0, i);
        scene.add(t);
      }
    }

    // 6 PETRONAS Stations
    const tealMat = new THREE.MeshStandardMaterial({ color: 0x00a19c, roughness: 0.3, metalness: 0.2 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x5eead4 });
    for (const st of PETRONAS_STATIONS) {
      const sg = new THREE.Group();
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(22, 1.4, 14), tealMat);
      canopy.position.y = 7.2;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(22.4, 0.5, 14.4), whiteMat);
      trim.position.y = 7.9;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(18, 0.25, 10), glowMat);
      strip.position.y = 6.45;
      sg.add(canopy, trim, strip);
      for (const px of [-8, 8]) {
        for (const pz of [-4.5, 4.5]) {
          const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 7.2, 8), whiteMat);
          pillar.position.set(px, 3.6, pz);
          sg.add(pillar);
        }
      }
      // Fuel pump islands
      for (const ix of [-4, 4]) {
        const pump = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.8), tealMat);
        pump.position.set(ix, 1.1, 0);
        sg.add(pump);
      }
      // Pad
      const pad = new THREE.Mesh(
        new THREE.PlaneGeometry(24, 18),
        new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.9 })
      );
      pad.rotation.x = -Math.PI / 2;
      pad.position.y = 0.09;
      sg.add(pad);
      sg.position.set(st.x, 0, st.z);
      scene.add(sg);
    }

    // Traffic signals at central intersection
    for (const [sx, sz] of [[11, 11], [-11, -11]]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 6.2, 8), new THREE.MeshStandardMaterial({ color: 0x374151 }));
      pole.position.set(sx, 3.1, sz);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 0.9), new THREE.MeshStandardMaterial({ color: 0x111827 }));
      box.position.set(sx, 6.2, sz);
      const lampMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), lampMat);
      lamp.position.set(sx, 6.2, sz + (sx > 0 ? -0.45 : 0.45));
      scene.add(pole, box, lamp);
      signalMats.push(lampMat);
    }

    // Player Car: Toyota Corolla 1.5 / 5A-FE Sedan
    carGroup = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.55, roughness: 0.28 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.12 });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.68, 4.7), bodyMat);
    chassis.position.y = 0.62;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.62, 2.35), bodyMat);
    cabin.position.set(0, 1.24, 0.15);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.5, 2.42), glassMat);
    wind.position.set(0, 1.2, 0.15);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.26, 0.15), trimMat);
    grille.position.set(0, 0.52, -2.35);
    carGroup.add(chassis, cabin, wind, grille);

    // Racing accent stripe
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.1, 4.72), new THREE.MeshStandardMaterial({ color: 0x00a19c }));
    stripe.position.y = 0.44;
    carGroup.add(stripe);

    // Headlights & Taillights
    for (const lx of [-0.72, 0.72]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.1), new THREE.MeshBasicMaterial({ color: 0xfff8dc }));
      hl.position.set(lx, 0.66, -2.35);
      carGroup.add(hl);
      const spot = new THREE.SpotLight(0xfff4d2, 0, 55, 0.45, 0.5);
      spot.position.set(lx, 0.7, -2.4);
      spot.target.position.set(lx, 0, -25);
      carGroup.add(spot, spot.target);
      headlights.push(spot);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.1), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      tl.position.set(lx, 0.68, 2.35);
      carGroup.add(tl);
    }

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.26, 18);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.8, roughness: 0.2 });
    const wheelCoords = [[-1.08, 0.38, -1.42], [1.08, 0.38, -1.42], [-1.08, 0.38, 1.42], [1.08, 0.38, 1.42]];
    for (const [wx, wy, wz] of wheelCoords) {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(wheelGeo, wheelMat);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 12), hubMat);
      hub.rotation.z = Math.PI / 2;
      wg.add(tire, hub);
      wg.position.set(wx, wy, wz);
      carGroup.add(wg);
      wheels.push(wg);
    }
    scene.add(carGroup);

    // Ambient AI Traffic Cars
    const tColors = [0xdc2626, 0x2563eb, 0xf59e0b, 0x10b981, 0x6b7280];
    for (let i = 0; i < 8; i++) {
      const tc = new THREE.Mesh(
        new THREE.BoxGeometry(2.0, 1.25, 4.4),
        new THREE.MeshStandardMaterial({ color: tColors[i % tColors.length], metalness: 0.4, roughness: 0.4 })
      );
      const axis = i % 2 === 0 ? 'z' : 'x';
      const dir = i % 4 < 2 ? 1 : -1;
      const pos = -320 + i * 85;
      tc.position.set(axis === 'z' ? dir * 4.5 : pos, 0.65, axis === 'x' ? dir * 4.5 : pos);
      if (axis === 'x') tc.rotation.y = Math.PI / 2;
      scene.add(tc);
      trafficCars.push({ mesh: tc, axis, dir, speed: 12 + (i % 4) * 4 });
    }

    // Monsoon Rain Particles
    const rainCount = 900;
    const rainGeo = new THREE.BufferGeometry();
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 90;
      rainPos[i * 3 + 1] = Math.random() * 42;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    rainPoints = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({ color: 0xa5d8ff, size: 0.25, transparent: true, opacity: 0.68 })
    );
    rainPoints.visible = false;
    scene.add(rainPoints);
  } catch (e) {
    webglOk = false;
    wrap.innerHTML = `<div style="display:grid;place-items:center;height:100%;color:#9ca3af;font-size:14px;background:#101518;">3D Eco-Cruiser WebGL unavailable in this context. HUD &amp; fuzzy economy remain interactive.</div>`;
  }

  // ---------- Input handling ----------
  const keys = {};
  const onKeyDown = (e) => {
    if (e.target.tagName === 'INPUT') return;
    audio.unlock();
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === 'm') toggleModal('map');
    if (k === 'h') audio.playHorn();
    if (k === 'l') { g.lightsOn = !g.lightsOn; applyWeather(); }
    if (k === 'e') g.gearIdx = Math.min(5, g.gearIdx + 1);
    if (k === 'q') g.gearIdx = Math.max(0, g.gearIdx - 1);
    if (k === 'r') g.gearIdx = 0;
    if (['1', '2', '3', '4', '5'].includes(k)) g.gearIdx = Number(k);
    if (k === 'f') tryRefuel();
    if (k === 'v') {
      g.camModeIdx = (g.camModeIdx + 1) % CAM_MODES.length;
      container.querySelector('#gm-cam-lbl').textContent = CAM_MODES[g.camModeIdx];
    }
  };
  const onKeyUp = (e) => {
    keys[e.key.toLowerCase()] = false;
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  function nearestStation() {
    let best = PETRONAS_STATIONS[0];
    let bestD = Infinity;
    for (const s of PETRONAS_STATIONS) {
      const d = Math.hypot(s.x - g.x, s.z - g.z);
      if (d < bestD) { bestD = d; best = s; }
    }
    return { station: best, distKm: bestD / 1000 };
  }

  function showToast(msg) {
    g.toast = msg;
    g.toastTimer = 3.5;
    const el = container.querySelector('#gm-toast');
    if (el) { el.textContent = msg; el.style.display = 'block'; }
  }

  function tryRefuel() {
    const { station, distKm } = nearestStation();
    if (distKm > 0.045) {
      showToast(`Drive closer to ${station.name} (${distKm.toFixed(2)} km away)`);
      return;
    }
    if (!Number.isFinite(g.tankCap)) {
      showToast('Infinite tank active');
      return;
    }
    const need = g.tankCap - g.fuelL;
    if (need < 0.05) {
      showToast('Tank is already full');
      return;
    }
    const cost = need * 2.05; // Primax 95 RM 2.05/L
    if (g.wallet >= cost) {
      g.wallet -= cost;
      g.fuelL = g.tankCap;
      g.pumpedL += need;
      g.mesraPts += Math.round(need * 2);
      showToast(`Filled ${need.toFixed(1)} L Primax 95 (-RM ${cost.toFixed(2)})`);
    } else {
      showToast('Insufficient wallet funds');
    }
  }

  function applyWeather() {
    if (!webglOk) return;
    if (g.monsoon) {
      scene.background = skyBgRain;
      scene.fog.color.copy(skyBgRain);
      scene.fog.density = 0.008;
      sunLight.intensity = 0.65;
      rainPoints.visible = true;
    } else if (g.dusk) {
      scene.background = skyBgDusk;
      scene.fog.color.copy(skyBgDusk);
      scene.fog.density = 0.0036;
      sunLight.intensity = 0.5;
      rainPoints.visible = false;
    } else {
      scene.background = skyBgDay;
      scene.fog.color.copy(skyBgDay);
      scene.fog.density = 0.0022;
      sunLight.intensity = 1.5;
      rainPoints.visible = false;
    }
    const on = g.lightsOn || g.dusk || g.monsoon;
    headlights.forEach((h) => (h.intensity = on ? 6.5 : 0));
  }

  function toggleModal(which) {
    g.modal = g.modal === which ? null : which;
    renderModal();
  }

  function renderModal() {
    const root = container.querySelector('#gm-modal-root');
    if (!g.modal) { root.innerHTML = ''; return; }

    if (g.modal === 'map') {
      root.innerHTML = `
        <div class="game-modal-backdrop" id="gm-backdrop">
          <div class="game-modal">
            <div class="modal-head">
              <h3>Peninsula GPS</h3>
              <div style="display:flex;gap:6px;">
                <button class="tb-btn" id="gm-clear-pin">Clear GPS Pin</button>
                <button class="tb-btn" id="gm-close-modal">Close Map (M)</button>
              </div>
            </div>
            <canvas class="gps-map-canvas" id="gm-gps-canvas" width="680" height="330"></canvas>
            <div class="station-grid">
              ${PETRONAS_STATIONS.map(
                (s) => `<button class="btn-ghost" data-pin="${s.id}" style="justify-content:flex-start;">⛽ ${s.name}</button>`
              ).join('')}
            </div>
          </div>
        </div>
      `;
      const gpsC = root.querySelector('#gm-gps-canvas');
      drawMapCanvas(gpsC, 680, 330);
      root.querySelectorAll('[data-pin]').forEach((b) =>
        b.addEventListener('click', () => {
          const st = PETRONAS_STATIONS.find((x) => x.id === b.dataset.pin);
          g.gpsPin = { x: st.x, z: st.z, name: st.name };
          showToast(`GPS pinned to ${st.name}`);
          drawMapCanvas(gpsC, 680, 330);
        })
      );
      root.querySelector('#gm-clear-pin').addEventListener('click', () => {
        g.gpsPin = null;
        drawMapCanvas(gpsC, 680, 330);
      });
    } else if (g.modal === 'leaderboard') {
      root.innerHTML = `
        <div class="game-modal-backdrop" id="gm-backdrop">
          <div class="game-modal">
            <div class="modal-head">
              <h3>Leaderboard &amp; Driver Profile</h3>
              <button class="tb-btn" id="gm-close-modal">${icons.close(14)} Close</button>
            </div>
            <div class="grid-3" style="margin-bottom:14px;">
              <div class="kv-box"><div class="kv-k">Money</div><div class="kv-v mono" style="color:#4ade80;">RM ${g.wallet.toFixed(2)}</div></div>
              <div class="kv-box"><div class="kv-k">Distance travelled</div><div class="kv-v mono">${g.odoKm.toFixed(2)} km</div></div>
              <div class="kv-box"><div class="kv-k">Jobs completed</div><div class="kv-v mono">${g.jobsDone}</div></div>
            </div>
            <div class="grid-2" style="margin-bottom:12px;">
              <div>
                <label class="card-sub" style="display:block;margin-bottom:4px;">Driver name</label>
                <input class="num-input" id="gm-drv-name" style="width:100%;text-align:left;" value="${profile.name}" />
              </div>
              <div>
                <label class="card-sub" style="display:block;margin-bottom:4px;">Car plate</label>
                <input class="num-input" id="gm-drv-plate" style="width:100%;text-align:left;" value="${profile.plate}" />
              </div>
            </div>
            <button class="btn-primary-sm" id="gm-save-profile">Save driver &amp; plate</button>
          </div>
        </div>
      `;
      root.querySelector('#gm-save-profile').addEventListener('click', () => {
        profile.name = root.querySelector('#gm-drv-name').value.trim() || 'Driver';
        profile.plate = root.querySelector('#gm-drv-plate').value.trim() || 'WAE 1500';
        try { localStorage.setItem('eco_cruiser_profile', JSON.stringify(profile)); } catch {}
        showToast(`Saved ${profile.name} · ${profile.plate}`);
        toggleModal(null);
      });
    } else if (g.modal === 'setup') {
      root.innerHTML = `
        <div class="game-modal-backdrop" id="gm-backdrop">
          <div class="game-modal">
            <div class="modal-head">
              <h3>Setup &amp; Fast Travel</h3>
              <button class="tb-btn" id="gm-close-modal">${icons.close(14)} Close</button>
            </div>
            <div class="card-sub" style="margin-bottom:6px;font-weight:700;">Fast travel</div>
            <div class="station-grid" style="margin-top:0;">
              ${FAST_TRAVEL.map((ft, idx) => `<button class="btn-ghost" data-ft="${idx}">${ft.name}</button>`).join('')}
            </div>

            <div class="card-sub" style="margin:14px 0 6px;font-weight:700;">Tank capacity</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              ${TANK_OPTIONS.map(
                (t) => `<button class="chip-btn ${g.tankCap === t ? 'active' : ''}" data-cap="${t}">${Number.isFinite(t) ? `${t}L` : '∞'}</button>`
              ).join('')}
            </div>

            <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap;">
              <button class="btn-accent-outline" id="gm-unstuck">Unstuck</button>
              <button class="btn-primary-sm" id="gm-tow">Tow → PETRONAS</button>
            </div>
          </div>
        </div>
      `;
      root.querySelectorAll('[data-ft]').forEach((b) =>
        b.addEventListener('click', () => {
          const ft = FAST_TRAVEL[Number(b.dataset.ft)];
          g.x = ft.x; g.z = ft.z; g.heading = ft.rot; g.speedKmh = 0;
          showToast(`Fast travelled to ${ft.name}`);
          toggleModal(null);
        })
      );
      root.querySelectorAll('[data-cap]').forEach((b) =>
        b.addEventListener('click', () => {
          const v = b.dataset.cap === 'Infinity' ? Infinity : Number(b.dataset.cap);
          g.tankCap = v;
          g.fuelL = Number.isFinite(v) ? Math.min(v, Math.max(g.fuelL, v)) : Infinity;
          renderModal();
        })
      );
      root.querySelector('#gm-unstuck').addEventListener('click', () => {
        g.x = 0; g.z = 18; g.heading = 0; g.speedKmh = 0;
        showToast('Returned to Dataran Merdeka');
        toggleModal(null);
      });
      root.querySelector('#gm-tow').addEventListener('click', () => {
        const { station } = nearestStation();
        g.x = station.x; g.z = station.z + 10; g.heading = 0; g.speedKmh = 0;
        showToast(`Towed to ${station.name}`);
        toggleModal(null);
      });
    }

    const closeBtn = root.querySelector('#gm-close-modal');
    if (closeBtn) closeBtn.addEventListener('click', () => toggleModal(null));
    root.querySelector('#gm-backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'gm-backdrop') toggleModal(null);
    });
  }

  function drawMapCanvas(canvas, w, h) {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0d161b';
    ctx.fillRect(0, 0, w, h);

    const compact = w < 300;
    const scale = compact ? 0.37 : 0.42;
    const toPx = (wx, wz) => [w / 2 + (wx / 460) * (w * scale), h / 2 + (wz / 460) * (h * scale)];

    // Sea corner
    ctx.fillStyle = '#0b4b63';
    ctx.fillRect(0, h * 0.68, w * 0.28, h * 0.32);

    // Roads
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = compact ? 3 : 4;
    const drawLine = (x1, z1, x2, z2) => {
      const [ax, ay] = toPx(x1, z1);
      const [bx, by] = toPx(x2, z2);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    };
    drawLine(0, -420, 0, 420);
    drawLine(-420, 0, 420, 0);
    drawLine(340, -340, 340, 340);
    drawLine(-340, -340, -340, 340);
    drawLine(-340, -340, 340, -340);
    drawLine(-340, 340, 340, 340);

    // Stations
    for (const s of PETRONAS_STATIONS) {
      const [sx, sy] = toPx(s.x, s.z);
      ctx.fillStyle = '#00a19c';
      ctx.beginPath();
      ctx.arc(sx, sy, compact ? 4 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.font = `600 ${compact ? 7.5 : 9}px Inter, sans-serif`;
      const shortName = s.name.replace('PETRONAS ', '');
      if (sx > w * 0.64) {
        ctx.textAlign = 'right';
        ctx.fillText(shortName, sx - 6, sy + 3);
      } else {
        ctx.textAlign = 'left';
        ctx.fillText(shortName, sx + 6, sy + 3);
      }
    }
    ctx.textAlign = 'left';

    // GPS pin line
    if (g.gpsPin) {
      const [px, py] = toPx(g.x, g.z);
      const [tx, ty] = toPx(g.gpsPin.x, g.gpsPin.z);
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = '#f5b82e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = '#f5b82e';
      ctx.beginPath();
      ctx.arc(tx, ty, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player car marker
    const [cx, cy] = toPx(g.x, g.z);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-g.heading);
    ctx.fillStyle = '#f5b82e';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function renderJobsDrawer() {
    const el = container.querySelector('#gm-jobs-drawer');
    if (!g.showJobs) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    const j = JOBS[g.jobIdx];
    el.innerHTML = `
      <div style="font-weight:700;color:#f5b82e;">${j.title} · RM ${j.reward}+${j.bonus}</div>
      <div style="color:#cbd5e1;margin:2px 0;">${j.route}</div>
      <div style="color:#9ca3af;font-size:10.5px;">Pickup: ${j.pickup} · +${j.mesra} Mesra Pts</div>
      <div style="display:flex;gap:4px;margin-top:7px;">
        <button class="tb-btn" id="gm-j-prev">◀</button>
        <button class="btn-primary-sm" id="gm-j-acc" style="flex:1;padding:4px 8px;font-size:11px;">${g.activeJob?.id === j.id ? 'Active' : 'Accept Job'}</button>
        <button class="tb-btn" id="gm-j-next">▶</button>
      </div>
      <button class="tb-btn" id="gm-j-gps" style="width:100%;justify-content:center;margin-top:5px;">GPS → PETRONAS</button>
    `;
    el.querySelector('#gm-j-prev').addEventListener('click', () => { g.jobIdx = (g.jobIdx + JOBS.length - 1) % JOBS.length; renderJobsDrawer(); });
    el.querySelector('#gm-j-next').addEventListener('click', () => { g.jobIdx = (g.jobIdx + 1) % JOBS.length; renderJobsDrawer(); });
    el.querySelector('#gm-j-acc').addEventListener('click', () => {
      g.activeJob = j;
      g.gpsPin = { x: j.tx, z: j.tz, name: j.route };
      showToast(`Accepted: ${j.title}`);
      renderJobsDrawer();
    });
    el.querySelector('#gm-j-gps').addEventListener('click', () => {
      const { station } = nearestStation();
      g.gpsPin = { x: station.x, z: station.z, name: station.name };
      showToast(`GPS → ${station.name}`);
    });
  }

  function renderControlsDrawer() {
    const el = container.querySelector('#gm-ctrl-drawer');
    if (!g.showControls) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    el.innerHTML = `
      <div style="color:#9ca3af;margin-bottom:3px;">Gearbox (E/Q or 1–5/R)</div>
      <div class="gear-grid">
        ${GEAR_LIST.map((gr, idx) => `<button class="gear-btn ${g.gearIdx === idx ? 'active' : ''}" data-gr="${idx}">${gr}</button>`).join('')}
      </div>
      <div style="display:flex;justify-content:space-between;margin-top:6px;">
        <span>Cruise TPS</span><span class="mono" style="color:#f5b82e;">${g.cruiseTps}%</span>
      </div>
      <input type="range" id="gm-cruise" min="0" max="100" value="${g.cruiseTps}" />
      <div style="display:flex;gap:4px;margin-top:6px;flex-wrap:wrap;">
        <button class="tb-btn" id="gm-c-lights">Lights</button>
        <button class="tb-btn" id="gm-c-horn">Horn</button>
        <button class="tb-btn" id="gm-c-theme">${state.theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</button>
      </div>
      <div style="color:#9ca3af;margin-top:6px;">Fuel drain</div>
      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:3px;margin-top:3px;">
        ${[1, 5, 12, 25].map((m) => `<button class="drain-pill ${g.drainMult === m ? 'active' : ''}" data-dm="${m}">${m}×</button>`).join('')}
      </div>
      <div class="mono" style="font-size:9.5px;color:#9ca3af;margin-top:6px;line-height:1.45;">
        W/S: Gas/Brake · A/D: Steer · SPACE: Handbrake · F: Refuel · M: Map · V: Camera · H: Horn
      </div>
    `;
    el.querySelectorAll('[data-gr]').forEach((b) => b.addEventListener('click', () => { g.gearIdx = Number(b.dataset.gr); renderControlsDrawer(); }));
    el.querySelector('#gm-cruise').addEventListener('input', (e) => { g.cruiseTps = Number(e.target.value); renderControlsDrawer(); });
    el.querySelector('#gm-c-lights').addEventListener('click', () => { g.lightsOn = !g.lightsOn; applyWeather(); });
    el.querySelector('#gm-c-horn').addEventListener('click', () => audio.playHorn());
    el.querySelector('#gm-c-theme').addEventListener('click', () => {
      const next = state.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      setState({ theme: next }, 'theme');
      renderControlsDrawer();
    });
    el.querySelectorAll('[data-dm]').forEach((b) => b.addEventListener('click', () => { g.drainMult = Number(b.dataset.dm); renderControlsDrawer(); }));
  }

  // ---------- Wire HUD buttons ----------
  container.querySelector('#gm-open-sim').addEventListener('click', () => setState({ mode: 'simulator' }, 'mode'));
  container.querySelector('#gm-27rules').addEventListener('click', () => setState({ mode: 'simulator', tab: 'rules' }, 'nav'));
  container.querySelector('#gm-cam').addEventListener('click', () => {
    g.camModeIdx = (g.camModeIdx + 1) % CAM_MODES.length;
    container.querySelector('#gm-cam-lbl').textContent = CAM_MODES[g.camModeIdx];
  });
  container.querySelector('#gm-map').addEventListener('click', () => toggleModal('map'));
  container.querySelector('#gm-dusk').addEventListener('click', (e) => {
    g.dusk = !g.dusk;
    e.currentTarget.classList.toggle('active', g.dusk);
    applyWeather();
  });
  container.querySelector('#gm-monsoon').addEventListener('click', (e) => {
    g.monsoon = !g.monsoon;
    e.currentTarget.classList.toggle('active', g.monsoon);
    applyWeather();
  });
  container.querySelector('#gm-audio').addEventListener('click', (e) => {
    const next = !state.audioOn;
    audio.setEnabled(next);
    setState({ audioOn: next }, 'audio');
    e.currentTarget.classList.toggle('active', next);
    e.currentTarget.querySelector('#gm-audio-lbl').textContent = next ? 'Audio On' : 'Muted';
  });
  container.querySelector('#gm-leader').addEventListener('click', () => toggleModal('leaderboard'));
  container.querySelector('#gm-gfx').addEventListener('click', () => {
    g.gfxIdx = (g.gfxIdx + 1) % GFX_MODES.length;
    container.querySelector('#gm-gfx-lbl').textContent = GFX_MODES[g.gfxIdx];
    if (renderer) renderer.setPixelRatio(GFX_MODES[g.gfxIdx] === 'High' ? Math.min(window.devicePixelRatio || 1, 2) : GFX_MODES[g.gfxIdx] === 'Eco' ? 0.75 : 1);
  });
  container.querySelector('#gm-setup').addEventListener('click', () => toggleModal('setup'));
  container.querySelector('#gm-start-run').addEventListener('click', () => {
    g.peninsulaRun = true;
    g.tripKm = 0;
    g.gpsPin = { x: -280, z: 320, name: 'PETRONAS Coastal' };
    showToast('Peninsula Run started! Head to PETRONAS Coastal');
  });
  container.querySelector('#gm-find-petronas').addEventListener('click', () => {
    const { station } = nearestStation();
    g.gpsPin = { x: station.x, z: station.z, name: station.name };
    showToast(`GPS → ${station.name}`);
  });
  container.querySelector('#gm-reset-trip').addEventListener('click', () => { g.tripKm = 0; showToast('Trip reset'); });
  container.querySelector('#gm-telem-btn').addEventListener('click', () => {
    g.showTelemetry = !g.showTelemetry;
    container.querySelector('#gm-telem-drawer').style.display = g.showTelemetry ? 'grid' : 'none';
  });
  container.querySelector('#gm-jobs-toggle').addEventListener('click', () => {
    g.showJobs = !g.showJobs;
    if (g.showJobs) g.showControls = false;
    renderJobsDrawer();
    renderControlsDrawer();
  });
  container.querySelector('#gm-ctrl-toggle').addEventListener('click', () => {
    g.showControls = !g.showControls;
    if (g.showControls) g.showJobs = false;
    renderJobsDrawer();
    renderControlsDrawer();
  });

  // Resize listener
  const onResize = () => {
    if (!renderer) return;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  // ---------- Main Game Loop ----------
  const tachC = container.querySelector('#gm-tach');
  const fuelC = container.querySelector('#gm-fuelg');
  const speedoC = container.querySelector('#gm-speedo');
  const miniC = container.querySelector('#gm-minimap');

  let last = performance.now();
  let hudTick = 0;
  let sigTimer = 0;
  let rafId = null;
  let disposed = false;

  function loop(now) {
    if (disposed) return;
    rafId = requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    // Driving controls
    const accel = keys['w'] || keys['arrowup'] ? 1 : 0;
    const brake = keys['s'] || keys['arrowdown'] ? 1 : 0;
    const handbrake = keys[' '] ? 1 : 0;
    const left = keys['a'] || keys['arrowleft'] ? 1 : 0;
    const right = keys['d'] || keys['arrowright'] ? 1 : 0;

    g.tps = accel ? 100 : g.cruiseTps;
    const gear = GEAR_LIST[g.gearIdx];
    const ratio = GEAR_RATIOS[gear];
    const hasFuel = !Number.isFinite(g.tankCap) || g.fuelL > 0.01;

    // Acceleration / Drag / Braking
    if (hasFuel && g.tps > 0) {
      const thrust = (g.tps / 100) * Math.abs(ratio) * 14.5 * Math.sign(ratio);
      g.speedKmh += thrust * dt;
    }
    if (brake) {
      if (Math.abs(g.speedKmh) > 1.5) g.speedKmh -= Math.sign(g.speedKmh) * 65 * dt;
      else g.speedKmh = 0;
    }
    if (handbrake) g.speedKmh *= Math.max(0, 1 - 5.5 * dt);
    // Natural rolling & aero drag
    g.speedKmh *= Math.max(0, 1 - (0.38 + Math.abs(g.speedKmh) * 0.0025) * dt);
    g.speedKmh = clamp(g.speedKmh, -45, 193);

    // Steering
    const targetSteer = (left - right) * 0.55;
    g.steerAngle += (targetSteer - g.steerAngle) * 0.14;
    if (Math.abs(g.speedKmh) > 0.5) {
      const speedFactor = clamp(Math.abs(g.speedKmh) / 28, 0.25, 1);
      g.heading += g.steerAngle * speedFactor * Math.sign(g.speedKmh) * 2.1 * dt;
    }

    // Move car
    const mps = g.speedKmh / 3.6;
    g.x -= Math.sin(g.heading) * mps * dt;
    g.z -= Math.cos(g.heading) * mps * dt;
    g.x = clamp(g.x, -420, 420);
    g.z = clamp(g.z, -420, 420);

    const stepKm = Math.abs(mps * dt) / 1000;
    g.tripKm += stepKm;
    g.odoKm += stepKm;

    // Engine RPM from speed & gear
    const wheelRpm = Math.abs(g.speedKmh) * 22;
    const gearRpm = wheelRpm * Math.abs(ratio);
    const targetRpm = Math.max(850, Math.min(6800, gearRpm + (g.tps > 0 && Math.abs(g.speedKmh) < 8 ? g.tps * 18 : 0)));
    g.rpm += (targetRpm - g.rpm) * 0.12;

    // Fuzzy economy evaluation
    const fz = evaluateFuzzy(g.rpm, g.tps, Math.abs(g.speedKmh) * KMH_TO_MPH, state.rules);
    const dfco = Math.abs(g.speedKmh) > 18 && g.tps === 0;
    const dispKmL = dfco ? 23.5 : fz.kmL;
    if (dfco) g.dfcoSaved += 0.0004 * dt * g.drainMult;

    // Consume fuel
    if (Number.isFinite(g.tankCap) && !dfco && g.fuelL > 0) {
      const litersUsed = (fz.drainMlSec / 1000) * dt * g.drainMult;
      g.fuelL = Math.max(0, g.fuelL - litersUsed);
    }

    if (fz.rating.key === 'VH' || fz.rating.key === 'HI') g.ecoStreak += dt;
    else g.ecoStreak = Math.max(0, g.ecoStreak - dt * 0.5);

    // Active Job arrival check
    if (g.activeJob && Math.hypot(g.activeJob.tx - g.x, g.activeJob.tz - g.z) < 28) {
      const payout = g.activeJob.reward + g.activeJob.bonus;
      g.wallet += payout;
      g.mesraPts += g.activeJob.mesra;
      g.jobsDone += 1;
      showToast(`Job complete! +RM ${payout} & +${g.activeJob.mesra} Mesra Pts`);
      g.activeJob = null;
      g.gpsPin = null;
      renderJobsDrawer();
    }

    // Audio update
    audio.updateEngine(g.rpm, g.tps, true, g.monsoon);

    // Toast fade
    if (g.toastTimer > 0) {
      g.toastTimer -= dt;
      if (g.toastTimer <= 0) {
        const te = container.querySelector('#gm-toast');
        if (te) te.style.display = 'none';
      }
    }

    // Traffic signals cycle
    sigTimer += dt;
    const sigIdx = Math.floor(sigTimer / 8) % 3; // 0 green, 1 amber, 2 red
    const sigColor = sigIdx === 0 ? 0x22c55e : sigIdx === 1 ? 0xf59e0b : 0xef4444;
    signalMats.forEach((m) => m.color.setHex(sigColor));

    // Three.js scene update
    if (webglOk) {
      carGroup.position.set(g.x, 0, g.z);
      carGroup.rotation.y = g.heading;
      wheels.forEach((w, idx) => {
        w.children[0].rotation.x -= mps * dt * 2.5;
        if (idx < 2) w.rotation.y = g.steerAngle * 0.55;
      });

      // Traffic cars motion
      for (const tc of trafficCars) {
        if (tc.axis === 'z') {
          tc.mesh.position.z += tc.dir * tc.speed * dt;
          if (Math.abs(tc.mesh.position.z) > 410) tc.mesh.position.z = -tc.dir * 400;
        } else {
          tc.mesh.position.x += tc.dir * tc.speed * dt;
          if (Math.abs(tc.mesh.position.x) > 410) tc.mesh.position.x = -tc.dir * 400;
        }
      }

      // Rain follows car
      if (g.monsoon && rainPoints) {
        rainPoints.position.set(g.x, 0, g.z);
        const pos = rainPoints.geometry.attributes.position.array;
        for (let i = 1; i < pos.length; i += 3) {
          pos[i] -= 36 * dt;
          if (pos[i] < 0) pos[i] = 42;
        }
        rainPoints.geometry.attributes.position.needsUpdate = true;
      }

      // Camera mode
      const mode = CAM_MODES[g.camModeIdx];
      if (mode === 'Chase') {
        const dist = 10.5;
        const tx = g.x + Math.sin(g.heading) * dist;
        const tz = g.z + Math.cos(g.heading) * dist;
        camera.position.lerp(new THREE.Vector3(tx, 4.4, tz), 0.14);
        camera.lookAt(g.x - Math.sin(g.heading) * 6, 1.2, g.z - Math.cos(g.heading) * 6);
      } else if (mode === 'Hood') {
        camera.position.set(g.x - Math.sin(g.heading) * 1.1, 1.75, g.z - Math.cos(g.heading) * 1.1);
        camera.lookAt(g.x - Math.sin(g.heading) * 20, 1.35, g.z - Math.cos(g.heading) * 20);
      } else {
        camera.position.lerp(new THREE.Vector3(g.x, 42, g.z + 24), 0.14);
        camera.lookAt(g.x, 0, g.z);
      }

      renderer.render(scene, camera);
    }

    // Update HUD ~15Hz
    hudTick += dt;
    if (hudTick > 0.066) {
      hudTick = 0;
      const { station, distKm } = nearestStation();
      container.querySelector('#gm-wallet').textContent = `RM ${g.wallet.toFixed(2)}`;
      container.querySelector('#gm-radar-dist').textContent = `${distKm.toFixed(2)} km`;
      container.querySelector('#gm-radar-sub').textContent = `${station.name} · ${distKm.toFixed(2)} km`;
      container.querySelector('#gm-br-dist').textContent = `PETRONAS ${distKm.toFixed(2)} km`;
      container.querySelector('#gm-street').textContent = station.street;
      container.querySelector('#gm-elev').textContent = `${station.elev} m`;

      const dot = container.querySelector('#gm-sig-dot');
      const sigTxt = container.querySelector('#gm-sig-txt');
      const sCol = sigIdx === 0 ? '#22c55e' : sigIdx === 1 ? '#f59e0b' : '#ef4444';
      dot.style.color = sCol;
      dot.style.background = sCol;
      sigTxt.textContent = sigIdx === 0 ? 'GREEN' : sigIdx === 1 ? 'AMBER' : 'RED';

      container.querySelector('#gm-fz-headline').innerHTML =
        `<span style="color:${fz.rating.color}">${dispKmL.toFixed(1)} km/L</span> · DFCO ${dfco ? 'ON' : 'off'} · Rule #${fz.dominant.id} → ${fz.dominant.out}`;
      container.querySelector('#gm-pts-bar').textContent =
        `RM ${g.wallet.toFixed(2)} · ${g.mesraPts} Mesra Pts · Tokens ${g.tokens}/20`;

      container.querySelector('#gm-spd-num').textContent = Math.round(Math.abs(g.speedKmh));
      container.querySelector('#gm-gear-badge').textContent = `M ${gear}`;
      container.querySelector('#gm-tps-badge').textContent = `TPS ${g.tps}%`;

      drawAnalogGauge(tachC, {
        value: g.rpm,
        max: 8000,
        stepMajor: 1000,
        label: '×1000 r/min',
        sublabel: `TRIP ${g.tripKm.toFixed(1).padStart(5, '0')}`,
        redFrom: 6500,
        accentColor: '#f5b82e',
        isSpeed: false,
      });
      drawAnalogGauge(speedoC, {
        value: Math.abs(g.speedKmh),
        max: 200,
        stepMajor: 40,
        label: 'km/h',
        sublabel: `ODO ${String(Math.floor(g.odoKm)).padStart(5, '0')}`,
        accentColor: '#38bdf8',
        isSpeed: true,
      });
      drawFuelGauge(fuelC, Number.isFinite(g.tankCap) ? g.fuelL / g.tankCap : 1, g.fuelL);
      drawMapCanvas(miniC, 224, 138);

      if (g.showTelemetry) {
        const estRange = Number.isFinite(g.tankCap) ? Math.round(g.fuelL * dispKmL) : '∞';
        container.querySelector('#gm-telem-drawer').innerHTML = `
          <span>Speed</span><span>${Math.round(Math.abs(g.speedKmh))} km/h</span>
          <span>Gear / RPM</span><span>G${gear} · ${Math.round(g.rpm)}</span>
          <span>TPS / PSI</span><span>${g.tps}% · 33.0</span>
          <span>Tank</span><span>${Number.isFinite(g.fuelL) ? g.fuelL.toFixed(2) : '∞'} L</span>
          <span>Est. Range</span><span>~${estRange} km</span>
          <span>Rating</span><span style="color:${fz.rating.color}">${fz.rating.label} (${fz.rating.short})</span>
          <span>Dominant</span><span>R${fz.dominant.id} α=${fz.dominant.alpha.toFixed(2)}</span>
          <span>Eco Streak</span><span>${g.ecoStreak.toFixed(0)} s</span>
          <span>DFCO Saved</span><span>${(g.dfcoSaved * 1000).toFixed(1)} mL</span>
          <span>Pumped</span><span>${g.pumpedL.toFixed(1)} L</span>
        `;
      }
    }
  }

  rafId = requestAnimationFrame(loop);

  return {
    destroy: () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      audio.updateEngine(0, 0, false, false);
      if (renderer) {
        renderer.dispose();
        renderer.domElement.remove();
      }
    },
  };
}
