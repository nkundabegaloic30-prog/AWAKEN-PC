export class RepetitionCounter {
  private count = 0;
  private holdSeconds = 0;
  private lastHoldTickMs: number | null = null;

  reset(): void {
    this.count = 0;
    this.holdSeconds = 0;
    this.lastHoldTickMs = null;
  }

  incrementRep(): number {
    this.count += 1;
    return this.count;
  }

  adjustManual(delta: number): number {
    this.count = Math.max(0, this.count + delta);
    return this.count;
  }

  updateHold(holdActive: boolean, nowMs: number): number {
    if (holdActive) {
      if (this.lastHoldTickMs !== null) {
        const dt = Math.min(0.5, Math.max(0, (nowMs - this.lastHoldTickMs) / 1000));
        this.holdSeconds += dt;
      }
      this.lastHoldTickMs = nowMs;
    } else {
      this.lastHoldTickMs = null;
    }
    return Math.floor(this.holdSeconds);
  }

  getCount(): number {
    return this.count;
  }

  getHoldSeconds(): number {
    return Math.floor(this.holdSeconds);
  }
}
