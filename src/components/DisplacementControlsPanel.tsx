import React from 'react';
import { DisplacementMode, DisplacementSettings } from '../game/types';

interface DisplacementControlsPanelProps {
  displacement: DisplacementSettings;
  onChange: (patch: Partial<DisplacementSettings>) => void;
  onClose: () => void;
}

export const DisplacementControlsPanel: React.FC<DisplacementControlsPanelProps> = ({
  displacement,
  onChange,
  onClose,
}) => {
  const setMode = (mode: DisplacementMode) => onChange({ mode });

  return (
    <div
      role="region"
      aria-label="Displacement Controls"
      className="fixed top-16 right-6 z-30 w-64 p-4 border border-[#c89b52]/65 text-[#f2e8d5] pointer-events-auto"
      style={{
        backgroundColor: 'rgba(18, 12, 8, 0.9)',
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.65)',
      }}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="font-display text-xs font-bold uppercase tracking-[0.16em] text-[#dfb267]">
          Displacement
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close displacement panel"
          className="text-[11px] font-mono-num uppercase tracking-[0.12em] text-[#ccb799] hover:text-[#f5ead6] cursor-pointer"
        >
          Close [X]
        </button>
      </div>

      {/* Height elevation ramp preview when inspecting raw displacement */}
      <div
        className="w-full h-2.5 mb-2 border border-[#c89b52]/35"
        style={{
          background:
            'linear-gradient(90deg, #1a213d 0%, #4b3832 32%, #8e7054 52%, #d4a66a 78%, #faf0d4 100%)',
        }}
      />
      <div className="flex justify-between text-[10px] font-mono-num text-[#c7b396] mb-3.5">
        <span>Carved</span>
        <span>Neutral</span>
        <span>Raised</span>
      </div>

      {/* Mode segmented toggle */}
      <div className="grid grid-cols-2 gap-1.5 mb-3">
        <button
          type="button"
          onClick={() => setMode('lit')}
          className={`py-1.5 text-[11px] font-mono-num border cursor-pointer transition-colors ${
            displacement.mode === 'lit'
              ? 'bg-[#2e2015] border-[#dfb267] text-[#f5ead6]'
              : 'bg-[#140d09] border-[#c89b52]/30 text-[#bfa98c] hover:text-[#f2e8d5]'
          }`}
        >
          Lit Surface
        </button>
        <button
          type="button"
          onClick={() => setMode('height')}
          className={`py-1.5 text-[11px] font-mono-num border cursor-pointer transition-colors ${
            displacement.mode === 'height'
              ? 'bg-[#2e2015] border-[#dfb267] text-[#f5ead6]'
              : 'bg-[#140d09] border-[#c89b52]/30 text-[#bfa98c] hover:text-[#f2e8d5]'
          }`}
        >
          Height Map
        </button>
      </div>

      {/* Global Displacement Scale slider */}
      <label className="block mb-2.5">
        <div className="flex justify-between text-[11px] font-mono-num text-[#d9c7ab] mb-1">
          <span>Relief Scale</span>
          <span>{displacement.strength.toFixed(2)}×</span>
        </div>
        <input
          type="range"
          min={0}
          max={2.5}
          step={0.05}
          value={displacement.strength}
          onChange={(e) => onChange({ strength: Number(e.target.value) })}
          className="w-full accent-[#dfb267] cursor-pointer"
        />
      </label>

      {/* Wind-blown Sand Ripple slider */}
      <label className="block mb-3.5">
        <div className="flex justify-between text-[11px] font-mono-num text-[#d9c7ab] mb-1">
          <span>Sand Ripples</span>
          <span>{displacement.ripples.toFixed(2)}×</span>
        </div>
        <input
          type="range"
          min={0}
          max={2.0}
          step={0.05}
          value={displacement.ripples}
          onChange={(e) => onChange({ ripples: Number(e.target.value) })}
          className="w-full accent-[#dfb267] cursor-pointer"
        />
      </label>

      <button
        type="button"
        onClick={() => onChange({ strength: 1.0, ripples: 1.0, mode: 'lit' })}
        className="w-full py-1.5 text-[11px] font-mono-num border border-[#c89b52]/30 bg-[#140d09] text-[#bfa98c] hover:text-[#f2e8d5] cursor-pointer transition-colors"
      >
        Reset Defaults
      </button>
    </div>
  );
};
