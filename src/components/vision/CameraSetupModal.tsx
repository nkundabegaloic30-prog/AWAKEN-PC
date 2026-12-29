import React, { useEffect, useState } from 'react';
import { Camera, Eye, Lock, ShieldCheck } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { CameraPermissionManager } from '../../vision/CameraPermissionManager';
import { CameraDeviceInfo, VisionRuleKey } from '../../vision/types';
import { FormFeedbackEngine } from '../../vision/FormFeedbackEngine';
import { useApp } from '../../context/AppContext';

interface CameraSetupModalProps {
  open: boolean;
  exerciseName: string;
  ruleKey: VisionRuleKey | null;
  onConfirm: (selectedDeviceId: string) => void;
  onClose: () => void;
}

export const CameraSetupModal: React.FC<CameraSetupModalProps> = ({
  open,
  exerciseName,
  ruleKey,
  onConfirm,
  onClose,
}) => {
  const { bridge, data } = useApp();
  const [devices, setDevices] = useState<CameraDeviceInfo[]>([]);
  const [selectedId, setSelectedId] = useState(data?.settings.preferredCameraId || '');
  const [error, setError] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);

  const guide = FormFeedbackEngine.getPositionGuide(ruleKey);

  useEffect(() => {
    if (!open) return;
    setError(null);
    void CameraPermissionManager.listCameras().then((list) => {
      setDevices(list);
      if (!selectedId && list.length > 0) setSelectedId(list[0].deviceId);
    });
  }, [open, selectedId]);

  const handleEnable = async () => {
    setRequesting(true);
    setError(null);
    const res = await CameraPermissionManager.requestCameraConsent(
      bridge.setCameraPermissionAllowed
    );
    if (!res.granted) {
      setError(res.error || 'Camera permission denied.');
      setRequesting(false);
      return;
    }
    const list = await CameraPermissionManager.listCameras();
    setDevices(list);
    const chosen = selectedId || list[0]?.deviceId || '';
    setRequesting(false);
    onConfirm(chosen);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="AWAKEN VISION — Camera Setup"
      subtitle={`Real-time local technique coaching for ${exerciseName}`}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        {/* Privacy Guarantee */}
        <div className="rounded-xl border border-[#75D6A0]/30 bg-[#75D6A0]/10 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#75D6A0]">
            <ShieldCheck size={16} />
            <span>Local Processing & Privacy Guarantee</span>
          </div>
          <ul className="mt-2 space-y-1 text-xs text-[var(--text-main)]">
            <li className="flex items-center gap-2">
              <Lock size={12} className="text-[#75D6A0]" />
              Video frames are analysed strictly in memory on your PC—never uploaded or saved.
            </li>
            <li className="flex items-center gap-2">
              <Eye size={12} className="text-[#75D6A0]" />
              Microphone is never activated. You can turn off the camera at any moment.
            </li>
          </ul>
        </div>

        {/* Positioning Guide */}
        <div className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] p-4">
          <div className="text-xs font-semibold text-[var(--accent-primary)]">
            Recommended Camera Position: {guide.recommendedAngle}
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-[var(--text-muted)]">
            <li>{guide.distanceTip}</li>
            <li>{guide.framingTip}</li>
            <li>Use clear lighting and avoid strong backlighting behind you.</li>
          </ul>
        </div>

        {/* Camera Selector */}
        {devices.length > 0 && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[var(--text-muted)]">
              Select Camera
            </label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-main)] px-3 py-2 text-xs text-[var(--text-main)]"
            >
              {devices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-[#E36D6D]/40 bg-[#E36D6D]/10 p-3 text-xs text-[#E36D6D]">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button
            onClick={onClose}
            className="rounded-xl border border-[var(--border-color)] px-4 py-2 text-xs font-medium text-[var(--text-main)] hover:bg-white/5"
          >
            Continue Without Camera
          </button>
          <button
            onClick={() => void handleEnable()}
            disabled={requesting}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-primary)] px-5 py-2 text-xs font-semibold text-[#090B0F] hover:opacity-90 disabled:opacity-50"
          >
            <Camera size={15} />
            <span>{requesting ? 'Requesting Camera...' : 'Enable Camera & Start Vision'}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
};
