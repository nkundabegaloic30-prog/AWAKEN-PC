import { FormReport, FormReportExerciseSummary } from '../types';
import { ExerciseAnalysisResult } from './types';

interface ExerciseAccumulator {
  exerciseId: string;
  exerciseName: string;
  repsDetected: number;
  holdSecondsTracked: number;
  greenFrames: number;
  yellowFrames: number;
  greyFrames: number;
  observations: Set<string>;
}

export class FormReportService {
  private map = new Map<string, ExerciseAccumulator>();

  reset(): void {
    this.map.clear();
  }

  recordFrame(
    exerciseId: string,
    exerciseName: string,
    result: ExerciseAnalysisResult,
    holdSecondsForExercise: number
  ): void {
    let acc = this.map.get(exerciseId);
    if (!acc) {
      acc = {
        exerciseId,
        exerciseName,
        repsDetected: 0,
        holdSecondsTracked: 0,
        greenFrames: 0,
        yellowFrames: 0,
        greyFrames: 0,
        observations: new Set<string>(),
      };
      this.map.set(exerciseId, acc);
    }

    if (result.status === 'GREEN') acc.greenFrames++;
    else if (result.status === 'YELLOW') acc.yellowFrames++;
    else acc.greyFrames++;

    if (result.repCompletedThisFrame) acc.repsDetected++;
    acc.holdSecondsTracked = Math.max(acc.holdSecondsTracked, holdSecondsForExercise);

    if (result.status === 'YELLOW' && result.primaryCue) {
      acc.observations.add(result.primaryCue);
    }
  }

  buildReport(sessionId: string, workoutName: string): FormReport | null {
    if (this.map.size === 0) return null;

    const summaries: FormReportExerciseSummary[] = [];
    let totalReps = 0;

    for (const acc of this.map.values()) {
      totalReps += acc.repsDetected;
      const totalFrames = acc.greenFrames + acc.yellowFrames + acc.greyFrames;
      const greyRatio = totalFrames > 0 ? acc.greyFrames / totalFrames : 1;
      const needsBetterVisibility = greyRatio > 0.45;
      const obsList = Array.from(acc.observations).slice(0, 4);

      const practiceAreas: string[] = [];
      if (needsBetterVisibility) {
        practiceAreas.push('Improve camera framing and lighting so all joints remain visible.');
      }
      if (acc.yellowFrames > acc.greenFrames * 0.5) {
        practiceAreas.push('Focus on slow, controlled alignment during each phase.');
      }
      if (practiceAreas.length === 0) {
        practiceAreas.push('Maintain current tempo and controlled range of motion.');
      }

      summaries.push({
        exerciseId: acc.exerciseId,
        exerciseName: acc.exerciseName,
        repsDetected: acc.repsDetected,
        holdSecondsTracked: acc.holdSecondsTracked,
        greenFrames: acc.greenFrames,
        yellowFrames: acc.yellowFrames,
        greyFrames: acc.greyFrames,
        observations:
          obsList.length > 0 ? obsList : ['Consistent alignment observed across tracked frames.'],
        needsBetterVisibility,
        practiceAreas,
      });
    }

    return {
      id: `fr-${Date.now()}`,
      sessionId,
      workoutName,
      createdAt: new Date().toISOString(),
      exercisesAnalysed: summaries,
      totalRepsDetected: totalReps,
      overallSummary: `Analysed ${summaries.length} exercise(s) locally with ${totalReps} detected repetition(s). Educational movement guidance only.`,
    };
  }
}
