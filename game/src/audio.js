// Synthesized sound effects (WebAudio, no audio files): a blip for
// planting, a splash for watering, a pop for harvest, a ding for coins,
// a chime for the new day. Silent until the player first interacts.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  tone(freq, dur, type = 'sine', vol = 0.12, slide = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(dur, vol = 0.1, freq = 1200) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t);
  }

  tick() { this.tone(660, 0.05, 'square', 0.05); }
  plant() { this.tone(420, 0.09, 'sine', 0.12, 180); }
  water() { this.noise(0.28, 0.12, 900); this.tone(300, 0.12, 'sine', 0.05, -80); }
  harvest() { this.tone(520, 0.07, 'triangle', 0.12, 260); this.tone(780, 0.09, 'triangle', 0.1, 0); }
  hoe() { this.noise(0.12, 0.1, 500); this.tone(180, 0.08, 'square', 0.06, -40); }
  shoo() { this.tone(880, 0.06, 'square', 0.07, 220); }
  refill() { this.noise(0.4, 0.1, 1400); }
  coin() { this.tone(988, 0.08, 'sine', 0.1); this.tone(1319, 0.12, 'sine', 0.1); }
  sell() { this.tone(784, 0.1, 'triangle', 0.12); this.tone(1047, 0.14, 'triangle', 0.12); this.tone(1319, 0.2, 'sine', 0.1); }
  sleep() { this.tone(523, 0.25, 'sine', 0.09); this.tone(659, 0.25, 'sine', 0.09); this.tone(784, 0.4, 'sine', 0.09); }
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'triangle', 0.12), i * 130)); }
  error() { this.tone(160, 0.14, 'square', 0.08, -40); }
}
