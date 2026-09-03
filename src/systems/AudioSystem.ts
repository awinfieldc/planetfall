export type EngineMode = 'ship' | 'rover' | null;

export class AudioSystem {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private engine: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineMode: EngineMode = null;
  private volume = 0.7;
  private muted = false;
  private unlocked = false;

  private readonly unlockOnInteraction = () => {
    void this.unlock();
  };

  constructor() {
    window.addEventListener('pointerdown', this.unlockOnInteraction, { passive: true });
    window.addEventListener('keydown', this.unlockOnInteraction, { passive: true });
  }

  async unlock(): Promise<void> {
    if (this.unlocked && this.context) {
      if (this.context.state === 'suspended') await this.context.resume();
      return;
    }
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) return;
    this.context = new Context();
    this.master = this.context.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;
    this.master.connect(this.context.destination);
    await this.context.resume();
    this.unlocked = true;
  }

  setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.master) this.master.gain.value = this.muted ? 0 : this.volume;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : this.volume;
  }

  toggleMuted(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  startEngine(mode: Exclude<EngineMode, null>): void {
    if (!this.context || !this.master || this.context.state !== 'running' || this.engineMode === mode) return;
    this.stopEngine();
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = mode === 'ship' ? 'sawtooth' : 'triangle';
    oscillator.frequency.value = mode === 'ship' ? 74 : 112;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(mode === 'ship' ? 0.028 : 0.036, now + 0.25);
    oscillator.connect(gain).connect(this.master);
    oscillator.start(now);
    this.engine = oscillator;
    this.engineGain = gain;
    this.engineMode = mode;
  }

  updateEngine(speed: number): void {
    if (!this.context || !this.engine || !this.engineGain || !this.engineMode) return;
    const normalized = Math.max(0, Math.min(1, speed));
    const now = this.context.currentTime;
    this.engine.frequency.setTargetAtTime((this.engineMode === 'ship' ? 68 : 98) + normalized * (this.engineMode === 'ship' ? 86 : 92), now, 0.08);
    this.engineGain.gain.setTargetAtTime(0.012 + normalized * 0.033, now, 0.08);
  }

  stopEngine(): void {
    if (!this.context || !this.engine || !this.engineGain) {
      this.engine = null;
      this.engineGain = null;
      this.engineMode = null;
      return;
    }
    const now = this.context.currentTime;
    this.engineGain.gain.cancelScheduledValues(now);
    this.engineGain.gain.setTargetAtTime(0.0001, now, 0.08);
    try {
      this.engine.stop(now + 0.24);
    } catch {
      // An already-stopped oscillator is harmless during restart cleanup.
    }
    this.engine = null;
    this.engineGain = null;
    this.engineMode = null;
  }

  click(): void {
    this.tone(240, 360, 0.06, 0.035, 'square');
  }

  landing(): void {
    this.tone(100, 48, 0.24, 0.11, 'sine');
    this.tone(460, 620, 0.16, 0.045, 'triangle', 0.05);
  }

  pickup(index: number): void {
    this.tone(360 + index * 18, 720 + index * 32, 0.16, 0.07, 'triangle');
    this.tone(720 + index * 32, 960 + index * 42, 0.21, 0.045, 'sine', 0.08);
  }

  scan(): void {
    this.tone(160, 520, 0.28, 0.06, 'sine');
    this.tone(880, 460, 0.24, 0.035, 'triangle', 0.04);
  }

  stormWarning(level: number): void {
    this.tone(118 - level * 18, 82, 0.34, 0.055, 'sawtooth');
    this.tone(236 - level * 22, 154, 0.42, 0.04, 'square', 0.08);
  }

  damage(): void {
    this.tone(96, 54, 0.22, 0.09, 'sawtooth');
  }

  objective(): void {
    this.tone(520, 820, 0.14, 0.05, 'triangle');
  }

  launch(): void {
    this.tone(72, 148, 1.0, 0.12, 'sawtooth');
    this.tone(148, 380, 0.7, 0.07, 'sine', 0.2);
  }

  victory(): void {
    this.tone(440, 660, 0.2, 0.07, 'triangle');
    this.tone(660, 990, 0.32, 0.06, 'triangle', 0.12);
    this.tone(990, 1320, 0.5, 0.045, 'sine', 0.25);
  }

  dispose(): void {
    window.removeEventListener('pointerdown', this.unlockOnInteraction);
    window.removeEventListener('keydown', this.unlockOnInteraction);
    this.stopEngine();
    void this.context?.close();
    this.master?.disconnect();
    this.context = null;
    this.master = null;
    this.unlocked = false;
  }

  private tone(startFrequency: number, endFrequency: number, duration: number, gainValue: number, type: OscillatorType, delay = 0): void {
    if (!this.context || !this.master || this.context.state !== 'running') return;
    const now = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(startFrequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain).connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.04);
  }
}
