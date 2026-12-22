export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (!this.muted) {
      this.playTone(520, 'sine', 0.08, 0.08, 680);
    }
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    endFreq?: number,
    delay = 0,
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playShoot(): void {
    this.playTone(620, 'triangle', 0.09, 0.07, 240);
  }

  public playDash(): void {
    this.playTone(280, 'sawtooth', 0.14, 0.06, 760);
    this.playTone(180, 'sine', 0.12, 0.05, 90, 0.03);
  }

  public playEnemyHit(): void {
    this.playTone(190, 'square', 0.06, 0.05, 95);
  }

  public playEnemyKill(): void {
    this.playTone(320, 'triangle', 0.12, 0.08, 640);
    this.playTone(540, 'sine', 0.16, 0.06, 880, 0.04);
  }

  public playReflect(): void {
    this.playTone(980, 'sawtooth', 0.16, 0.08, 320);
    this.playTone(1240, 'sine', 0.12, 0.05, 620, 0.02);
  }

  public playPlayerHit(): void {
    this.playTone(150, 'sawtooth', 0.22, 0.12, 55);
    this.playTone(110, 'square', 0.18, 0.08, 48, 0.03);
  }

  public playPickup(): void {
    this.playTone(680, 'sine', 0.09, 0.07, 980);
    this.playTone(1040, 'triangle', 0.11, 0.06, 1320, 0.05);
  }

  public playBaitTrap(): void {
    this.playTone(220, 'sawtooth', 0.28, 0.1, 70);
    this.playTone(440, 'square', 0.18, 0.06, 160, 0.06);
  }

  public playPortal(): void {
    this.playTone(380, 'sine', 0.18, 0.07, 760);
    this.playTone(560, 'triangle', 0.22, 0.06, 1120, 0.07);
  }

  public playAdaptation(): void {
    // Distinctive synth glitch chord when AI adapts the room
    this.playTone(165, 'sawtooth', 0.36, 0.07, 150);
    this.playTone(247, 'triangle', 0.34, 0.06, 260, 0.05);
    this.playTone(330, 'sine', 0.38, 0.06, 440, 0.11);
    this.playTone(660, 'triangle', 0.2, 0.05, 495, 0.18);
  }

  public playBossPhase(): void {
    this.playTone(120, 'sawtooth', 0.55, 0.11, 60);
    this.playTone(240, 'square', 0.4, 0.07, 480, 0.12);
    this.playTone(480, 'triangle', 0.35, 0.07, 220, 0.24);
  }

  public playVictory(): void {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => {
      this.playTone(n, 'triangle', 0.35, 0.08, n * 1.01, i * 0.11);
    });
  }

  public playGameOver(): void {
    const notes = [330, 261.63, 220, 146.83];
    notes.forEach((n, i) => {
      this.playTone(n, 'sawtooth', 0.32, 0.06, n * 0.92, i * 0.14);
    });
  }
}
