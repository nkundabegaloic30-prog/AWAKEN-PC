import { VisionRuleKey } from './types';

export interface CameraPositionGuide {
  recommendedAngle: 'Side View' | 'Front or 45° View';
  distanceTip: string;
  framingTip: string;
}

export class FormFeedbackEngine {
  static getPositionGuide(ruleKey: VisionRuleKey | null): CameraPositionGuide {
    switch (ruleKey) {
      case 'pushup':
      case 'plank':
        return {
          recommendedAngle: 'Side View',
          distanceTip: 'Place camera 1.8–2.5 meters away at floor or low-bench height.',
          framingTip: 'Ensure your head, shoulders, hips, and ankles fit cleanly in the frame.',
        };
      case 'squat':
      case 'lunge':
        return {
          recommendedAngle: 'Front or 45° View',
          distanceTip: 'Place camera 2–2.5 meters away at waist height.',
          framingTip: 'Keep your full body from head to feet visible throughout the descent.',
        };
      case 'pullup':
        return {
          recommendedAngle: 'Front or 45° View',
          distanceTip: 'Frame both the pull-up bar and your torso.',
          framingTip: 'Ensure good lighting behind you is avoided so shoulders and elbows stay clear.',
        };
      default:
        return {
          recommendedAngle: 'Side View',
          distanceTip: 'Place camera 2 meters away with clear lighting.',
          framingTip: 'Keep your torso and primary working joints inside the camera frame.',
        };
    }
  }
}
