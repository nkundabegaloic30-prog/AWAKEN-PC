import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { NormalizedLandmark } from './types';

export class PoseDetectionService {
  private landmarker: PoseLandmarker | null = null;
  private delegateUsed: 'GPU' | 'CPU' = 'GPU';
  private initializing: Promise<void> | null = null;

  async init(): Promise<{ ok: boolean; delegate: 'GPU' | 'CPU'; error?: string }> {
    if (this.landmarker) {
      return { ok: true, delegate: this.delegateUsed };
    }
    if (this.initializing) {
      await this.initializing;
      return { ok: Boolean(this.landmarker), delegate: this.delegateUsed };
    }

    this.initializing = (async () => {
      const wasmBase = './mediapipe/wasm';
      const modelPath = './mediapipe/pose_landmarker_lite.task';
      const vision = await FilesetResolver.forVisionTasks(wasmBase);

      try {
        this.landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: modelPath,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
        this.delegateUsed = 'GPU';
      } catch {
        // Graceful fallback to CPU for integrated GPUs / restricted drivers
        this.landmarker = await PoseLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: modelPath,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minPosePresenceConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
        this.delegateUsed = 'CPU';
      }
    })();

    try {
      await this.initializing;
      return { ok: true, delegate: this.delegateUsed };
    } catch (err) {
      this.initializing = null;
      return {
        ok: false,
        delegate: 'CPU',
        error: err instanceof Error ? err.message : 'Failed to initialize local pose model.',
      };
    }
  }

  detectFrame(video: HTMLVideoElement, timestampMs: number): NormalizedLandmark[] | null {
    if (!this.landmarker || video.readyState < 2 || video.videoWidth === 0) {
      return null;
    }
    try {
      const res = this.landmarker.detectForVideo(video, timestampMs);
      if (!res.landmarks || res.landmarks.length === 0) return null;
      return res.landmarks[0] as NormalizedLandmark[];
    } catch {
      return null;
    }
  }

  dispose(): void {
    if (this.landmarker) {
      this.landmarker.close();
      this.landmarker = null;
      this.initializing = null;
    }
  }
}
