import { useEffect, useRef, useState } from 'react';
import { RedMesaEngine } from './game/engine';
import {
  AssetSwapSettings,
  BOUNTY_CONTRACTS,
  DepthSettings,
  DisplacementSettings,
  HudSnapshot,
  WeaponId,
  WEAPONS,
} from './game/types';
import { DEFAULT_DISPLACEMENT_SETTINGS } from './game/displacement';
import { DEFAULT_ASSET_SWAP } from './game/assetSwap';
import { loadBestRecord } from './game/rules';
import { TitleScreen } from './components/TitleScreen';
import { HudOverlay } from './components/HudOverlay';
import { EndModal, PauseModal } from './components/StatusModals';
import { DepthControlsPanel } from './components/DepthControlsPanel';
import { DisplacementControlsPanel } from './components/DisplacementControlsPanel';
import { AssetSwapControlsPanel } from './components/AssetSwapControlsPanel';

const INITIAL_HUD: HudSnapshot = {
  gameState: 'title',
  health: 100,
  maxHealth: 100,
  healthGhost: 100,
  stamina: 100,
  maxStamina: 100,
  deadEye: 100,
  maxDeadEye: 100,
  deadEyeActive: false,
  deadEyeMarksCount: 0,
  deadEyeMarks: [],
  weaponId: 'revolver',
  ammo: WEAPONS.revolver.magSize,
  magSize: WEAPONS.revolver.magSize,
  reloading: false,
  reloadProgress: 0,
  tonics: 2,
  cash: 0,
  kills: 0,
  honor: 25,
  wanted: 0,
  mounted: false,
  horseSpeed: 0,
  horseWhistleCooldown: 0,
  contractIndex: 0,
  contractName: BOUNTY_CONTRACTS[0].name,
  contractLocation: BOUNTY_CONTRACTS[0].locationName,
  contractReward: BOUNTY_CONTRACTS[0].reward,
  enemiesRemaining: BOUNTY_CONTRACTS[0].enemies.length,
  totalEnemiesInContract: BOUNTY_CONTRACTS[0].enemies.length,
  timeOfDay: 'golden',
  muted: false,
  contextPrompt: null,
  playerX: 0,
  playerZ: 20,
  playerYaw: 0,
  horseX: 3.4,
  horseZ: 17.5,
  bountyX: BOUNTY_CONTRACTS[0].centerX,
  bountyZ: BOUNTY_CONTRACTS[0].centerZ,
  enemyBlips: [],
  lootBlips: [],
  hitMarkerAlpha: 0,
  hitMarkerKill: false,
  reticleSpread: 0,
  damageFlash: 0,
  banner: null,
  runSummary: null,
  bestRecord: loadBestRecord(),
  elapsedSec: 0,
  pointerLocked: false,
  isBossVisible: false,
  bossName: '',
  bossHpPct: 0,
  depthMap: {
    enabled: false,
    near: 2,
    far: 120,
    invert: false,
    palette: 'grayscale',
  },
  displacement: { ...DEFAULT_DISPLACEMENT_SETTINGS },
  assetSwap: { ...DEFAULT_ASSET_SWAP },
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RedMesaEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const engine = new RedMesaEngine(
      container,
      (snapshot) => {
        setHud(snapshot);
      },
      autostart,
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = () => engineRef.current?.startGame();
  const handleTogglePause = () => engineRef.current?.togglePause();
  const handleReturnTitle = () => engineRef.current?.returnToTitle();
  const handleToggleMute = () => engineRef.current?.toggleMute();
  const handleCycleTime = () => engineRef.current?.cycleTimeOfDay();
  const handleToggleDepthMap = () => engineRef.current?.toggleDepthMap();
  const handleUpdateDepthMap = (patch: Partial<DepthSettings>) =>
    engineRef.current?.updateDepthSettings(patch);
  const handleToggleDisplacement = () => engineRef.current?.toggleDisplacementPanel();
  const handleUpdateDisplacement = (patch: Partial<DisplacementSettings>) =>
    engineRef.current?.updateDisplacementSettings(patch);
  const handleToggleAssetSwap = () => engineRef.current?.toggleAssetSwapPanel();
  const handleUpdateAssetSwap = (patch: Partial<AssetSwapSettings>) =>
    engineRef.current?.updateAssetSwapSettings(patch);
  const handleSwitchWeapon = (id: WeaponId) => engineRef.current?.switchWeapon(id);
  const handleDrinkTonic = () => engineRef.current?.drinkTonic();

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#18110c]">
      {/* Isolated WebGL canvas container — never re-rendered by HUD state changes */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full"
        aria-label="3D Frontier World"
      />

      {hud.gameState === 'title' && (
        <TitleScreen
          onStart={handleStart}
          bestRecord={hud.bestRecord}
          depthMapEnabled={hud.depthMap.enabled}
          onToggleDepthMap={handleToggleDepthMap}
          displacementOpen={hud.displacement.panelOpen}
          onToggleDisplacement={handleToggleDisplacement}
          assetSwapOpen={hud.assetSwap.panelOpen}
          onToggleAssetSwap={handleToggleAssetSwap}
        />
      )}

      {hud.gameState === 'playing' && (
        <HudOverlay
          hud={hud}
          onTogglePause={handleTogglePause}
          onToggleMute={handleToggleMute}
          onCycleTime={handleCycleTime}
          onToggleDepthMap={handleToggleDepthMap}
          onToggleDisplacement={handleToggleDisplacement}
          onToggleAssetSwap={handleToggleAssetSwap}
          onSwitchWeapon={handleSwitchWeapon}
          onDrinkTonic={handleDrinkTonic}
        />
      )}

      {hud.depthMap.enabled && (hud.gameState === 'title' || hud.gameState === 'playing') && (
        <DepthControlsPanel
          depthMap={hud.depthMap}
          onChange={handleUpdateDepthMap}
          onClose={handleToggleDepthMap}
        />
      )}

      {hud.displacement.panelOpen &&
        !hud.depthMap.enabled &&
        !hud.assetSwap.panelOpen &&
        (hud.gameState === 'title' || hud.gameState === 'playing') && (
          <DisplacementControlsPanel
            displacement={hud.displacement}
            onChange={handleUpdateDisplacement}
            onClose={handleToggleDisplacement}
          />
        )}

      {hud.assetSwap.panelOpen &&
        !hud.depthMap.enabled &&
        (hud.gameState === 'title' || hud.gameState === 'playing') && (
          <AssetSwapControlsPanel
            assetSwap={hud.assetSwap}
            onChange={handleUpdateAssetSwap}
            onClose={handleToggleAssetSwap}
          />
        )}

      {hud.gameState === 'paused' && (
        <PauseModal
          onResume={handleTogglePause}
          onRestart={handleStart}
          onTitle={handleReturnTitle}
        />
      )}

      {(hud.gameState === 'victory' || hud.gameState === 'gameover') && hud.runSummary && (
        <EndModal
          summary={hud.runSummary}
          onRestart={handleStart}
          onTitle={handleReturnTitle}
        />
      )}
    </main>
  );
}
