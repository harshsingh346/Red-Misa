import React, { useEffect, useRef } from 'react';
import { HudSnapshot, WeaponId } from '../game/types';
import { BUILDINGS, ROADS } from '../game/worldData';

interface HudOverlayProps {
  hud: HudSnapshot;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onCycleTime: () => void;
  onToggleDepthMap: () => void;
  onToggleDisplacement: () => void;
  onToggleAssetSwap: () => void;
  onSwitchWeapon: (id: WeaponId) => void;
  onDrinkTonic: () => void;
}

interface CoreRingProps {
  value: number;
  max: number;
  ghost?: number;
  color: string;
  ghostColor?: string;
  label: string;
  active?: boolean;
  icon: React.ReactNode;
}

const CoreRing: React.FC<CoreRingProps> = ({
  value,
  max,
  ghost,
  color,
  ghostColor,
  label,
  active,
  icon,
}) => {
  const frac = Math.max(0, Math.min(1, value / Math.max(1, max)));
  const ghostFrac =
    ghost !== undefined ? Math.max(0, Math.min(1, ghost / Math.max(1, max))) : frac;
  const r = 19;
  const circ = 2 * Math.PI * r;
  const dashOffset = circ * (1 - frac);
  const ghostOffset = circ * (1 - ghostFrac);

  return (
    <div className="flex flex-col items-center gap-1" title={`${label}: ${value}/${max}`}>
      <div className="relative w-12 h-12">
        <svg viewBox="0 0 48 48" className="w-12 h-12 -rotate-90">
          {/* Dark iron socket */}
          <circle
            cx="24"
            cy="24"
            r="22"
            fill="rgba(18, 12, 8, 0.82)"
            stroke={active ? '#f0c46c' : 'rgba(220, 198, 162, 0.28)'}
            strokeWidth={active ? '1.8' : '1'}
          />
          {/* Background track */}
          <circle
            cx="24"
            cy="24"
            r={r}
            fill="none"
            stroke="rgba(255, 255, 255, 0.12)"
            strokeWidth="3.5"
          />
          {/* Delayed drain ghost ring */}
          {ghost !== undefined && ghostFrac > frac && (
            <circle
              cx="24"
              cy="24"
              r={r}
              fill="none"
              stroke={ghostColor ?? '#e5b278'}
              strokeWidth="3.5"
              strokeDasharray={circ}
              strokeDashoffset={ghostOffset}
              strokeLinecap="round"
            />
          )}
          {/* Active meter ring */}
          <circle
            cx="24"
            cy="24"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="3.5"
            strokeDasharray={circ}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          {icon}
        </div>
      </div>
      <span className="text-[10px] font-mono-num uppercase tracking-[0.12em] text-[#e6d6bc] text-shadow-western">
        {value}
      </span>
    </div>
  );
};

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  onTogglePause,
  onToggleMute,
  onCycleTime,
  onToggleDepthMap,
  onToggleDisplacement,
  onToggleAssetSwap,
  onSwitchWeapon,
  onDrinkTonic,
}) => {
  const minimapRef = useRef<HTMLCanvasElement | null>(null);

  // Project live frontier geometry onto compact circular minimap
  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 128;
    const half = size / 2;
    const scale = 1.15; // px per meter

    ctx.clearRect(0, 0, size, size);

    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    // Warm sepia parchment base
    ctx.fillStyle = '#241a12';
    ctx.fillRect(0, 0, size, size);

    // Transform world coords relative to player facing direction
    ctx.translate(half, half);
    const cos = Math.cos(hud.playerYaw);
    const sin = Math.sin(hud.playerYaw);
    const toMap = (wx: number, wz: number) => {
      const dx = wx - hud.playerX;
      const dz = wz - hud.playerZ;
      return {
        x: (dx * cos - dz * sin) * scale,
        y: (dx * sin + dz * cos) * scale,
      };
    };

    // Roads
    ctx.strokeStyle = '#6c533b';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const r of ROADS) {
      ctx.lineWidth = Math.max(2, r.width * scale * 0.55);
      ctx.beginPath();
      r.points.forEach((pt, idx) => {
        const m = toMap(pt.x, pt.z);
        if (idx === 0) ctx.moveTo(m.x, m.y);
        else ctx.lineTo(m.x, m.y);
      });
      ctx.stroke();
    }

    // Buildings
    ctx.fillStyle = '#9c7c58';
    for (const b of BUILDINGS) {
      const m = toMap(b.x, b.z);
      ctx.fillRect(m.x - 4, m.y - 4, 8, 8);
    }

    // Gold loot blips
    for (const l of hud.lootBlips) {
      const m = toMap(l.x, l.z);
      ctx.fillStyle = l.kind === 'cash' ? '#f0c459' : '#58d68d';
      ctx.beginPath();
      ctx.arc(m.x, m.y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Horse blip (white diamond)
    if (!hud.mounted) {
      const hm = toMap(hud.horseX, hud.horseZ);
      ctx.fillStyle = '#f2e8d5';
      ctx.beginPath();
      ctx.moveTo(hm.x, hm.y - 4.5);
      ctx.lineTo(hm.x + 3.8, hm.y);
      ctx.lineTo(hm.x, hm.y + 4.5);
      ctx.lineTo(hm.x - 3.8, hm.y);
      ctx.closePath();
      ctx.fill();
    }

    // Active Bounty objective star clamped to rim
    const bm = toMap(hud.bountyX, hud.bountyZ);
    const bDist = Math.hypot(bm.x, bm.y);
    const maxR = half - 10;
    const bx = bDist > maxR ? (bm.x / bDist) * maxR : bm.x;
    const by = bDist > maxR ? (bm.y / bDist) * maxR : bm.y;
    ctx.fillStyle = '#e6b145';
    ctx.beginPath();
    ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#18100a';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Red bandit blips
    for (const e of hud.enemyBlips) {
      const em = toMap(e.x, e.z);
      const ed = Math.hypot(em.x, em.y);
      const ex = ed > maxR ? (em.x / ed) * maxR : em.x;
      const ey = ed > maxR ? (em.y / ed) * maxR : em.y;
      ctx.fillStyle = e.telegraphing ? '#ff7c4d' : '#d63e32';
      ctx.beginPath();
      ctx.arc(ex, ey, e.archetype === 'sharpshooter' ? 4 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#140c08';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // North compass tick on rim
    const nm = toMap(hud.playerX, hud.playerZ - 100);
    const nd = Math.hypot(nm.x, nm.y) || 1;
    const nx = (nm.x / nd) * (half - 9);
    const ny = (nm.y / nd) * (half - 9);
    ctx.fillStyle = '#f2e8d5';
    ctx.font = 'bold 9px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny);

    // Player forward arrow at center
    ctx.fillStyle = '#f5ead6';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();

    // Outer brass bezel ring
    ctx.strokeStyle = '#c89b52';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.stroke();
  }, [
    hud.playerX,
    hud.playerZ,
    hud.playerYaw,
    hud.horseX,
    hud.horseZ,
    hud.mounted,
    hud.bountyX,
    hud.bountyZ,
    hud.enemyBlips,
    hud.lootBlips,
  ]);

  const spreadPx = 6 + hud.reticleSpread * 12;
  const lowHpRatio = hud.health < 35 ? (35 - hud.health) / 35 : 0;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {/* Dead Eye warm sepia/amber screen vignette (zero backdrop-filter!) */}
      {hud.deadEyeActive && (
        <div
          className="fixed inset-0 pointer-events-none transition-opacity duration-150"
          style={{
            background:
              'radial-gradient(circle at center, rgba(214, 152, 58, 0.08) 32%, rgba(92, 50, 12, 0.42) 78%, rgba(44, 18, 6, 0.68) 100%)',
          }}
        />
      )}

      {/* Damage & low-HP peripheral vignette */}
      {(hud.damageFlash > 0.02 || lowHpRatio > 0) && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle at center, rgba(160, 28, 20, 0) 48%, rgba(160, 24, 18, ${Math.min(
              0.72,
              hud.damageFlash * 0.48 + lowHpRatio * 0.42,
            ).toFixed(2)}) 100%)`,
          }}
        />
      )}

      {/* Dead Eye projected crimson X target markers */}
      {hud.deadEyeMarks.map((m, idx) => (
        <div
          key={`${m.enemyId}-${idx}`}
          className="fixed pointer-events-none"
          style={{
            left: `${m.screenX}px`,
            top: `${m.screenY}px`,
            transform: 'translate(-50%, -50%)',
          }}
        >
          <svg viewBox="0 0 32 32" className="w-7 h-7">
            <path d="M7 7 L25 25 M25 7 L7 25" stroke="#1a0705" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M7 7 L25 25 M25 7 L7 25" stroke="#e33e32" strokeWidth="3" strokeLinecap="round" />
          </svg>
        </div>
      ))}

      {/* Center Reticle */}
      <div
        className="fixed pointer-events-none"
        style={{ left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }}
      >
        <div className="relative w-12 h-12 flex items-center justify-center">
          {/* Center dot */}
          <div
            className="w-1.5 h-1.5 rounded-full"
            style={{
              backgroundColor: hud.deadEyeActive ? '#f0be59' : '#f7ecd8',
              boxShadow: '0 0 3px rgba(0,0,0,0.95)',
            }}
          />
          {/* Expanding hairline cross ticks */}
          <div
            className="absolute w-2.5 h-[1.5px]"
            style={{
              backgroundColor: hud.deadEyeActive ? '#f0be59' : 'rgba(247,236,216,0.75)',
              transform: `translateX(${-spreadPx - 6}px)`,
              boxShadow: '0 0 2px #000',
            }}
          />
          <div
            className="absolute w-2.5 h-[1.5px]"
            style={{
              backgroundColor: hud.deadEyeActive ? '#f0be59' : 'rgba(247,236,216,0.75)',
              transform: `translateX(${spreadPx + 6}px)`,
              boxShadow: '0 0 2px #000',
            }}
          />
          <div
            className="absolute w-[1.5px] h-2.5"
            style={{
              backgroundColor: hud.deadEyeActive ? '#f0be59' : 'rgba(247,236,216,0.75)',
              transform: `translateY(${-spreadPx - 6}px)`,
              boxShadow: '0 0 2px #000',
            }}
          />
          <div
            className="absolute w-[1.5px] h-2.5"
            style={{
              backgroundColor: hud.deadEyeActive ? '#f0be59' : 'rgba(247,236,216,0.75)',
              transform: `translateY(${spreadPx + 6}px)`,
              boxShadow: '0 0 2px #000',
            }}
          />

          {/* Hit marker X flash */}
          {hud.hitMarkerAlpha > 0.04 && (
            <svg
              viewBox="0 0 28 28"
              className="absolute w-7 h-7"
              style={{ opacity: hud.hitMarkerAlpha }}
            >
              <path
                d="M6 6 L11 11 M22 6 L17 11 M6 22 L11 17 M22 22 L17 17"
                stroke={hud.hitMarkerKill ? '#e03b2e' : '#f7e5c1'}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          )}
        </div>
      </div>

      {/* Top-Left: Quiet unboxed Bounty Objective */}
      <div className="fixed top-5 left-6 flex flex-col gap-1 max-w-xs">
        <div className="text-[11px] font-mono-num uppercase tracking-[0.18em] text-[#dfb267] text-shadow-western">
          Bounty {hud.contractIndex + 1} of 3 <span className="mx-1.5 opacity-60">·</span> $
          {hud.contractReward}
        </div>
        <div className="font-display text-xl font-bold text-[#f5ead6] text-shadow-western leading-tight">
          {hud.contractName}
        </div>
        <div className="text-xs text-[#e0cfb2] text-shadow-western font-mono-num">
          {hud.contractLocation} <span className="mx-1.5 opacity-55">·</span>{' '}
          <span className="text-[#f0c467]">{hud.enemiesRemaining}</span> remaining
        </div>
        {hud.deadEyeActive && (
          <div className="mt-1 inline-block w-fit whitespace-nowrap px-2 py-0.5 text-[11px] font-mono-num uppercase tracking-[0.14em] text-[#f5c762] bg-[#1e1209]/80 border border-[#e2aa4b]/60">
            Dead Eye · {hud.deadEyeMarksCount} Marked · Fire [Click/F]
          </div>
        )}
      </div>

      {/* Top-Center: Named Boss HP bar when nearby or transient event banner */}
      <div className="fixed top-5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-none">
        {hud.isBossVisible && (
          <div className="flex flex-col items-center gap-1 w-64">
            <span className="font-display text-xs tracking-[0.2em] uppercase text-[#f5ead6] text-shadow-western">
              {hud.bossName}
            </span>
            <div className="w-full h-2 bg-[#1a110b]/85 border border-[#c89b52]/65 overflow-hidden">
              <div
                className="h-full bg-[#b83227] transition-transform duration-100 origin-left"
                style={{ transform: `scaleX(${hud.bossHpPct / 100})` }}
              />
            </div>
          </div>
        )}

        {hud.banner && (
          <div
            className="px-5 py-2 text-center border-y border-[#c89b52]/55"
            style={{ backgroundColor: 'rgba(20, 12, 8, 0.78)' }}
          >
            <div
              className="font-display text-sm font-bold tracking-[0.14em] uppercase"
              style={{
                color:
                  hud.banner.tone === 'gold'
                    ? '#f0c467'
                    : hud.banner.tone === 'crimson'
                    ? '#e2594b'
                    : '#f2e8d5',
              }}
            >
              {hud.banner.title}
            </div>
            <div className="text-xs text-[#dfd0b8]">{hud.banner.subtitle}</div>
          </div>
        )}
      </div>

      {/* Top-Right: Compact Utility Icon Buttons */}
      <div className="fixed top-5 right-6 flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleAssetSwap();
          }}
          aria-label={hud.assetSwap.panelOpen ? 'Close asset swap panel' : 'Open asset swap panel'}
          title="Asset Swap [B]"
          className={`w-9 h-9 flex items-center justify-center border cursor-pointer transition-colors ${
            hud.assetSwap.panelOpen
              ? 'bg-[#3a2819] border-[#f0c467] text-[#f0c467]'
              : 'bg-[#1b120c]/82 border-[#c89b52]/55 text-[#f2e8d5] hover:bg-[#2c1e14]'
          }`}
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 7h12M13 4l3 3-3 3" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M20 17H8M11 14l-3 3 3 3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleDisplacement();
          }}
          aria-label={hud.displacement.panelOpen ? 'Close displacement panel' : 'Open displacement panel'}
          title="Displacement [X]"
          className={`w-9 h-9 flex items-center justify-center border cursor-pointer transition-colors ${
            hud.displacement.panelOpen || hud.displacement.mode === 'height'
              ? 'bg-[#3a2819] border-[#f0c467] text-[#f0c467]'
              : 'bg-[#1b120c]/82 border-[#c89b52]/55 text-[#f2e8d5] hover:bg-[#2c1e14]'
          }`}
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M2 18l6-9 4 5 4-7 6 11H2Z" strokeLinejoin="round" />
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleDepthMap();
          }}
          aria-label={hud.depthMap.enabled ? 'Disable depth map' : 'Enable depth map'}
          title="Depth Map [V]"
          className={`w-9 h-9 flex items-center justify-center border cursor-pointer transition-colors ${
            hud.depthMap.enabled
              ? 'bg-[#3a2819] border-[#f0c467] text-[#f0c467]'
              : 'bg-[#1b120c]/82 border-[#c89b52]/55 text-[#f2e8d5] hover:bg-[#2c1e14]'
          }`}
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 3L3 8l9 5 9-5-9-5Z" />
            <path d="M3 12l9 5 9-5" strokeOpacity="0.7" />
            <path d="M3 16l9 5 9-5" strokeOpacity="0.4" />
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onCycleTime();
          }}
          aria-label={`Change time of day (currently ${hud.timeOfDay})`}
          title={`Time of Day: ${hud.timeOfDay} [T]`}
          className="w-9 h-9 flex items-center justify-center bg-[#1b120c]/82 border border-[#c89b52]/55 text-[#f2e8d5] hover:bg-[#2c1e14] cursor-pointer transition-colors"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
            {hud.timeOfDay === 'midnight' ? (
              <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
            ) : (
              <>
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
              </>
            )}
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
          title="Mute / Unmute [M]"
          className="w-9 h-9 flex items-center justify-center bg-[#1b120c]/82 border border-[#c89b52]/55 text-[#f2e8d5] hover:bg-[#2c1e14] cursor-pointer transition-colors"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M11 5L6 9H2v6h4l5 4V5z" />
            {hud.muted ? (
              <path d="M22 9l-6 6M16 9l6 6" />
            ) : (
              <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a9 9 0 0 1 0 14" />
            )}
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          onClick={(e) => {
            e.currentTarget.blur();
            onTogglePause();
          }}
          aria-label="Pause game"
          title="Pause [P / Esc]"
          className="w-9 h-9 flex items-center justify-center bg-[#1b120c]/82 border border-[#c89b52]/55 text-[#f2e8d5] hover:bg-[#2c1e14] cursor-pointer transition-colors"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
            <rect x="6" y="4" width="4" height="16" rx="0.5" />
            <rect x="14" y="4" width="4" height="16" rx="0.5" />
          </svg>
        </button>
      </div>

      {/* Bottom-Center contextual interaction prompt */}
      {hud.contextPrompt && (
        <div
          className="fixed bottom-12 left-1/2 -translate-x-1/2 px-4 py-1.5 text-xs font-mono-num tracking-[0.12em] uppercase text-[#f5ead6] border border-[#c89b52]/65"
          style={{ backgroundColor: 'rgba(22, 14, 9, 0.85)' }}
        >
          {hud.contextPrompt}
        </div>
      )}

      {/* Bottom-Left: Minimap + RDR2-style Circular Core Rings */}
      <div className="fixed bottom-5 left-6 flex items-end gap-4">
        <div className="relative w-32 h-32 shrink-0">
          <canvas
            ref={minimapRef}
            width={128}
            height={128}
            className="w-32 h-32 rounded-full"
            style={{ boxShadow: '0 6px 20px rgba(0, 0, 0, 0.58)' }}
          />
          {hud.mounted && (
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-2 py-0.5 text-[10px] font-mono-num text-[#f2e8d5] bg-[#1a110b]/90 border border-[#c89b52]/60 whitespace-nowrap">
              {hud.horseSpeed} mph
            </div>
          )}
        </div>

        <div className="flex items-end gap-2.5 pb-1">
          <CoreRing
            value={hud.health}
            max={hud.maxHealth}
            ghost={hud.healthGhost}
            color="#d14234"
            ghostColor="#f0a875"
            label="Health"
            icon={
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-[#f5ead6]">
                <path d="M12 20.5s-7-4.5-7-9.8A4.2 4.2 0 0 1 12 7.5a4.2 4.2 0 0 1 7 3.2c0 5.3-7 9.8-7 9.8Z" />
              </svg>
            }
          />
          <CoreRing
            value={hud.stamina}
            max={hud.maxStamina}
            color="#e2d1b2"
            label="Stamina"
            icon={
              <svg viewBox="0 0 24 24" className="w-4 h-4 fill-[#f5ead6]">
                <path d="M13 2L4.5 13h6l-1.5 9L19.5 10h-6L13 2Z" />
              </svg>
            }
          />
          <CoreRing
            value={hud.deadEye}
            max={hud.maxDeadEye}
            color="#e6a83c"
            label="Dead Eye"
            active={hud.deadEyeActive}
            icon={
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="#f5ead6" strokeWidth="2">
                <circle cx="12" cy="12" r="5" />
                <path d="M12 3v3M12 18v3M3 12h3M18 12h3" />
              </svg>
            }
          />
        </div>
      </div>

      {/* Bottom-Right: Cash, Weapon Switcher, Ammo Cartridge Pips & Tonic */}
      <div className="fixed bottom-5 right-6 flex flex-col items-end gap-2">
        <div className="flex items-center gap-3 text-sm font-mono-num text-shadow-western">
          <span className="text-[#d9c7aa]">
            Honor {hud.honor >= 0 ? '+' : ''}
            {hud.honor}
          </span>
          <span className="opacity-45">·</span>
          <span className="text-xl font-semibold text-[#f0c467]">${hud.cash}</span>
        </div>

        {/* Weapon & Tonic controls */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onSwitchWeapon('revolver');
            }}
            className={`px-2.5 py-1 text-[11px] font-mono-num border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              hud.weaponId === 'revolver'
                ? 'bg-[#2e2015] border-[#dfb267] text-[#f5ead6]'
                : 'bg-[#17100b]/80 border-[#c89b52]/35 text-[#bfa98c] hover:text-[#f2e8d5]'
            }`}
          >
            [1] Revolver
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onSwitchWeapon('repeater');
            }}
            className={`px-2.5 py-1 text-[11px] font-mono-num border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              hud.weaponId === 'repeater'
                ? 'bg-[#2e2015] border-[#dfb267] text-[#f5ead6]'
                : 'bg-[#17100b]/80 border-[#c89b52]/35 text-[#bfa98c] hover:text-[#f2e8d5]'
            }`}
          >
            [2] Repeater
          </button>
          <button
            type="button"
            tabIndex={-1}
            disabled={hud.tonics <= 0}
            onClick={(e) => {
              e.currentTarget.blur();
              onDrinkTonic();
            }}
            aria-label={`Drink Snake Oil Tonic (${hud.tonics} left)`}
            className={`px-2.5 py-1 text-[11px] font-mono-num border transition-colors whitespace-nowrap shrink-0 ${
              hud.tonics > 0
                ? 'bg-[#192b21]/88 border-[#5ab882]/70 text-[#d8f2e1] hover:bg-[#223d2f] cursor-pointer'
                : 'bg-[#17100b]/60 border-[#c89b52]/20 text-[#7d6c58] cursor-not-allowed'
            }`}
          >
            [G] Tonic ×{hud.tonics}
          </button>
        </div>

        {/* Ammo Cartridge Pips */}
        <div className="flex items-center gap-2">
          {hud.reloading && (
            <span className="text-[11px] font-mono-num uppercase tracking-[0.14em] text-[#e8b454] text-shadow-western">
              Reloading
            </span>
          )}
          <div className="flex items-center gap-1" aria-label={`Ammo ${hud.ammo} of ${hud.magSize}`}>
            {Array.from({ length: hud.magSize }).map((_, i) => {
              const filled = i < hud.ammo;
              return (
                <svg key={i} viewBox="0 0 10 22" className="w-2.5 h-5">
                  <path
                    d="M2 7 L5 2 L8 7 L8 20 L2 20 Z"
                    fill={filled ? '#e2b154' : 'rgba(20, 13, 9, 0.72)'}
                    stroke={filled ? '#1a0e06' : 'rgba(218, 186, 130, 0.35)'}
                    strokeWidth="1.2"
                  />
                </svg>
              );
            })}
          </div>
          <span className="font-mono-num text-xl font-semibold text-[#f5ead6] text-shadow-western min-w-[2.6rem] text-right">
            {hud.ammo}/{hud.magSize}
          </span>
        </div>
      </div>
    </div>
  );
};
