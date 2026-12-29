import React from 'react';
import { DepthPalette, DepthSettings } from '../game/types';

interface DepthControlsPanelProps {
  depthMap: DepthSettings;
  onChange: (patch: Partial<DepthSettings>) => void;
  onClose: () => void;
}

export const DepthControlsPanel: React.FC<DepthControlsPanelProps> = ({
  depthMap,
  onChange,
  onClose,
}) => {
  const setPalette = (palette: DepthPalette) => onChange({ palette });

  return (
    <div
      role="region"
      aria-label="Depth Map Controls"
      className="fixed top-16 right-6 z-30 w-64 p-4 border border-[#c89b52]/65 text-[#f2e8d5] pointer-events-auto"
      style={{
        backgroundColor: 'rgba(18, 12, 8, 0.9)',
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.65)',
      }}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="font-display text-xs font-bold uppercase tracking-[0.16em] text-[#dfb267]">
          Depth Map
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close depth map view"
          className="text-[11px] font-mono-num uppercase tracking-[0.12em] text-[#ccb799] hover:text-[#f5ead6] cursor-pointer"
        >
          Exit [V]
        </button>
      </div>

      {/* Color ramp gradient preview */}
      <div
        className="w-full h-2.5 mb-2 border border-[#c89b52]/35"
        style={{
          background:
            depthMap.palette === 'thermal'
              ? depthMap.invert
                ? 'linear-gradient(90deg, #080514 0%, #2e144d 28%, #a82957 55%, #f29429 80%, #faf5d9 100%)'
                : 'linear-gradient(90deg, #faf5d9 0%, #f29429 28%, #a82957 55%, #2e144d 80%, #080514 100%)'
              : depthMap.invert
              ? 'linear-gradient(90deg, #050505 0%, #f5f5f5 100%)'
              : 'linear-gradient(90deg, #f5f5f5 0%, #050505 100%)',
        }}
      />
      <div className="flex justify-between text-[10px] font-mono-num text-[#c7b396] mb-3.5">
        <span>{depthMap.near}m</span>
        <span>{depthMap.far}m</span>
      </div>

      {/* Palette segmented toggle */}
      <div className="grid grid-cols-2 gap-1.5 mb-3">
        <button
          type="button"
          onClick={() => setPalette('grayscale')}
          className={`py-1.5 text-[11px] font-mono-num border cursor-pointer transition-colors ${
            depthMap.palette === 'grayscale'
              ? 'bg-[#2e2015] border-[#dfb267] text-[#f5ead6]'
              : 'bg-[#140d09] border-[#c89b52]/30 text-[#bfa98c] hover:text-[#f2e8d5]'
          }`}
        >
          Grayscale
        </button>
        <button
          type="button"
          onClick={() => setPalette('thermal')}
          className={`py-1.5 text-[11px] font-mono-num border cursor-pointer transition-colors ${
            depthMap.palette === 'thermal'
              ? 'bg-[#2e2015] border-[#dfb267] text-[#f5ead6]'
              : 'bg-[#140d09] border-[#c89b52]/30 text-[#bfa98c] hover:text-[#f2e8d5]'
          }`}
        >
          Thermal
        </button>
      </div>

      {/* Near plane slider */}
      <label className="block mb-2.5">
        <div className="flex justify-between text-[11px] font-mono-num text-[#d9c7ab] mb-1">
          <span>Near Clip</span>
          <span>{depthMap.near}m</span>
        </div>
        <input
          type="range"
          min={1}
          max={40}
          step={1}
          value={depthMap.near}
          onChange={(e) => {
            const val = Number(e.target.value);
            onChange({ near: Math.min(val, depthMap.far - 5) });
          }}
          className="w-full accent-[#dfb267] cursor-pointer"
        />
      </label>

      {/* Far plane slider */}
      <label className="block mb-3">
        <div className="flex justify-between text-[11px] font-mono-num text-[#d9c7ab] mb-1">
          <span>Far Clip</span>
          <span>{depthMap.far}m</span>
        </div>
        <input
          type="range"
          min={20}
          max={220}
          step={5}
          value={depthMap.far}
          onChange={(e) => {
            const val = Number(e.target.value);
            onChange({ far: Math.max(val, depthMap.near + 5) });
          }}
          className="w-full accent-[#dfb267] cursor-pointer"
        />
      </label>

      {/* Invert & Reset */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onChange({ invert: !depthMap.invert })}
          className={`flex-1 py-1.5 text-[11px] font-mono-num border cursor-pointer transition-colors ${
            depthMap.invert
              ? 'bg-[#2e2015] border-[#dfb267] text-[#f5ead6]'
              : 'bg-[#140d09] border-[#c89b52]/30 text-[#bfa98c] hover:text-[#f2e8d5]'
          }`}
        >
          Invert {depthMap.invert ? 'On' : 'Off'}
        </button>
        <button
          type="button"
          onClick={() =>
            onChange({ near: 2, far: 120, invert: false, palette: 'grayscale' })
          }
          className="px-3 py-1.5 text-[11px] font-mono-num border border-[#c89b52]/30 bg-[#140d09] text-[#bfa98c] hover:text-[#f2e8d5] cursor-pointer transition-colors"
        >
          Reset
        </button>
      </div>
    </div>
  );
};
