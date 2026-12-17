/**
 * Renderer-independent frame budget controller. Feed raw RAF intervals in ms.
 * Adjust render resolution only; never modify simulation time or player settings.
 */
export class FrameBudget {
  private tier = 0;
  private slowMs = 0;
  private fastMs = 0;
  private static readonly scales = [1, 0.85, 0.7] as const;

  get scale(): number {
    return FrameBudget.scales[this.tier] ?? 1;
  }

  /** Discard timing history after a pause, hidden tab, or explicit quality change. */
  reset(restoreQuality = false): void {
    this.slowMs = 0;
    this.fastMs = 0;
    if (restoreQuality) this.tier = 0;
  }

  sample(intervalMs: number): number {
    if (!Number.isFinite(intervalMs) || intervalMs <= 0 || intervalMs > 250) {
      this.reset();
      return this.scale;
    }
    // Hysteresis: sustained overload reduces quality; recovery must be longer.
    this.slowMs = intervalMs >= 23 ? this.slowMs + intervalMs : 0;
    this.fastMs = intervalMs <= 17.5 ? this.fastMs + intervalMs : 0;
    if (this.slowMs >= 900 && this.tier < FrameBudget.scales.length - 1) {
      this.tier += 1;
      this.reset();
    } else if (this.fastMs >= 3500 && this.tier > 0) {
      this.tier -= 1;
      this.reset();
    }
    return this.scale;
  }
}
