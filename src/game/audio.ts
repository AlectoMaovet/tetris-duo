import type { GameEvent, Hand, Settings } from "./types";

export class AudioDirector {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private settings: Settings;
  private ambientTimer: ReturnType<typeof setInterval> | null = null;
  private ambientStep = 0;

  constructor(settings: Settings) {
    this.settings = settings;
  }

  unlock() {
    if (this.settings.muted) return;
    if (!this.context) {
      const AudioContextClass = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      this.context = new AudioContextClass();
      this.master = this.context.createGain();
      this.master.gain.value = this.settings.sfxVolume;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === "suspended") void this.context.resume();
    this.syncAmbient();
  }

  setSettings(settings: Settings) {
    this.settings = settings;
    if (this.master && this.context) this.master.gain.setTargetAtTime(settings.muted ? 0 : settings.sfxVolume, this.context.currentTime, 0.025);
    this.syncAmbient();
  }

  private panFor(hand?: Hand) {
    return hand === "left" ? -0.65 : hand === "right" ? 0.65 : 0;
  }

  private tone(frequency: number, duration: number, volume: number, hand?: Hand, type: OscillatorType = "sine", delay = 0, endFrequency?: number) {
    if (!this.context || !this.master || this.settings.muted) return;
    const now = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    const panner = this.context.createStereoPanner();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + Math.min(0.012, duration / 3));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    panner.pan.value = this.panFor(hand);
    oscillator.connect(gain).connect(panner).connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.03);
  }

  private noise(duration: number, volume: number, hand?: Hand, highpass = 500) {
    if (!this.context || !this.master || this.settings.muted) return;
    const length = Math.floor(this.context.sampleRate * duration);
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * Math.pow(1 - index / length, 2);
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    const panner = this.context.createStereoPanner();
    filter.type = "highpass";
    filter.frequency.value = highpass;
    gain.gain.value = volume;
    panner.pan.value = this.panFor(hand);
    source.buffer = buffer;
    source.connect(filter).connect(gain).connect(panner).connect(this.master);
    source.start();
  }

  play(event: GameEvent) {
    if (!this.context || this.settings.muted) return;
    switch (event.type) {
      case "move": this.tone(145, 0.025, 0.012, event.hand, "square"); break;
      case "softDrop": this.tone(105, 0.018, 0.008, event.hand, "square"); break;
      case "rotate":
        this.tone(330, 0.055, 0.022, event.hand, "triangle");
        this.tone(495, 0.04, 0.012, event.hand, "sine", 0.025);
        break;
      case "hardDrop":
        this.tone(95, 0.12, 0.075, event.hand, "sine", 0, 42);
        this.noise(0.07, 0.045, event.hand, 800);
        break;
      case "clink":
        this.tone(1240, 0.09, 0.025, event.hand, "sine");
        this.tone(1830, 0.13, 0.018, event.hand, "sine", 0.015);
        break;
      case "lock":
        this.tone(740, 0.16, 0.018, event.hand, "sine");
        this.tone(1110, 0.2, 0.012, event.hand, "triangle", 0.025);
        break;
      case "hold": this.tone(260, 0.08, 0.022, event.hand, "triangle", 0, 390); break;
      case "clear":
        [261.6, 329.6, 392, 523.2].slice(0, Math.max(2, (event.lines ?? 1) + 1)).forEach((note, index) => {
          this.tone(note, 0.42, 0.026, undefined, "triangle", index * 0.035);
        });
        break;
      case "sync":
        [660, 880, 1320].forEach((note, index) => this.tone(note, 0.35, 0.018, undefined, "sine", index * 0.055));
        break;
      case "level":
      case "randomSides":
        [330, 440, 554, 660].forEach((note, index) => this.tone(note, 0.18, 0.022, undefined, "triangle", index * 0.065));
        break;
      case "gameOver":
        [330, 247, 185, 110].forEach((note, index) => this.tone(note, 0.36, 0.027, undefined, "sawtooth", index * 0.16));
        break;
      case "victory":
        [392, 523, 659, 784, 1047].forEach((note, index) => this.tone(note, 0.5, 0.03, undefined, "triangle", index * 0.1));
        break;
    }
  }

  private syncAmbient() {
    const shouldPlay = this.settings.bgm && !this.settings.muted && this.context !== null;
    if (!shouldPlay && this.ambientTimer) {
      clearInterval(this.ambientTimer);
      this.ambientTimer = null;
      return;
    }
    if (shouldPlay && !this.ambientTimer) {
      this.ambientTimer = setInterval(() => {
        const notes = [55, 55, 65.4, 49];
        this.tone(notes[this.ambientStep++ % notes.length], 0.7, 0.018, undefined, "sine");
        this.tone(220, 0.09, 0.006, undefined, "triangle", 0.35);
      }, 900);
    }
  }
}
