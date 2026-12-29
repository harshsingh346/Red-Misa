import React from 'react';
import { RunSummary } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onTitle,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-6"
      style={{ backgroundColor: 'rgba(12, 7, 4, 0.68)' }}
    >
      <div
        role="dialog"
        aria-label="Game Paused"
        className="w-full max-w-sm border border-[#c89b52]/75 p-7 text-center"
        style={{
          backgroundColor: '#1d140d',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.75)',
        }}
      >
        <h2 className="font-display text-3xl font-bold tracking-[0.16em] text-[#f5ead6] uppercase">
          Paused
        </h2>
        <div className="my-4 h-px w-full bg-[#c89b52]/35" />
        <p className="text-sm text-[#d9c7ab] mb-6">
          Deadwood Gulch stands still while you catch your breath.
        </p>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={onResume}
            className="font-display py-3 text-sm font-bold uppercase tracking-[0.18em] text-[#170e08] bg-[#dfb267] hover:bg-[#ecc27a] border border-[#f5e1ba] cursor-pointer transition-colors"
          >
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="font-display py-2.5 text-sm font-semibold uppercase tracking-[0.16em] text-[#f2e8d5] bg-[#2a1d13] hover:bg-[#3a281b] border border-[#c89b52]/55 cursor-pointer transition-colors"
          >
            Restart
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="font-display py-2.5 text-sm font-semibold uppercase tracking-[0.16em] text-[#ccb799] hover:text-[#f5ead6] border border-transparent hover:border-[#c89b52]/35 cursor-pointer transition-colors"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};

interface EndModalProps {
  summary: RunSummary;
  onRestart: () => void;
  onTitle: () => void;
}

export const EndModal: React.FC<EndModalProps> = ({ summary, onRestart, onTitle }) => {
  const isVictory = summary.outcome === 'victory';
  const mins = Math.floor(summary.elapsedSec / 60);
  const secs = Math.floor(summary.elapsedSec % 60);
  const timeText = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-6"
      style={{ backgroundColor: 'rgba(12, 7, 4, 0.72)' }}
    >
      <div
        role="dialog"
        aria-label={isVictory ? 'Frontier Victory' : 'Dead'}
        className="w-full max-w-md border p-8 text-center"
        style={{
          backgroundColor: '#1d140d',
          borderColor: isVictory ? 'rgba(223, 178, 103, 0.85)' : 'rgba(180, 56, 44, 0.8)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.8)',
        }}
      >
        <div
          className="text-xs font-mono-num uppercase tracking-[0.22em] mb-1"
          style={{ color: isVictory ? '#dfb267' : '#d65244' }}
        >
          {isVictory ? 'All Bounties Claimed' : 'Outgunned in the Territory'}
        </div>
        <h2
          className="font-display text-4xl font-black tracking-[0.14em] uppercase"
          style={{ color: isVictory ? '#f5ead6' : '#d9483a' }}
        >
          {isVictory ? 'Legend of the West' : 'Dead'}
        </h2>

        <div className="my-5 h-px w-full bg-[#c89b52]/35" />

        <div className="grid grid-cols-3 gap-3 mb-6 font-mono-num">
          <div className="p-3 bg-[#150e09] border border-[#c89b52]/25">
            <div className="text-[10px] uppercase tracking-[0.14em] text-[#bfa98c]">Bounty</div>
            <div className="text-xl font-semibold text-[#f0c467] mt-1">${summary.cash}</div>
          </div>
          <div className="p-3 bg-[#150e09] border border-[#c89b52]/25">
            <div className="text-[10px] uppercase tracking-[0.14em] text-[#bfa98c]">Outlaws</div>
            <div className="text-xl font-semibold text-[#f5ead6] mt-1">{summary.kills}</div>
          </div>
          <div className="p-3 bg-[#150e09] border border-[#c89b52]/25">
            <div className="text-[10px] uppercase tracking-[0.14em] text-[#bfa98c]">
              {isVictory ? 'Time' : 'Contracts'}
            </div>
            <div className="text-xl font-semibold text-[#f5ead6] mt-1">
              {isVictory ? timeText : `${summary.contractsCleared}/${summary.totalContracts}`}
            </div>
          </div>
        </div>

        <div className="text-xs font-mono-num text-[#cab493] mb-6">
          Best: ${summary.bestCash} · {summary.bestKills} Outlaws · Honor {summary.honor >= 0 ? '+' : ''}
          {summary.honor}
        </div>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onRestart}
            className="font-display py-3 text-sm font-bold uppercase tracking-[0.18em] text-[#170e08] bg-[#dfb267] hover:bg-[#ecc27a] border border-[#f5e1ba] cursor-pointer transition-colors"
          >
            {isVictory ? 'Play Again' : 'Try Again'}
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="font-display py-2.5 text-sm font-semibold uppercase tracking-[0.16em] text-[#ccb799] hover:text-[#f5ead6] cursor-pointer transition-colors"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};
