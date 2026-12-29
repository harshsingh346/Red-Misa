import React from 'react';
import {
  ASSET_SWAP_PRESETS,
  AssetSwapSettings,
  BIOME_ORDER,
  BIOME_SPECS,
  HORSE_ORDER,
  HORSE_SPECS,
  nextAssetPreset,
  OUTFIT_ORDER,
  OUTFIT_SPECS,
  WEAPON_FINISH_ORDER,
  WEAPON_FINISH_SPECS,
} from '../game/assetSwap';

interface AssetSwapControlsPanelProps {
  assetSwap: AssetSwapSettings;
  onChange: (patch: Partial<AssetSwapSettings>) => void;
  onClose: () => void;
}

export const AssetSwapControlsPanel: React.FC<AssetSwapControlsPanelProps> = ({
  assetSwap,
  onChange,
  onClose,
}) => {
  const activePreset = ASSET_SWAP_PRESETS.find(
    (p) =>
      p.outfit === assetSwap.outfit &&
      p.horse === assetSwap.horse &&
      p.weaponFinish === assetSwap.weaponFinish &&
      p.biome === assetSwap.biome,
  );

  const btnCls = (selected: boolean) =>
    `py-1.5 px-1 text-[11px] font-mono-num border cursor-pointer transition-colors whitespace-nowrap truncate ${
      selected
        ? 'bg-[#2e2015] border-[#dfb267] text-[#f5ead6]'
        : 'bg-[#140d09] border-[#c89b52]/30 text-[#bfa98c] hover:text-[#f2e8d5]'
    }`;

  return (
    <div
      role="region"
      aria-label="Asset Swap Controls"
      className="fixed top-16 right-6 z-30 w-72 p-4 border border-[#c89b52]/65 text-[#f2e8d5] pointer-events-auto"
      style={{
        backgroundColor: 'rgba(18, 12, 8, 0.92)',
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.65)',
      }}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="font-display text-xs font-bold uppercase tracking-[0.16em] text-[#dfb267]">
          Asset Swap
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close asset swap panel"
          className="text-[11px] font-mono-num uppercase tracking-[0.12em] text-[#ccb799] hover:text-[#f5ead6] cursor-pointer"
        >
          Close [B]
        </button>
      </div>

      {/* Outlaw Outfit / Character Mesh */}
      <div className="mb-3">
        <div className="text-[10px] font-mono-num uppercase tracking-[0.14em] text-[#c7b396] mb-1.5">
          Outlaw Outfit
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {OUTFIT_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onChange({ outfit: id })}
              className={btnCls(assetSwap.outfit === id)}
            >
              {OUTFIT_SPECS[id].label}
            </button>
          ))}
        </div>
      </div>

      {/* Horse Breed / Coat & Saddle */}
      <div className="mb-3">
        <div className="text-[10px] font-mono-num uppercase tracking-[0.14em] text-[#c7b396] mb-1.5">
          Mount Breed
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {HORSE_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onChange({ horse: id })}
              className={btnCls(assetSwap.horse === id)}
            >
              {HORSE_SPECS[id].label}
            </button>
          ))}
        </div>
      </div>

      {/* Weapon Craft / Material & Optic Rail */}
      <div className="mb-3">
        <div className="text-[10px] font-mono-num uppercase tracking-[0.14em] text-[#c7b396] mb-1.5">
          Weapon Craft
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {WEAPON_FINISH_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onChange({ weaponFinish: id })}
              className={btnCls(assetSwap.weaponFinish === id)}
            >
              {WEAPON_FINISH_SPECS[id].label}
            </button>
          ))}
        </div>
      </div>

      {/* Frontier Biome / Town Architecture & Flora */}
      <div className="mb-3.5">
        <div className="text-[10px] font-mono-num uppercase tracking-[0.14em] text-[#c7b396] mb-1.5">
          Frontier Biome
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {BIOME_ORDER.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onChange({ biome: id })}
              className={btnCls(assetSwap.biome === id)}
            >
              {BIOME_SPECS[id].label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => {
            const next = nextAssetPreset(assetSwap);
            onChange({
              outfit: next.outfit,
              horse: next.horse,
              weaponFinish: next.weaponFinish,
              biome: next.biome,
            });
          }}
          className="py-1.5 text-[11px] font-mono-num border border-[#dfb267]/70 bg-[#2c1f14] text-[#f5ead6] hover:bg-[#3c2a1b] cursor-pointer transition-colors"
        >
          {activePreset ? 'Next Preset' : 'Cycle Preset'}
        </button>
        <button
          type="button"
          onClick={() =>
            onChange({
              outfit: 'drifter',
              horse: 'copper',
              weaponFinish: 'blued',
              biome: 'red_mesa',
            })
          }
          className="py-1.5 text-[11px] font-mono-num border border-[#c89b52]/30 bg-[#140d09] text-[#bfa98c] hover:text-[#f2e8d5] cursor-pointer transition-colors"
        >
          Reset Defaults
        </button>
      </div>
    </div>
  );
};
