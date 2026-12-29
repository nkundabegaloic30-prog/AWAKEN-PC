import { MovementPhase, NormalizedLandmark } from './types';

// MediaPipe Pose Landmark indices
export const LM = {
  NOSE: 0,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
} as const;

export function calculateAngle(
  a: NormalizedLandmark,
  b: NormalizedLandmark,
  c: NormalizedLandmark
): number {
  const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
  let deg = Math.abs((radians * 180) / Math.PI);
  if (deg > 180) deg = 360 - deg;
  return deg;
}

export function averageVisibility(landmarks: NormalizedLandmark[], indices: number[]): number {
  if (indices.length === 0) return 0;
  let sum = 0;
  for (const idx of indices) {
    const lm = landmarks[idx];
    if (!lm) return 0;
    sum += lm.visibility ?? 0.7;
  }
  return sum / indices.length;
}

export function hasRequiredLandmarks(
  landmarks: NormalizedLandmark[],
  indices: number[],
  minVisibility = 0.55
): boolean {
  return indices.every((idx) => {
    const lm = landmarks[idx];
    if (!lm) return false;
    const vis = lm.visibility ?? 0.7;
    return vis >= minVisibility && lm.x >= 0.02 && lm.x <= 0.98 && lm.y >= 0.02 && lm.y <= 0.98;
  });
}

export function pickDominantSide(landmarks: NormalizedLandmark[]): 'left' | 'right' {
  const leftVis = averageVisibility(landmarks, [
    LM.LEFT_SHOULDER,
    LM.LEFT_ELBOW,
    LM.LEFT_HIP,
    LM.LEFT_KNEE,
  ]);
  const rightVis = averageVisibility(landmarks, [
    LM.RIGHT_SHOULDER,
    LM.RIGHT_ELBOW,
    LM.RIGHT_HIP,
    LM.RIGHT_KNEE,
  ]);
  return leftVis >= rightVis ? 'left' : 'right';
}

export class MovementStateTracker {
  private currentPhase: MovementPhase = 'uncertain';
  private reachedBottom = false;
  private lastTransitionMs = 0;

  reset(): void {
    this.currentPhase = 'uncertain';
    this.reachedBottom = false;
    this.lastTransitionMs = 0;
  }

  /**
   * Tracks repetition state using primary joint angle with hysteresis.
   * Returns true ONLY when a complete cycle (start -> bottom -> start) occurs
   * with sufficient minimum dwell time to prevent jitter-based false counts.
   */
  updateRepState(
    angle: number,
    upThreshold: number,
    downThreshold: number,
    nowMs: number,
    inverted = false
  ): { phase: MovementPhase; repCompleted: boolean } {
    let repCompleted = false;
    const minCycleMs = 450;

    if (!inverted) {
      // Standard: starts high (e.g. 160 deg), goes low (e.g. 95 deg), returns high
      if (angle <= downThreshold) {
        if (this.currentPhase !== 'bottom') {
          this.currentPhase = 'bottom';
          this.reachedBottom = true;
        }
      } else if (angle >= upThreshold) {
        if (this.reachedBottom && nowMs - this.lastTransitionMs >= minCycleMs) {
          repCompleted = true;
          this.reachedBottom = false;
          this.lastTransitionMs = nowMs;
        }
        this.currentPhase = 'start';
      } else {
        this.currentPhase = this.reachedBottom ? 'ascending' : 'descending';
      }
    } else {
      // Inverted (e.g. pull-up): starts extended (~160), flexes to bottom/top (~70), returns (~155)
      if (angle <= downThreshold) {
        if (this.currentPhase !== 'bottom') {
          this.currentPhase = 'bottom';
          this.reachedBottom = true;
        }
      } else if (angle >= upThreshold) {
        if (this.reachedBottom && nowMs - this.lastTransitionMs >= minCycleMs) {
          repCompleted = true;
          this.reachedBottom = false;
          this.lastTransitionMs = nowMs;
        }
        this.currentPhase = 'start';
      } else {
        this.currentPhase = this.reachedBottom ? 'descending' : 'ascending';
      }
    }

    return { phase: this.currentPhase, repCompleted };
  }
}
