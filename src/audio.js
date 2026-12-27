// Synthesized Toyota 5A-FE Inline-4 engine audio & UI sound effects via Web Audio API

class EngineAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.osc1 = null;
    this.osc2 = null;
    this.subOsc = null;
    this.filter = null;
    this.engineGain = null;
    this.noiseGain = null;
    this.enabled = true;
    this.running = false;
    this.unlocked = false;
  }

  ensureContext() {
    if (this.ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? 0.28 : 0;
    this.master.connect(this.ctx.destination);

    // Inline-4 firing frequency = RPM / 60 * 2 (two firings per crank rev)
    this.osc1 = this.ctx.createOscillator();
    this.osc1.type = 'sawtooth';
    this.osc2 = this.ctx.createOscillator();
    this.osc2.type = 'triangle';
    this.subOsc = this.ctx.createOscillator();
    this.subOsc.type = 'sine';

    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 320;
    this.filter.Q.value = 2.0;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.osc1.connect(this.filter);
    this.osc2.connect(this.filter);
    this.subOsc.connect(this.filter);
    this.filter.connect(this.engineGain);
    this.engineGain.connect(this.master);

    this.osc1.start();
    this.osc2.start();
    this.subOsc.start();

    // Subtle rain noise buffer
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1200;
    rainFilter.Q.value = 0.7;
    this.noiseGain = this.ctx.createGain();
    this.noiseGain.gain.value = 0;
    noise.connect(rainFilter);
    rainFilter.connect(this.noiseGain);
    this.noiseGain.connect(this.master);
    noise.start();

    this.unlocked = true;
    return true;
  }

  unlock() {
    if (!this.ensureContext()) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setEnabled(flag) {
    this.enabled = flag;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(flag ? 0.28 : 0, this.ctx.currentTime, 0.04);
    }
    if (flag) this.unlock();
  }

  updateEngine(rpm, tps, active = true, raining = false) {
    if (!this.ctx || !this.unlocked) return;
    const now = this.ctx.currentTime;
    const targetGain = active && this.enabled && rpm > 100 ? 0.11 + (tps / 100) * 0.14 : 0;
    const baseFreq = Math.max(24, (rpm / 60) * 2);
    this.osc1.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.osc2.frequency.setTargetAtTime(baseFreq * 1.5, now, 0.05);
    this.subOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
    this.filter.frequency.setTargetAtTime(180 + (rpm / 7000) * 900 + (tps / 100) * 420, now, 0.05);
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.06);
    if (this.noiseGain) {
      this.noiseGain.gain.setTargetAtTime(raining && active && this.enabled ? 0.08 : 0, now, 0.25);
    }
  }

  playHorn() {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const freqs = [415, 523];
    for (const f of freqs) {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.value = f;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.07, now + 0.02);
      g.gain.setValueAtTime(0.07, now + 0.22);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1400;
      o.connect(lp);
      lp.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + 0.36);
    }
  }

  playTick(pitch = 660) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.value = pitch;
    g.gain.setValueAtTime(0.04, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    o.connect(g);
    g.connect(this.master);
    o.start(now);
    o.stop(now + 0.05);
  }
}

export const audio = new EngineAudio();
