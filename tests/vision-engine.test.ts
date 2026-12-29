import { describe, expect, it } from 'vitest';
import { ExerciseAnalysisEngine } from '../src/vision/ExerciseAnalysisEngine';
import { NormalizedLandmark } from '../src/vision/types';

function makeBlankLandmarks(): NormalizedLandmark[] {
  return Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, z: 0, visibility: 0.9 }));
}

describe('AWAKEN VISION ExerciseAnalysisEngine', () => {
  it('returns GREY when landmarks are missing or low visibility', () => {
    const engine = new ExerciseAnalysisEngine();
    const res = engine.analyze('pushup', null, 1000);
    expect(res.status).toBe('GREY');
    expect(res.visibilityOk).toBe(false);
  });

  it('evaluates aligned plank as GREEN and dropping hips as YELLOW', () => {
    const engine = new ExerciseAnalysisEngine();
    const aligned = makeBlankLandmarks();
    // Straight horizontal line: shoulder(0.2, 0.5), hip(0.5, 0.5), ankle(0.8, 0.5)
    aligned[11] = { x: 0.2, y: 0.5, z: 0, visibility: 0.95 };
    aligned[23] = { x: 0.5, y: 0.5, z: 0, visibility: 0.95 };
    aligned[27] = { x: 0.8, y: 0.5, z: 0, visibility: 0.95 };

    const resGreen = engine.analyze('plank', aligned, 1000);
    expect(resGreen.status).toBe('GREEN');
    expect(resGreen.isStaticHold).toBe(true);

    const sagging = makeBlankLandmarks();
    sagging[11] = { x: 0.2, y: 0.45, z: 0, visibility: 0.95 };
    sagging[23] = { x: 0.5, y: 0.65, z: 0, visibility: 0.95 };
    sagging[27] = { x: 0.8, y: 0.45, z: 0, visibility: 0.95 };

    const resYellow = engine.analyze('plank', sagging, 1200);
    expect(resYellow.status).toBe('YELLOW');
  });

  it('detects a full push-up repetition cycle without false positives', () => {
    const engine = new ExerciseAnalysisEngine();

    const up = makeBlankLandmarks();
    up[11] = { x: 0.3, y: 0.4, z: 0, visibility: 0.95 }; // shoulder
    up[13] = { x: 0.3, y: 0.6, z: 0, visibility: 0.95 }; // elbow
    up[15] = { x: 0.3, y: 0.8, z: 0, visibility: 0.95 }; // wrist (~180 deg)
    up[23] = { x: 0.55, y: 0.45, z: 0, visibility: 0.95 };
    up[27] = { x: 0.8, y: 0.5, z: 0, visibility: 0.95 };

    const down = makeBlankLandmarks();
    down[11] = { x: 0.3, y: 0.68, z: 0, visibility: 0.95 }; // shoulder lowered
    down[13] = { x: 0.22, y: 0.72, z: 0, visibility: 0.95 }; // elbow bent (< 95 deg)
    down[15] = { x: 0.3, y: 0.8, z: 0, visibility: 0.95 };
    down[23] = { x: 0.55, y: 0.68, z: 0, visibility: 0.95 };
    down[27] = { x: 0.8, y: 0.7, z: 0, visibility: 0.95 };

    expect(engine.analyze('pushup', up, 1000).repCompletedThisFrame).toBe(false);
    expect(engine.analyze('pushup', down, 1400).repCompletedThisFrame).toBe(false);
    expect(engine.analyze('pushup', up, 1900).repCompletedThisFrame).toBe(true);
  });
});
