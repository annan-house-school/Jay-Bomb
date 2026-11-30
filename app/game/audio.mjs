// Original music and short game sounds. No downloads or microphone needed.
export class GameAudio {
  constructor() {
    this.context = null;
    this.musicBus = null;
    this.fxBus = null;
    this.timer = null;
    this.musicOn = true;
    this.soundsOn = true;
    this.musicVolume = .35;
    this.soundsVolume = .6;
    this.step = 0;
    this.nextNote = 0;
    this.lastShot = -1;
    this.lastHit = -1;
    this.hidden = false;
    this.nodes = new Set();
  }
  configure(music, sounds, musicVolume = this.musicVolume, soundsVolume = this.soundsVolume) {
    this.musicOn = music;
    this.soundsOn = sounds;
    this.musicVolume = Math.max(0, Math.min(1, musicVolume));
    this.soundsVolume = Math.max(0, Math.min(1, soundsVolume));
    this.applyVolume();
  }
  applyVolume() {
    if (!this.context) return;
    const t = this.context.currentTime;
    this.musicBus.gain.setValueAtTime(this.musicOn && !this.hidden ? this.musicVolume * .22 : 0, t);
    this.fxBus.gain.setValueAtTime(this.soundsOn && !this.hidden ? this.soundsVolume * .36 : 0, t);
  }
  unlock() {
    try {
      if (!this.context) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return;
        this.context = new Context();
        const limiter = this.context.createDynamicsCompressor();
        limiter.connect(this.context.destination);
        this.musicBus = this.context.createGain();
        this.fxBus = this.context.createGain();
        this.musicBus.connect(limiter);
        this.fxBus.connect(limiter);
        this.applyVolume();
        this.nextNote = this.context.currentTime + .04;
        this.timer = setInterval(() => this.schedule(), 80);
      }
      if (!this.hidden && this.context.state === 'suspended') this.context.resume().catch(() => {});
      this.schedule();
    } catch { /* Browsers may wait for a tap before allowing sound. */ }
  }
  setHidden(hidden) {
    this.hidden = hidden;
    this.applyVolume();
    if (this.context) {
      if (hidden) this.context.suspend().catch(() => {});
      else { this.nextNote = this.context.currentTime + .04; this.unlock(); }
    }
  }
  tone(hz, time, duration, volume, type, bus, endHz = hz) {
    const ctx = this.context;
    if (!ctx || !bus) return;
    const source = ctx.createOscillator(), envelope = ctx.createGain();
    source.type = type;
    source.frequency.setValueAtTime(hz, time);
    source.frequency.exponentialRampToValueAtTime(Math.max(20, endHz), time + duration);
    envelope.gain.setValueAtTime(.001, time);
    envelope.gain.linearRampToValueAtTime(volume, time + .008);
    envelope.gain.exponentialRampToValueAtTime(.001, time + duration);
    source.connect(envelope); envelope.connect(bus);
    source.onended = () => { source.disconnect(); envelope.disconnect(); this.nodes.delete(source); };
    this.nodes.add(source); source.start(time); source.stop(time + duration + .02);
  }
  noise(time, duration, volume, frequency = 1800) {
    const ctx = this.context;
    if (!ctx || !this.fxBus) return;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * duration), ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), envelope = ctx.createGain();
    source.buffer = buffer; filter.type = 'lowpass'; filter.frequency.value = frequency;
    envelope.gain.setValueAtTime(volume, time);
    envelope.gain.exponentialRampToValueAtTime(.001, time + duration);
    source.connect(filter); filter.connect(envelope); envelope.connect(this.fxBus);
    source.onended = () => { source.disconnect(); filter.disconnect(); envelope.disconnect(); this.nodes.delete(source); };
    this.nodes.add(source); source.start(time); source.stop(time + duration + .02);
  }
  schedule() {
    const ctx = this.context;
    if (!ctx || this.hidden || ctx.state !== 'running') return;
    if (this.nextNote < ctx.currentTime) this.nextNote = ctx.currentTime + .02;
    // A soft march with four chords, bass, melody and light drum beats.
    const chords = [[48,52,55],[45,48,52],[53,57,60],[55,59,62]];
    const melody = [72,0,76,79,76,0,74,72,69,0,72,76,72,0,71,69,77,0,81,84,81,0,79,77,79,0,83,86,83,81,79,0];
    const hz = midi => 440 * 2 ** ((midi - 69) / 12);
    while (this.nextNote < ctx.currentTime + .16) {
      const t = this.nextNote, s = this.step % 32, chord = chords[Math.floor(s / 8)];
      if (this.musicOn) {
        if (s % 8 === 0) for (const note of chord) this.tone(hz(note), t, 1.55, .17, 'sine', this.musicBus);
        if (s % 4 === 0) this.tone(hz(chord[0] - 12), t, .25, .48, 'triangle', this.musicBus);
        if (melody[s]) this.tone(hz(melody[s]), t, .24, .2, 'triangle', this.musicBus);
        if (s % 4 === 0) this.tone(110, t, .12, .4, 'sine', this.musicBus, 35);
        if (s % 4 === 2) this.tone(180, t, .05, .15, 'triangle', this.musicBus, 80);
      }
      this.nextNote += .22; this.step++;
    }
  }
  effect(kind, weapon = 0, quiet = false) {
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running' || !this.soundsOn || this.hidden) return;
    const t = ctx.currentTime, bus = this.fxBus;
    if (kind === 'shot') {
      if (t - this.lastShot < (quiet ? .1 : .045)) return;
      this.lastShot = t;
      const v = quiet ? .1 : .48;
      this.noise(t, weapon === 2 ? .13 : .065, v, weapon === 2 ? 900 : 2000);
      this.tone(weapon === 2 ? 100 : 175, t, .09, v * .6, 'triangle', bus, 45);
    } else if (kind === 'blast') {
      if (t - this.lastShot < .08) return; this.lastShot = t;
      this.noise(t, .18, .45, 850);this.tone(260, t, .22, .35, 'sine', bus, 65);
    } else if (kind === 'hit') {
      if (t - this.lastHit < .09) return; this.lastHit = t;
      this.noise(t, .035, .2, 2300);
      this.tone(520, t, .055, .12, 'sine', bus, 280);
    } else if (kind === 'build') {
      this.noise(t, .12, .3, 550);
      this.tone(180, t, .13, .3, 'triangle', bus, 65);
    } else if (kind === 'reload') {
      this.noise(t, .04, .18, 2400); this.noise(t + .24, .055, .18, 1200);
    } else if (kind === 'start') {
      [392,494,587].forEach((n,i) => this.tone(n, t+i*.1, .15, .25, 'triangle', bus));
    } else if (kind === 'win') {
      [523,659,784,1047].forEach((n,i) => this.tone(n, t+i*.14, .45, .3, 'triangle', bus));
    } else if (kind === 'lose') {
      [330,294,220].forEach((n,i) => this.tone(n, t+i*.18, .25, .2, 'sine', bus));
    } else if (kind === 'coin') {
      [880,1175].forEach((n,i) => this.tone(n, t+i*.08, .13, .2, 'sine', bus));
    }
  }
  destroy() {
    clearInterval(this.timer);
    for (const node of this.nodes) { try { node.stop(); } catch {} }
    this.nodes.clear();
    this.context?.close().catch(() => {});
    this.context = null;
  }
}
