/** Procedural placeholders, with one voice per transient sound source or composite groan. */
export class AudioSys {
  ctx: AudioContext | null = null;
  volume = 0.7;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private ambient!: GainNode;
  private threat!: GainNode;
  private mix = { music: 0.75, sfx: 1, ambient: 0.8, mute: false };
  private yaw = 0;
  private breathT = 0;
  private lastThreat = -1;
  private noiseBuf!: AudioBuffer;
  private bossGain!: GainNode;
  private genGain!: GainNode;
  private hbT = 0;
  private bossOn = false;
  private bossNext = 0;
  private bossStep = 0;
  private lx = 0; private lz = 0;
  readonly voiceCap = 24;
  private transientCount = 0;
  private shotUntil = 0;
  private shotFilter!: BiquadFilterNode;
  private shotBass!: OscillatorNode;
  private shotNoise!: GainNode;
  private shotBody!: GainNode;
  get voiceCount() {
    return this.transientCount + (this.ctx && this.ctx.currentTime < this.shotUntil ? 1 : 0);
  }
  peakVoices = 0;
  private reserve(source: AudioScheduledSourceNode) {
    this.transientCount++;
    this.peakVoices = Math.max(this.voiceCount, this.peakVoices);
    source.onended = () => { this.transientCount--; };
  }

  dispose() {
    if (this.ctx) void this.ctx.close().catch(() => {});
    this.ctx = null;
  }

  setPaused(paused: boolean) {
    const c = this.ctx;
    if (c) void (paused ? c.suspend() : c.resume()).catch(() => {});
  }

  init() {
    if (this.ctx) { this.setPaused(false); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx;
    this.master = c.createGain();
    this.music = c.createGain(); this.sfx = c.createGain(); this.ambient = c.createGain();
    this.music.connect(this.master); this.sfx.connect(this.master); this.ambient.connect(this.master);
    this.applyMix();
    const comp = c.createDynamicsCompressor();
    this.master.connect(comp); comp.connect(c.destination);
    this.noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // One reusable placeholder voice. Retrigger its envelopes instead of building a graph per shot.
    const noise = c.createBufferSource();
    noise.buffer = this.noiseBuf; noise.loop = true;
    this.shotFilter = c.createBiquadFilter();
    this.shotBass = c.createOscillator();
    this.shotNoise = c.createGain(); this.shotBody = c.createGain();
    this.shotNoise.gain.value = this.shotBody.gain.value = 0;
    noise.connect(this.shotFilter).connect(this.shotNoise).connect(this.sfx);
    this.shotBass.connect(this.shotBody).connect(this.sfx);
    noise.start(); this.shotBass.start();

    // ambient drone: two detuned low saws through a slowly breathing lowpass, plus wind
    const dg = c.createGain(); dg.gain.value = 0.11;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140; lp.Q.value = 4;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.07;
    const lfoG = c.createGain(); lfoG.gain.value = 60;
    lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
    for (const f of [55, 55.6, 82.1]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(); }
    lp.connect(dg); dg.connect(this.ambient);
    this.threat = c.createGain(); this.threat.gain.value = 0;
    this.threat.connect(this.music);
    for (const f of [73.4, 74.1, 109.8]) {
      const note = c.createOscillator(); note.type = 'triangle'; note.frequency.value = f;
      note.connect(this.threat); note.start();
    }
    const wind = c.createBufferSource(); wind.buffer = this.noiseBuf; wind.loop = true;
    const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 420; wf.Q.value = 0.6;
    const wg = c.createGain(); wg.gain.value = 0.018;
    const wl = c.createOscillator(); wl.frequency.value = 0.11; const wlg = c.createGain(); wlg.gain.value = 0.012;
    wl.connect(wlg); wlg.connect(wg.gain); wl.start();
    wind.connect(wf); wf.connect(wg); wg.connect(this.ambient); wind.start();

    // generator hum (silent until the power comes on)
    this.genGain = c.createGain(); this.genGain.gain.value = 0;
    const g1 = c.createOscillator(); g1.type = 'square'; g1.frequency.value = 48;
    const g2 = c.createOscillator(); g2.type = 'sawtooth'; g2.frequency.value = 96.5;
    const gf = c.createBiquadFilter(); gf.type = 'lowpass'; gf.frequency.value = 260;
    g1.connect(gf); g2.connect(gf); gf.connect(this.genGain); this.genGain.connect(this.ambient);
    g1.start(); g2.start();

    this.bossGain = c.createGain(); this.bossGain.gain.value = 0;
    this.bossGain.connect(this.music);
  }

  setMix(volume: number, music: number, sfx: number, ambient: number, mute: boolean) {
    this.volume = volume; this.mix = { music, sfx, ambient, mute };
    this.applyMix();
  }
  private applyMix() {
    if (!this.ctx) return;
    this.master.gain.value = this.mix.mute ? 0 : this.volume;
    this.music.gain.value = this.mix.music; this.ambient.gain.value = this.mix.ambient; this.sfx.gain.value = this.mix.sfx;
  }
  setListener(x: number, z: number, yaw = 0) { this.lx = x; this.lz = z; this.yaw = yaw; }

  /** Distance falloff + crude stereo pan are computed by hand (cheap, no PannerNodes). */
  private spatial(x: number, z: number, gain: number, max = 28): GainNode | null {
    const c = this.ctx; if (!c || this.voiceCount >= this.voiceCap) return null;
    const d = Math.hypot(x - this.lx, z - this.lz);
    if (d > max) return null;
    const g = c.createGain();
    g.gain.value = gain * Math.min(1, 2.2 / (1 + d * 0.6)) * (1 - d / max);
    if (c.createStereoPanner) {
      const pan = c.createStereoPanner();
      pan.pan.value = ((x - this.lx) * Math.cos(this.yaw) - (z - this.lz) * Math.sin(this.yaw)) / Math.max(1, d);
      g.connect(pan); pan.connect(this.sfx);
    } else g.connect(this.sfx);
    return g;
  }

  private placeholderBurst(dur: number, freq: number, gain: number, type: BiquadFilterType = 'lowpass', q = 1, dest?: AudioNode, sweepTo?: number) {
    const c = this.ctx; if (!c || this.voiceCount >= this.voiceCap) return;
    const t = c.currentTime;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(g); g.connect(dest ?? this.sfx);
    this.reserve(s);
    s.start(t, Math.random()); s.stop(t + dur + 0.02);
  }
  private placeholderTone(f0: number, f1: number, dur: number, gain: number, type: OscillatorType = 'sine', dest?: AudioNode, at = 0) {
    const c = this.ctx; if (!c || this.voiceCount >= this.voiceCap) return;
    const t = c.currentTime + at;
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(dest ?? this.sfx);
    this.reserve(o);
    o.start(t); o.stop(t + dur + 0.02);
  }

  gunshot() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (t >= this.shotUntil && this.voiceCount >= this.voiceCap) return;
    this.shotUntil = t + 0.4;
    this.peakVoices = Math.max(this.peakVoices, this.voiceCount);
    this.shotFilter.frequency.cancelScheduledValues(t).setValueAtTime(3800, t).exponentialRampToValueAtTime(300, t + 0.28);
    this.shotBass.frequency.cancelScheduledValues(t).setValueAtTime(160, t).exponentialRampToValueAtTime(40, t + 0.18);
    this.shotNoise.gain.cancelScheduledValues(t).setValueAtTime(0.9, t).exponentialRampToValueAtTime(0.001, t + 0.38).linearRampToValueAtTime(0, this.shotUntil);
    this.shotBody.gain.cancelScheduledValues(t).setValueAtTime(0.7, t).exponentialRampToValueAtTime(0.001, t + 0.18).linearRampToValueAtTime(0, t + 0.2);
  }
  click() { this.placeholderBurst(0.04, 2500, 0.25, 'highpass'); }
  reload() { this.placeholderBurst(0.05, 1800, 0.2, 'bandpass', 3); this.placeholderTone(700, 500, 0.04, 0.08, 'square', undefined, 0.25); }
  swing() { this.placeholderBurst(0.22, 500, 0.25, 'bandpass', 1.2, undefined, 1800); }
  thud() { this.placeholderTone(110, 45, 0.16, 0.6); this.placeholderBurst(0.09, 700, 0.3); }
  step(sprint: boolean, outdoors = false) {
    this.placeholderBurst(outdoors ? 0.13 : 0.07, (sprint ? 420 : 300) * (outdoors ? 2 : 1), sprint ? 0.16 : 0.1);
  }
  enemyStep(x: number, z: number) {
    if (this.voiceCount >= this.voiceCap - 8) return;
    const g = this.spatial(x, z, 0.6, 14);
    if (g) this.placeholderBurst(0.13, 230, 0.32, 'lowpass', 1, g);
  }
  attackCue(x: number, z: number) {
    const g = this.spatial(x, z, 0.7, 14);
    if (g) this.placeholderTone(130, 380, 0.32, 0.25, 'sawtooth', g);
  }
  pickup() { this.placeholderTone(520, 780, 0.09, 0.14, 'triangle'); this.placeholderTone(780, 1040, 0.12, 0.12, 'triangle', undefined, 0.08); }
  hurt() { this.placeholderTone(210, 90, 0.22, 0.35, 'sawtooth'); this.placeholderBurst(0.12, 900, 0.2); }
  door(x: number, z: number) { const g = this.spatial(x, z, 0.5); if (g) { this.placeholderTone(180, 320, 0.28, 0.12, 'sawtooth', g); this.placeholderBurst(0.1, 400, 0.25, 'lowpass', 1, g); } }
  crash(x: number, z: number) { const g = this.spatial(x, z, 1); if (g) { this.placeholderBurst(0.5, 1600, 0.8, 'lowpass', 1, g, 200); this.placeholderTone(140, 50, 0.3, 0.6, 'square', g); } }
  bang(x: number, z: number) { const g = this.spatial(x, z, 0.8); if (g) { this.placeholderTone(95, 50, 0.14, 0.7, 'sine', g); this.placeholderBurst(0.06, 500, 0.3, 'lowpass', 1, g); } }
  powerUp() { this.placeholderTone(40, 220, 1.6, 0.3, 'sawtooth'); this.placeholderBurst(1.2, 200, 0.2, 'lowpass', 1, undefined, 2000); }

  /** Formant-synth groan: a drifting saw pushed through three vowel bandpasses. */
  groan(x: number, z: number, type: 'walker' | 'runner' | 'boss' | 'brute', alert: boolean) {
    const c = this.ctx; if (!c || this.voiceCount >= this.voiceCap - 8) return;
    if (type === 'brute') type = 'boss';
    const out = this.spatial(x, z, type === 'boss' ? 1.4 : alert ? 0.9 : 0.6, type === 'boss' ? 40 : 26);
    if (!out) return;
    const t = c.currentTime;
    const dur = type === 'runner' ? 0.5 + Math.random() * 0.3 : 0.9 + Math.random() * 0.9;
    const base = type === 'runner' ? 170 + Math.random() * 70 : type === 'boss' ? 48 + Math.random() * 14 : 78 + Math.random() * 40;
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(base * (alert ? 1.25 : 1), t);
    o.frequency.linearRampToValueAtTime(base * (0.7 + Math.random() * 0.2), t + dur);
    const vib = c.createOscillator(); vib.frequency.value = 5 + Math.random() * 9;
    const vg = c.createGain(); vg.gain.value = base * 0.06;
    vib.connect(vg); vg.connect(o.frequency);
    const breath = c.createBufferSource(); breath.buffer = this.noiseBuf; breath.loop = true;
    const bg = c.createGain(); bg.gain.value = 0.25;
    breath.connect(bg);
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(1, t + dur * 0.25);
    env.gain.setValueAtTime(1, t + dur * 0.6);
    env.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    // vowel glides from "uh" towards "ah"/"oh"
    const vowels = [[520, 1190, 2390], [730, 1090, 2440], [300, 870, 2240], [570, 840, 2410]];
    const v0 = vowels[Math.floor(Math.random() * 4)], v1 = vowels[Math.floor(Math.random() * 4)];
    const sh = type === 'boss' ? 0.75 : type === 'runner' ? 1.15 : 1;
    for (let i = 0; i < 3; i++) {
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 7 + i * 3;
      f.frequency.setValueAtTime(v0[i] * sh, t); f.frequency.linearRampToValueAtTime(v1[i] * sh, t + dur);
      const fg = c.createGain(); fg.gain.value = [1, 0.6, 0.25][i];
      o.connect(f); bg.connect(f); f.connect(fg); fg.connect(env);
    }
    env.connect(out);
    o.start(t); vib.start(t); breath.start(t, Math.random());
    o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05); breath.stop(t + dur + 0.05);
    this.reserve(o);
  }
  roar(x: number, z: number) {
    this.groan(x, z, 'boss', true);
    const g = this.spatial(x, z, 1.2, 45);
    if (g) { this.placeholderTone(70, 190, 1.1, 0.35, 'sawtooth', g); this.placeholderBurst(1.1, 300, 0.3, 'bandpass', 2, g, 1400); }
  }

  setPower(on: boolean) {
    const c = this.ctx; if (!c) return;
    this.genGain.gain.setTargetAtTime(on ? 0.05 : 0, c.currentTime, 0.8);
  }
  setBoss(on: boolean) {
    this.bossOn = on;
    const c = this.ctx; if (!c) return;
    this.bossGain.gain.setTargetAtTime(on ? 0.5 : 0, c.currentTime, on ? 0.6 : 1.5);
    if (on) { this.bossNext = c.currentTime + 0.1; this.bossStep = 0; }
  }

  /** Per-frame: heartbeat (speeds up below 30 hp) and the boss theme sequencer. */
  update(dt: number, hp: number, alive: boolean, stamina = 100, chasing = 0) {
    const c = this.ctx; if (!c) return;
    const tension = alive ? Math.min(1, chasing * 0.18 + Math.max(0, 35 - hp) / 60) : 0;
    if (tension !== this.lastThreat) {
      this.threat.gain.setTargetAtTime(tension * 0.09, c.currentTime, tension > this.lastThreat ? 0.35 : 1.4);
      this.lastThreat = tension;
    }
    this.breathT -= dt;
    if (alive && stamina < 25 && this.breathT <= 0) {
      this.breathT = 0.7 + stamina / 50;
      this.placeholderBurst(0.52, 900, 0.14, 'bandpass', 1, undefined, 350);
    }
    if (alive && hp < 30) {
      this.hbT -= dt;
      if (this.hbT <= 0) {
        this.hbT = 0.42 + (hp / 30) * 0.55;
        this.placeholderTone(62, 38, 0.13, 0.75);
        this.placeholderTone(55, 34, 0.12, 0.55, 'sine', undefined, 0.14);
      }
    }
    if (this.bossOn) {
      // 16th-note ostinato in D minor with a thump on the beat and a sour high drone
      const stepLen = 60 / 104 / 4;
      const seq = [38, 0, 38, 38, 41, 0, 38, 0, 36, 0, 38, 38, 44, 43, 41, 0];
      this.bossNext = Math.max(this.bossNext, c.currentTime);
      while (this.bossNext < c.currentTime + 0.15) {
        const at = this.bossNext - c.currentTime;
        const n = seq[this.bossStep % 16];
        if (n) {
          const f = 440 * Math.pow(2, (n - 69) / 12);
          this.placeholderTone(f, f * 0.98, stepLen * 1.6, 0.4, 'sawtooth', this.bossGain, Math.max(0, at));
          this.placeholderTone(f * 2.01, f * 2, stepLen, 0.12, 'square', this.bossGain, Math.max(0, at));
        }
        if (this.bossStep % 4 === 0) this.placeholderTone(120, 40, 0.14, 0.8, 'sine', this.bossGain, Math.max(0, at));
        if (this.bossStep % 32 === 0) this.placeholderTone(587.3, 622.3, stepLen * 30, 0.06, 'sawtooth', this.bossGain, Math.max(0, at));
        this.bossStep++;
        this.bossNext += stepLen;
      }
    }
  }
}
