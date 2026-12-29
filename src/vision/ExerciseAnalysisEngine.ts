import {
  averageVisibility,
  calculateAngle,
  hasRequiredLandmarks,
  LM,
  MovementStateTracker,
  pickDominantSide,
} from './MovementStateTracker';
import { ExerciseAnalysisResult, NormalizedLandmark, VisionRuleKey } from './types';

export class ExerciseAnalysisEngine {
  private tracker = new MovementStateTracker();

  reset(): void {
    this.tracker.reset();
  }

  analyze(
    ruleKey: VisionRuleKey | null,
    landmarks: NormalizedLandmark[] | null,
    nowMs: number
  ): ExerciseAnalysisResult {
    if (!landmarks || landmarks.length < 29) {
      return this.uncertainResult(
        'No full body landmarks detected.',
        'Adjust camera distance and lighting so your body is clearly visible.'
      );
    }

    const side = pickDominantSide(landmarks);
    const s = side === 'left'
      ? {
          shoulder: LM.LEFT_SHOULDER,
          elbow: LM.LEFT_ELBOW,
          wrist: LM.LEFT_WRIST,
          hip: LM.LEFT_HIP,
          knee: LM.LEFT_KNEE,
          ankle: LM.LEFT_ANKLE,
        }
      : {
          shoulder: LM.RIGHT_SHOULDER,
          elbow: LM.RIGHT_ELBOW,
          wrist: LM.RIGHT_WRIST,
          hip: LM.RIGHT_HIP,
          knee: LM.RIGHT_KNEE,
          ankle: LM.RIGHT_ANKLE,
        };

    if (ruleKey === 'pushup') {
      return this.analyzePushup(landmarks, s, nowMs);
    }
    if (ruleKey === 'squat') {
      return this.analyzeSquat(landmarks, s, nowMs);
    }
    if (ruleKey === 'plank') {
      return this.analyzePlank(landmarks, s);
    }
    if (ruleKey === 'pullup') {
      return this.analyzePullup(landmarks, s, nowMs);
    }
    if (ruleKey === 'lunge') {
      return this.analyzeLunge(landmarks, s, nowMs);
    }

    return this.analyzeGeneric(landmarks, s);
  }

  private uncertainResult(alignmentLabel: string, primaryCue: string): ExerciseAnalysisResult {
    return {
      status: 'GREY',
      confidence: 0,
      visibilityOk: false,
      angleOk: false,
      phase: 'uncertain',
      postureLabel: 'Visibility Insufficient',
      alignmentLabel,
      controlLabel: 'Paused',
      primaryCue,
      repCompletedThisFrame: false,
      isStaticHold: false,
      holdActive: false,
      keyAngles: {},
    };
  }

  private analyzePushup(
    landmarks: NormalizedLandmark[],
    s: Record<string, number>,
    nowMs: number
  ): ExerciseAnalysisResult {
    const req = [s.shoulder, s.elbow, s.wrist, s.hip, s.ankle];
    const conf = averageVisibility(landmarks, req);
    if (!hasRequiredLandmarks(landmarks, req, 0.55) || conf < 0.6) {
      return this.uncertainResult(
        'Camera angle needs adjustment for reliable analysis.',
        'Position the camera to your side so shoulders, elbows, hips, and ankles are visible.'
      );
    }

    const elbowAngle = calculateAngle(landmarks[s.shoulder], landmarks[s.elbow], landmarks[s.wrist]);
    const bodyLineAngle = calculateAngle(landmarks[s.shoulder], landmarks[s.hip], landmarks[s.ankle]);
    const { phase, repCompleted } = this.tracker.updateRepState(elbowAngle, 155, 95, nowMs);

    const hipDeviation = Math.abs(180 - bodyLineAngle);
    const bodyLineGood = hipDeviation <= 18;
    const hipsDropping = landmarks[s.hip].y > (landmarks[s.shoulder].y + landmarks[s.ankle].y) / 2 + 0.05;

    let status: 'GREEN' | 'YELLOW' = bodyLineGood ? 'GREEN' : 'YELLOW';
    let cue = repCompleted
      ? 'Your repetition is complete.'
      : bodyLineGood
        ? 'Your movement looks controlled.'
        : hipsDropping
          ? 'Your hips are dropping slightly. Brace your core.'
          : 'Try maintaining a more consistent body line.';

    return {
      status,
      confidence: conf,
      visibilityOk: true,
      angleOk: true,
      phase,
      postureLabel: bodyLineGood ? 'Aligned Body Line' : 'Hip Alignment Drift',
      alignmentLabel: `Body line ${Math.round(bodyLineAngle)}°`,
      controlLabel: phase === 'bottom' ? 'Bottom Position' : 'Controlled',
      primaryCue: cue,
      repCompletedThisFrame: repCompleted,
      isStaticHold: false,
      holdActive: false,
      keyAngles: { elbow: Math.round(elbowAngle), bodyLine: Math.round(bodyLineAngle) },
    };
  }

  private analyzeSquat(
    landmarks: NormalizedLandmark[],
    s: Record<string, number>,
    nowMs: number
  ): ExerciseAnalysisResult {
    const req = [s.shoulder, s.hip, s.knee, s.ankle];
    const conf = averageVisibility(landmarks, req);
    if (!hasRequiredLandmarks(landmarks, req, 0.55) || conf < 0.6) {
      return this.uncertainResult(
        'Camera angle needs adjustment for reliable analysis.',
        'Step back so hips, knees, ankles, and torso are fully in frame.'
      );
    }

    const kneeAngle = calculateAngle(landmarks[s.hip], landmarks[s.knee], landmarks[s.ankle]);
    const torsoAngle = calculateAngle(landmarks[s.shoulder], landmarks[s.hip], landmarks[s.knee]);
    const { phase, repCompleted } = this.tracker.updateRepState(kneeAngle, 160, 105, nowMs);

    const torsoLeaningForward = torsoAngle < 55 && phase !== 'start';
    const status: 'GREEN' | 'YELLOW' = torsoLeaningForward ? 'YELLOW' : 'GREEN';
    const cue = repCompleted
      ? 'Your repetition is complete.'
      : torsoLeaningForward
        ? 'Your torso is leaning forward. Keep chest proud.'
        : 'Your movement is being tracked successfully.';

    return {
      status,
      confidence: conf,
      visibilityOk: true,
      angleOk: true,
      phase,
      postureLabel: torsoLeaningForward ? 'Forward Torso Lean' : 'Balanced Squat',
      alignmentLabel: `Knee ${Math.round(kneeAngle)}°`,
      controlLabel: 'Controlled',
      primaryCue: cue,
      repCompletedThisFrame: repCompleted,
      isStaticHold: false,
      holdActive: false,
      keyAngles: { knee: Math.round(kneeAngle), torso: Math.round(torsoAngle) },
    };
  }

  private analyzePlank(
    landmarks: NormalizedLandmark[],
    s: Record<string, number>
  ): ExerciseAnalysisResult {
    const req = [s.shoulder, s.hip, s.ankle];
    const conf = averageVisibility(landmarks, req);
    if (!hasRequiredLandmarks(landmarks, req, 0.55) || conf < 0.6) {
      return this.uncertainResult(
        'Camera angle needs adjustment for reliable analysis.',
        'Use a side view showing shoulders, hips, and ankles.'
      );
    }

    const bodyLineAngle = calculateAngle(landmarks[s.shoulder], landmarks[s.hip], landmarks[s.ankle]);
    const deviation = Math.abs(180 - bodyLineAngle);
    const aligned = deviation <= 16;
    const hipsDropping = landmarks[s.hip].y > (landmarks[s.shoulder].y + landmarks[s.ankle].y) / 2 + 0.045;

    return {
      status: aligned ? 'GREEN' : 'YELLOW',
      confidence: conf,
      visibilityOk: true,
      angleOk: true,
      phase: 'holding',
      postureLabel: aligned ? 'Steady Plank Line' : 'Hip Alignment Drift',
      alignmentLabel: `Line ${Math.round(bodyLineAngle)}°`,
      controlLabel: aligned ? 'Holding Steady' : 'Adjust Alignment',
      primaryCue: aligned
        ? 'Your posture is being maintained.'
        : hipsDropping
          ? 'Your hips appear to be dropping.'
          : 'Try maintaining a steady position.',
      repCompletedThisFrame: false,
      isStaticHold: true,
      holdActive: true,
      keyAngles: { bodyLine: Math.round(bodyLineAngle) },
    };
  }

  private analyzePullup(
    landmarks: NormalizedLandmark[],
    s: Record<string, number>,
    nowMs: number
  ): ExerciseAnalysisResult {
    const req = [s.shoulder, s.elbow, s.wrist, s.hip];
    const conf = averageVisibility(landmarks, req);
    if (!hasRequiredLandmarks(landmarks, req, 0.55) || conf < 0.6) {
      return this.uncertainResult(
        'Camera angle needs adjustment for reliable analysis.',
        'Ensure your upper body, bar grip, and elbows are clearly framed.'
      );
    }

    const elbowAngle = calculateAngle(landmarks[s.shoulder], landmarks[s.elbow], landmarks[s.wrist]);
    const { phase, repCompleted } = this.tracker.updateRepState(elbowAngle, 150, 80, nowMs, true);

    return {
      status: 'GREEN',
      confidence: conf,
      visibilityOk: true,
      angleOk: true,
      phase,
      postureLabel: 'Upper Body Tracked',
      alignmentLabel: `Elbow ${Math.round(elbowAngle)}°`,
      controlLabel: 'Try maintaining controlled movement',
      primaryCue: repCompleted
        ? 'Your repetition is complete.'
        : 'Your movement is being tracked.',
      repCompletedThisFrame: repCompleted,
      isStaticHold: false,
      holdActive: false,
      keyAngles: { elbow: Math.round(elbowAngle) },
    };
  }

  private analyzeLunge(
    landmarks: NormalizedLandmark[],
    s: Record<string, number>,
    nowMs: number
  ): ExerciseAnalysisResult {
    const req = [s.shoulder, s.hip, s.knee, s.ankle];
    const conf = averageVisibility(landmarks, req);
    if (!hasRequiredLandmarks(landmarks, req, 0.55) || conf < 0.6) {
      return this.uncertainResult(
        'Camera angle needs adjustment for reliable analysis.',
        'Step back so your full stance and torso are visible.'
      );
    }

    const kneeAngle = calculateAngle(landmarks[s.hip], landmarks[s.knee], landmarks[s.ankle]);
    const { phase, repCompleted } = this.tracker.updateRepState(kneeAngle, 160, 105, nowMs);
    const torsoTilt = Math.abs(landmarks[s.shoulder].x - landmarks[s.hip].x);
    const leaning = torsoTilt > 0.14;

    return {
      status: leaning ? 'YELLOW' : 'GREEN',
      confidence: conf,
      visibilityOk: true,
      angleOk: true,
      phase,
      postureLabel: leaning ? 'Torso Leaning' : 'Balanced Stance',
      alignmentLabel: `Front knee ${Math.round(kneeAngle)}°`,
      controlLabel: 'Controlled',
      primaryCue: repCompleted
        ? 'Your repetition is complete.'
        : leaning
          ? 'Keep your torso upright and balanced.'
          : 'Your movement looks controlled.',
      repCompletedThisFrame: repCompleted,
      isStaticHold: false,
      holdActive: false,
      keyAngles: { knee: Math.round(kneeAngle) },
    };
  }

  private analyzeGeneric(
    landmarks: NormalizedLandmark[],
    s: Record<string, number>
  ): ExerciseAnalysisResult {
    const req = [s.shoulder, s.hip];
    const conf = averageVisibility(landmarks, req);
    if (!hasRequiredLandmarks(landmarks, req, 0.55) || conf < 0.6) {
      return this.uncertainResult(
        'Body landmarks partially obscured.',
        'Adjust camera position so your upper and lower body are visible.'
      );
    }

    return {
      status: 'GREEN',
      confidence: conf,
      visibilityOk: true,
      angleOk: true,
      phase: 'holding',
      postureLabel: 'Movement Tracked',
      alignmentLabel: 'Visible in frame',
      controlLabel: 'Controlled',
      primaryCue: 'Move smoothly within a comfortable range of motion.',
      repCompletedThisFrame: false,
      isStaticHold: false,
      holdActive: false,
      keyAngles: {},
    };
  }
}
