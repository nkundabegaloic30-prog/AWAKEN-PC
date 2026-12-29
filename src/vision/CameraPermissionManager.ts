import { CameraDeviceInfo } from './types';

export class CameraPermissionManager {
  static async requestCameraConsent(
    setElectronPermission?: (allowed: boolean) => Promise<boolean>
  ): Promise<{ granted: boolean; error?: string }> {
    try {
      if (setElectronPermission) {
        await setElectronPermission(true);
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return {
          granted: false,
          error: 'Camera API is unavailable on this system.',
        };
      }
      // Video-only probe; microphone is never requested
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      stream.getTracks().forEach((t) => t.stop());
      return { granted: true };
    } catch (err) {
      if (setElectronPermission) {
        await setElectronPermission(false).catch(() => {});
      }
      const msg =
        err instanceof Error
          ? err.name === 'NotAllowedError'
            ? 'Camera permission was denied. You can continue training without camera assistance.'
            : err.name === 'NotFoundError'
              ? 'No webcam was detected. Connect a camera or continue without camera assistance.'
              : err.message
          : 'Unable to access webcam.';
      return { granted: false, error: msg };
    }
  }

  static async revokeConsent(
    setElectronPermission?: (allowed: boolean) => Promise<boolean>
  ): Promise<void> {
    if (setElectronPermission) {
      await setElectronPermission(false).catch(() => {});
    }
  }

  static async listCameras(): Promise<CameraDeviceInfo[]> {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === 'videoinput')
      .map((d, idx) => ({
        deviceId: d.deviceId,
        label: d.label || `Camera ${idx + 1}`,
      }));
  }
}
