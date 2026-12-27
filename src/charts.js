import {
  RPM_TERMS,
  TPS_TERMS,
  SPD_TERMS,
  OUTPUT_LEVELS,
  OUTPUT_META,
  OUT_RANGE,
  MPH_TO_KMH,
  trapezoid,
  triangle,
  evaluateFuzzy,
} from './fuzzy.js';

function prepCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(120, Math.round(rect.width || canvas.width || 300));
  const h = Math.max(80, Math.round(rect.height || canvas.height || 140));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

function getThemeColors() {
  const light = document.documentElement.getAttribute('data-theme') === 'light';
  return {
    bg: light ? '#f8f4ec' : '#141210',
    grid: light ? 'rgba(60, 52, 40, 0.12)' : 'rgba(255, 245, 225, 0.08)',
    axis: light ? '#6b6254' : '#857e72',
    text: light ? '#1f1b16' : '#f3f1ec',
    accent: light ? '#d97706' : '#f5b82e',
  };
}

export function drawMembershipChart(canvas, { terms, min, max, value, unitLabel, formatTick, compact = false }) {
  const { ctx, w, h } = prepCanvas(canvas);
  const c = getThemeColors();
  const pad = compact ? { l: 24, r: 8, t: 10, b: 18 } : { l: 34, r: 14, t: 16, b: 26 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  const toX = (v) => pad.l + ((v - min) / (max - min)) * pw;
  const toY = (mu) => pad.t + (1 - mu) * ph;

  // Grid
  ctx.strokeStyle = c.grid;
  ctx.lineWidth = 1;
  for (let g = 0; g <= 2; g++) {
    const y = toY(g * 0.5);
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + pw, y);
    ctx.stroke();
  }

  // Curves
  const steps = 100;
  for (const t of terms) {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const v = min + (i / steps) * (max - min);
      const mu = trapezoid(v, t.trap);
      const x = toX(v);
      const y = toY(mu);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = t.color;
    ctx.lineWidth = compact ? 1.8 : 2.3;
    ctx.stroke();

    // Soft fill
    ctx.lineTo(toX(max), toY(0));
    ctx.lineTo(toX(min), toY(0));
    ctx.closePath();
    ctx.fillStyle = t.color + '1f';
    ctx.fill();

    // Label near peak (clamped away from y-axis)
    if (!compact) {
      const mid = (Math.max(min, t.trap[1]) + Math.min(max, t.trap[2])) / 2;
      const minX = pad.l + 22;
      const maxX = pad.l + pw - 22;
      const lx = Math.max(minX, Math.min(maxX, toX(mid)));
      ctx.fillStyle = t.color;
      ctx.font = '600 10.5px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(t.key, lx, pad.t + 11);
    }
  }

  // Current value vertical marker
  const vx = toX(value);
  ctx.save();
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(vx, pad.t);
  ctx.lineTo(vx, pad.t + ph);
  ctx.stroke();
  ctx.restore();

  // Dots on curves
  for (const t of terms) {
    const mu = trapezoid(value, t.trap);
    if (mu > 0.005) {
      ctx.beginPath();
      ctx.arc(vx, toY(mu), compact ? 3.5 : 4.8, 0, Math.PI * 2);
      ctx.fillStyle = t.color;
      ctx.fill();
      ctx.strokeStyle = c.bg;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  // Axis labels
  ctx.fillStyle = c.axis;
  ctx.font = `${compact ? 9.5 : 10.5}px JetBrains Mono, monospace`;
  ctx.textAlign = 'right';
  ctx.fillText('1.0', pad.l - 4, toY(1) + 4);
  ctx.fillText('0.0', pad.l - 4, toY(0) + 3);

  ctx.textAlign = 'left';
  ctx.fillText(formatTick ? formatTick(min) : String(min), pad.l, h - 4);
  ctx.textAlign = 'center';
  ctx.fillText(formatTick ? formatTick((min + max) / 2) : String(Math.round((min + max) / 2)), pad.l + pw / 2, h - 4);
  ctx.textAlign = 'right';
  ctx.fillText((formatTick ? formatTick(max) : String(max)) + (unitLabel && !compact ? ` ${unitLabel}` : ''), pad.l + pw, h - 4);
}

export function drawOutputChart(canvas, fuzzy, compact = false) {
  const { ctx, w, h } = prepCanvas(canvas);
  const c = getThemeColors();
  const pad = compact ? { l: 24, r: 8, t: 10, b: 18 } : { l: 34, r: 14, t: 16, b: 26 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;
  const [min, max] = OUT_RANGE;

  const toX = (z) => pad.l + ((z - min) / (max - min)) * pw;
  const toY = (mu) => pad.t + (1 - mu) * ph;

  // Grid
  ctx.strokeStyle = c.grid;
  ctx.lineWidth = 1;
  for (let g = 0; g <= 2; g++) {
    const y = toY(g * 0.5);
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + pw, y);
    ctx.stroke();
  }

  // Output triangles outline
  for (const key of OUTPUT_LEVELS) {
    const m = OUTPUT_META[key];
    ctx.beginPath();
    ctx.moveTo(toX(m.tri[0]), toY(0));
    ctx.lineTo(toX(m.tri[1]), toY(1));
    ctx.lineTo(toX(m.tri[2]), toY(0));
    ctx.strokeStyle = m.color + '88';
    ctx.lineWidth = compact ? 1.2 : 1.6;
    ctx.stroke();

    ctx.fillStyle = m.color;
    ctx.font = `700 ${compact ? 8.5 : 10.5}px JetBrains Mono, monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(m.short, toX(m.peak), pad.t + (compact ? 9 : 11));
  }

  // Aggregated clipped area
  ctx.beginPath();
  ctx.moveTo(toX(fuzzy.zs[0]), toY(0));
  for (let i = 0; i < fuzzy.zs.length; i++) {
    ctx.lineTo(toX(fuzzy.zs[i]), toY(fuzzy.aggregated[i]));
  }
  ctx.lineTo(toX(fuzzy.zs[fuzzy.zs.length - 1]), toY(0));
  ctx.closePath();
  ctx.fillStyle = fuzzy.rating.color + '44';
  ctx.fill();
  ctx.strokeStyle = fuzzy.rating.color;
  ctx.lineWidth = compact ? 1.8 : 2.4;
  ctx.stroke();

  // Centroid dashed line
  const cx = toX(fuzzy.centroid);
  ctx.save();
  ctx.setLineDash([4, 3]);
  ctx.strokeStyle = c.text;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx, pad.t);
  ctx.lineTo(cx, pad.t + ph);
  ctx.stroke();
  ctx.restore();

  // Adjusted output solid line
  const ax = toX(fuzzy.kmL);
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ax, pad.t);
  ctx.lineTo(ax, pad.t + ph);
  ctx.stroke();

  // Axis
  ctx.fillStyle = c.axis;
  ctx.font = `${compact ? 9.5 : 10.5}px JetBrains Mono, monospace`;
  ctx.textAlign = 'right';
  ctx.fillText('1.0', pad.l - 4, toY(1) + 4);
  ctx.fillText('0.0', pad.l - 4, toY(0) + 3);
  ctx.textAlign = 'left';
  ctx.fillText('4', pad.l, h - 4);
  ctx.textAlign = 'center';
  ctx.fillText('14', pad.l + pw / 2, h - 4);
  ctx.textAlign = 'right';
  ctx.fillText(compact ? '24' : '24 km/L', pad.l + pw, h - 4);
}

// Color ramp from VL (red) -> LW (orange) -> MD (amber) -> HI (lime) -> VH (emerald)
function kmLToColor(kmL) {
  const t = Math.max(0, Math.min(1, (kmL - 4.5) / (23.5 - 4.5)));
  const stops = [
    [0.0, [220, 48, 48]],
    [0.25, [249, 115, 22]],
    [0.5, [245, 184, 46]],
    [0.75, [74, 222, 128]],
    [1.0, [16, 185, 129]],
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const [p0, c0] = stops[i];
    const [p1, c1] = stops[i + 1];
    if (t >= p0 && t <= p1) {
      const f = (t - p0) / (p1 - p0);
      return [
        Math.round(c0[0] + (c1[0] - c0[0]) * f),
        Math.round(c0[1] + (c1[1] - c0[1]) * f),
        Math.round(c0[2] + (c1[2] - c0[2]) * f),
      ];
    }
  }
  return [16, 185, 129];
}

export function drawHeatmap(canvas, { rpm, tps, mph, rules }) {
  const { ctx, w, h } = prepCanvas(canvas);
  const c = getThemeColors();
  const pad = { l: 38, r: 10, t: 10, b: 24 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  const cols = 42;
  const rows = 28;
  const cw = pw / cols;
  const ch = ph / rows;

  for (let gx = 0; gx < cols; gx++) {
    const r = (gx / (cols - 1)) * 7000;
    for (let gy = 0; gy < rows; gy++) {
      const tp = (1 - gy / (rows - 1)) * 100;
      const res = evaluateFuzzy(r, tp, mph, rules);
      const [cr, cg, cb] = kmLToColor(res.kmL);
      ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
      ctx.fillRect(pad.l + gx * cw, pad.t + gy * ch, cw + 0.8, ch + 0.8);
    }
  }

  // Current operating point crosshair
  const px = pad.l + (rpm / 7000) * pw;
  const py = pad.t + (1 - tps / 100) * ph;

  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px, pad.t);
  ctx.lineTo(px, pad.t + ph);
  ctx.moveTo(pad.l, py);
  ctx.lineTo(pad.l + pw, py);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(px, pad.t);
  ctx.lineTo(px, pad.t + ph);
  ctx.moveTo(pad.l, py);
  ctx.lineTo(pad.l + pw, py);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(px, py, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#0f0e0c';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Axes ticks
  ctx.fillStyle = c.axis;
  ctx.font = '10px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('0', pad.l, h - 6);
  ctx.textAlign = 'center';
  ctx.fillText('3.5k', pad.l + pw / 2, h - 6);
  ctx.textAlign = 'right';
  ctx.fillText('7.0k', pad.l + pw, h - 6);

  ctx.textAlign = 'right';
  ctx.fillText('100%', pad.l - 4, pad.t + 10);
  ctx.fillText('50%', pad.l - 4, pad.t + ph / 2 + 4);
  ctx.fillText('0%', pad.l - 4, pad.t + ph);

  return pad;
}

export function drawRpmSensitivityChart(canvas, { rpm, tps, mph, rules }) {
  const { ctx, w, h } = prepCanvas(canvas);
  const c = getThemeColors();
  const pad = { l: 38, r: 14, t: 18, b: 26 };
  const pw = w - pad.l - pad.r;
  const ph = h - pad.t - pad.b;

  const toX = (r) => pad.l + (r / 7000) * pw;
  const toY = (kmL) => pad.t + (1 - (kmL - 4) / 20) * ph;

  ctx.strokeStyle = c.grid;
  ctx.lineWidth = 1;
  for (const val of [5, 10, 15, 20]) {
    ctx.beginPath();
    ctx.moveTo(pad.l, toY(val));
    ctx.lineTo(pad.l + pw, toY(val));
    ctx.stroke();
    ctx.fillStyle = c.axis;
    ctx.font = '10px JetBrains Mono, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(String(val), pad.l - 5, toY(val) + 3);
  }

  ctx.beginPath();
  const samples = 70;
  for (let i = 0; i <= samples; i++) {
    const r = (i / samples) * 7000;
    const res = evaluateFuzzy(r, tps, mph, rules);
    const x = toX(r);
    const y = toY(res.kmL);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.lineTo(toX(7000), pad.t + ph);
  ctx.lineTo(toX(0), pad.t + ph);
  ctx.closePath();
  ctx.fillStyle = c.accent + '22';
  ctx.fill();

  const cur = evaluateFuzzy(rpm, tps, mph, rules);
  ctx.beginPath();
  ctx.arc(toX(rpm), toY(cur.kmL), 5.5, 0, Math.PI * 2);
  ctx.fillStyle = cur.rating.color;
  ctx.fill();
  ctx.strokeStyle = c.bg;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = c.text;
  ctx.font = '700 10.5px JetBrains Mono, monospace';
  ctx.textAlign = rpm > 5200 ? 'right' : 'left';
  ctx.fillText(`${cur.kmL.toFixed(1)} km/L`, toX(rpm) + (rpm > 5200 ? -9 : 9), toY(cur.kmL) - 6);

  ctx.fillStyle = c.axis;
  ctx.font = '10px JetBrains Mono, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('0 rpm', pad.l, h - 5);
  ctx.textAlign = 'center';
  ctx.fillText('3500', pad.l + pw / 2, h - 5);
  ctx.textAlign = 'right';
  ctx.fillText('7000', pad.l + pw, h - 5);
}

// Animated LPG fuel tank widget
export class FuelTankAnimator {
  constructor(canvas) {
    this.canvas = canvas;
    this.phase = 0;
    this.bubbles = Array.from({ length: 14 }, () => ({
      x: 0.12 + Math.random() * 0.76,
      y: Math.random(),
      r: 1.5 + Math.random() * 2.8,
      spd: 0.08 + Math.random() * 0.16,
    }));
  }

  render(pct, drainRate, paused) {
    if (!this.canvas) return;
    const { ctx, w, h } = prepCanvas(this.canvas);
    const clampedPct = Math.max(0, Math.min(1, pct));
    this.phase += paused ? 0.008 : 0.05 + Math.min(0.12, drainRate * 0.015);

    const tx = 16;
    const ty = 22;
    const tw = w - 32;
    const th = h - 34;
    const r = 18;

    // Tank nozzle top
    ctx.fillStyle = '#3a352c';
    ctx.fillRect(w / 2 - 14, 8, 28, 16);
    ctx.strokeStyle = '#605648';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(w / 2 - 14, 8, 28, 16);

    // Clip to rounded tank body
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(tx, ty, tw, th, r);
    ctx.fillStyle = document.documentElement.getAttribute('data-theme') === 'light' ? '#ece6d9' : '#12100d';
    ctx.fill();
    ctx.clip();

    // Fuel fill height
    const fillH = clampedPct * th;
    const waterY = ty + th - fillH;

    if (clampedPct > 0.005) {
      const grad = ctx.createLinearGradient(0, waterY, 0, ty + th);
      if (clampedPct < 0.2) {
        grad.addColorStop(0, '#f87171');
        grad.addColorStop(1, '#b91c1c');
      } else {
        grad.addColorStop(0, '#fcd34d');
        grad.addColorStop(0.45, '#f59e0b');
        grad.addColorStop(1, '#b45309');
      }

      ctx.beginPath();
      ctx.moveTo(tx, ty + th);
      for (let x = 0; x <= tw; x += 4) {
        const wave = Math.sin(this.phase + x * 0.08) * (paused ? 1.2 : 3.2);
        ctx.lineTo(tx + x, waterY + wave);
      }
      ctx.lineTo(tx + tw, ty + th);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      // Rising bubbles
      ctx.fillStyle = 'rgba(255, 250, 220, 0.45)';
      for (const b of this.bubbles) {
        if (!paused) b.y -= b.spd * 0.025;
        if (b.y < 0) b.y = 1;
        const by = waterY + 8 + b.y * Math.max(0, fillH - 12);
        const bx = tx + b.x * tw + Math.sin(this.phase * 0.6 + b.y * 8) * 3;
        if (by > waterY + 4 && by < ty + th - 6) {
          ctx.beginPath();
          ctx.arc(bx, by, b.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Specular glass highlight
    const gloss = ctx.createLinearGradient(tx, 0, tx + tw * 0.35, 0);
    gloss.addColorStop(0, 'rgba(255,255,255,0.22)');
    gloss.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gloss;
    ctx.fillRect(tx, ty, tw * 0.35, th);

    // Tick marks
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const y = ty + (th * i) / 4;
      ctx.beginPath();
      ctx.moveTo(tx + tw - 14, y);
      ctx.lineTo(tx + tw - 2, y);
      ctx.stroke();
    }

    ctx.restore();

    // Tank outer border
    ctx.beginPath();
    ctx.roundRect(tx, ty, tw, th, r);
    ctx.strokeStyle = clampedPct < 0.2 ? '#ef4444' : '#574e41';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Percentage label
    ctx.fillStyle = clampedPct > 0.45 ? '#161209' : (document.documentElement.getAttribute('data-theme') === 'light' ? '#1c1914' : '#f3f1ec');
    ctx.font = '800 18px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(clampedPct * 100)}%`, w / 2, ty + th / 2 + 6);
  }
}

export function attachChartScrub(canvas, { min, max, onScrub, padLeft = 34, padRight = 14 }) {
  let dragging = false;
  const pick = (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const pw = Math.max(10, rect.width - padLeft - padRight);
    const t = Math.max(0, Math.min(1, (x - padLeft) / pw));
    onScrub(min + t * (max - min));
  };
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
    pick(e);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (dragging) pick(e);
  });
  canvas.addEventListener('pointerup', () => (dragging = false));
  canvas.addEventListener('pointercancel', () => (dragging = false));
}

export function attachHeatmapScrub(canvas, { onScrub, pad = { l: 38, r: 10, t: 10, b: 24 } }) {
  let dragging = false;
  const pick = (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const pw = Math.max(10, rect.width - pad.l - pad.r);
    const ph = Math.max(10, rect.height - pad.t - pad.b);
    const tx = Math.max(0, Math.min(1, (x - pad.l) / pw));
    const ty = Math.max(0, Math.min(1, (y - pad.t) / ph));
    onScrub(Math.round((tx * 7000) / 50) * 50, Math.round((1 - ty) * 100));
  };
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
    pick(e);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (dragging) pick(e);
  });
  canvas.addEventListener('pointerup', () => (dragging = false));
  canvas.addEventListener('pointercancel', () => (dragging = false));
}

export { RPM_TERMS, TPS_TERMS, SPD_TERMS, MPH_TO_KMH };
