import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import {
  BanditArchetype,
  BestRecord,
  BOUNTY_CONTRACTS,
  DeadEyeMarkScreen,
  DepthSettings,
  GameState,
  HudBanner,
  HudEnemyBlip,
  HudLootBlip,
  HudSnapshot,
  RunSummary,
  TimeOfDay,
  WeaponId,
  WEAPONS,
} from './types';
import {
  BOUNTY_BOARD_POS,
  BUILDINGS,
  CAMPFIRE_POS,
  DEPOT_POS,
  groundHeightAt,
  HORSE_SPAWN,
  MESA_SPIRES,
  PLAYER_SPAWN,
  roadBlendAt,
  ROCK_FORMATIONS,
  STATIC_COLLIDERS,
  WATER_TOWER_POS,
  WORLD_TERRAIN_SIZE,
} from './worldData';
import {
  addDeadEyeMark,
  adjustHonor,
  applyDamage,
  canAcquireAttackToken,
  clamp,
  computeCameraPullIn,
  computeShotDamage,
  isPlayerDefeated,
  loadBestRecord,
  MAX_ATTACK_TOKENS,
  mergeBestRecord,
  resolveWorldCollisions,
  saveBestRecord,
} from './rules';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  applyHorseVariantToRig,
  applyOutfitToRig,
  applyWeaponFinishToRig,
  BuildingMaterials,
  CharacterRig,
  createBountyBoard,
  createBuildingMesh,
  createCactus,
  createCampGroup,
  createCharacterRig,
  createDeadwoodSnag,
  createHorseRig,
  createOreBarrels,
  createPineTree,
  createWagon,
  createWaterTower,
  HorseRig,
} from './models';
import {
  AssetSwapSettings,
  BIOME_SPECS,
  DEFAULT_ASSET_SWAP,
  HORSE_SPECS,
  normalizeAssetSwapPatch,
  OUTFIT_SPECS,
  WEAPON_FINISH_SPECS,
} from './assetSwap';
import { FrontierAudio } from './audio';
import { buildCooperedBarrelGeometry } from './detailedGeo';
import { computeGaitPose, didCrossFootstep, GaitPose } from './gait';
import { DEFORM_HEIGHT_SCALE, TerrainDeformField } from './terrainDeform';
import {
  boulderRockDisplacement,
  buildSandDisplacementData,
  DEFAULT_DISPLACEMENT_SETTINGS,
  DisplacementSettings,
  mesaRockDisplacement,
  normalizeDisplacementPatch,
} from './displacement';
import {
  createEmptyParticle,
  hexToRgbNorm,
  ParticleKind,
  ParticleState,
  sampleParticleRgb,
  sampleParticleScale,
  stepParticle,
} from './particles';

interface EnemyEntity {
  id: string;
  name: string;
  archetype: BanditArchetype;
  rig: CharacterRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  koTimer: number;
  hitFlash: number;
  strafeDir: number;
  strafeTimer: number;
  fireCooldown: number;
  telegraphTimer: number;
  telegraphDuration: number;
  attackLine?: THREE.Line;
  homeX: number;
  homeZ: number;
  walkPhase: number;
  isBoss: boolean;
}

interface LootEntity {
  id: string;
  kind: 'cash' | 'tonic';
  value: number;
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
  bobPhase: number;
}

// Pre-allocated scratch math helpers (zero per-frame GC allocations)
const _v3a = new THREE.Vector3();
const _v3b = new THREE.Vector3();
const _v3c = new THREE.Vector3();
const _yUp = new THREE.Vector3(0, 1, 0);
const _euler = new THREE.Euler();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _rgb = { r: 0, g: 0, b: 0 };

const MAX_SOLID_PARTICLES = 260;
const MAX_SMOKE_PARTICLES = 180;
const DUST_MOTE_COUNT = 90;

export class RedMesaEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sky: Sky;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fillLight: THREE.DirectionalLight;
  private fog: THREE.FogExp2;
  private textures: ProceduralTextureSet;
  private audio = new FrontierAudio();
  private campfireFlame!: THREE.Sprite;
  private campfireLight!: THREE.PointLight;
  private outlawCampFlame!: THREE.Sprite;
  private outlawCampLight!: THREE.PointLight;
  private bountyBeacon!: THREE.Group;
  private lanternLights: THREE.PointLight[] = [];

  // Actors
  private playerRig!: CharacterRig;
  private horseRig!: HorseRig;
  private enemies: EnemyEntity[] = [];
  private loot: LootEntity[] = [];
  private attackTokens = new Set<string>();

  // Pooled FX (solid sparks/debris + translucent billowing smoke/dust)
  private solidBurstMesh!: THREE.InstancedMesh;
  private solidParticles: ParticleState[] = [];
  private solidCursor = 0;
  private smokeBurstMesh!: THREE.InstancedMesh;
  private smokeParticles: ParticleState[] = [];
  private smokeCursor = 0;
  private campfireEmberTimer = 0;
  private dustMotes!: THREE.InstancedMesh;
  private dustBase: Float32Array;
  private tracers: Array<{ line: THREE.Line; life: number; maxLife: number }> = [];

  // Simulation state
  private gameState: GameState = 'title';
  private timeOfDay: TimeOfDay = 'golden';
  private elapsedSec = 0;
  private titleTime = 0;
  private hitstopTimer = 0;
  private cameraTrauma = 0;
  private recoilPitch = 0;
  private reticleSpread = 0;
  private hitMarkerAlpha = 0;
  private hitMarkerKill = false;
  private damageFlash = 0;
  private banner: HudBanner | null = null;
  private runSummary: RunSummary | null = null;
  private bestRecord: BestRecord = loadBestRecord();

  // Player state
  private px = PLAYER_SPAWN.x;
  private py = 0;
  private pz = PLAYER_SPAWN.z;
  private pyaw = PLAYER_SPAWN.yaw;
  private camYaw = 0;
  private camPitch = 0.14;
  private pWalkPhase = 0;
  private pvx = 0;
  private pvz = 0;

  // Horse state
  private hx = HORSE_SPAWN.x;
  private hy = 0;
  private hz = HORSE_SPAWN.z;
  private hyaw = HORSE_SPAWN.yaw;
  private hSpeed = 0;
  private hGallopPhase = 0;
  private hHoofStep = 0;
  private hHoofIndex = 0;
  private mounted = false;
  private horseSummoned = false;
  private horseWhistleCooldown = 0;

  // Vitals & combat
  private health = 100;
  private maxHealth = 100;
  private healthGhost = 100;
  private stamina = 100;
  private maxStamina = 100;
  private deadEye = 100;
  private maxDeadEye = 100;
  private deadEyeActive = false;
  private deadEyeMarks: string[] = [];
  private deadEyeBurstQueue: string[] = [];
  private deadEyeBurstTimer = 0;
  private weaponId: WeaponId = 'revolver';
  private ammoByWeapon: Record<WeaponId, number> = {
    revolver: WEAPONS.revolver.magSize,
    repeater: WEAPONS.repeater.magSize,
  };
  private fireCooldown = 0;
  private reloading = false;
  private reloadTimer = 0;
  private tonics = 2;
  private cash = 0;
  private kills = 0;
  private honor = 25;
  private wanted = 0;
  private contractIndex = 0;
  private totalEnemiesInContract = 0;

  // Camera damping
  private camPosCurrent = new THREE.Vector3(0, 6, 30);
  private camTargetCurrent = new THREE.Vector3(0, 2, 0);
  private camInitialized = false;

  // Input state
  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private pointerLocked = false;
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private raycaster = new THREE.Raycaster();
  private ndcCenter = new THREE.Vector2(0, 0);

  // Loop & lifecycle
  private frameId = 0;
  private lastTimestamp = 0;
  private hudTimer = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;
  private worldTime = 0;

  // Depth map visualization override
  private depthSettings: DepthSettings = {
    enabled: false,
    near: 2,
    far: 120,
    invert: false,
    palette: 'grayscale',
  };
  private depthMaterial: THREE.ShaderMaterial;
  private hiddenForDepth: THREE.Object3D[] = [];

  // Dynamic terrain deformation (bootprints, hoofprints, wagon ruts, bullet craters)
  private deformField = new TerrainDeformField();
  private deformTex: THREE.DataTexture;
  private terrainMesh: THREE.Mesh | null = null;
  private terrainMat: THREE.MeshStandardMaterial | null = null;

  // Procedural & interactive vertex displacement (sand ripples, mesa cliffs, boulders)
  private displacementSettings: DisplacementSettings = { ...DEFAULT_DISPLACEMENT_SETTINGS };
  private sandDispTex: THREE.DataTexture;
  private rockMat: THREE.MeshStandardMaterial | null = null;
  private uDispStrength = { value: 1.0 };
  private uDispRipples = { value: 1.0 };
  private uDispHeightMode = { value: 0.0 };

  // Live 3D Asset Swap (outfits, horse breeds, weapon finishes, town & biome packs)
  private assetSwapSettings: AssetSwapSettings = { ...DEFAULT_ASSET_SWAP };
  private buildingMaterials: BuildingMaterials[] = [];
  private floraDesertGroup = new THREE.Group();
  private floraDeadwoodGroup = new THREE.Group();
  private floraTimberGroup = new THREE.Group();
  private shrubMesh: THREE.InstancedMesh | null = null;
  private shrubCountPlaced = 0;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    autostart: boolean,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    // Detect software WebGL (SwiftShader/llvmpipe) to pace loop & skip expensive shadows
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.dataset.testid = 'game-canvas';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xd89b6a, 0.0068);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0xd89b6a);

    this.deformField.seedFrontierTrails();
    this.deformTex = new THREE.DataTexture(
      this.deformField.data,
      this.deformField.resolution,
      this.deformField.resolution,
      THREE.RGBAFormat,
      THREE.UnsignedByteType,
    );
    this.deformTex.magFilter = THREE.LinearFilter;
    this.deformTex.minFilter = THREE.LinearFilter;
    this.deformTex.wrapS = THREE.ClampToEdgeWrapping;
    this.deformTex.wrapT = THREE.ClampToEdgeWrapping;
    this.deformTex.generateMipmaps = false;
    this.deformTex.flipY = false;
    this.deformTex.needsUpdate = true;

    const sandDispSize = 256;
    const sandDispData = buildSandDisplacementData(sandDispSize);
    this.sandDispTex = new THREE.DataTexture(
      sandDispData,
      sandDispSize,
      sandDispSize,
      THREE.RGBAFormat,
      THREE.UnsignedByteType,
    );
    this.sandDispTex.magFilter = THREE.LinearFilter;
    this.sandDispTex.minFilter = THREE.LinearMipmapLinearFilter;
    this.sandDispTex.wrapS = THREE.RepeatWrapping;
    this.sandDispTex.wrapT = THREE.RepeatWrapping;
    this.sandDispTex.generateMipmaps = true;
    this.sandDispTex.flipY = false;
    this.sandDispTex.needsUpdate = true;

    // Linear view-space depth material supporting regular & instanced meshes
    this.depthMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uNear: { value: this.depthSettings.near },
        uFar: { value: this.depthSettings.far },
        uInvert: { value: 0 },
        uPalette: { value: 0 },
      },
      vertexShader: `
        varying float vViewDepth;
        void main() {
          vec4 mvPosition = vec4(position, 1.0);
          #ifdef USE_INSTANCING
            mvPosition = instanceMatrix * mvPosition;
          #endif
          mvPosition = modelViewMatrix * mvPosition;
          vViewDepth = -mvPosition.z;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform float uNear;
        uniform float uFar;
        uniform float uInvert;
        uniform float uPalette;
        varying float vViewDepth;

        vec3 thermalRamp(float t) {
          vec3 c0 = vec3(0.98, 0.96, 0.85);
          vec3 c1 = vec3(0.95, 0.58, 0.16);
          vec3 c2 = vec3(0.66, 0.16, 0.34);
          vec3 c3 = vec3(0.18, 0.08, 0.30);
          vec3 c4 = vec3(0.03, 0.02, 0.08);
          if (t < 0.25) return mix(c0, c1, t / 0.25);
          if (t < 0.5) return mix(c1, c2, (t - 0.25) / 0.25);
          if (t < 0.75) return mix(c2, c3, (t - 0.5) / 0.25);
          return mix(c3, c4, (t - 0.75) / 0.25);
        }

        void main() {
          float safeNear = max(0.2, uNear);
          float safeFar = max(safeNear + 1.0, uFar);
          float safeDepth = max(safeNear, vViewDepth);
          float d = clamp(log(safeDepth / safeNear) / log(safeFar / safeNear), 0.0, 1.0);
          float val = uInvert > 0.5 ? d : (1.0 - d);
          vec3 col = uPalette > 0.5 ? thermalRamp(1.0 - val) : vec3(val);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.camera = new THREE.PerspectiveCamera(60, width / Math.max(1, height), 0.15, 420);

    // Zero-dependency PMREM studio reflections for steel, brass, and glass
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Procedural Sky Dome
    this.sky = new Sky();
    this.sky.scale.setScalar(380);
    this.scene.add(this.sky);

    // Three-point warm/cool outdoor lighting rig
    this.sunLight = new THREE.DirectionalLight(0xffd29a, 2.8);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 200;
    const d = 58;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight(0x8aa8c8, 0x7c4828, 1.05);
    this.scene.add(this.hemiLight);

    this.fillLight = new THREE.DirectionalLight(0x6d89ad, 0.52);
    this.fillLight.position.set(-40, 26, 35);
    this.scene.add(this.fillLight);

    // Procedural PBR textures
    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // Build frontier world
    this.dustBase = new Float32Array(DUST_MOTE_COUNT * 3);
    this.buildTerrain();
    this.buildRailroadAndProps();
    this.buildBuildingsAndLandmarks();
    this.buildVegetationAndRocks();
    this.buildActors();
    this.buildFxPools();
    this.applyTimeOfDay('golden');

    // Start contract 1 immediately so bandits populate the outlaw camp even during flyover
    this.spawnContractEnemies(0);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind events
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    // Initial state
    if (autostart) {
      this.startGame();
    } else {
      this.setState('title');
      this.updateTitleCamera(0);
    }

    this.lastTimestamp = performance.now();
    this.pushHud(true);
    this.tick(this.lastTimestamp);
  }

  private setState(next: GameState): void {
    this.gameState = next;
    // Mirror exact required state strings to document.body.dataset.state
    document.body.dataset.state =
      next === 'victory' || next === 'gameover' ? 'gameover' : next;

    if (next !== 'playing' && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.pushHud(true);
  }

  private buildTerrain(): void {
    const segs = 176;
    const geo = new THREE.PlaneGeometry(WORLD_TERRAIN_SIZE, WORLD_TERRAIN_SIZE, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const halfSize = WORLD_TERRAIN_SIZE * 0.5;

    const cPlain = new THREE.Color(0xa66942);
    const cDryGrass = new THREE.Color(0x8c7040);
    const cRoad = new THREE.Color(0xc29064);
    const cRock = new THREE.Color(0x7c3e26);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      // Smoothly cluster vertices ~3x denser around Deadwood Gulch for crisp real geometry deformation
      const ux = pos.getX(i) / halfSize;
      const uz = pos.getZ(i) / halfSize;
      const x = Math.sign(ux) * (0.35 * Math.abs(ux) + 0.65 * ux * ux) * halfSize;
      const z = Math.sign(uz) * (0.35 * Math.abs(uz) + 0.65 * uz * uz) * halfSize;
      const h = groundHeightAt(x, z);
      pos.setXYZ(i, x, h, z);

      const noise = Math.sin(x * 0.14) * Math.cos(z * 0.12) * 0.5 + 0.5;
      tmp.copy(cPlain).lerp(cDryGrass, noise * 0.45);

      const road = roadBlendAt(x, z);
      if (road > 0) {
        tmp.lerp(cRoad, road * 0.85);
      }

      if (h > 2.2) {
        tmp.lerp(cRock, clamp((h - 2.2) / 9, 0, 0.92));
      }

      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    if (geo.getAttribute('uv')) {
      geo.setAttribute('uv1', geo.getAttribute('uv').clone());
    }
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.groundMap,
      normalMap: this.textures.groundNormalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: this.textures.groundRoughnessMap,
      aoMap: this.textures.groundAoMap,
      aoMapIntensity: 0.55,
      roughness: 1.0,
      metalness: 0.02,
    });

    const deformMin = new THREE.Vector2(this.deformField.minX, this.deformField.minZ);
    const deformSize = this.deformField.worldSize;
    const deformTexel = 1.0 / this.deformField.resolution;
    const deformTex = this.deformTex;
    const sandDispTex = this.sandDispTex;
    const uDispStrength = this.uDispStrength;
    const uDispRipples = this.uDispRipples;
    const uDispHeightMode = this.uDispHeightMode;

    mat.customProgramCacheKey = () => 'red-mesa-deformable-terrain-v2';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uDeformMap = { value: deformTex };
      shader.uniforms.uSandDispMap = { value: sandDispTex };
      shader.uniforms.uDeformMinXZ = { value: deformMin };
      shader.uniforms.uDeformSize = { value: deformSize };
      shader.uniforms.uDeformHeightScale = { value: DEFORM_HEIGHT_SCALE };
      shader.uniforms.uDeformTexel = { value: deformTexel };
      shader.uniforms.uDispStrength = uDispStrength;
      shader.uniforms.uDispRipples = uDispRipples;
      shader.uniforms.uDispHeightMode = uDispHeightMode;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D uDeformMap;
          uniform sampler2D uSandDispMap;
          uniform vec2 uDeformMinXZ;
          uniform float uDeformSize;
          uniform float uDeformHeightScale;
          uniform float uDispStrength;
          uniform float uDispRipples;
          varying vec2 vDeformWorldXZ;
          varying float vTotalDispMeters;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vDeformWorldXZ = position.xz;
          vec2 dUvVert = (position.xz - uDeformMinXZ) / uDeformSize;
          float dMaskVert = step(0.0, dUvVert.x) * step(dUvVert.x, 1.0) * step(0.0, dUvVert.y) * step(dUvVert.y, 1.0);
          float dDeformH = (texture2D(uDeformMap, clamp(dUvVert, 0.0, 1.0)).r - 0.5019608) * uDeformHeightScale * dMaskVert;
          // Damp ambient dune waves smoothly inside town building footprint so porches/hooves seat cleanly
          float townX = smoothstep(8.0, 24.0, abs(position.x));
          float townZ = 1.0 - smoothstep(-28.0, -18.0, position.z) * (1.0 - smoothstep(14.0, 26.0, position.z));
          float sandMaskVert = mix(0.28, 1.0, max(townX, townZ));
          float dSandH = (texture2D(uSandDispMap, position.xz * 0.068).r - 0.5019608) * 0.30 * uDispRipples * sandMaskVert;
          float dTotal = (dDeformH + dSandH) * uDispStrength;
          transformed.y += dTotal;
          vTotalDispMeters = dTotal;`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform sampler2D uDeformMap;
          uniform sampler2D uSandDispMap;
          uniform vec2 uDeformMinXZ;
          uniform float uDeformSize;
          uniform float uDeformHeightScale;
          uniform float uDeformTexel;
          uniform float uDispStrength;
          uniform float uDispRipples;
          uniform float uDispHeightMode;
          varying vec2 vDeformWorldXZ;
          varying float vTotalDispMeters;

          vec3 dispTopoRamp(float t) {
            vec3 c0 = vec3(0.10, 0.13, 0.24);
            vec3 c1 = vec3(0.29, 0.22, 0.20);
            vec3 c2 = vec3(0.56, 0.44, 0.33);
            vec3 c3 = vec3(0.83, 0.65, 0.42);
            vec3 c4 = vec3(0.98, 0.94, 0.83);
            if (t < 0.25) return mix(c0, c1, t / 0.25);
            if (t < 0.5) return mix(c1, c2, (t - 0.25) / 0.25);
            if (t < 0.75) return mix(c2, c3, (t - 0.5) / 0.25);
            return mix(c3, c4, (t - 0.75) / 0.25);
          }`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec2 dUvFrag = (vDeformWorldXZ - uDeformMinXZ) / uDeformSize;
          float dInsideFrag = step(0.002, dUvFrag.x) * step(dUvFrag.x, 0.998) * step(0.002, dUvFrag.y) * step(dUvFrag.y, 0.998);
          vec4 dSample = texture2D(uDeformMap, clamp(dUvFrag, 0.0, 1.0));
          vec2 sUvFrag = vDeformWorldXZ * 0.068;
          vec4 sSample = texture2D(uSandDispMap, sUvFrag);
          float townXF = smoothstep(8.0, 24.0, abs(vDeformWorldXZ.x));
          float townZF = 1.0 - smoothstep(-28.0, -18.0, vDeformWorldXZ.y) * (1.0 - smoothstep(14.0, 26.0, vDeformWorldXZ.y));
          float sandMaskFrag = mix(0.28, 1.0, max(townXF, townZF));
          float dComp = dSample.g * dInsideFrag;
          float dScorch = dSample.b * dInsideFrag;
          float dHFrag = dSample.r;
          float sDispSigned = (sSample.r - 0.5019608) * 0.30 * uDispRipples * sandMaskFrag;
          float dDispSigned = (dHFrag - 0.5019608) * uDeformHeightScale * dInsideFrag;
          float combinedH = (sDispSigned + dDispSigned) * uDispStrength;

          if (uDispHeightMode > 0.5) {
            float normH = clamp(combinedH * 1.6 + 0.5, 0.0, 1.0);
            vec3 topo = dispTopoRamp(normH);
            float contour = abs(fract(normH * 14.0) - 0.5);
            float line = 1.0 - smoothstep(0.0, 0.06, contour);
            diffuseColor.rgb = mix(topo, vec3(0.08, 0.06, 0.05), line * 0.35);
          } else {
            // Subtle wind-carved sand ripple crest & trough tint
            float sContrast = clamp(uDispRipples * uDispStrength * sandMaskFrag, 0.0, 2.0);
            diffuseColor.rgb *= 1.0 + (sSample.r - 0.5019608) * 0.22 * sContrast;
            // Recessed trench ambient occlusion
            float dAo = 1.0 - clamp((0.495 - dHFrag) * 2.2 * clamp(uDispStrength, 0.2, 2.0), 0.0, 0.56) * dInsideFrag;
            diffuseColor.rgb *= dAo;
            // Dark packed damp subsoil inside prints/ruts/craters
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.21, 0.12, 0.065), dComp * 0.64);
            // Loose sunlit sand highlight along displaced rims
            float dRim = clamp((dHFrag - 0.52) * 6.5, 0.0, 1.0) * dInsideFrag;
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.66, 0.46), dRim * 0.38);
            // Charred gunpowder soot inside bullet craters
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.055, 0.045, 0.04), dScorch * 0.84);
          }`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          vec2 sStep = vec2(1.0 / 256.0, 0.0);
          float sL = texture2D(uSandDispMap, sUvFrag - sStep.xy).r;
          float sR = texture2D(uSandDispMap, sUvFrag + sStep.xy).r;
          float sD = texture2D(uSandDispMap, sUvFrag - sStep.yx).r;
          float sU = texture2D(uSandDispMap, sUvFrag + sStep.yx).r;
          float sSlope = 0.30 * uDispRipples * uDispStrength * sandMaskFrag * 15.0;
          float dhdx = (sR - sL) * sSlope;
          float dhdz = (sU - sD) * sSlope;

          if (dInsideFrag > 0.5) {
            float stepUV = uDeformTexel * 1.15;
            float hL = texture2D(uDeformMap, clamp(dUvFrag + vec2(-stepUV, 0.0), 0.0, 1.0)).r;
            float hR = texture2D(uDeformMap, clamp(dUvFrag + vec2(stepUV, 0.0), 0.0, 1.0)).r;
            float hD = texture2D(uDeformMap, clamp(dUvFrag + vec2(0.0, -stepUV), 0.0, 1.0)).r;
            float hU = texture2D(uDeformMap, clamp(dUvFrag + vec2(0.0, stepUV), 0.0, 1.0)).r;
            float cellMeters = 2.0 * stepUV * uDeformSize;
            float slopeScale = uDeformHeightScale * uDispStrength * 2.55 / max(0.05, cellMeters);
            dhdx += (hR - hL) * slopeScale;
            dhdz += (hU - hD) * slopeScale;
          }
          vec3 deformGradView = (viewMatrix * vec4(-dhdx, 0.0, -dhdz, 0.0)).xyz;
          normal = normalize(normal + deformGradView);`,
        );
    };

    const terrain = new THREE.Mesh(geo, mat);
    terrain.receiveShadow = true;
    this.scene.add(terrain);
    this.terrainMesh = terrain;
    this.terrainMat = mat;
  }

  private buildBuildingsAndLandmarks(): void {
    // Frontier town buildings + depot
    BUILDINGS.forEach((b) => {
      const mesh = createBuildingMesh(
        b,
        this.textures,
        (wp) => {
          // Limit active unshadowed point lights to 4 nearby town lanterns
          if (this.lanternLights.length < 4 && b.kind !== 'depot') {
            const pl = new THREE.PointLight(0xffa94a, 6.5, 16, 1.8);
            pl.position.copy(wp);
            this.scene.add(pl);
            this.lanternLights.push(pl);
          }
        },
        (mats) => {
          this.buildingMaterials.push(mats);
        },
      );
      mesh.position.y = groundHeightAt(b.x, b.z);
      this.scene.add(mesh);
    });

    // Tall Water Tower — dramatic spawn silhouette landmark!
    const tower = createWaterTower(this.textures);
    tower.position.set(
      WATER_TOWER_POS.x,
      groundHeightAt(WATER_TOWER_POS.x, WATER_TOWER_POS.z),
      WATER_TOWER_POS.z,
    );
    this.scene.add(tower);

    // Sheriff's Bounty Board
    const board = createBountyBoard(this.textures);
    board.position.set(
      BOUNTY_BOARD_POS.x,
      groundHeightAt(BOUNTY_BOARD_POS.x, BOUNTY_BOARD_POS.z),
      BOUNTY_BOARD_POS.z,
    );
    board.rotation.y = -Math.PI / 2;
    this.scene.add(board);

    // Arthur's Campfire Ridge
    const camp = createCampGroup(this.textures);
    camp.group.position.set(
      CAMPFIRE_POS.x,
      groundHeightAt(CAMPFIRE_POS.x, CAMPFIRE_POS.z),
      CAMPFIRE_POS.z,
    );
    this.campfireFlame = camp.flameSprite;
    this.campfireLight = camp.fireLight;
    this.scene.add(camp.group);

    // Outlaw Campfire (Contract 1 visual landmark)
    const outlawCamp = createCampGroup(this.textures);
    const ox = BOUNTY_CONTRACTS[0].centerX;
    const oz = BOUNTY_CONTRACTS[0].centerZ;
    outlawCamp.group.position.set(ox, groundHeightAt(ox, oz), oz);
    outlawCamp.group.rotation.y = 2.4;
    this.outlawCampFlame = outlawCamp.flameSprite;
    this.outlawCampLight = outlawCamp.fireLight;
    this.scene.add(outlawCamp.group);

    // Hitching posts along Main Street
    const hitchMat = new THREE.MeshStandardMaterial({
      map: this.textures.darkWoodMap,
      roughness: 0.88,
    });
    const hitchCoords = [
      { x: 5.5, z: 16.5, yaw: Math.PI / 2 },
      { x: -6.8, z: 2.5, yaw: Math.PI / 2 },
      { x: 6.8, z: -12.0, yaw: Math.PI / 2 },
    ];
    hitchCoords.forEach((hc) => {
      const hg = new THREE.Group();
      const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.15, 0.14), hitchMat);
      p1.position.set(-1.3, 0.57, 0);
      const p2 = p1.clone();
      p2.position.x = 1.3;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.12, 0.12), hitchMat);
      rail.position.set(0, 1.0, 0);
      hg.add(p1, p2, rail);
      hg.position.set(hc.x, groundHeightAt(hc.x, hc.z), hc.z);
      hg.rotation.y = hc.yaw;
      this.scene.add(hg);
    });

    // Subtle diegetic Bounty Beacon hovering softly above current contract location
    this.bountyBeacon = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xe6b152,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.95, 16, 10, 1, true), beamMat);
    beam.position.y = 8;
    const star = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.55, 0),
      new THREE.MeshBasicMaterial({ color: 0xf4c45c }),
    );
    star.position.y = 7.2;
    this.bountyBeacon.add(beam, star);
    this.scene.add(this.bountyBeacon);
    this.updateBountyBeaconPosition();
  }

  private buildRailroadAndProps(): void {
    // Railroad running west-to-east behind the Depot (z = -50)
    const tieMat = new THREE.MeshStandardMaterial({
      color: 0x3b2617,
      normalMap: this.textures.woodNormalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: this.textures.woodRoughnessMap,
      roughness: 1.0,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x62666b,
      metalness: 1.0,
      roughness: 1.0,
      normalMap: this.textures.metalNormalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughnessMap: this.textures.metalRoughnessMap,
      metalnessMap: this.textures.metalMetalnessMap,
    });
    const railZ = DEPOT_POS.z - 0.5;
    const railLen = 96;
    const rail1 = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.12, 0.14), railMat);
    rail1.position.set(DEPOT_POS.x - 10, groundHeightAt(DEPOT_POS.x, railZ) + 0.12, railZ - 0.72);
    const rail2 = rail1.clone();
    rail2.position.z = railZ + 0.72;
    this.scene.add(rail1, rail2);

    const tieGeo = new THREE.BoxGeometry(0.24, 0.1, 2.2);
    const tieCount = 60;
    const ties = new THREE.InstancedMesh(tieGeo, tieMat, tieCount);
    for (let i = 0; i < tieCount; i++) {
      const tx = DEPOT_POS.x - 56 + i * 1.6;
      const ty = groundHeightAt(tx, railZ) + 0.05;
      _v3a.set(tx, ty, railZ);
      _quat.identity();
      _scale.set(1, 1, 1);
      _mat4.compose(_v3a, _quat, _scale);
      ties.setMatrixAt(i, _mat4);
    }
    ties.computeBoundingSphere();
    this.scene.add(ties);

    // Covered wagons & supply barrels
    const wagons = [
      { x: -16, z: 13.5, yaw: 0.45 },
      { x: 29, z: -47, yaw: 1.9 },
      { x: -14, z: -38, yaw: -0.6 },
    ];
    wagons.forEach((wc) => {
      const w = createWagon(this.textures);
      w.position.set(wc.x, groundHeightAt(wc.x, wc.z), wc.z);
      w.rotation.y = wc.yaw;
      this.scene.add(w);
    });

    // Sculpted coopered barrels & framed slatted crates flanking town porches
    const barrelMat = new THREE.MeshStandardMaterial({
      map: this.textures.darkWoodMap,
      normalMap: this.textures.woodNormalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: this.textures.woodRoughnessMap,
      roughness: 1.0,
    });
    const hoopMat = new THREE.MeshStandardMaterial({
      color: 0x2c2824,
      metalness: 1.0,
      roughness: 1.0,
      normalMap: this.textures.metalNormalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: this.textures.metalRoughnessMap,
      metalnessMap: this.textures.metalMetalnessMap,
    });
    const crateMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodMap,
      normalMap: this.textures.woodNormalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: this.textures.woodRoughnessMap,
      roughness: 1.0,
    });
    const barrelGeo = buildCooperedBarrelGeometry(0.94, 0.3, 0.39, 14);
    const hoopGeoLo = new THREE.TorusGeometry(0.338, 0.018, 6, 16);
    const hoopGeoHi = new THREE.TorusGeometry(0.376, 0.018, 6, 16);
    const crateCoreGeo = new THREE.BoxGeometry(0.84, 0.76, 0.84);
    const crateFrameGeo = new THREE.BoxGeometry(0.9, 0.075, 0.9);
    const cratePostGeo = new THREE.BoxGeometry(0.08, 0.82, 0.08);
    const props = [
      { x: -7.5, z: -2.0, type: 'barrel' },
      { x: -7.5, z: -1.1, type: 'barrel' },
      { x: 7.4, z: -2.2, type: 'crate' },
      { x: 7.4, z: -16.8, type: 'barrel' },
      { x: -7.2, z: -16.4, type: 'crate' },
      { x: 32, z: -15, type: 'crate' },
      { x: 37, z: -10, type: 'barrel' },
      { x: 42, z: -50, type: 'crate' },
    ];
    props.forEach((p) => {
      const y = groundHeightAt(p.x, p.z);
      if (p.type === 'barrel') {
        const bg = new THREE.Group();
        bg.position.set(p.x, y + 0.47, p.z);
        const body = new THREE.Mesh(barrelGeo, barrelMat);
        body.castShadow = true;
        body.receiveShadow = true;
        bg.add(body);
        for (const [hy, geo] of [
          [-0.35, hoopGeoLo],
          [-0.14, hoopGeoHi],
          [0.14, hoopGeoHi],
          [0.35, hoopGeoLo],
        ] as Array<[number, THREE.TorusGeometry]>) {
          const hoop = new THREE.Mesh(geo, hoopMat);
          hoop.rotation.x = Math.PI / 2;
          hoop.position.y = hy;
          bg.add(hoop);
        }
        this.scene.add(bg);
      } else {
        const cg = new THREE.Group();
        cg.position.set(p.x, y + 0.41, p.z);
        cg.rotation.y = p.x * 0.3;
        const core = new THREE.Mesh(crateCoreGeo, crateMat);
        core.castShadow = true;
        core.receiveShadow = true;
        cg.add(core);
        for (const fy of [-0.36, 0.36]) {
          const rim = new THREE.Mesh(crateFrameGeo, barrelMat);
          rim.position.y = fy;
          cg.add(rim);
        }
        for (const fx of [-0.41, 0.41]) {
          for (const fz of [-0.41, 0.41]) {
            const post = new THREE.Mesh(cratePostGeo, hoopMat);
            post.position.set(fx, 0, fz);
            cg.add(post);
          }
        }
        this.scene.add(cg);
      }
    });
  }

  private buildVegetationAndRocks(): void {
    const sandstoneMat = new THREE.MeshStandardMaterial({
      map: this.textures.sandstoneMap,
      normalMap: this.textures.rockNormalMap,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughnessMap: this.textures.rockRoughnessMap,
      aoMap: this.textures.rockAoMap,
      aoMapIntensity: 0.65,
      color: 0xffffff,
      roughness: 1.0,
      metalness: 0.02,
    });
    const uDispStrength = this.uDispStrength;
    const uDispHeightMode = this.uDispHeightMode;
    sandstoneMat.customProgramCacheKey = () => 'red-mesa-displaced-rock-v1';
    sandstoneMat.onBeforeCompile = (shader) => {
      shader.uniforms.uDispStrength = uDispStrength;
      shader.uniforms.uDispHeightMode = uDispHeightMode;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          attribute vec3 aDispVec;
          attribute float aDispNorm;
          uniform float uDispStrength;
          varying float vRockDispNorm;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          transformed += aDispVec * uDispStrength;
          vRockDispNorm = aDispNorm * clamp(uDispStrength, 0.0, 2.5);`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uDispHeightMode;
          varying float vRockDispNorm;
          vec3 rockTopoRamp(float t) {
            vec3 c0 = vec3(0.10, 0.13, 0.24);
            vec3 c1 = vec3(0.29, 0.22, 0.20);
            vec3 c2 = vec3(0.56, 0.44, 0.33);
            vec3 c3 = vec3(0.83, 0.65, 0.42);
            vec3 c4 = vec3(0.98, 0.94, 0.83);
            if (t < 0.25) return mix(c0, c1, t / 0.25);
            if (t < 0.5) return mix(c1, c2, (t - 0.25) / 0.25);
            if (t < 0.75) return mix(c2, c3, (t - 0.5) / 0.25);
            return mix(c3, c4, (t - 0.75) / 0.25);
          }`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          if (uDispHeightMode > 0.5) {
            float t = clamp(vRockDispNorm * 0.42 + 0.5, 0.0, 1.0);
            vec3 topo = rockTopoRamp(t);
            float contour = abs(fract(t * 10.0) - 0.5);
            float line = 1.0 - smoothstep(0.0, 0.06, contour);
            diffuseColor.rgb = mix(topo, vec3(0.08, 0.06, 0.05), line * 0.32);
          }`,
        );
    };
    this.rockMat = sandstoneMat;

    const buildDisplacedMesa = (
      topR: number,
      botR: number,
      height: number,
      seed: number,
      radSegs: number,
      hSegs: number,
    ): THREE.BufferGeometry => {
      const geo = new THREE.CylinderGeometry(topR, botR, height, radSegs, hSegs);
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const dispVec = new Float32Array(pos.count * 3);
      const dispNorm = new Float32Array(pos.count);
      const bakedPos = new Float32Array(pos.count * 3);

      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const r = Math.hypot(vx, vz);
        const yNorm = (vy + height * 0.5) / Math.max(0.001, height);
        const angle = Math.atan2(vz, vx);
        const d = mesaRockDisplacement(angle, yNorm, seed);
        const amp = 0.15;
        const nx = r > 0.001 ? vx / r : 0;
        const nz = r > 0.001 ? vz / r : 0;
        const dx = nx * d * amp;
        const dy = 0;
        const dz = nz * d * amp;
        dispVec[i * 3] = dx;
        dispVec[i * 3 + 1] = dy;
        dispVec[i * 3 + 2] = dz;
        dispNorm[i] = d;
        bakedPos[i * 3] = vx + dx;
        bakedPos[i * 3 + 1] = vy + dy;
        bakedPos[i * 3 + 2] = vz + dz;
      }

      // Compute shading normals from default 1.0x displaced rock profile
      const tempGeo = geo.clone();
      tempGeo.setAttribute('position', new THREE.BufferAttribute(bakedPos, 3));
      tempGeo.computeVertexNormals();
      geo.setAttribute('normal', tempGeo.attributes.normal.clone());
      tempGeo.dispose();

      geo.setAttribute('aDispVec', new THREE.BufferAttribute(dispVec, 3));
      geo.setAttribute('aDispNorm', new THREE.BufferAttribute(dispNorm, 1));
      if (geo.getAttribute('uv')) {
        geo.setAttribute('uv1', geo.getAttribute('uv').clone());
      }
      return geo;
    };

    // Stepped dramatic red-rock Mesa spires around the canyon rim with real displaced ledges
    MESA_SPIRES.forEach((m, idx) => {
      const group = new THREE.Group();
      const baseY = groundHeightAt(m.x, m.z) - 2.0;
      const lowerGeo = buildDisplacedMesa(0.86, 1.08, m.h * 0.65, idx * 1.7 + 0.5, 32, 16);
      const lower = new THREE.Mesh(lowerGeo, sandstoneMat);
      lower.scale.set(m.rx, 1, m.rz);
      lower.position.y = m.h * 0.325;
      const upperGeo = buildDisplacedMesa(0.68, 0.84, m.h * 0.45, idx * 2.3 + 4.1, 28, 12);
      const upper = new THREE.Mesh(upperGeo, sandstoneMat);
      upper.scale.set(m.rx * 0.95, 1, m.rz * 0.92);
      upper.position.y = m.h * 0.72;
      group.add(lower, upper);
      group.position.set(m.x, baseY, m.z);
      group.rotation.y = m.x * 0.13;
      this.scene.add(group);
    });

    // Tactical cover boulders with subdivided faceted displacement
    ROCK_FORMATIONS.forEach((r, idx) => {
      const bGeo = new THREE.IcosahedronGeometry(r.r, 2);
      const pos = bGeo.attributes.position as THREE.BufferAttribute;
      const dispVec = new Float32Array(pos.count * 3);
      const dispNorm = new Float32Array(pos.count);
      const bakedPos = new Float32Array(pos.count * 3);

      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const len = Math.hypot(vx, vy, vz) || 1;
        const nx = vx / len;
        const ny = vy / len;
        const nz = vz / len;
        const d = boulderRockDisplacement(nx, ny, nz, idx * 1.9 + 0.7);
        const offset = d * r.r * 0.24;
        dispVec[i * 3] = nx * offset;
        dispVec[i * 3 + 1] = ny * offset;
        dispVec[i * 3 + 2] = nz * offset;
        dispNorm[i] = d;
        bakedPos[i * 3] = vx + dispVec[i * 3];
        bakedPos[i * 3 + 1] = vy + dispVec[i * 3 + 1];
        bakedPos[i * 3 + 2] = vz + dispVec[i * 3 + 2];
      }

      const tempGeo = bGeo.clone();
      tempGeo.setAttribute('position', new THREE.BufferAttribute(bakedPos, 3));
      tempGeo.computeVertexNormals();
      bGeo.setAttribute('normal', tempGeo.attributes.normal.clone());
      tempGeo.dispose();

      bGeo.setAttribute('aDispVec', new THREE.BufferAttribute(dispVec, 3));
      bGeo.setAttribute('aDispNorm', new THREE.BufferAttribute(dispNorm, 1));
      if (bGeo.getAttribute('uv')) {
        bGeo.setAttribute('uv1', bGeo.getAttribute('uv').clone());
      }

      const g = new THREE.Mesh(bGeo, sandstoneMat);
      g.scale.set(1.12, (r.h / r.r) * 0.85, 0.96);
      g.position.set(r.x, groundHeightAt(r.x, r.z) + r.h * 0.32, r.z);
      g.rotation.set(idx * 0.3, idx * 1.1, idx * 0.15);
      g.castShadow = true;
      g.receiveShadow = true;
      this.scene.add(g);
    });

    // Swappable flora & prop biome groups (Red Mesa cacti/pines vs Ghost Town deadwood vs Boomtown timber/ore barrels)
    this.floraDesertGroup.visible = true;
    this.floraDeadwoodGroup.visible = false;
    this.floraTimberGroup.visible = false;
    this.scene.add(this.floraDesertGroup, this.floraDeadwoodGroup, this.floraTimberGroup);

    const cactusSpots = [
      { x: 16, z: 18 },
      { x: 22, z: 8 },
      { x: -24, z: 8 },
      { x: -22, z: -28 },
      { x: 14, z: -32 },
      { x: 52, z: -18 },
      { x: 48, z: 4 },
      { x: -36, z: -32 },
      { x: -34, z: 12 },
      { x: 6, z: 34 },
      { x: -8, z: 36 },
      { x: 28, z: -32 },
      { x: -28, z: -48 },
      { x: 56, z: -36 },
    ];
    cactusSpots.forEach((cs, i) => {
      const y = groundHeightAt(cs.x, cs.z);
      const s = 0.85 + (i % 4) * 0.14;
      const c = createCactus();
      c.scale.setScalar(s);
      c.rotation.y = i * 1.3;
      c.position.set(cs.x, y, cs.z);
      this.floraDesertGroup.add(c);

      const snag = createDeadwoodSnag();
      snag.scale.setScalar(s * 0.96);
      snag.rotation.y = i * 1.9 + 0.4;
      snag.position.set(cs.x, y, cs.z);
      this.floraDeadwoodGroup.add(snag);

      const ore = createOreBarrels(this.textures);
      ore.scale.setScalar(0.95 + (i % 3) * 0.15);
      ore.rotation.y = i * 1.1;
      ore.position.set(cs.x, y, cs.z);
      this.floraTimberGroup.add(ore);
    });

    const pineSpots = [
      { x: -32, z: 34 },
      { x: -38, z: 24 },
      { x: -29, z: 40 },
      { x: -19, z: 42 },
      { x: -42, z: -20 },
      { x: -38, z: -46 },
      { x: -26, z: -60 },
      { x: 10, z: -62 },
      { x: 24, z: -62 },
      { x: 56, z: -60 },
      { x: 62, z: -42 },
      { x: 48, z: 28 },
      { x: 34, z: 38 },
      { x: 22, z: 44 },
      { x: -32, z: -12 },
      { x: -46, z: 4 },
    ];
    pineSpots.forEach((ps, i) => {
      const y = groundHeightAt(ps.x, ps.z);
      const s = 0.88 + (i % 5) * 0.12;
      const p = createPineTree();
      p.scale.setScalar(s);
      p.rotation.y = i * 0.9;
      p.position.set(ps.x, y, ps.z);
      this.floraDesertGroup.add(p);

      const deadP = createDeadwoodSnag();
      deadP.scale.setScalar(s * 1.38);
      deadP.rotation.y = i * 1.5;
      deadP.position.set(ps.x, y, ps.z);
      this.floraDeadwoodGroup.add(deadP);

      const tallP = createPineTree();
      tallP.scale.set(s * 1.08, s * 1.28, s * 1.08);
      tallP.rotation.y = i * 1.2;
      tallP.position.set(ps.x, y, ps.z);
      this.floraTimberGroup.add(tallP);
    });

    // Instanced golden sagebrush shrubs
    const shrubGeo = new THREE.DodecahedronGeometry(0.42, 0);
    const shrubMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
    const shrubCount = 52;
    const shrubs = new THREE.InstancedMesh(shrubGeo, shrubMat, shrubCount);
    const shrubColors = [0x6e7342, 0x7c743e, 0x5c6638, 0x8a7244];
    let placed = 0;
    for (let i = 0; i < 160 && placed < shrubCount; i++) {
      const a = i * 2.39996;
      const rad = 18 + ((i * 19) % 58);
      const sx = Math.cos(a) * rad;
      const sz = Math.sin(a) * rad;
      if (roadBlendAt(sx, sz) > 0.18 || Math.abs(sx) < 16 && sz > -24 && sz < 16) continue;
      const sy = groundHeightAt(sx, sz) + 0.18;
      _v3a.set(sx, sy, sz);
      _quat.setFromEuler(new THREE.Euler(0, a, 0));
      const sc = 0.7 + (i % 5) * 0.22;
      _scale.set(sc * 1.25, sc * 0.75, sc * 1.1);
      _mat4.compose(_v3a, _quat, _scale);
      shrubs.setMatrixAt(placed, _mat4);
      shrubs.setColorAt(placed, _color.setHex(shrubColors[i % shrubColors.length]));
      placed++;
    }
    shrubs.count = placed;
    shrubs.computeBoundingSphere();
    this.shrubMesh = shrubs;
    this.shrubCountPlaced = placed;
    this.scene.add(shrubs);
  }

  private buildActors(): void {
    // Player protagonist — weathered leather duster, red bandana, brown Stetson
    this.playerRig = createCharacterRig({
      coatColor: 0x5c3c24,
      shirtColor: 0x38586e,
      hatColor: 0x3b2618,
      bandanaColor: 0x9c2c24,
      trouserColor: 0x2c2925,
      isPlayer: true,
      textures: this.textures,
    });
    this.py = groundHeightAt(this.px, this.pz);
    this.playerRig.group.position.set(this.px, this.py, this.pz);
    this.scene.add(this.playerRig.group);

    // Faithful Mustang "Copper"
    this.horseRig = createHorseRig(this.textures);
    this.hy = groundHeightAt(this.hx, this.hz);
    this.horseRig.group.position.set(this.hx, this.hy, this.hz);
    this.horseRig.group.rotation.y = this.hyaw;
    this.scene.add(this.horseRig.group);
  }

  private buildFxPools(): void {
    // 1. Solid instanced burst pool: velocity-stretched sparks, embers, & bouncing debris
    const sGeo = new THREE.OctahedronGeometry(0.11, 0);
    const sMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.solidBurstMesh = new THREE.InstancedMesh(sGeo, sMat, MAX_SOLID_PARTICLES);
    this.solidBurstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.solidBurstMesh.frustumCulled = false;

    for (let i = 0; i < MAX_SOLID_PARTICLES; i++) {
      this.solidParticles.push(createEmptyParticle('spark'));
      _mat4.makeScale(0, 0, 0);
      this.solidBurstMesh.setMatrixAt(i, _mat4);
      this.solidBurstMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.scene.add(this.solidBurstMesh);

    // 2. Soft billowing smoke & dust puff pool
    const smGeo = new THREE.IcosahedronGeometry(0.24, 1);
    const smMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    this.smokeBurstMesh = new THREE.InstancedMesh(smGeo, smMat, MAX_SMOKE_PARTICLES);
    this.smokeBurstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.smokeBurstMesh.frustumCulled = false;

    for (let i = 0; i < MAX_SMOKE_PARTICLES; i++) {
      this.smokeParticles.push(createEmptyParticle('smoke'));
      _mat4.makeScale(0, 0, 0);
      this.smokeBurstMesh.setMatrixAt(i, _mat4);
      this.smokeBurstMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.scene.add(this.smokeBurstMesh);

    // Floating sunlit frontier dust motes
    const mGeo = new THREE.SphereGeometry(0.06, 4, 4);
    const mMat = new THREE.MeshBasicMaterial({
      color: 0xf4d29c,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.dustMotes = new THREE.InstancedMesh(mGeo, mMat, DUST_MOTE_COUNT);
    this.dustMotes.frustumCulled = false;
    for (let i = 0; i < DUST_MOTE_COUNT; i++) {
      this.dustBase[i * 3] = (Math.random() - 0.5) * 90;
      this.dustBase[i * 3 + 1] = 0.8 + Math.random() * 8.5;
      this.dustBase[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    this.scene.add(this.dustMotes);

    // Bullet tracer line pool
    for (let i = 0; i < 8; i++) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(),
        new THREE.Vector3(),
      ]);
      const mat = new THREE.LineBasicMaterial({
        color: 0xffe49e,
        transparent: true,
        opacity: 0,
      });
      const line = new THREE.Line(geo, mat);
      line.visible = false;
      this.scene.add(line);
      this.tracers.push({ line, life: 0, maxLife: 0.09 });
    }
  }

  public applyTimeOfDay(tod: TimeOfDay): void {
    this.timeOfDay = tod;
    const uniforms = this.sky.material.uniforms;

    let elevDeg = 9.5;
    let azimDeg = 196;

    if (tod === 'golden') {
      elevDeg = 8.5;
      azimDeg = 198;
      uniforms.rayleigh.value = 3.6;
      uniforms.mieCoefficient.value = 0.028;
      uniforms.mieDirectionalG.value = 0.85;
      this.sunLight.color.setHex(0xffc988);
      this.sunLight.intensity = 2.95;
      this.hemiLight.color.setHex(0x8ba3c4);
      this.hemiLight.groundColor.setHex(0x844b2a);
      this.hemiLight.intensity = 1.05;
      this.fog.color.setHex(0xd49464);
      this.fog.density = 0.0056;
      this.scene.background = new THREE.Color(0xd49464);
      this.renderer.toneMappingExposure = 1.08;
    } else if (tod === 'noon') {
      elevDeg = 52;
      azimDeg = 165;
      uniforms.rayleigh.value = 1.3;
      uniforms.mieCoefficient.value = 0.008;
      uniforms.mieDirectionalG.value = 0.78;
      this.sunLight.color.setHex(0xfff1dc);
      this.sunLight.intensity = 3.2;
      this.hemiLight.color.setHex(0x9bc7ee);
      this.hemiLight.groundColor.setHex(0x94633e);
      this.hemiLight.intensity = 1.25;
      this.fog.color.setHex(0xdcc2a4);
      this.fog.density = 0.0042;
      this.scene.background = new THREE.Color(0xdcc2a4);
      this.renderer.toneMappingExposure = 1.02;
    } else {
      elevDeg = -8;
      azimDeg = 20;
      uniforms.rayleigh.value = 0.6;
      uniforms.mieCoefficient.value = 0.003;
      uniforms.mieDirectionalG.value = 0.7;
      this.sunLight.color.setHex(0x7c97c8);
      this.sunLight.intensity = 0.82;
      this.hemiLight.color.setHex(0x3a4d72);
      this.hemiLight.groundColor.setHex(0x281c16);
      this.hemiLight.intensity = 0.72;
      this.fog.color.setHex(0x1f2636);
      this.fog.density = 0.0075;
      this.scene.background = new THREE.Color(0x1f2636);
      this.renderer.toneMappingExposure = 1.15;
    }

    if (tod === 'midnight') {
      this.sky.visible = false;
    } else {
      this.sky.visible = true;
    }

    const phi = THREE.MathUtils.degToRad(90 - elevDeg);
    const theta = THREE.MathUtils.degToRad(azimDeg);
    _v3a.setFromSphericalCoords(1, phi, theta);
    uniforms.sunPosition.value.copy(_v3a);
    this.sunLight.position.copy(_v3a).multiplyScalar(95);

    const lanternBoost = tod === 'midnight' ? 14 : tod === 'golden' ? 6.5 : 1.5;
    this.lanternLights.forEach((l) => {
      l.intensity = lanternBoost;
    });
    this.pushHud(true);
  }

  public cycleTimeOfDay(): void {
    const order: TimeOfDay[] = ['golden', 'noon', 'midnight'];
    const next = order[(order.indexOf(this.timeOfDay) + 1) % order.length];
    this.applyTimeOfDay(next);
  }

  private clearEnemies(): void {
    this.enemies.forEach((e) => {
      this.scene.remove(e.rig.group);
      if (e.attackLine) this.scene.remove(e.attackLine);
    });
    this.enemies = [];
    this.attackTokens.clear();
    this.deadEyeMarks = [];
    this.deadEyeBurstQueue = [];
  }

  private clearLoot(): void {
    this.loot.forEach((l) => this.scene.remove(l.mesh));
    this.loot = [];
  }

  private spawnContractEnemies(index: number): void {
    this.clearEnemies();
    const spec = BOUNTY_CONTRACTS[index];
    if (!spec) return;

    this.totalEnemiesInContract = spec.enemies.length;

    spec.enemies.forEach((es, i) => {
      const ex = spec.centerX + es.dx;
      const ez = spec.centerZ + es.dz;
      const ey = groundHeightAt(ex, ez);

      const palette =
        es.archetype === 'drifter'
          ? { coat: 0x8f2920, shirt: 0x45352b, hat: 0x4a3122, bandana: 0x1d1612, trouser: 0x3b2c20 }
          : es.archetype === 'gunslinger'
          ? { coat: 0x22201e, shirt: 0x5c4738, hat: 0x1a1715, bandana: 0x8c2820, trouser: 0x241e1a }
          : { coat: 0x38322c, shirt: 0xd4c6b0, hat: 0xd9cbb0, bandana: 0x7d1c16, trouser: 0x2b241d };

      const rig = createCharacterRig({
        coatColor: palette.coat,
        shirtColor: palette.shirt,
        hatColor: palette.hat,
        bandanaColor: palette.bandana,
        trouserColor: palette.trouser,
        archetype: es.archetype,
        textures: this.textures,
      });
      rig.group.position.set(ex, ey, ez);
      const isBoss = Boolean(es.name);
      if (isBoss) rig.group.scale.setScalar(1.1);
      this.scene.add(rig.group);

      const baseHp =
        es.archetype === 'drifter' ? 68 : es.archetype === 'gunslinger' ? 84 : 96;
      const maxHp = Math.round(baseHp * (es.hpScale ?? 1));

      let attackLine: THREE.Line | undefined;
      if (es.archetype === 'sharpshooter') {
        const lineGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(),
          new THREE.Vector3(),
        ]);
        const lineMat = new THREE.LineBasicMaterial({
          color: 0xff4638,
          transparent: true,
          opacity: 0,
        });
        attackLine = new THREE.Line(lineGeo, lineMat);
        attackLine.visible = false;
        this.scene.add(attackLine);
      }

      const entity: EnemyEntity = {
        id: `c${spec.id}-e${i}`,
        name: es.name ?? (es.archetype === 'drifter' ? 'Outlaw Drifter' : es.archetype === 'gunslinger' ? 'Gang Gunslinger' : 'Ridge Sharpshooter'),
        archetype: es.archetype,
        rig,
        x: ex,
        y: ey,
        z: ez,
        yaw: Math.atan2(this.px - ex, this.pz - ez),
        vx: 0,
        vz: 0,
        hp: maxHp,
        maxHp,
        alive: true,
        koTimer: 0,
        hitFlash: 0,
        strafeDir: i % 2 === 0 ? 1 : -1,
        strafeTimer: 1.5 + Math.random() * 2,
        fireCooldown: 1.2 + Math.random() * 1.4,
        telegraphTimer: 0,
        telegraphDuration: es.archetype === 'sharpshooter' ? 0.72 : 0.48,
        attackLine,
        homeX: ex,
        homeZ: ez,
        walkPhase: Math.random() * Math.PI * 2,
        isBoss,
      };
      rig.hitMeshes.forEach((m) => {
        m.userData.enemyId = entity.id;
      });
      this.enemies.push(entity);
    });

    this.updateBountyBeaconPosition();
  }

  private updateBountyBeaconPosition(): void {
    const spec = BOUNTY_CONTRACTS[this.contractIndex];
    if (!spec || !this.bountyBeacon) {
      if (this.bountyBeacon) this.bountyBeacon.visible = false;
      return;
    }
    this.bountyBeacon.visible = true;
    this.bountyBeacon.position.set(
      spec.centerX,
      groundHeightAt(spec.centerX, spec.centerZ),
      spec.centerZ,
    );
  }

  public startGame(): void {
    this.audio.unlock();
    this.keys.clear();
    this.justPressed.clear();
    this.clearLoot();

    // Reset player & horse cleanly
    this.px = PLAYER_SPAWN.x;
    this.pz = PLAYER_SPAWN.z;
    this.py = groundHeightAt(this.px, this.pz);
    this.pyaw = PLAYER_SPAWN.yaw;
    this.camYaw = 0;
    this.camPitch = 0.14;
    this.pvx = 0;
    this.pvz = 0;

    this.hx = HORSE_SPAWN.x;
    this.hz = HORSE_SPAWN.z;
    this.hy = groundHeightAt(this.hx, this.hz);
    this.hyaw = HORSE_SPAWN.yaw;
    this.hSpeed = 0;
    this.mounted = false;
    this.horseSummoned = false;
    this.horseWhistleCooldown = 0;

    this.playerRig.group.parent?.remove(this.playerRig.group);
    this.scene.add(this.playerRig.group);
    this.playerRig.group.position.set(this.px, this.py, this.pz);
    this.playerRig.group.rotation.set(0, this.pyaw, 0);
    this.pWalkPhase = 0;
    this.resetRigPose(this.playerRig);
    this.deformField.clear();
    this.deformField.seedFrontierTrails();
    this.deformTex.needsUpdate = true;
    this.horseRig.group.position.set(this.hx, this.hy, this.hz);
    this.horseRig.group.rotation.set(0, this.hyaw, 0);

    this.health = 100;
    this.healthGhost = 100;
    this.stamina = 100;
    this.deadEye = 100;
    this.deadEyeActive = false;
    this.deadEyeMarks = [];
    this.deadEyeBurstQueue = [];
    this.weaponId = 'revolver';
    this.ammoByWeapon = {
      revolver: WEAPONS.revolver.magSize,
      repeater: WEAPONS.repeater.magSize,
    };
    this.reloading = false;
    this.reloadTimer = 0;
    this.fireCooldown = 0;
    this.tonics = 2;
    this.cash = 0;
    this.kills = 0;
    this.honor = 25;
    this.wanted = 0;
    this.elapsedSec = 0;
    this.hitstopTimer = 0;
    this.cameraTrauma = 0;
    this.damageFlash = 0;
    this.hitMarkerAlpha = 0;
    this.runSummary = null;
    this.contractIndex = 0;
    this.camInitialized = false;

    this.switchWeapon('revolver');
    this.spawnContractEnemies(0);
    this.showBanner(
      'New Contract',
      `Follow the gold beacon east to ${BOUNTY_CONTRACTS[0].locationName}`,
      'gold',
      3.8,
    );
    this.setState('playing');
  }

  public togglePause(): void {
    if (this.gameState === 'playing') {
      this.keys.clear();
      this.deadEyeActive = false;
      this.setState('paused');
    } else if (this.gameState === 'paused') {
      this.keys.clear();
      this.setState('playing');
    }
  }

  public returnToTitle(): void {
    this.keys.clear();
    this.deadEyeActive = false;
    this.setState('title');
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.pushHud(true);
  }

  public switchWeapon(id: WeaponId): void {
    if (this.weaponId === id && this.reloading) return;
    this.weaponId = id;
    this.reloading = false;
    this.reloadTimer = 0;
    this.deadEyeMarks = [];
    this.playerRig.revolverMesh.visible = id === 'revolver';
    this.playerRig.repeaterMesh.visible = id === 'repeater';
    this.audio.playReloadClick();
    this.pushHud(true);
  }

  public drinkTonic(): void {
    if (this.gameState !== 'playing' || this.tonics <= 0) return;
    if (this.health >= this.maxHealth && this.deadEye >= this.maxDeadEye) return;
    this.tonics -= 1;
    this.health = Math.min(this.maxHealth, this.health + 55);
    this.deadEye = Math.min(this.maxDeadEye, this.deadEye + 45);
    this.stamina = Math.min(this.maxStamina, this.stamina + 45);
    this.audio.playPickup('tonic');
    this.showBanner('Snake Oil Tonic', 'Health & Dead Eye restored', 'neutral', 1.8);
    this.pushHud(true);
  }

  private showBanner(
    title: string,
    subtitle: string,
    tone: 'neutral' | 'gold' | 'crimson',
    durationSec: number,
  ): void {
    this.banner = {
      title,
      subtitle,
      tone,
      expiresAt: this.worldTime + durationSec,
    };
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleFocusLoss);
    document.addEventListener('visibilitychange', this.handleFocusLoss);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    dom.addEventListener('contextmenu', this.handleContextMenu);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.pushHud(true);
  };

  private handleFocusLoss = (): void => {
    this.keys.clear();
    this.justPressed.clear();
    this.isDragging = false;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)
    ) {
      e.preventDefault();
    }

    if (code === 'KeyV') {
      this.toggleDepthMap();
      return;
    }

    if (code === 'KeyX') {
      this.toggleDisplacementPanel();
      return;
    }

    if (code === 'KeyB') {
      this.toggleAssetSwapPanel();
      return;
    }

    if (this.gameState === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startGame();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.gameState === 'playing' || this.gameState === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (code === 'KeyT' && this.gameState === 'playing') {
      this.cycleTimeOfDay();
      return;
    }

    if (!this.keys.has(code)) {
      this.justPressed.add(code);
    }
    this.keys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.gameState !== 'playing') return;
    this.audio.unlock();

    if (e.button === 2) {
      this.toggleDeadEye();
      return;
    }

    if (e.button === 0) {
      if (!this.pointerLocked) {
        this.isDragging = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        // Try pointer lock gracefully (headless browsers may reject silently)
        try {
          this.renderer.domElement.requestPointerLock?.();
        } catch {
          // ignore
        }
      }
      this.triggerPrimaryFire();
    }
  };

  private handleMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.isDragging = false;
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.gameState !== 'playing') return;
    const sens = this.deadEyeActive ? 0.0018 : 0.0028;

    if (this.pointerLocked) {
      this.camYaw -= e.movementX * sens;
      this.camPitch = clamp(this.camPitch + e.movementY * sens, -0.32, 0.58);
    } else if (this.isDragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.camYaw -= dx * 0.0055;
      this.camPitch = clamp(this.camPitch + dy * 0.0045, -0.32, 0.58);
    }
  };

  private toggleDeadEye(): void {
    if (this.gameState !== 'playing') return;
    if (this.deadEyeActive) {
      this.releaseDeadEye();
    } else if (this.deadEye >= 14 && !this.reloading) {
      this.deadEyeActive = true;
      this.deadEyeMarks = [];
      this.audio.playDeadEyeEnter();
      this.pushHud(true);
    }
  }

  private releaseDeadEye(): void {
    this.deadEyeActive = false;
    if (this.deadEyeMarks.length > 0) {
      this.deadEyeBurstQueue = [...this.deadEyeMarks];
      this.deadEyeBurstTimer = 0.01;
      this.deadEyeMarks = [];
    }
    this.pushHud(true);
  }

  private triggerPrimaryFire(): void {
    if (this.gameState !== 'playing') return;
    if (this.deadEyeActive) {
      // If marks exist, unleash barrage immediately! Otherwise fire straight at reticle
      if (this.deadEyeMarks.length > 0) {
        this.releaseDeadEye();
      } else {
        this.fireShot(null);
        this.deadEyeActive = false;
      }
      return;
    }
    if (this.fireCooldown > 0 || this.reloading) return;
    this.fireShot(null);
  }

  private startReload(): void {
    const spec = WEAPONS[this.weaponId];
    if (this.reloading || this.ammoByWeapon[this.weaponId] >= spec.magSize) return;
    this.reloading = true;
    this.reloadTimer = spec.reloadTime;
    this.deadEyeActive = false;
    this.deadEyeMarks = [];
    this.audio.playReloadClick();
    this.pushHud(true);
  }

  private fireShot(forcedEnemyId: string | null): void {
    const spec = WEAPONS[this.weaponId];
    if (this.ammoByWeapon[this.weaponId] <= 0) {
      this.startReload();
      return;
    }

    this.ammoByWeapon[this.weaponId] -= 1;
    this.fireCooldown = forcedEnemyId ? 0.11 : spec.fireCooldown;
    this.recoilPitch += spec.recoilKick;
    this.reticleSpread = Math.min(1, this.reticleSpread + 0.55);
    this.cameraTrauma = Math.min(1, this.cameraTrauma + (this.weaponId === 'repeater' ? 0.34 : 0.24));
    this.audio.playGunshot(this.weaponId, 0);

    // Muzzle origin in world space + multi-layered flash/sparks/gunsmoke burst
    this.playerRig.muzzlePoint.getWorldPosition(_v3a);
    this.camera.getWorldDirection(_v3b);
    this.spawnMuzzleBurst(_v3a.x, _v3a.y, _v3a.z, _v3b.x, _v3b.y, _v3b.z, this.weaponId === 'repeater' ? 1.25 : 1.0);

    // Determine hit target
    let hitEnemy: EnemyEntity | null = null;
    let isHeadshot = false;
    let endX = _v3a.x;
    let endY = _v3a.y;
    let endZ = _v3a.z;
    let hitDist = spec.range;

    if (forcedEnemyId) {
      const target = this.enemies.find((e) => e.id === forcedEnemyId && e.alive);
      if (target) {
        hitEnemy = target;
        isHeadshot = true;
        endX = target.x;
        endY = target.y + 1.65;
        endZ = target.z;
        hitDist = Math.hypot(endX - _v3a.x, endZ - _v3a.z);
      }
    } else {
      this.raycaster.setFromCamera(this.ndcCenter, this.camera);
      this.raycaster.far = spec.range;
      const targets: THREE.Object3D[] = [];
      this.enemies.forEach((e) => {
        if (e.alive) targets.push(...e.rig.hitMeshes);
      });
      const hits = this.raycaster.intersectObjects(targets, false);
      if (hits.length > 0) {
        const hit = hits[0];
        const enemyId = hit.object.userData.enemyId as string | undefined;
        hitEnemy = this.enemies.find((e) => e.id === enemyId && e.alive) ?? null;
        isHeadshot = Boolean(hit.object.userData.isHead);
        endX = hit.point.x;
        endY = hit.point.y;
        endZ = hit.point.z;
        hitDist = hit.distance;
      } else {
        let hitGround = false;
        if (this.terrainMesh) {
          this.raycaster.far = spec.range;
          const groundHits = this.raycaster.intersectObject(this.terrainMesh, false);
          if (groundHits.length > 0) {
            const gh = groundHits[0];
            endX = gh.point.x;
            endY = gh.point.y;
            endZ = gh.point.z;
            hitDist = gh.distance;
            hitGround = true;
          }
        }
        if (!hitGround) {
          endX = this.raycaster.ray.origin.x + this.raycaster.ray.direction.x * 55;
          endY = Math.max(0.2, this.raycaster.ray.origin.y + this.raycaster.ray.direction.y * 55);
          endZ = this.raycaster.ray.origin.z + this.raycaster.ray.direction.z * 55;
        }
      }
    }

    this.spawnTracer(_v3a.x, _v3a.y, _v3a.z, endX, endY, endZ, forcedEnemyId ? 0xffd166 : 0xffe9b5);

    if (hitEnemy) {
      const dmg = computeShotDamage(this.weaponId, hitDist, isHeadshot);
      this.damageEnemy(hitEnemy, dmg, isHeadshot, endX, endY, endZ, spec.knockback);
    } else {
      const isRepeater = this.weaponId === 'repeater';
      this.deformField.stampCrater(
        endX,
        endZ,
        isRepeater ? 1.2 : 0.96,
        isRepeater ? 1.05 : 0.8,
        0.88,
      );
      this.spawnDirtImpactBurst(endX, endY, endZ, isRepeater ? 1.3 : 1.0);
    }

    if (this.ammoByWeapon[this.weaponId] === 0 && !forcedEnemyId) {
      this.startReload();
    }
    this.pushHud(true);
  }

  private damageEnemy(
    e: EnemyEntity,
    dmg: number,
    isHeadshot: boolean,
    hx: number,
    hy: number,
    hz: number,
    knockback: number,
  ): void {
    e.hp = Math.max(0, e.hp - dmg);
    e.hitFlash = 0.08;
    const dx = e.x - this.px;
    const dz = e.z - this.pz;
    const len = Math.hypot(dx, dz) || 1;
    e.vx += (dx / len) * knockback;
    e.vz += (dz / len) * knockback;

    // Slight Dead Eye refill on accurate hits
    this.deadEye = Math.min(this.maxDeadEye, this.deadEye + (isHeadshot ? 12 : 6));

    const killed = e.hp <= 0;
    this.hitMarkerAlpha = 1.0;
    this.hitMarkerKill = killed;
    this.audio.playHitMarker(killed);

    this.spawnHitBurst(hx, hy, hz, isHeadshot, killed);

    if (killed) {
      e.alive = false;
      e.koTimer = 0.45;
      this.attackTokens.delete(e.id);
      if (e.attackLine) e.attackLine.visible = false;
      if (e.rig.glintMesh) e.rig.glintMesh.material.opacity = 0;
      if (e.rig.hpBarBg) e.rig.hpBarBg.visible = false;
      if (e.rig.hpBarFill) e.rig.hpBarFill.visible = false;

      this.kills += 1;
      this.honor = adjustHonor(this.honor, 6);
      this.hitstopTimer = 0.045;
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.3);
      this.deformField.stampBodyImpact(e.x, e.z, e.yaw);

      // Drop loot bag
      this.spawnLoot(e.x, e.z, 'cash', e.isBoss ? 35 : 12 + Math.floor(Math.random() * 12));
      if (Math.random() < (e.isBoss ? 1.0 : 0.45)) {
        this.spawnLoot(e.x + 0.85, e.z + 0.4, 'tonic', 1);
      }

      this.checkContractCompletion();
    } else if (e.rig.hpBarBg && e.rig.hpBarFill) {
      e.rig.hpBarBg.visible = true;
      e.rig.hpBarFill.visible = true;
      const frac = clamp(e.hp / e.maxHp, 0, 1);
      e.rig.hpBarFill.scale.x = frac;
      e.rig.hpBarFill.position.x = -(1 - frac) * 0.345;
    }
  }

  private checkContractCompletion(): void {
    const alive = this.enemies.filter((e) => e.alive).length;
    if (alive > 0) return;

    const spec = BOUNTY_CONTRACTS[this.contractIndex];
    this.cash += spec.reward;
    this.honor = adjustHonor(this.honor, 12);
    this.audio.playBountyFanfare();
    this.spawnGoldFountain(this.px, this.py + 1.2, this.pz, 28, 1.35);

    if (this.contractIndex < BOUNTY_CONTRACTS.length - 1) {
      this.contractIndex += 1;
      const next = BOUNTY_CONTRACTS[this.contractIndex];
      this.showBanner(
        `Bounty Claimed · +$${spec.reward}`,
        `Next: ${next.name} at ${next.locationName}`,
        'gold',
        4.5,
      );
      this.spawnContractEnemies(this.contractIndex);
    } else {
      // All 3 contracts cleared — Victory!
      const merged = mergeBestRecord(this.bestRecord, this.cash, this.kills, this.elapsedSec, true);
      this.bestRecord = merged;
      saveBestRecord(merged);
      this.runSummary = {
        outcome: 'victory',
        cash: this.cash,
        kills: this.kills,
        contractsCleared: BOUNTY_CONTRACTS.length,
        totalContracts: BOUNTY_CONTRACTS.length,
        honor: this.honor,
        elapsedSec: this.elapsedSec,
        bestCash: merged.bestCash,
        bestKills: merged.bestKills,
      };
      this.deadEyeActive = false;
      this.setState('victory');
    }
  }

  private spawnLoot(x: number, z: number, kind: 'cash' | 'tonic', value: number): void {
    const g = new THREE.Group();
    const y = groundHeightAt(x, z);
    if (kind === 'cash') {
      const bag = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.28, 0),
        new THREE.MeshStandardMaterial({
          color: 0xe3b145,
          metalness: 0.72,
          roughness: 0.28,
          emissive: 0x7a5110,
          emissiveIntensity: 0.45,
        }),
      );
      bag.position.y = 0.42;
      g.add(bag);
    } else {
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.18, 0.44, 8),
        new THREE.MeshStandardMaterial({
          color: 0x3fa36d,
          roughness: 0.22,
          metalness: 0.18,
          emissive: 0x165e39,
          emissiveIntensity: 0.5,
        }),
      );
      bottle.position.y = 0.42;
      const cork = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.12, 8),
        new THREE.MeshStandardMaterial({ color: 0xa67442, roughness: 0.85 }),
      );
      cork.position.y = 0.68;
      g.add(bottle, cork);
    }
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.textures.glowTex,
        color: kind === 'cash' ? 0xf7c954 : 0x5be091,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    glow.position.y = 0.42;
    glow.scale.set(1.2, 1.2, 1);
    g.add(glow);

    g.position.set(x, y, z);
    this.scene.add(g);
    this.loot.push({
      id: `loot-${this.worldTime}-${Math.random()}`,
      kind,
      value,
      x,
      y,
      z,
      mesh: g,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private spawnTracer(
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    colorHex: number,
  ): void {
    const t = this.tracers.find((tr) => tr.life <= 0) ?? this.tracers[0];
    const attr = t.line.geometry.attributes.position as THREE.BufferAttribute;
    attr.setXYZ(0, x1, y1, z1);
    attr.setXYZ(1, x2, y2, z2);
    attr.needsUpdate = true;
    (t.line.material as THREE.LineBasicMaterial).color.setHex(colorHex);
    (t.line.material as THREE.LineBasicMaterial).opacity = 0.9;
    t.line.visible = true;
    t.life = t.maxLife;
  }

  private emitParticle(
    kind: ParticleKind,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    startScale: number,
    endScale: number,
    startHex: number,
    endHex: number,
    gravity: number,
    drag: number,
    bounce = 0,
    stretch = 0,
  ): void {
    const isSoft = kind === 'smoke' || kind === 'dust';
    const pool = isSoft ? this.smokeParticles : this.solidParticles;
    const maxLen = isSoft ? MAX_SMOKE_PARTICLES : MAX_SOLID_PARTICLES;
    const idx = isSoft ? this.smokeCursor : this.solidCursor;
    if (isSoft) {
      this.smokeCursor = (this.smokeCursor + 1) % maxLen;
    } else {
      this.solidCursor = (this.solidCursor + 1) % maxLen;
    }
    const p = pool[idx];
    const [sr, sg, sb] = hexToRgbNorm(startHex);
    const [er, eg, eb] = hexToRgbNorm(endHex);
    p.active = true;
    p.kind = kind;
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.rx = Math.random() * Math.PI * 2;
    p.ry = Math.random() * Math.PI * 2;
    p.rz = Math.random() * Math.PI * 2;
    p.avx = (Math.random() - 0.5) * (kind === 'debris' ? 14 : 3.5);
    p.avy = (Math.random() - 0.5) * (kind === 'debris' ? 14 : 3.5);
    p.avz = (Math.random() - 0.5) * (kind === 'debris' ? 14 : 3.5);
    p.life = life;
    p.maxLife = life;
    p.startScale = startScale;
    p.endScale = endScale;
    p.startR = sr;
    p.startG = sg;
    p.startB = sb;
    p.endR = er;
    p.endG = eg;
    p.endB = eb;
    p.gravity = gravity;
    p.drag = drag;
    p.bounce = bounce;
    p.stretch = stretch;
  }

  private spawnMuzzleBurst(
    x: number,
    y: number,
    z: number,
    dirX: number,
    dirY: number,
    dirZ: number,
    power = 1.0,
  ): void {
    const sparkCount = Math.round(9 * power);
    for (let i = 0; i < sparkCount; i++) {
      const spd = (5.5 + Math.random() * 8.5) * power;
      const spread = 0.28 + Math.random() * 0.22;
      this.emitParticle(
        'spark',
        x,
        y,
        z,
        (dirX + (Math.random() - 0.5) * spread) * spd,
        (dirY + (Math.random() - 0.45) * spread) * spd,
        (dirZ + (Math.random() - 0.5) * spread) * spd,
        0.16 + Math.random() * 0.16,
        0.85 * power,
        0.05,
        0xfff4bd,
        0xd94816,
        9.0,
        3.2,
        0.2,
        0.26,
      );
    }
    // Hot muzzle smoke puffs billowing forward & rising lazily
    const smokeCount = Math.round(5 * power);
    for (let i = 0; i < smokeCount; i++) {
      const spd = (1.6 + Math.random() * 2.2) * power;
      this.emitParticle(
        'smoke',
        x + dirX * 0.15,
        y + dirY * 0.15,
        z + dirZ * 0.15,
        (dirX + (Math.random() - 0.5) * 0.55) * spd,
        dirY * spd + 0.8 + Math.random() * 0.9,
        (dirZ + (Math.random() - 0.5) * 0.55) * spd,
        0.48 + Math.random() * 0.42,
        0.38 * power,
        1.75 * power,
        0xf2e3cb,
        0x786e66,
        -0.55,
        2.6,
      );
    }
  }

  private spawnDirtImpactBurst(x: number, y: number, z: number, power = 1.0): void {
    // Vertical sand geyser cloud
    const dustCount = Math.round(7 * power);
    for (let i = 0; i < dustCount; i++) {
      this.emitParticle(
        'dust',
        x + (Math.random() - 0.5) * 0.35,
        y + 0.08,
        z + (Math.random() - 0.5) * 0.35,
        (Math.random() - 0.5) * 2.6 * power,
        (2.4 + Math.random() * 2.8) * power,
        (Math.random() - 0.5) * 2.6 * power,
        0.55 + Math.random() * 0.48,
        0.55 * power,
        2.25 * power,
        0xd6ad80,
        0x8a6445,
        1.2,
        2.1,
      );
    }
    // Tumbling bouncing dirt clods & pebbles
    const debrisCount = Math.round(9 * power);
    for (let i = 0; i < debrisCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = (1.6 + Math.random() * 3.4) * power;
      this.emitParticle(
        'debris',
        x,
        y + 0.1,
        z,
        Math.cos(ang) * rad,
        (3.8 + Math.random() * 4.4) * power,
        Math.sin(ang) * rad,
        0.72 + Math.random() * 0.55,
        0.55 + Math.random() * 0.55,
        0.2,
        0x6e472c,
        0x3b2416,
        16.0,
        0.65,
        0.42,
      );
    }
    // Crisp hot ricochet sparks
    const sparkCount = Math.round(5 * power);
    for (let i = 0; i < sparkCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = (3.0 + Math.random() * 4.2) * power;
      this.emitParticle(
        'spark',
        x,
        y + 0.12,
        z,
        Math.cos(ang) * rad,
        (2.6 + Math.random() * 3.8) * power,
        Math.sin(ang) * rad,
        0.22 + Math.random() * 0.2,
        0.65,
        0.04,
        0xffe49e,
        0xc4481c,
        12.0,
        1.5,
        0.48,
        0.2,
      );
    }
  }

  private spawnHitBurst(x: number, y: number, z: number, isHeadshot: boolean, killed: boolean): void {
    const count = killed ? 20 : 10;
    const startHex = isHeadshot ? 0xfff099 : 0xff6247;
    const endHex = isHeadshot ? 0xd96b1c : 0x6e1410;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.15) * (killed ? 7.5 : 5.0);
      const rad = (2.2 + Math.random() * (killed ? 5.6 : 3.5));
      this.emitParticle(
        'spark',
        x,
        y,
        z,
        Math.cos(ang) * rad,
        elev + 1.8,
        Math.sin(ang) * rad,
        killed ? 0.34 + Math.random() * 0.28 : 0.2 + Math.random() * 0.16,
        isHeadshot ? 0.95 : 0.72,
        0.04,
        startHex,
        endHex,
        11.5,
        2.0,
        0.35,
        0.22,
      );
    }
    if (killed) {
      // Dramatic takedown smoke & dust ring
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2 + Math.random() * 0.3;
        const spd = 2.0 + Math.random() * 2.4;
        this.emitParticle(
          'dust',
          x + Math.cos(ang) * 0.25,
          y - 0.35,
          z + Math.sin(ang) * 0.25,
          Math.cos(ang) * spd,
          1.4 + Math.random() * 1.9,
          Math.sin(ang) * spd,
          0.68 + Math.random() * 0.45,
          0.65,
          2.6,
          isHeadshot ? 0xf2cfa0 : 0xc79d76,
          0x5c4635,
          0.8,
          2.4,
        );
      }
      for (let i = 0; i < 6; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 2.4 + Math.random() * 3.0;
        this.emitParticle(
          'debris',
          x,
          y - 0.2,
          z,
          Math.cos(ang) * spd,
          3.2 + Math.random() * 3.0,
          Math.sin(ang) * spd,
          0.6 + Math.random() * 0.4,
          0.55,
          0.18,
          0x4a2f1f,
          0x21140d,
          14.0,
          0.7,
          0.4,
        );
      }
    } else {
      this.emitParticle(
        'smoke',
        x,
        y,
        z,
        (Math.random() - 0.5) * 1.4,
        1.1,
        (Math.random() - 0.5) * 1.4,
        0.38,
        0.36,
        1.35,
        isHeadshot ? 0xffe4b3 : 0xd6a68d,
        0x5a4a42,
        -0.4,
        2.5,
      );
    }
  }

  private spawnDustKick(x: number, y: number, z: number, power = 0.7): void {
    const puffCount = power > 0.9 ? 2 : 1;
    for (let i = 0; i < puffCount; i++) {
      this.emitParticle(
        'dust',
        x + (Math.random() - 0.5) * 0.18,
        y + 0.06,
        z + (Math.random() - 0.5) * 0.18,
        (Math.random() - 0.5) * 1.4 * power,
        (0.8 + Math.random() * 1.1) * power,
        (Math.random() - 0.5) * 1.4 * power,
        0.46 + Math.random() * 0.28,
        0.32 * power,
        1.35 * power,
        0xd1ab82,
        0x997352,
        0.2,
        2.2,
      );
    }
    const gritCount = power > 0.85 ? 2 : 1;
    for (let i = 0; i < gritCount; i++) {
      this.emitParticle(
        'debris',
        x,
        y + 0.05,
        z,
        (Math.random() - 0.5) * 2.2 * power,
        (1.6 + Math.random() * 1.8) * power,
        (Math.random() - 0.5) * 2.2 * power,
        0.42 + Math.random() * 0.24,
        0.3 + Math.random() * 0.2,
        0.1,
        0x7a5134,
        0x472d1b,
        13.0,
        0.6,
        0.35,
      );
    }
  }

  private spawnGoldFountain(x: number, y: number, z: number, count = 16, power = 1.0): void {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const rad = (1.2 + Math.random() * 3.2) * power;
      this.emitParticle(
        'ember',
        x,
        y,
        z,
        Math.cos(ang) * rad,
        (3.2 + Math.random() * 3.8) * power,
        Math.sin(ang) * rad,
        0.55 + Math.random() * 0.5,
        0.72 * power,
        0.04,
        0xfff6c4,
        0xd98a22,
        6.5,
        1.1,
        0.45,
        0.14,
      );
    }
    this.emitParticle(
      'smoke',
      x,
      y + 0.2,
      z,
      0,
      1.6,
      0,
      0.7,
      0.55,
      2.2,
      0xffdf99,
      0x99733b,
      -0.6,
      1.8,
    );
  }

  private resetRigPose(rig: CharacterRig): void {
    rig.body.position.y = 0;
    rig.body.rotation.set(0, 0, 0);
    rig.head.rotation.set(0, 0, 0);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);
    rig.leftShin.rotation.set(0, 0, 0);
    rig.rightShin.rotation.set(0, 0, 0);
    rig.leftArm.rotation.set(0, 0, 0);
    rig.rightArm.rotation.set(0.45, 0, 0);
    rig.leftForearm.rotation.set(0.14, 0, 0);
    rig.rightForearm.rotation.set(0.42, 0, 0);
    rig.coatTail.rotation.set(-0.05, 0, 0);
  }

  private applyGaitPose(
    rig: CharacterRig,
    pose: GaitPose,
    simDt: number,
    armDamp = 14,
  ): void {
    rig.body.position.y = THREE.MathUtils.damp(rig.body.position.y, pose.bodyBobY, 16, simDt);
    rig.body.rotation.x = THREE.MathUtils.damp(rig.body.rotation.x, pose.bodyPitch, 14, simDt);
    rig.body.rotation.y = THREE.MathUtils.damp(rig.body.rotation.y, pose.bodyYaw, 14, simDt);
    rig.body.rotation.z = THREE.MathUtils.damp(rig.body.rotation.z, pose.bodyRoll, 14, simDt);
    rig.head.rotation.x = THREE.MathUtils.damp(rig.head.rotation.x, pose.headPitch, 14, simDt);
    rig.head.rotation.y = THREE.MathUtils.damp(rig.head.rotation.y, pose.headYaw, 14, simDt);

    rig.leftLeg.rotation.x = THREE.MathUtils.damp(rig.leftLeg.rotation.x, pose.leftHipX, 18, simDt);
    rig.rightLeg.rotation.x = THREE.MathUtils.damp(rig.rightLeg.rotation.x, pose.rightHipX, 18, simDt);
    rig.leftLeg.rotation.z = THREE.MathUtils.damp(rig.leftLeg.rotation.z, 0, 14, simDt);
    rig.rightLeg.rotation.z = THREE.MathUtils.damp(rig.rightLeg.rotation.z, 0, 14, simDt);
    rig.leftShin.rotation.x = THREE.MathUtils.damp(rig.leftShin.rotation.x, pose.leftKneeX, 18, simDt);
    rig.rightShin.rotation.x = THREE.MathUtils.damp(rig.rightShin.rotation.x, pose.rightKneeX, 18, simDt);

    rig.leftArm.rotation.x = THREE.MathUtils.damp(rig.leftArm.rotation.x, pose.leftShoulderX, 16, simDt);
    rig.leftForearm.rotation.x = THREE.MathUtils.damp(rig.leftForearm.rotation.x, pose.leftElbowX, 16, simDt);
    rig.rightArm.rotation.x = THREE.MathUtils.damp(rig.rightArm.rotation.x, pose.rightShoulderX, armDamp, simDt);
    rig.rightForearm.rotation.x = THREE.MathUtils.damp(rig.rightForearm.rotation.x, pose.rightElbowX, armDamp, simDt);

    rig.coatTail.rotation.x = THREE.MathUtils.damp(rig.coatTail.rotation.x, pose.coatTailX, 12, simDt);
    rig.coatTail.rotation.z = THREE.MathUtils.damp(rig.coatTail.rotation.z, pose.coatTailZ, 12, simDt);
  }

  private handleMountOrDismount(): void {
    if (this.mounted) {
      this.mounted = false;
      // Reparent player back to world cleanly beside horse
      this.scene.add(this.playerRig.group);
      const sideX = this.hx - Math.cos(this.hyaw) * 1.5;
      const sideZ = this.hz + Math.sin(this.hyaw) * 1.5;
      const res = resolveWorldCollisions(
        sideX,
        sideZ,
        0.55,
        STATIC_COLLIDERS.boxes,
        STATIC_COLLIDERS.circles,
      );
      this.px = res.x;
      this.pz = res.z;
      this.py = groundHeightAt(this.px, this.pz);
      this.pyaw = this.hyaw;
      this.playerRig.group.position.set(this.px, this.py, this.pz);
      this.playerRig.group.rotation.set(0, this.pyaw, 0);
      this.resetRigPose(this.playerRig);
      this.hSpeed *= 0.2;
      this.audio.playHoofbeat(0.7);
      this.pushHud(true);
      return;
    }

    const dist = Math.hypot(this.px - this.hx, this.pz - this.hz);
    if (dist < 4.5) {
      this.mounted = true;
      this.horseSummoned = false;
      this.horseRig.riderAnchor.add(this.playerRig.group);
      this.playerRig.group.position.set(0, 0, 0);
      this.playerRig.group.rotation.set(0, 0, 0);
      this.playerRig.body.position.y = 0;
      this.playerRig.body.rotation.set(0, 0, 0);
      this.playerRig.head.rotation.set(0, 0, 0);
      this.playerRig.leftLeg.rotation.set(-0.35, 0, 0.48);
      this.playerRig.rightLeg.rotation.set(-0.35, 0, -0.48);
      this.playerRig.leftShin.rotation.x = -0.82;
      this.playerRig.rightShin.rotation.x = -0.82;
      this.playerRig.leftArm.rotation.x = 0.55;
      this.playerRig.leftForearm.rotation.x = 0.52;
      this.playerRig.coatTail.rotation.set(-0.38, 0, 0);
      this.audio.playHoofbeat(0.95);
      this.showBanner('Mounted Copper', 'Shift to Gallop · E to Dismount', 'neutral', 2.0);
      this.pushHud(true);
    } else {
      this.whistleForHorse();
    }
  }

  private whistleForHorse(): void {
    if (this.mounted || this.horseWhistleCooldown > 0) return;
    this.horseSummoned = true;
    this.horseWhistleCooldown = 2.0;
    this.audio.playWhistle();
    this.showBanner('Called Copper', 'Your horse is riding over', 'neutral', 1.8);
  }

  private updateTitleCamera(realDt: number): void {
    this.titleTime += realDt;
    const sway = Math.sin(this.titleTime * 0.14) * 0.16;
    const cx = -3.8 + sway * 6.5;
    const cz = 31.5 + Math.cos(this.titleTime * 0.12) * 2.0;
    const cy = 4.6 + Math.sin(this.titleTime * 0.25) * 0.4;
    this.camera.position.set(cx, cy, cz);
    this.camera.lookAt(-9.2, 6.0, -14);
  }

  private tick = (now: number): void => {
    if (this.disposed) return;

    const rawDt = Math.min((now - this.lastTimestamp) / 1000, 0.05);
    this.lastTimestamp = now;
    const realDt = Math.max(0.001, rawDt);
    this.worldTime += realDt;

    if (this.gameState === 'title') {
      this.updateTitleCamera(realDt);
      this.updateAmbientFx(realDt);
      this.updateHorseIdle(realDt);
    } else if (this.gameState === 'playing') {
      this.updatePlaying(realDt);
    }

    if (this.deformField.consumeDirty()) {
      this.deformTex.needsUpdate = true;
    }

    if (this.depthSettings.enabled) {
      this.renderDepthPass();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick(performance.now()));
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public toggleDepthMap(): void {
    const nextEnabled = !this.depthSettings.enabled;
    this.depthSettings = {
      ...this.depthSettings,
      enabled: nextEnabled,
    };
    if (nextEnabled) {
      if (this.displacementSettings.panelOpen) {
        this.displacementSettings = { ...this.displacementSettings, panelOpen: false };
      }
      if (this.assetSwapSettings.panelOpen) {
        this.assetSwapSettings = { ...this.assetSwapSettings, panelOpen: false };
      }
    }
    this.syncDepthUniforms();
    this.pushHud(true);
  }

  public updateDepthSettings(patch: Partial<DepthSettings>): void {
    this.depthSettings = { ...this.depthSettings, ...patch };
    this.syncDepthUniforms();
    this.pushHud(true);
  }

  public toggleDisplacementPanel(): void {
    const nextOpen = !this.displacementSettings.panelOpen;
    this.displacementSettings = { ...this.displacementSettings, panelOpen: nextOpen };
    if (nextOpen) {
      if (this.depthSettings.enabled) {
        this.depthSettings = { ...this.depthSettings, enabled: false };
        this.syncDepthUniforms();
      }
      if (this.assetSwapSettings.panelOpen) {
        this.assetSwapSettings = { ...this.assetSwapSettings, panelOpen: false };
      }
    }
    this.pushHud(true);
  }

  public updateDisplacementSettings(patch: Partial<DisplacementSettings>): void {
    this.displacementSettings = normalizeDisplacementPatch(this.displacementSettings, patch);
    this.uDispStrength.value = this.displacementSettings.strength;
    this.uDispRipples.value = this.displacementSettings.ripples;
    this.uDispHeightMode.value = this.displacementSettings.mode === 'height' ? 1.0 : 0.0;
    this.pushHud(true);
  }

  public toggleAssetSwapPanel(): void {
    const nextOpen = !this.assetSwapSettings.panelOpen;
    this.assetSwapSettings = { ...this.assetSwapSettings, panelOpen: nextOpen };
    if (nextOpen) {
      if (this.depthSettings.enabled) {
        this.depthSettings = { ...this.depthSettings, enabled: false };
        this.syncDepthUniforms();
      }
      if (this.displacementSettings.panelOpen) {
        this.displacementSettings = { ...this.displacementSettings, panelOpen: false };
      }
    }
    this.pushHud(true);
  }

  public updateAssetSwapSettings(patch: Partial<AssetSwapSettings>): void {
    const prev = this.assetSwapSettings;
    this.assetSwapSettings = normalizeAssetSwapPatch(prev, patch);
    const cur = this.assetSwapSettings;
    if (prev.outfit !== cur.outfit) {
      applyOutfitToRig(this.playerRig, OUTFIT_SPECS[cur.outfit]);
    }
    if (prev.horse !== cur.horse) {
      applyHorseVariantToRig(this.horseRig, HORSE_SPECS[cur.horse], this.textures);
    }
    if (prev.weaponFinish !== cur.weaponFinish) {
      applyWeaponFinishToRig(this.playerRig, WEAPON_FINISH_SPECS[cur.weaponFinish]);
    }
    if (prev.biome !== cur.biome) {
      this.applyBiomeSwap(cur.biome);
    }
    this.pushHud(true);
  }

  private applyBiomeSwap(biomeId: AssetSwapSettings['biome']): void {
    const spec = BIOME_SPECS[biomeId];
    const woodTex =
      spec.woodStyle === 'bleached'
        ? this.textures.bleachedWoodMap
        : spec.woodStyle === 'iron'
        ? this.textures.ironTimberMap
        : this.textures.woodMap;

    const isIron = spec.woodStyle === 'iron';
    const tint = _color.setHex(spec.wallTint);
    for (const bm of this.buildingMaterials) {
      bm.wallMat.map = woodTex;
      bm.wallMat.normalMap = isIron ? this.textures.ironTimberNormalMap : this.textures.woodNormalMap;
      bm.wallMat.roughnessMap = isIron
        ? this.textures.ironTimberRoughnessMap
        : this.textures.woodRoughnessMap;
      bm.wallMat.aoMap = isIron ? this.textures.ironTimberAoMap : this.textures.woodAoMap;
      bm.wallMat.metalnessMap = isIron ? this.textures.ironTimberMetalnessMap : null;
      bm.wallMat.metalness = isIron ? 1.0 : 0.04;
      bm.wallMat.roughness = 1.0;
      bm.wallMat.color.setHex(bm.wallBaseColor).multiply(tint);
      bm.wallMat.needsUpdate = true;
      bm.roofMat.color.setHex(spec.roofColor);
      bm.windowMat.emissive.setHex(spec.windowEmissive);
    }

    if (this.rockMat) {
      this.rockMat.map =
        biomeId === 'red_mesa' ? this.textures.sandstoneMap : this.textures.slateRockMap;
      this.rockMat.normalMap = this.textures.rockNormalMap;
      this.rockMat.roughnessMap = this.textures.rockRoughnessMap;
      this.rockMat.aoMap = this.textures.rockAoMap;
      this.rockMat.color.setHex(spec.rockColor);
      this.rockMat.roughness = spec.rockRoughness;
      this.rockMat.metalness = spec.rockMetalness;
      this.rockMat.needsUpdate = true;
    }

    this.floraDesertGroup.visible = spec.vegetationSet === 'desert';
    this.floraDeadwoodGroup.visible = spec.vegetationSet === 'deadwood';
    this.floraTimberGroup.visible = spec.vegetationSet === 'timber';

    if (this.shrubMesh) {
      for (let i = 0; i < this.shrubCountPlaced; i++) {
        this.shrubMesh.setColorAt(i, _color.setHex(spec.shrubPalette[i % spec.shrubPalette.length]));
      }
      if (this.shrubMesh.instanceColor) {
        this.shrubMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private syncDepthUniforms(): void {
    this.depthMaterial.uniforms.uNear.value = this.depthSettings.near;
    this.depthMaterial.uniforms.uFar.value = this.depthSettings.far;
    this.depthMaterial.uniforms.uInvert.value = this.depthSettings.invert ? 1.0 : 0.0;
    this.depthMaterial.uniforms.uPalette.value = this.depthSettings.palette === 'thermal' ? 1.0 : 0.0;
  }

  private renderDepthPass(): void {
    // Save renderer & scene environment state
    const prevOverride = this.scene.overrideMaterial;
    const prevBg = this.scene.background;
    const prevFog = this.scene.fog;
    const prevTone = this.renderer.toneMapping;

    // Hide transparent helper meshes, additive glow sprites, sky dome, and dust motes
    this.hiddenForDepth.length = 0;
    this.scene.traverse((obj) => {
      if (!obj.visible) return;
      if (
        obj === this.sky ||
        obj === this.bountyBeacon ||
        obj === this.dustMotes ||
        obj instanceof THREE.Sprite ||
        (obj instanceof THREE.Mesh &&
          obj.material instanceof THREE.MeshBasicMaterial &&
          obj.material.transparent)
      ) {
        obj.visible = false;
        this.hiddenForDepth.push(obj);
      }
    });

    const isInverted = this.depthSettings.invert;
    const bgHex =
      this.depthSettings.palette === 'thermal'
        ? isInverted
          ? 0xfaf5d9
          : 0x080514
        : isInverted
        ? 0xfafafa
        : 0x030303;

    this.scene.overrideMaterial = this.depthMaterial;
    this.scene.background = _color.setHex(bgHex);
    this.scene.fog = null;
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.renderer.render(this.scene, this.camera);

    // Restore original scene state immediately after single-pass depth render
    this.scene.overrideMaterial = prevOverride;
    this.scene.background = prevBg;
    this.scene.fog = prevFog;
    this.renderer.toneMapping = prevTone;
    for (let i = 0; i < this.hiddenForDepth.length; i++) {
      this.hiddenForDepth[i].visible = true;
    }
    this.hiddenForDepth.length = 0;
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updatePlaying(realDt: number): void {
    this.elapsedSec += realDt;

    // One-shot inputs consumed from justPressed
    if (this.justPressed.has('KeyQ')) this.toggleDeadEye();
    if (this.justPressed.has('KeyE')) this.handleMountOrDismount();
    if (this.justPressed.has('KeyH')) this.whistleForHorse();
    if (this.justPressed.has('KeyR')) this.startReload();
    if (this.justPressed.has('Digit1')) this.switchWeapon('revolver');
    if (this.justPressed.has('Digit2')) this.switchWeapon('repeater');
    if (this.justPressed.has('KeyG')) this.drinkTonic();
    if (this.justPressed.has('KeyF')) this.triggerPrimaryFire();
    if (this.justPressed.has('KeyC')) {
      if (Math.hypot(this.px - CAMPFIRE_POS.x, this.pz - CAMPFIRE_POS.z) < 5.5) {
        this.health = this.maxHealth;
        this.stamina = this.maxStamina;
        this.deadEye = this.maxDeadEye;
        this.audio.playPickup('tonic');
        this.showBanner('Rested at Camp', 'All cores restored', 'gold', 2.2);
      }
    }
    this.justPressed.clear();

    // Hitstop freezes simulation physics while shake/flash/fx continue ticking
    this.hitstopTimer = Math.max(0, this.hitstopTimer - realDt);
    this.cameraTrauma = Math.max(0, this.cameraTrauma - realDt * 2.2);
    this.recoilPitch = THREE.MathUtils.damp(this.recoilPitch, 0, 14, realDt);
    this.reticleSpread = THREE.MathUtils.damp(this.reticleSpread, 0, 10, realDt);
    this.hitMarkerAlpha = Math.max(0, this.hitMarkerAlpha - realDt * 3.8);
    this.damageFlash = Math.max(0, this.damageFlash - realDt * 2.4);
    this.healthGhost = THREE.MathUtils.damp(this.healthGhost, this.health, 3.2, realDt);
    this.horseWhistleCooldown = Math.max(0, this.horseWhistleCooldown - realDt);

    // Dead Eye time scaling & auto-painting targets under reticle
    if (this.deadEyeActive) {
      this.deadEye = Math.max(0, this.deadEye - realDt * 18);
      this.audio.tickDeadEyeHeartbeat(realDt, true);
      this.scanDeadEyeMark();
      if (this.deadEye <= 0) {
        this.releaseDeadEye();
      }
    } else if (this.deadEyeBurstQueue.length > 0) {
      this.deadEyeBurstTimer -= realDt;
      if (this.deadEyeBurstTimer <= 0) {
        const nextId = this.deadEyeBurstQueue.shift()!;
        this.fireShot(nextId);
        this.deadEyeBurstTimer = 0.14;
      }
    }

    const timeScale = this.deadEyeActive ? 0.22 : 1.0;
    const simDt = this.hitstopTimer > 0 ? 0 : realDt * timeScale;

    this.fireCooldown = Math.max(0, this.fireCooldown - realDt);
    if (this.reloading) {
      this.reloadTimer -= realDt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        this.ammoByWeapon[this.weaponId] = WEAPONS[this.weaponId].magSize;
        this.audio.playReloadClick();
      }
    }

    // Keyboard camera turn fallback (J / L)
    if (this.keys.has('KeyJ')) this.camYaw += realDt * 2.1;
    if (this.keys.has('KeyL')) this.camYaw -= realDt * 2.1;

    if (simDt > 0) {
      this.updatePlayerAndHorse(simDt, realDt);
      this.updateEnemies(simDt);
      this.updateLoot(simDt);
    }

    this.updateCamera(realDt);
    this.updateAmbientFx(realDt);

    // Throttle React HUD updates (~12Hz)
    this.hudTimer += realDt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.pushHud(false);
    }
  }

  private scanDeadEyeMark(): void {
    const ammoLeft = this.ammoByWeapon[this.weaponId];
    this.raycaster.setFromCamera(this.ndcCenter, this.camera);
    this.raycaster.far = WEAPONS[this.weaponId].range;
    const targets: THREE.Object3D[] = [];
    this.enemies.forEach((e) => {
      if (e.alive) targets.push(...e.rig.hitMeshes);
    });
    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length > 0) {
      const id = hits[0].object.userData.enemyId as string | undefined;
      if (id) {
        const next = addDeadEyeMark(this.deadEyeMarks, id, ammoLeft);
        if (next.length > this.deadEyeMarks.length) {
          this.deadEyeMarks = next;
          this.audio.playDeadEyeMark();
        }
      }
    }
  }

  private updatePlayerAndHorse(simDt: number, realDt: number): void {
    let moveX = 0;
    let moveZ = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;

    const moving = moveX !== 0 || moveZ !== 0;
    const wantsSprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const canSprint = wantsSprint && moving && this.stamina > 6;

    if (canSprint) {
      this.stamina = Math.max(0, this.stamina - realDt * (this.mounted ? 14 : 20));
    } else {
      this.stamina = Math.min(this.maxStamina, this.stamina + realDt * 18);
    }

    // Camera-relative horizontal forward & right vectors
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    const fwdX = -sinY;
    const fwdZ = -cosY;
    const rightX = cosY;
    const rightZ = -sinY;

    const wishX = fwdX * -moveZ + rightX * moveX;
    const wishZ = fwdZ * -moveZ + rightZ * moveX;
    const wishLen = Math.hypot(wishX, wishZ);
    const dirX = wishLen > 0 ? wishX / wishLen : 0;
    const dirZ = wishLen > 0 ? wishZ / wishLen : 0;

    if (this.mounted) {
      const targetSpeed = moving ? (canSprint ? 16.5 : 10.5) : 0;
      this.hSpeed = THREE.MathUtils.damp(this.hSpeed, targetSpeed, moving ? 5.2 : 6.0, simDt);

      if (moving) {
        const targetYaw = Math.atan2(-dirX, -dirZ);
        let diff = targetYaw - this.hyaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.hyaw += diff * Math.min(1, simDt * 7.5);
      }

      const stepX = -Math.sin(this.hyaw) * this.hSpeed * simDt;
      const stepZ = -Math.cos(this.hyaw) * this.hSpeed * simDt;
      const res = resolveWorldCollisions(
        this.hx + stepX,
        this.hz + stepZ,
        0.92,
        STATIC_COLLIDERS.boxes,
        STATIC_COLLIDERS.circles,
      );
      this.hx = res.x;
      this.hz = res.z;
      this.hy = groundHeightAt(this.hx, this.hz) + this.deformField.sampleHeightDelta(this.hx, this.hz) * 0.55;
      this.px = this.hx;
      this.py = this.hy + 1.02;
      this.pz = this.hz;
      this.pyaw = this.hyaw;

      this.horseRig.group.position.set(this.hx, this.hy, this.hz);
      this.horseRig.group.rotation.y = this.hyaw;
      this.animateHorseGallop(simDt, this.hSpeed);

      if (this.hSpeed > 4.5 && Math.random() < simDt * 8) {
        this.spawnDustKick(this.hx, this.hy + 0.05, this.hz, 0.9);
      }
    } else {
      const speed = canSprint ? 9.8 : 6.0;
      this.pvx = THREE.MathUtils.damp(this.pvx, dirX * speed, 12, simDt);
      this.pvz = THREE.MathUtils.damp(this.pvz, dirZ * speed, 12, simDt);
      const res = resolveWorldCollisions(
        this.px + this.pvx * simDt,
        this.pz + this.pvz * simDt,
        0.52,
        STATIC_COLLIDERS.boxes,
        STATIC_COLLIDERS.circles,
      );
      this.px = res.x;
      this.pz = res.z;
      this.py = groundHeightAt(this.px, this.pz) + this.deformField.sampleHeightDelta(this.px, this.pz) * 0.7;

      // Face camera direction while aiming or movement direction while running
      const targetYaw = this.camYaw;
      let diff = targetYaw - this.pyaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.pyaw += diff * Math.min(1, simDt * 12);

      const moveSpeed = Math.hypot(this.pvx, this.pvz);
      const prevPhase = this.pWalkPhase;
      this.pWalkPhase += moveSpeed * simDt * 1.65;
      const isAiming = this.deadEyeActive || this.fireCooldown > 0;
      const pose = computeGaitPose(this.pWalkPhase, moveSpeed, 6.0, isAiming);
      this.applyGaitPose(this.playerRig, pose, simDt, 14);
      this.playerRig.group.position.set(this.px, this.py, this.pz);
      this.playerRig.group.rotation.y = this.pyaw;

      const stepFoot = didCrossFootstep(prevPhase, this.pWalkPhase);
      if (stepFoot && moveSpeed > 1.2) {
        const footSide = stepFoot === 'left' ? -0.17 : 0.17;
        const footX = this.px + Math.cos(this.pyaw) * footSide;
        const footZ = this.pz - Math.sin(this.pyaw) * footSide;
        const footY = groundHeightAt(footX, footZ) + 0.05;
        const intensity = clamp(moveSpeed / 9.5, 0.25, 0.9);
        this.deformField.stampBootprint(footX, footZ, this.pyaw, clamp(0.7 + intensity * 0.55, 0.65, 1.25));
        this.spawnDustKick(footX, footY - 0.02, footZ, 0.52 + intensity * 0.55);
        this.audio.playFootstep(intensity);
      }

      // Summoned horse gallops to player
      if (this.horseSummoned) {
        const ddx = this.px - this.hx;
        const ddz = this.pz - this.hz;
        const dist = Math.hypot(ddx, ddz);
        if (dist > 3.6) {
          const hs = 12.0;
          this.hSpeed = hs;
          const resH = resolveWorldCollisions(
            this.hx + (ddx / dist) * hs * simDt,
            this.hz + (ddz / dist) * hs * simDt,
            0.92,
            STATIC_COLLIDERS.boxes,
            STATIC_COLLIDERS.circles,
          );
          this.hx = resH.x;
          this.hz = resH.z;
          this.hy = groundHeightAt(this.hx, this.hz);
          this.hyaw = Math.atan2(-ddx, -ddz);
          this.horseRig.group.position.set(this.hx, this.hy, this.hz);
          this.horseRig.group.rotation.y = this.hyaw;
          this.animateHorseGallop(simDt, hs);
        } else {
          this.horseSummoned = false;
          this.hSpeed = 0;
        }
      } else {
        this.updateHorseIdle(simDt);
      }
    }
  }

  private animateHorseGallop(dt: number, speed: number): void {
    const rate = 2.6 + speed * 0.75;
    this.hGallopPhase += dt * rate;
    const amp = clamp(speed / 12, 0, 1) * 0.68;
    this.horseRig.legs[0].rotation.x = Math.sin(this.hGallopPhase) * amp;
    this.horseRig.legs[1].rotation.x = Math.sin(this.hGallopPhase + 0.7) * amp;
    this.horseRig.legs[2].rotation.x = Math.sin(this.hGallopPhase + Math.PI) * amp;
    this.horseRig.legs[3].rotation.x = Math.sin(this.hGallopPhase + Math.PI + 0.7) * amp;
    this.horseRig.bodyGroup.position.y = Math.abs(Math.sin(this.hGallopPhase)) * 0.14 * clamp(speed / 10, 0, 1);
    this.horseRig.neckGroup.rotation.x = Math.sin(this.hGallopPhase) * 0.09 * clamp(speed / 10, 0, 1);
    this.horseRig.tailGroup.rotation.x = 0.25 + clamp(speed / 14, 0, 0.7);

    // Sync hoofbeat audio & persistent hoofprints to stride phase
    if (speed > 2.2) {
      this.hHoofStep += dt * rate;
      if (this.hHoofStep >= Math.PI) {
        this.hHoofStep -= Math.PI;
        this.hHoofIndex = 1 - this.hHoofIndex;
        const hoofSide = this.hHoofIndex === 0 ? -0.34 : 0.34;
        const hoofX = this.hx + Math.cos(this.hyaw) * hoofSide;
        const hoofZ = this.hz - Math.sin(this.hyaw) * hoofSide;
        const hoofIntensity = clamp(0.75 + speed / 14, 0.75, 1.38);
        this.deformField.stampHoofprint(hoofX, hoofZ, this.hyaw, hoofIntensity);
        this.spawnDustKick(hoofX, this.hy + 0.04, hoofZ, clamp(0.72 + speed / 15, 0.72, 1.3));
        this.audio.playHoofbeat(clamp(speed / 14, 0.45, 1));
      }
    }
  }

  private updateHorseIdle(dt: number): void {
    const sway = Math.sin(this.worldTime * 1.4) * 0.04;
    this.horseRig.neckGroup.rotation.x = THREE.MathUtils.damp(this.horseRig.neckGroup.rotation.x, sway, 5, dt);
    this.horseRig.tailGroup.rotation.z = Math.sin(this.worldTime * 2.1) * 0.08;
    this.horseRig.bodyGroup.position.y = THREE.MathUtils.damp(this.horseRig.bodyGroup.position.y, 0, 8, dt);
    this.horseRig.legs.forEach((l) => {
      l.rotation.x = THREE.MathUtils.damp(l.rotation.x, 0, 8, dt);
    });
  }

  private updateEnemies(simDt: number): void {
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];

      if (!e.alive) {
        if (e.koTimer > 0) {
          e.koTimer -= simDt;
          const frac = 1 - Math.max(0, e.koTimer / 0.45);
          e.rig.group.rotation.x = -frac * (Math.PI * 0.48);
          e.rig.group.position.y = e.y - frac * 0.2;
        }
        continue;
      }

      // Hit flash recovery
      if (e.hitFlash > 0) {
        e.hitFlash -= simDt;
        const flashOn = e.hitFlash > 0;
        e.rig.hitMeshes.forEach((m) => {
          const mat = m.material as THREE.MeshStandardMaterial;
          mat.emissive.setHex(flashOn ? 0xffffff : 0x000000);
          mat.emissiveIntensity = flashOn ? 0.8 : 0;
        });
      }

      const dx = this.px - e.x;
      const dz = this.pz - e.z;
      const dist = Math.hypot(dx, dz) || 1;
      const engageRange = e.archetype === 'sharpshooter' ? 54 : 40;

      // Face player smoothly when engaged
      if (dist < engageRange) {
        e.yaw = Math.atan2(-dx, -dz);
        e.rig.group.rotation.y = e.yaw;
      }

      // Distinct AI movement policy per archetype
      let wantVx = 0;
      let wantVz = 0;
      e.strafeTimer -= simDt;
      if (e.strafeTimer <= 0) {
        e.strafeTimer = 1.6 + Math.random() * 2.2;
        e.strafeDir *= -1;
      }

      if (dist < engageRange) {
        const perpX = -dz / dist;
        const perpZ = dx / dist;

        if (e.archetype === 'drifter') {
          // Aggressive flanker/chaser closing to 9–14m
          const speed = 4.6;
          if (dist > 13) {
            wantVx = (dx / dist) * speed + perpX * e.strafeDir * 1.8;
            wantVz = (dz / dist) * speed + perpZ * e.strafeDir * 1.8;
          } else {
            wantVx = perpX * e.strafeDir * 3.4;
            wantVz = perpZ * e.strafeDir * 3.4;
          }
        } else if (e.archetype === 'gunslinger') {
          // Kiter holding 15–24m and strafing laterally
          const speed = 3.2;
          if (dist > 24) {
            wantVx = (dx / dist) * speed;
            wantVz = (dz / dist) * speed;
          } else if (dist < 13) {
            wantVx = -(dx / dist) * speed * 0.7;
            wantVz = -(dz / dist) * speed * 0.7;
          }
          wantVx += perpX * e.strafeDir * 2.4;
          wantVz += perpZ * e.strafeDir * 2.4;
        } else {
          // Sharpshooter holds high-ground standoff (24–38m)
          if (dist < 18) {
            wantVx = -(dx / dist) * 2.6;
            wantVz = -(dz / dist) * 2.6;
          }
        }
      }

      e.vx = THREE.MathUtils.damp(e.vx, wantVx, 7, simDt);
      e.vz = THREE.MathUtils.damp(e.vz, wantVz, 7, simDt);
      const res = resolveWorldCollisions(
        e.x + e.vx * simDt,
        e.z + e.vz * simDt,
        0.54,
        STATIC_COLLIDERS.boxes,
        STATIC_COLLIDERS.circles,
      );
      e.x = res.x;
      e.z = res.z;
      e.y = groundHeightAt(e.x, e.z) + this.deformField.sampleHeightDelta(e.x, e.z) * 0.65;
      e.rig.group.position.set(e.x, e.y, e.z);

      // Articulated bipedal walk cycle synced to actual speed
      const spd = Math.hypot(e.vx, e.vz);
      const prevEnemyPhase = e.walkPhase;
      e.walkPhase += spd * simDt * 1.65;
      const enemyAiming = e.telegraphTimer > 0;
      const enemyPose = computeGaitPose(e.walkPhase, spd, 4.6, enemyAiming);
      this.applyGaitPose(e.rig, enemyPose, simDt, 16);

      const eStep = didCrossFootstep(prevEnemyPhase, e.walkPhase);
      if (eStep && spd > 1.2) {
        const eSide = eStep === 'left' ? -0.16 : 0.16;
        const ex = e.x + Math.cos(e.yaw) * eSide;
        const ez = e.z - Math.sin(e.yaw) * eSide;
        this.deformField.stampBootprint(ex, ez, e.yaw, 0.72);
        this.spawnDustKick(ex, e.y + 0.03, ez, 0.48);
      }

      // Billboard HP bar toward camera
      if (e.rig.hpBarBg?.visible && e.rig.hpBarFill) {
        e.rig.hpBarBg.lookAt(this.camera.position);
        e.rig.hpBarFill.lookAt(this.camera.position);
      }

      // Telegraph & Attack logic regulated by Attack Token Pool
      if (e.telegraphTimer > 0) {
        e.telegraphTimer -= simDt;
        e.rig.rightArm.rotation.x = 1.52;
        e.rig.rightForearm.rotation.x = 0.08;
        const progress = 1 - Math.max(0, e.telegraphTimer / e.telegraphDuration);
        if (e.rig.glintMesh) {
          e.rig.glintMesh.material.opacity = 0.4 + progress * 0.6;
          const sc = 0.55 + progress * 0.85;
          e.rig.glintMesh.scale.set(sc, sc, 1);
        }
        if (e.attackLine) {
          e.rig.muzzlePoint.getWorldPosition(_v3a);
          const attr = e.attackLine.geometry.attributes.position as THREE.BufferAttribute;
          attr.setXYZ(0, _v3a.x, _v3a.y, _v3a.z);
          attr.setXYZ(1, this.px, this.py + 1.2, this.pz);
          attr.needsUpdate = true;
          (e.attackLine.material as THREE.LineBasicMaterial).opacity = 0.28 + progress * 0.65;
          e.attackLine.visible = true;
        }

        if (e.telegraphTimer <= 0) {
          this.fireEnemyShot(e, dist);
        }
      } else {
        if (e.rig.glintMesh) e.rig.glintMesh.material.opacity = 0;
        if (e.attackLine) e.attackLine.visible = false;

        e.fireCooldown -= simDt;
        if (
          e.fireCooldown <= 0 &&
          dist < engageRange &&
          canAcquireAttackToken(this.attackTokens, e.id, MAX_ATTACK_TOKENS)
        ) {
          e.telegraphTimer = e.telegraphDuration;
        }
      }
    }
  }

  private fireEnemyShot(e: EnemyEntity, dist: number): void {
    this.attackTokens.delete(e.id);
    if (e.rig.glintMesh) e.rig.glintMesh.material.opacity = 0;
    if (e.attackLine) e.attackLine.visible = false;

    e.fireCooldown =
      e.archetype === 'drifter'
        ? 1.9 + Math.random() * 1.1
        : e.archetype === 'gunslinger'
        ? 2.2 + Math.random() * 1.2
        : 2.8 + Math.random() * 1.2;

    e.rig.muzzlePoint.getWorldPosition(_v3a);
    this.audio.playGunshot('enemy', clamp(dist / 55, 0, 1));
    const dxE = this.px - _v3a.x;
    const dzE = this.pz - _v3a.z;
    const lenE = Math.hypot(dxE, dzE) || 1;
    this.spawnMuzzleBurst(_v3a.x, _v3a.y, _v3a.z, dxE / lenE, 0.02, dzE / lenE, 0.82);

    // Accuracy scales cleanly by archetype and player movement/galloping
    const hitChance =
      e.archetype === 'sharpshooter'
        ? this.mounted && this.hSpeed > 10 ? 0.55 : 0.76
        : e.archetype === 'gunslinger'
        ? 0.55
        : 0.48;

    const misses = Math.random() > hitChance;
    const jitter = misses ? (Math.random() > 0.5 ? 2.2 : -2.2) : 0;
    this.spawnTracer(
      _v3a.x,
      _v3a.y,
      _v3a.z,
      this.px + jitter,
      this.py + 1.25 + (misses ? 0.4 : 0),
      this.pz + jitter * 0.5,
      0xff9852,
    );

    if (misses) {
      const mx = this.px + jitter;
      const mz = this.pz + jitter * 0.5;
      this.deformField.stampCrater(mx, mz, 0.65, 0.45, 0.65);
      this.spawnDirtImpactBurst(mx, groundHeightAt(mx, mz), mz, 0.78);
    }

    if (!misses && this.gameState === 'playing') {
      const dmg =
        e.archetype === 'sharpshooter'
          ? 20
          : e.archetype === 'gunslinger'
          ? 12
          : 9;
      this.health = applyDamage(this.health, dmg);
      this.damageFlash = 0.85;
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
      this.audio.playHitMarker(false);

      if (isPlayerDefeated(this.health)) {
        const merged = mergeBestRecord(this.bestRecord, this.cash, this.kills, this.elapsedSec, false);
        this.bestRecord = merged;
        saveBestRecord(merged);
        this.runSummary = {
          outcome: 'gameover',
          cash: this.cash,
          kills: this.kills,
          contractsCleared: this.contractIndex,
          totalContracts: BOUNTY_CONTRACTS.length,
          honor: this.honor,
          elapsedSec: this.elapsedSec,
          bestCash: merged.bestCash,
          bestKills: merged.bestKills,
        };
        this.deadEyeActive = false;
        this.setState('gameover');
      }
      this.pushHud(true);
    }
  }

  private updateLoot(simDt: number): void {
    for (let i = this.loot.length - 1; i >= 0; i--) {
      const l = this.loot[i];
      l.bobPhase += simDt * 3.0;
      l.mesh.rotation.y += simDt * 1.8;
      l.mesh.position.y = l.y + Math.sin(l.bobPhase) * 0.14;

      const dist = Math.hypot(this.px - l.x, this.pz - l.z);
      if (dist < (this.mounted ? 3.8 : 2.6)) {
        if (l.kind === 'cash') {
          this.cash += l.value;
          this.showBanner(`+$${l.value}`, 'Outlaw loot collected', 'gold', 1.4);
        } else {
          this.tonics = Math.min(5, this.tonics + l.value);
          this.showBanner('Snake Oil Tonic', 'Press [G] to restore Health & Dead Eye', 'neutral', 1.8);
        }
        this.audio.playPickup(l.kind);
        this.spawnGoldFountain(l.x, l.y + 0.3, l.z, 14, l.kind === 'cash' ? 0.95 : 0.75);
        this.scene.remove(l.mesh);
        this.loot.splice(i, 1);
        this.pushHud(true);
      }
    }
  }

  private updateCamera(realDt: number): void {
    const dist = this.deadEyeActive ? 4.4 : this.mounted ? 7.4 : 5.4;
    const height = this.deadEyeActive ? 2.1 : this.mounted ? 3.4 : 2.35;
    const shoulderOffset = this.mounted ? 0.55 : 0.88;

    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    const lookPitch = this.camPitch + this.recoilPitch;

    const pivotX = this.px + cosY * shoulderOffset;
    const pivotY = this.py + (this.mounted ? 1.55 : 1.62);
    const pivotZ = this.pz - sinY * shoulderOffset;

    const horiz = Math.cos(lookPitch) * dist;
    const desiredX = pivotX + sinY * horiz;
    const desiredZ = pivotZ + cosY * horiz;
    const desiredY = Math.max(
      groundHeightAt(desiredX, desiredZ) + 0.85,
      pivotY + Math.sin(lookPitch) * dist + height * 0.25,
    );

    // Wall collision pull-in
    const pull = computeCameraPullIn(pivotX, pivotZ, desiredX, desiredZ, STATIC_COLLIDERS.boxes);
    _v3b.set(
      pivotX + (desiredX - pivotX) * pull,
      pivotY + (desiredY - pivotY) * pull,
      pivotZ + (desiredZ - pivotZ) * pull,
    );

    // Look far downrange along reticle
    _v3c.set(
      pivotX - sinY * Math.cos(lookPitch) * 32,
      pivotY - Math.sin(lookPitch) * 26,
      pivotZ - cosY * Math.cos(lookPitch) * 32,
    );

    if (!this.camInitialized) {
      this.camPosCurrent.copy(_v3b);
      this.camTargetCurrent.copy(_v3c);
      this.camInitialized = true;
    } else {
      this.camPosCurrent.x = THREE.MathUtils.damp(this.camPosCurrent.x, _v3b.x, 12, realDt);
      this.camPosCurrent.y = THREE.MathUtils.damp(this.camPosCurrent.y, _v3b.y, 12, realDt);
      this.camPosCurrent.z = THREE.MathUtils.damp(this.camPosCurrent.z, _v3b.z, 12, realDt);
      this.camTargetCurrent.x = THREE.MathUtils.damp(this.camTargetCurrent.x, _v3c.x, 16, realDt);
      this.camTargetCurrent.y = THREE.MathUtils.damp(this.camTargetCurrent.y, _v3c.y, 16, realDt);
      this.camTargetCurrent.z = THREE.MathUtils.damp(this.camTargetCurrent.z, _v3c.z, 16, realDt);
    }

    // Decaying trauma shake
    const shake = this.cameraTrauma * this.cameraTrauma * 0.16;
    this.camera.position.set(
      this.camPosCurrent.x + (Math.random() - 0.5) * shake,
      this.camPosCurrent.y + (Math.random() - 0.5) * shake,
      this.camPosCurrent.z,
    );
    this.camera.lookAt(this.camTargetCurrent);

    // Dynamic FOV kick for gallop / Dead Eye focus
    const targetFov = this.deadEyeActive
      ? 48
      : this.mounted && this.hSpeed > 12
      ? 68
      : 60;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 9, realDt);
      this.camera.updateProjectionMatrix();
    }
  }

  private updateAmbientFx(realDt: number): void {
    // Flicker campfires organically
    const flick = 0.88 + Math.sin(this.worldTime * 11.3) * 0.09 + Math.cos(this.worldTime * 17.7) * 0.06;
    if (this.campfireFlame && this.campfireLight) {
      this.campfireFlame.scale.set(1.6 * flick, 1.9 * flick, 1);
      this.campfireLight.intensity = 18 * flick;
    }
    if (this.outlawCampFlame && this.outlawCampLight) {
      this.outlawCampFlame.scale.set(1.5 * flick, 1.8 * flick, 1);
      this.outlawCampLight.intensity = 16 * flick;
    }
    if (this.bountyBeacon?.visible) {
      this.bountyBeacon.children[1].rotation.y += realDt * 1.4;
      this.bountyBeacon.children[1].position.y = 7.2 + Math.sin(this.worldTime * 2.2) * 0.45;
    }

    // Ambient campfire crackling embers & curling smoke plumes (visible on Title & Playing)
    this.campfireEmberTimer -= realDt;
    if (this.campfireEmberTimer <= 0) {
      this.campfireEmberTimer = 0.095;
      const emitCamp = (fx: number, fz: number) => {
        const fy = groundHeightAt(fx, fz) + 0.55;
        this.emitParticle(
          'ember',
          fx + (Math.random() - 0.5) * 0.45,
          fy,
          fz + (Math.random() - 0.5) * 0.45,
          (Math.random() - 0.5) * 0.85,
          1.6 + Math.random() * 1.9,
          (Math.random() - 0.5) * 0.85,
          0.9 + Math.random() * 0.7,
          0.52,
          0.04,
          0xffe591,
          0xc83814,
          -0.65,
          0.4,
          0,
          0.08,
        );
        if (Math.random() < 0.55) {
          this.emitParticle(
            'smoke',
            fx + (Math.random() - 0.5) * 0.35,
            fy + 0.3,
            fz + (Math.random() - 0.5) * 0.35,
            0.35 + (Math.random() - 0.5) * 0.5,
            1.4 + Math.random() * 0.9,
            (Math.random() - 0.5) * 0.45,
            1.5 + Math.random() * 0.9,
            0.55,
            2.4,
            0x9e9182,
            0x4f4742,
            -0.35,
            0.5,
          );
        }
      };
      emitCamp(CAMPFIRE_POS.x, CAMPFIRE_POS.z);
      const spec = BOUNTY_CONTRACTS[this.contractIndex];
      emitCamp(spec.centerX, spec.centerZ);
    }

    // Step solid sparks / embers / bouncing debris
    let solidDirty = false;
    for (let i = 0; i < MAX_SOLID_PARTICLES; i++) {
      const p = this.solidParticles[i];
      if (!p.active) continue;
      solidDirty = true;
      const gY = groundHeightAt(p.x, p.z);
      if (!stepParticle(p, realDt, gY)) {
        _mat4.makeScale(0, 0, 0);
        this.solidBurstMesh.setMatrixAt(i, _mat4);
        continue;
      }
      const s = sampleParticleScale(p);
      _v3a.set(p.x, p.y, p.z);
      if (p.stretch > 0) {
        const speed = Math.hypot(p.vx, p.vy, p.vz);
        if (speed > 0.25) {
          _v3b.set(p.vx / speed, p.vy / speed, p.vz / speed);
          _quat.setFromUnitVectors(_yUp, _v3b);
          const streak = 1 + Math.min(3.8, speed * p.stretch);
          _scale.set(s * 0.55, s * streak, s * 0.55);
        } else {
          _quat.identity();
          _scale.set(s, s, s);
        }
      } else {
        _euler.set(p.rx, p.ry, p.rz);
        _quat.setFromEuler(_euler);
        _scale.set(s, s * 0.82, s * 0.9);
      }
      _mat4.compose(_v3a, _quat, _scale);
      this.solidBurstMesh.setMatrixAt(i, _mat4);
      sampleParticleRgb(p, _rgb);
      _color.setRGB(_rgb.r, _rgb.g, _rgb.b);
      this.solidBurstMesh.setColorAt(i, _color);
    }
    if (solidDirty) {
      this.solidBurstMesh.instanceMatrix.needsUpdate = true;
      if (this.solidBurstMesh.instanceColor) {
        this.solidBurstMesh.instanceColor.needsUpdate = true;
      }
    }

    // Step billowing translucent smoke & dust clouds
    let smokeDirty = false;
    for (let i = 0; i < MAX_SMOKE_PARTICLES; i++) {
      const p = this.smokeParticles[i];
      if (!p.active) continue;
      smokeDirty = true;
      const gY = groundHeightAt(p.x, p.z);
      if (!stepParticle(p, realDt, gY)) {
        _mat4.makeScale(0, 0, 0);
        this.smokeBurstMesh.setMatrixAt(i, _mat4);
        continue;
      }
      const s = sampleParticleScale(p);
      _v3a.set(p.x, p.y, p.z);
      _euler.set(p.rx, p.ry, p.rz);
      _quat.setFromEuler(_euler);
      _scale.set(s, s * 0.88, s);
      _mat4.compose(_v3a, _quat, _scale);
      this.smokeBurstMesh.setMatrixAt(i, _mat4);
      sampleParticleRgb(p, _rgb);
      _color.setRGB(_rgb.r, _rgb.g, _rgb.b);
      this.smokeBurstMesh.setColorAt(i, _color);
    }
    if (smokeDirty) {
      this.smokeBurstMesh.instanceMatrix.needsUpdate = true;
      if (this.smokeBurstMesh.instanceColor) {
        this.smokeBurstMesh.instanceColor.needsUpdate = true;
      }
    }

    // Update drifting golden dust motes
    for (let i = 0; i < DUST_MOTE_COUNT; i++) {
      const bx = this.dustBase[i * 3];
      const by = this.dustBase[i * 3 + 1];
      const bz = this.dustBase[i * 3 + 2];
      _v3a.set(
        bx + Math.sin(this.worldTime * 0.28 + i) * 3.2,
        by + Math.cos(this.worldTime * 0.35 + i * 0.7) * 0.7,
        bz + Math.cos(this.worldTime * 0.22 + i * 0.4) * 3.2,
      );
      _quat.identity();
      const s = 0.75 + Math.sin(this.worldTime * 1.1 + i) * 0.25;
      _scale.set(s, s, s);
      _mat4.compose(_v3a, _quat, _scale);
      this.dustMotes.setMatrixAt(i, _mat4);
    }
    this.dustMotes.instanceMatrix.needsUpdate = true;

    // Fade bullet tracers
    for (let i = 0; i < this.tracers.length; i++) {
      const t = this.tracers[i];
      if (t.life <= 0) continue;
      t.life -= realDt;
      if (t.life <= 0) {
        t.line.visible = false;
      } else {
        (t.line.material as THREE.LineBasicMaterial).opacity = t.life / t.maxLife;
      }
    }
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private computeContextPrompt(): string | null {
    if (this.gameState !== 'playing') return null;
    if (!this.mounted && Math.hypot(this.px - this.hx, this.pz - this.hz) < 4.5) {
      return 'E · Mount Copper';
    }
    if (Math.hypot(this.px - CAMPFIRE_POS.x, this.pz - CAMPFIRE_POS.z) < 5.5) {
      return 'C · Rest at Campfire';
    }
    if (Math.hypot(this.px - BOUNTY_BOARD_POS.x, this.pz - BOUNTY_BOARD_POS.z) < 4.0) {
      const spec = BOUNTY_CONTRACTS[this.contractIndex];
      return `Active Bounty · ${spec.name} ($${spec.reward})`;
    }
    return null;
  }

  private pushHud(force: boolean): void {
    if (!force && this.disposed) return;

    const spec = BOUNTY_CONTRACTS[this.contractIndex] ?? BOUNTY_CONTRACTS[0];
    const aliveEnemies = this.enemies.filter((e) => e.alive);
    const boss = aliveEnemies.find((e) => e.isBoss);

    // Project Dead Eye X marks to viewport screen coordinates (guarded with z in [-1, 1])
    const markScreens: DeadEyeMarkScreen[] = [];
    if (this.deadEyeActive && this.deadEyeMarks.length > 0) {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.deadEyeMarks.forEach((enemyId, idx) => {
        const e = this.enemies.find((en) => en.id === enemyId && en.alive);
        if (!e) return;
        _v3a.set(e.x, e.y + 1.55, e.z).project(this.camera);
        if (_v3a.z >= -1 && _v3a.z <= 1) {
          markScreens.push({
            enemyId,
            screenX: (_v3a.x * 0.5 + 0.5) * w,
            screenY: (-_v3a.y * 0.5 + 0.5) * h,
            order: idx + 1,
          });
        }
      });
    }

    const enemyBlips: HudEnemyBlip[] = aliveEnemies.map((e) => ({
      id: e.id,
      x: e.x,
      z: e.z,
      archetype: e.archetype,
      telegraphing: e.telegraphTimer > 0,
    }));

    const lootBlips: HudLootBlip[] = this.loot.map((l) => ({
      id: l.id,
      x: l.x,
      z: l.z,
      kind: l.kind,
    }));

    const activeBanner =
      this.banner && this.worldTime < this.banner.expiresAt ? this.banner : null;
    if (!activeBanner) this.banner = null;

    this.onHudUpdate({
      gameState: this.gameState,
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      healthGhost: Math.round(this.healthGhost),
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      deadEye: Math.round(this.deadEye),
      maxDeadEye: this.maxDeadEye,
      deadEyeActive: this.deadEyeActive,
      deadEyeMarksCount: this.deadEyeMarks.length,
      deadEyeMarks: markScreens,
      weaponId: this.weaponId,
      ammo: this.ammoByWeapon[this.weaponId],
      magSize: WEAPONS[this.weaponId].magSize,
      reloading: this.reloading,
      reloadProgress: this.reloading
        ? clamp(1 - this.reloadTimer / WEAPONS[this.weaponId].reloadTime, 0, 1)
        : 0,
      tonics: this.tonics,
      cash: Math.round(this.cash),
      kills: this.kills,
      honor: Math.round(this.honor),
      wanted: this.wanted,
      mounted: this.mounted,
      horseSpeed: Math.round(this.hSpeed * 2.2),
      horseWhistleCooldown: Math.round(this.horseWhistleCooldown * 10) / 10,
      contractIndex: this.contractIndex,
      contractName: spec.name,
      contractLocation: spec.locationName,
      contractReward: spec.reward,
      enemiesRemaining: aliveEnemies.length,
      totalEnemiesInContract: this.totalEnemiesInContract,
      timeOfDay: this.timeOfDay,
      muted: this.audio.isMuted(),
      contextPrompt: this.computeContextPrompt(),
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.camYaw,
      horseX: this.hx,
      horseZ: this.hz,
      bountyX: spec.centerX,
      bountyZ: spec.centerZ,
      enemyBlips,
      lootBlips,
      hitMarkerAlpha: this.hitMarkerAlpha,
      hitMarkerKill: this.hitMarkerKill,
      reticleSpread: this.reticleSpread,
      damageFlash: this.damageFlash,
      banner: activeBanner,
      runSummary: this.runSummary,
      bestRecord: this.bestRecord,
      elapsedSec: this.elapsedSec,
      pointerLocked: this.pointerLocked,
      isBossVisible: Boolean(boss && Math.hypot(boss.x - this.px, boss.z - this.pz) < 48),
      bossName: boss?.name ?? '',
      bossHpPct: boss ? clamp((boss.hp / boss.maxHp) * 100, 0, 100) : 0,
      depthMap: { ...this.depthSettings },
      displacement: { ...this.displacementSettings },
      assetSwap: { ...this.assetSwapSettings },
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleFocusLoss);
    document.removeEventListener('visibilitychange', this.handleFocusLoss);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('mousemove', this.handleMouseMove);

    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.handleMouseDown);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);

    this.audio.dispose();
    this.textures.dispose();
    this.deformTex.dispose();
    this.sandDispTex.dispose();
    this.terrainMesh?.geometry.dispose();
    this.terrainMat?.dispose();
    this.rockMat?.dispose();
    this.solidBurstMesh.geometry.dispose();
    (this.solidBurstMesh.material as THREE.Material).dispose();
    this.smokeBurstMesh.geometry.dispose();
    (this.smokeBurstMesh.material as THREE.Material).dispose();
    this.depthMaterial.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
