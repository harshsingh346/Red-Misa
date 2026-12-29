import React from 'react';
import { BestRecord } from '../game/types';

interface TitleScreenProps {
  onStart: () => void;
  bestRecord: BestRecord;
  depthMapEnabled: boolean;
  onToggleDepthMap: () => void;
  displacementOpen: boolean;
  onToggleDisplacement: () => void;
  assetSwapOpen: boolean;
  onToggleAssetSwap: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStart,
  bestRecord,
  depthMapEnabled,
  onToggleDepthMap,
  displacementOpen,
  onToggleDisplacement,
  assetSwapOpen,
  onToggleAssetSwap,
}) => {
  return (
    <div
      className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-8 md:p-14"
      style={{
        background:
          'linear-gradient(95deg, rgba(16, 9, 5, 0.72) 0%, rgba(16, 9, 5, 0.36) 44%, rgba(16, 9, 5, 0.04) 75%)',
      }}
    >
      {/* Discreet top-right shader inspector toggles */}
      <div className="fixed top-6 right-6 z-30 flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleAssetSwap();
          }}
          aria-label={assetSwapOpen ? 'Close asset swap panel' : 'Open asset swap panel'}
          className={`px-3 py-1.5 text-[11px] font-mono-num uppercase tracking-[0.14em] border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            assetSwapOpen
              ? 'bg-[#3a2819] border-[#f0c467] text-[#f0c467]'
              : 'bg-[#1b120c]/75 border-[#c89b52]/55 text-[#f2e8d5] hover:bg-[#2c1e14]'
          }`}
        >
          Assets [B]
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleDisplacement();
          }}
          aria-label={displacementOpen ? 'Close displacement panel' : 'Open displacement panel'}
          className={`px-3 py-1.5 text-[11px] font-mono-num uppercase tracking-[0.14em] border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            displacementOpen
              ? 'bg-[#3a2819] border-[#f0c467] text-[#f0c467]'
              : 'bg-[#1b120c]/75 border-[#c89b52]/55 text-[#f2e8d5] hover:bg-[#2c1e14]'
          }`}
        >
          Displacement [X]
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleDepthMap();
          }}
          aria-label={depthMapEnabled ? 'Disable depth map' : 'Enable depth map'}
          className={`px-3 py-1.5 text-[11px] font-mono-num uppercase tracking-[0.14em] border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
            depthMapEnabled
              ? 'bg-[#3a2819] border-[#f0c467] text-[#f0c467]'
              : 'bg-[#1b120c]/75 border-[#c89b52]/55 text-[#f2e8d5] hover:bg-[#2c1e14]'
          }`}
        >
          Depth Map [V]
        </button>
      </div>

      {/* Upper-left sky negative-space engraved title lockup */}
      <div className="mt-2 md:mt-4 max-w-lg pointer-events-auto">
        <div className="mb-3">
          <svg
            viewBox="0 0 460 148"
            className="w-full max-w-[420px] h-auto"
            role="img"
            aria-label="Red Mesa: 1899"
          >
            {/* Engraved top brass flourish */}
            <line x1="2" y1="14" x2="176" y2="14" stroke="#d49b4b" strokeWidth="1.5" strokeOpacity="0.85" />
            <polygon points="188,8 196,14 188,20 180,14" fill="#d49b4b" />
            <line x1="208" y1="14" x2="458" y2="14" stroke="#d49b4b" strokeWidth="1.5" strokeOpacity="0.85" />

            {/* Primary engraved wordmark */}
            <text
              x="2"
              y="88"
              fill="#f4ead6"
              stroke="#120905"
              strokeWidth="4"
              paintOrder="stroke fill"
              style={{
                fontFamily: '"Cinzel", Georgia, serif',
                fontWeight: 900,
                fontSize: '74px',
                letterSpacing: '0.06em',
              }}
            >
              RED MESA
            </text>

            {/* Crimson accent rule & year */}
            <rect x="4" y="106" width="118" height="3" fill="#9c2c24" />
            <text
              x="136"
              y="115"
              fill="#dfb267"
              stroke="#120905"
              strokeWidth="2.5"
              paintOrder="stroke fill"
              style={{
                fontFamily: '"Cinzel", Georgia, serif',
                fontWeight: 700,
                fontSize: '26px',
                letterSpacing: '0.28em',
              }}
            >
              1899
            </text>
            <line x1="252" y1="107" x2="458" y2="107" stroke="#d49b4b" strokeWidth="1" strokeOpacity="0.55" />

            {/* Quiet frontier location subtitle */}
            <text
              x="4"
              y="141"
              fill="#e2d0b4"
              fillOpacity="0.88"
              style={{
                fontFamily: '"Source Serif 4", Georgia, serif',
                fontSize: '15px',
                letterSpacing: '0.18em',
              }}
            >
              DEADWOOD GULCH · FRONTIER TERRITORY
            </text>
          </svg>
        </div>

        <div className="mt-7 flex items-center gap-6">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="font-display px-10 py-3.5 text-lg font-bold tracking-[0.2em] uppercase text-[#170e08] bg-[#dfb267] hover:bg-[#ecc27a] active:bg-[#c89a4d] border border-[#f5e1ba] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{
              boxShadow: '0 6px 24px rgba(0, 0, 0, 0.55)',
            }}
          >
            Play
          </button>

          {bestRecord.bestCash > 0 && (
            <div className="text-sm text-[#e6d6bc] text-shadow-western font-mono-num">
              <div className="text-[11px] uppercase tracking-[0.16em] text-[#dfb267]">
                Best Bounty
              </div>
              <div className="text-lg font-semibold">
                ${bestRecord.bestCash}
                <span className="mx-2 opacity-50">·</span>
                {bestRecord.bestKills} Kills
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Single flat borderless control hint line */}
      <div className="text-xs md:text-[13px] tracking-[0.1em] text-[#e8d9c0]/85 text-shadow-western">
        WASD Move <span className="mx-2 opacity-50">·</span> Mouse Aim (Drag or Click)
        <span className="mx-2 opacity-50">·</span> Click / F Shoot
        <span className="mx-2 opacity-50">·</span> Q / Right-Click Dead Eye
        <span className="mx-2 opacity-50">·</span> E Horse
        <span className="mx-2 opacity-50">·</span> R Reload
        <span className="mx-2 opacity-50">·</span> P Pause
      </div>
    </div>
  );
};
