// All sounds are synthesised with the Web Audio API: no audio files to load or break.

let ctx: AudioContext | null = null;

export function getAudio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const w = window as unknown as {
        AudioContext?: typeof AudioContext;
        webkitAudioContext?: typeof AudioContext;
      };
      const Ctor = w.AudioContext ?? w.webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function strike(ac: AudioContext, freq: number, at: number, volume: number, length: number) {
  for (const [mult, level] of [
    [1, 1],
    [2.01, 0.35],
    [3.02, 0.12],
  ] as const) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    osc.frequency.value = freq * mult;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume * level, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(ac.destination);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }
}

/** Soft three-note bell used for schedule changes and timers. */
export function playBell(rounds = 1): void {
  const ac = getAudio();
  if (!ac) return;
  const notes = [659.25, 830.61, 987.77];
  for (let r = 0; r < rounds; r++) {
    notes.forEach((freq, i) => strike(ac, freq, ac.currentTime + r * 1.5 + i * 0.28, 0.16, 1.8));
  }
}

/** Tiny pluck when a schedule item is ticked. */
export function playTick(): void {
  const ac = getAudio();
  if (!ac) return;
  strike(ac, 1046.5, ac.currentTime, 0.08, 0.5);
}

export function notify(title: string, body: string): void {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  try {
    new Notification(title, { body });
  } catch {
    // Some mobile browsers only allow notifications from a service worker.
  }
}

export type AmbientMode = "hujan" | "akustik";

const PLUCK_NOTES = [196, 246.94, 293.66, 329.63, 392, 493.88, 392, 329.63] as const;

export class AmbientPlayer {
  private master: GainNode | null = null;
  private nodes: AudioScheduledSourceNode[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;

  start(mode: AmbientMode, volume: number): boolean {
    this.stop();
    const ac = getAudio();
    if (!ac) return false;
    const master = ac.createGain();
    master.gain.value = 0.0001;
    master.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), ac.currentTime + 1.2);
    master.connect(ac.destination);
    this.master = master;
    if (mode === "hujan") this.startRain(ac, master);
    else this.startAcoustic(ac, master);
    return true;
  }

  setVolume(volume: number): void {
    const ac = getAudio();
    if (!ac || !this.master) return;
    this.master.gain.setTargetAtTime(Math.max(0.0001, volume), ac.currentTime, 0.1);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    for (const n of this.nodes) {
      try {
        n.stop();
      } catch {
        // already stopped
      }
    }
    this.nodes = [];
    this.master?.disconnect();
    this.master = null;
  }

  private startRain(ac: AudioContext, out: GainNode) {
    const buffer = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      // Brown-ish noise: smoother and warmer than white noise.
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = last * 3.5;
    }
    const src = ac.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const lp = ac.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1400;
    const lfo = ac.createOscillator();
    const lfoGain = ac.createGain();
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 500;
    lfo.connect(lfoGain).connect(lp.frequency);
    src.connect(lp).connect(out);
    src.start();
    lfo.start();
    this.nodes.push(src, lfo);
  }

  private startAcoustic(ac: AudioContext, out: GainNode) {
    const pluck = () => {
      const base = PLUCK_NOTES[this.step % PLUCK_NOTES.length] ?? 196;
      const freq = Math.random() < 0.2 ? base * 2 : base;
      const at = ac.currentTime + 0.02;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      const lp = ac.createBiquadFilter();
      osc.type = "triangle";
      osc.frequency.value = freq;
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(2400, at);
      lp.frequency.exponentialRampToValueAtTime(500, at + 1.2);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.5, at + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 2);
      osc.connect(lp).connect(gain).connect(out);
      osc.start(at);
      osc.stop(at + 2.1);
      this.step++;
    };
    pluck();
    this.timer = setInterval(pluck, 620);
  }
}
