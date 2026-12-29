/**
 * Procedural Web Audio synthesizer for western foley, gunshots, canyon echoes,
 * hoofbeats, horse whistle, Dead Eye heartbeat, and bounty fanfare.
 * Zero external audio files.
 */
export class FrontierAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;
  private muted = false;
  private heartbeatTimer = 0;

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.72;
    this.masterGain.connect(this.ctx.destination);

    // Pre-generate 1.5s white noise buffer
    const len = Math.floor(this.ctx.sampleRate * 1.5);
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    this.startAmbientWind();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private startAmbientWind(): void {
    if (!this.ctx || !this.noiseBuffer || !this.masterGain) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 320;
    filter.Q.value = 2.2;

    const gain = this.ctx.createGain();
    gain.gain.value = 0.045;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start();
    this.windSource = src;
    this.windGain = gain;
  }

  public playGunshot(kind: 'revolver' | 'repeater' | 'enemy', distRatio = 0): void {
    if (!this.ctx || !this.noiseBuffer || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.14, 1 - distRatio * 0.75) * (kind === 'repeater' ? 0.95 : kind === 'enemy' ? 0.45 : 0.8);
    const pitchVar = 0.92 + Math.random() * 0.16;

    // Crack noise burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'lowpass';
    bp.frequency.setValueAtTime((kind === 'repeater' ? 2800 : 2100) * pitchVar, now);
    bp.frequency.exponentialRampToValueAtTime(220, now + (kind === 'repeater' ? 0.28 : 0.18));

    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'repeater' ? 0.34 : 0.24));

    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.36);

    // Canyon slapback echo
    if (kind !== 'enemy') {
      const echo = this.ctx.createBufferSource();
      echo.buffer = this.noiseBuffer;
      const eFilter = this.ctx.createBiquadFilter();
      eFilter.type = 'bandpass';
      eFilter.frequency.value = 640 * pitchVar;
      eFilter.Q.value = 0.8;
      const eg = this.ctx.createGain();
      eg.gain.setValueAtTime(0.001, now);
      eg.gain.setValueAtTime(vol * 0.24, now + 0.24);
      eg.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
      echo.connect(eFilter);
      eFilter.connect(eg);
      eg.connect(this.masterGain);
      echo.start(now + 0.22);
      echo.stop(now + 0.78);
    }

    // Low chest punch oscillator
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime((kind === 'repeater' ? 145 : 175) * pitchVar, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.12);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(vol * 0.85, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playReloadClick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.05);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playHoofbeat(gallopIntensity = 1): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const baseFreq = 115 + Math.random() * 28;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.055);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18 * gallopIntensity, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playFootstep(intensity = 0.5): void {
    if (!this.ctx || !this.noiseBuffer || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 260 + Math.random() * 140;
    filter.Q.value = 1.4;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08 * intensity, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.085);
  }

  public playWhistle(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(1640, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(1020, now + 0.42);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  public playDeadEyeEnter(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.35);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.42);
    this.heartbeatTimer = 0.05;
  }

  public tickDeadEyeHeartbeat(realDt: number, active: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted || !active) return;
    this.heartbeatTimer -= realDt;
    if (this.heartbeatTimer <= 0) {
      this.heartbeatTimer = 0.62;
      const now = this.ctx.currentTime;
      for (const offset of [0, 0.16]) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(offset === 0 ? 72 : 58, now + offset);
        osc.frequency.exponentialRampToValueAtTime(34, now + offset + 0.11);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(offset === 0 ? 0.25 : 0.16, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.12);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now + offset);
        osc.stop(now + offset + 0.13);
      }
    }
  }

  public playDeadEyeMark(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.06);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playHitMarker(isKill: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = isKill ? 'sawtooth' : 'square';
    osc.frequency.setValueAtTime(isKill ? 310 : 520, now);
    osc.frequency.exponentialRampToValueAtTime(isKill ? 120 : 280, now + (isKill ? 0.14 : 0.06));
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(isKill ? 0.22 : 0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isKill ? 0.15 : 0.07));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playPickup(kind: 'cash' | 'tonic'): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = kind === 'cash' ? [880, 1175] : [420, 630];
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.065);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.16, now + i * 0.065);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.18);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.19);
    });
  }

  public playBountyFanfare(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Frontier D-minor-ish brass triad cadence
    const chord = [293.66, 349.23, 440, 587.33];
    chord.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.18, now + i * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.85);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.9);
    });
  }

  public dispose(): void {
    if (this.windSource) {
      try {
        this.windSource.stop();
      } catch {
        // ignore
      }
    }
    if (this.windGain) this.windGain.disconnect();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
