import type { AircraftSpec, AircraftTelemetry, WeatherState } from '../types/sim';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private windNoise: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private muted = false;
  private initialized = false;
  private lastWarningAt = 0;

  public init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.38;
      this.masterGain.connect(this.ctx.destination);

      // Engine harmonic drone (updated per frame)
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      const engFilter = this.ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 650;
      this.engineGain.connect(engFilter);
      engFilter.connect(this.masterGain);

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 55;
      this.engineOsc1.connect(this.engineGain);
      this.engineOsc1.start();

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 110;
      this.engineOsc2.connect(this.engineGain);
      this.engineOsc2.start();

      // White noise buffer for wind / jet roar / rain
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      this.windNoise = this.ctx.createBufferSource();
      this.windNoise.buffer = noiseBuffer;
      this.windNoise.loop = true;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 400;
      this.windFilter.Q.value = 0.8;

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;

      this.windNoise.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      this.windNoise.start();

      this.initialized = true;
    } catch {
      // AudioContext blocked or unsupported
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.38, this.ctx.currentTime, 0.05);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateLoop(telemetry: AircraftTelemetry, spec: AircraftSpec, weather: WeatherState, paused: boolean) {
    if (!this.initialized || !this.ctx || !this.engineGain || !this.engineOsc1 || !this.engineOsc2 || !this.windGain || !this.windFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    if (paused || telemetry.crashed) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      this.windGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const avgN1 = telemetry.n1Pct.slice(0, spec.engines).reduce((a, b) => a + b, 0) / spec.engines;
    const normN1 = Math.max(0, Math.min(1, avgN1 / 105));

    if (spec.engineType === 'piston') {
      const baseHz = 36 + normN1 * 92;
      this.engineOsc1.frequency.setTargetAtTime(baseHz, now, 0.06);
      this.engineOsc2.frequency.setTargetAtTime(baseHz * 2.02, now, 0.06);
      this.engineGain.gain.setTargetAtTime(normN1 > 0.05 ? 0.08 + normN1 * 0.14 : 0, now, 0.08);
    } else {
      const baseHz = 68 + normN1 * 210;
      this.engineOsc1.frequency.setTargetAtTime(baseHz, now, 0.06);
      this.engineOsc2.frequency.setTargetAtTime(baseHz * 3.1, now, 0.06);
      this.engineGain.gain.setTargetAtTime(normN1 > 0.05 ? 0.05 + normN1 * 0.14 : 0, now, 0.08);
    }

    const speedFactor = Math.min(1, telemetry.iasKt / 340);
    const rainFactor = weather.precipitation !== 'NONE' ? weather.precipitationIntensity * 0.08 : 0;
    const thrustNoise = spec.engineType === 'turbofan' ? normN1 * 0.14 : 0;
    this.windFilter.frequency.setTargetAtTime(280 + speedFactor * 950 + normN1 * 400, now, 0.08);
    this.windGain.gain.setTargetAtTime(0.015 + speedFactor * 0.16 + thrustNoise + rainFactor, now, 0.08);

    // Audible cockpit warnings (rate-limited)
    if (performance.now() - this.lastWarningAt > 1800 && !telemetry.warnings.noPower) {
      if (telemetry.warnings.pullUp) {
        this.playWarningTone('PULL_UP');
        this.lastWarningAt = performance.now();
      } else if (telemetry.warnings.stall) {
        this.playWarningTone('STALL');
        this.lastWarningAt = performance.now();
      } else if (telemetry.warnings.overspeed) {
        this.playWarningTone('OVERSPEED');
        this.lastWarningAt = performance.now();
      }
    }
  }

  public playSwitchClick(heavy = false) {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 420 : 980, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 120 : 280, now + 0.035);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  public playHydraulicActuator() {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.linearRampToValueAtTime(190, now + 0.35);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  public playTouchdown(hard = false) {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hard ? 110 : 160, now);
    osc.frequency.exponentialRampToValueAtTime(35, now + (hard ? 0.28 : 0.16));
    gain.gain.setValueAtTime(hard ? 0.65 : 0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (hard ? 0.3 : 0.18));
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.32);

    // Tire chirp
    const chirp = this.ctx.createOscillator();
    const cGain = this.ctx.createGain();
    chirp.type = 'triangle';
    chirp.frequency.setValueAtTime(2200, now);
    chirp.frequency.exponentialRampToValueAtTime(1400, now + 0.09);
    cGain.gain.setValueAtTime(0.12, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    chirp.connect(cGain);
    cGain.connect(this.masterGain);
    chirp.start(now);
    chirp.stop(now + 0.11);
  }

  public playExplosion() {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Deep sub-bass detonation thud
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.85);
    subGain.gain.setValueAtTime(0.95, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 1.0);

    // 2. Fiery shockwave roar (lowpass-swept noise burst)
    const dur = 1.9;
    const bufLen = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.52));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + dur);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.95, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
  }

  public playRadioSquelch() {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.09);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.4;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    filter.Q.value = 2.0;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  public playWarningTone(kind: 'STALL' | 'PULL_UP' | 'OVERSPEED' | 'CAUTION') {
    this.init();
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = kind === 'OVERSPEED' ? 'square' : 'sawtooth';
    if (kind === 'PULL_UP') {
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(920, now + 0.14);
    } else if (kind === 'STALL') {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.setValueAtTime(420, now + 0.15);
    } else if (kind === 'OVERSPEED') {
      osc.frequency.setValueAtTime(1150, now);
    } else {
      osc.frequency.setValueAtTime(880, now);
    }
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }
}

export const soundEngine = new SoundEngine();
