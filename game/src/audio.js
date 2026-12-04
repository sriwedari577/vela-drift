// Synthesised sound. One job: WebAudio bleeps and chimes, no audio files, with mute.
export function createAudio() {
  const audio = {
    ctx: null, muted: false,
    ensure() {
      if (!this.ctx) {
        try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (err) { this.ctx = null; }
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    },
    tone(freq, dur, type, gain, when) {
      if (this.muted) return;
      this.ensure();
      if (!this.ctx) return;
      const t0 = this.ctx.currentTime + (when || 0);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain || 0.08, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    },
    scanBlip() { this.tone(880, 0.12, 'sine', 0.06); this.tone(1320, 0.16, 'sine', 0.05, 0.08); },
    discoveryChime() {
      this.tone(523, 0.18, 'triangle', 0.09);
      this.tone(659, 0.18, 'triangle', 0.09, 0.12);
      this.tone(784, 0.3, 'triangle', 0.09, 0.24);
    },
    jumpWhoosh() { this.tone(180, 0.5, 'sawtooth', 0.05); this.tone(720, 0.4, 'sine', 0.05, 0.15); },
    thud() { this.tone(90, 0.2, 'square', 0.08); },
    dockClunk() { this.tone(220, 0.15, 'triangle', 0.08); this.tone(330, 0.2, 'triangle', 0.07, 0.1); },
    errorBuzz() { this.tone(140, 0.2, 'square', 0.06); },
    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    },
  };
  return audio;
}
