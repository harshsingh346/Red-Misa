import * as THREE from 'three';
import { BanditArchetype } from './types';
import { BuildingFootprint } from './worldData';
import { ProceduralTextureSet } from './textures';
import { HorseSpec, OutfitSpec, WeaponFinishSpec } from './assetSwap';
import {
  buildBatwingDoorGeometry,
  buildCooperedBarrelGeometry,
  buildCowboyHatGeometry,
  buildGnarledBranchGeometry,
  buildLanternBodyGeometry,
  buildRibbedCactusArm,
  buildRibbedCactusColumn,
  buildScallopedPineTier,
  buildSteppedParapetGeometry,
} from './detailedGeo';

export interface GunMaterials {
  group: THREE.Group;
  steelMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  gripMat: THREE.MeshStandardMaterial;
  scopeRail?: THREE.Object3D;
}

export interface BuildingMaterials {
  wallMat: THREE.MeshStandardMaterial;
  wallBaseColor: number;
  roofMat: THREE.MeshStandardMaterial;
  windowMat: THREE.MeshStandardMaterial;
}

export interface CharacterRig {
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftForearm: THREE.Group;
  rightForearm: THREE.Group;
  coatTail: THREE.Group;
  muzzlePoint: THREE.Object3D;
  hat: THREE.Group;
  revolverMesh: THREE.Group;
  repeaterMesh: THREE.Group;
  revolverGun: GunMaterials;
  repeaterGun: GunMaterials;
  hitMeshes: THREE.Mesh[];
  glintMesh?: THREE.Sprite;
  hpBarBg?: THREE.Mesh;
  hpBarFill?: THREE.Mesh;
  materials?: {
    coatMat: THREE.MeshStandardMaterial;
    shirtMat: THREE.MeshStandardMaterial;
    hatMat: THREE.MeshStandardMaterial;
    bandanaMat: THREE.MeshStandardMaterial;
    trouserMat: THREE.MeshStandardMaterial;
    leatherMat: THREE.MeshStandardMaterial;
    brassMat: THREE.MeshStandardMaterial;
  };
  outfitVariants?: {
    dusterParts: THREE.Object3D[];
    ponchoMesh: THREE.Object3D;
    badgeMesh: THREE.Object3D;
    stetsonGroup: THREE.Group;
    flatcrownGroup: THREE.Group;
    sombreroGroup: THREE.Group;
  };
}

export interface HorseRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  neckGroup: THREE.Group;
  tailGroup: THREE.Group;
  legs: THREE.Group[];
  riderAnchor: THREE.Object3D;
  maneMesh: THREE.Mesh;
  materials: {
    coatMat: THREE.MeshStandardMaterial;
    darkHairMat: THREE.MeshStandardMaterial;
    leatherMat: THREE.MeshStandardMaterial;
    blanketMat: THREE.MeshStandardMaterial;
    brassMat: THREE.MeshStandardMaterial;
    hoofMat: THREE.MeshStandardMaterial;
  };
}

export function createContactShadow(
  tex: THREE.CanvasTexture,
  radius: number,
): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 20);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.025;
  return mesh;
}

function copyUvToUv1(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const uv = geo.getAttribute('uv');
  if (uv && !geo.getAttribute('uv1')) {
    geo.setAttribute('uv1', uv.clone());
  }
  return geo;
}

function buildGunMesh(kind: 'revolver' | 'repeater', textures?: ProceduralTextureSet): GunMaterials {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x3b3f44,
    metalness: 0.85,
    roughness: 0.28,
    normalMap: textures?.metalNormalMap ?? null,
    normalScale: new THREE.Vector2(0.55, 0.55),
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xc29345,
    metalness: 0.88,
    roughness: 0.26,
    normalMap: textures?.metalNormalMap ?? null,
    normalScale: new THREE.Vector2(0.45, 0.45),
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0x52311c,
    roughness: textures ? 1.0 : 0.72,
    metalness: 0.05,
    normalMap: textures?.woodNormalMap ?? null,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: textures?.woodRoughnessMap ?? null,
  });

  let scopeRail: THREE.Object3D | undefined;

  if (kind === 'revolver') {
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.125, 0.072), gripMat);
    grip.position.set(0, -0.048, 0.056);
    grip.rotation.x = 0.38;
    const gripButt = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.054, 8), gripMat);
    gripButt.rotation.z = Math.PI / 2;
    gripButt.position.set(0, -0.095, 0.082);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.068, 0.145), steelMat);
    const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.078, 12), accentMat);
    cylinder.rotation.x = Math.PI / 2;
    cylinder.position.set(0, 0.01, -0.02);
    const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.045, 0.035), steelMat);
    hammer.position.set(0, 0.048, 0.058);
    hammer.rotation.x = -0.65;
    const triggerGuard = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.006, 6, 12, Math.PI * 1.15), accentMat);
    triggerGuard.rotation.y = Math.PI / 2;
    triggerGuard.rotation.z = -Math.PI * 0.6;
    triggerGuard.position.set(0, -0.04, 0.005);
    // Octagonal classic Cattleman barrel + ejector rod + front blade sight
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.285, 6), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.024, -0.202);
    const ejector = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.22, 6), steelMat);
    ejector.rotation.x = Math.PI / 2;
    ejector.position.set(0.01, -0.002, -0.17);
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.022, 0.026), accentMat);
    frontSight.position.set(0, 0.044, -0.325);
    g.add(grip, gripButt, frame, cylinder, hammer, triggerGuard, barrel, ejector, frontSight);
  } else {
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.125, 0.34), gripMat);
    stock.position.set(0, -0.034, 0.225);
    stock.rotation.x = -0.06;
    const buttPlate = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.132, 0.02), accentMat);
    buttPlate.position.set(0, -0.044, 0.398);
    const forend = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.058, 0.26), gripMat);
    forend.position.set(0, -0.005, -0.21);
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.088, 0.195), accentMat);
    const hammer = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.048, 0.036), steelMat);
    hammer.position.set(0, 0.052, 0.085);
    hammer.rotation.x = -0.7;
    // Lever-action loop
    const leverLoop = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.007, 6, 14), steelMat);
    leverLoop.scale.set(0.45, 0.72, 1.35);
    leverLoop.rotation.y = Math.PI / 2;
    leverLoop.position.set(0, -0.052, 0.042);
    // Octagonal barrel + magazine tube + brass band + sight
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.021, 0.64, 6), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.026, -0.36);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.5, 8), steelMat);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, -0.008, -0.3);
    const barrelBand = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.032, 8), accentMat);
    barrelBand.rotation.x = Math.PI / 2;
    barrelBand.position.set(0, 0.008, -0.34);
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.022, 0.028), accentMat);
    frontSight.position.set(0, 0.048, -0.64);
    const scope = new THREE.Group();
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.023, 0.37, 10), accentMat);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.08, -0.14);
    const mountF = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.042, 0.03), steelMat);
    mountF.position.set(0, 0.054, -0.24);
    const mountB = mountF.clone();
    mountB.position.z = -0.04;
    scope.add(scopeTube, mountF, mountB);
    scope.visible = false;
    scopeRail = scope;
    g.add(stock, buttPlate, forend, receiver, hammer, leverLoop, barrel, tube, barrelBand, frontSight, scope);
  }
  return { group: g, steelMat, accentMat, gripMat, scopeRail };
}

export function applyWeaponFinishToRig(rig: CharacterRig, spec: WeaponFinishSpec): void {
  const apply = (gun: GunMaterials) => {
    gun.steelMat.color.setHex(spec.metalColor);
    gun.steelMat.metalness = spec.metalness;
    gun.steelMat.roughness = spec.roughness;
    gun.accentMat.color.setHex(spec.accentColor);
    gun.accentMat.metalness = spec.accentMetalness;
    gun.accentMat.roughness = spec.accentRoughness;
    gun.gripMat.color.setHex(spec.gripColor);
    gun.gripMat.roughness = spec.gripRoughness;
    if (gun.scopeRail) {
      gun.scopeRail.visible = spec.hasScopeRail;
    }
  };
  apply(rig.revolverGun);
  apply(rig.repeaterGun);
}

export function applyOutfitToRig(rig: CharacterRig, spec: OutfitSpec): void {
  if (!rig.materials || !rig.outfitVariants) return;
  const m = rig.materials;
  m.coatMat.color.setHex(spec.coatColor);
  m.shirtMat.color.setHex(spec.shirtColor);
  m.hatMat.color.setHex(spec.hatColor);
  m.bandanaMat.color.setHex(spec.bandanaColor);
  m.trouserMat.color.setHex(spec.trouserColor);
  m.leatherMat.color.setHex(spec.leatherColor);
  m.brassMat.color.setHex(spec.trimColor);

  const v = rig.outfitVariants;
  const isPoncho = spec.silhouette === 'poncho';
  v.dusterParts.forEach((o) => {
    o.visible = !isPoncho;
  });
  v.ponchoMesh.visible = isPoncho;
  v.badgeMesh.visible = spec.hasBadge;

  v.stetsonGroup.visible = spec.hatStyle === 'stetson';
  v.flatcrownGroup.visible = spec.hatStyle === 'flatcrown';
  v.sombreroGroup.visible = spec.hatStyle === 'sombrero';
}

export function applyHorseVariantToRig(
  rig: HorseRig,
  spec: HorseSpec,
  textures: ProceduralTextureSet,
): void {
  const m = rig.materials;
  m.coatMat.map = spec.usesSpottedMap ? textures.appaloosaCoatTex : null;
  m.coatMat.color.setHex(spec.usesSpottedMap ? 0xffffff : spec.coatColor);
  m.coatMat.roughness = spec.coatRoughness;
  m.coatMat.needsUpdate = true;
  m.darkHairMat.color.setHex(spec.hairColor);
  m.blanketMat.color.setHex(spec.blanketColor);
  m.leatherMat.color.setHex(spec.leatherColor);
  m.brassMat.color.setHex(spec.metalColor);
  m.hoofMat.color.setHex(spec.hoofColor);
  rig.maneMesh.scale.set(spec.tallCrestMane ? 1.45 : 1.0, spec.tallCrestMane ? 1.24 : 1.0, spec.tallCrestMane ? 1.35 : 1.0);
}

export function createCharacterRig(options: {
  coatColor: number;
  shirtColor: number;
  hatColor: number;
  bandanaColor: number;
  trouserColor: number;
  skinColor?: number;
  isPlayer?: boolean;
  archetype?: BanditArchetype;
  textures: ProceduralTextureSet;
}): CharacterRig {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const hitMeshes: THREE.Mesh[] = [];

  const shadow = createContactShadow(options.textures.contactShadowTex, options.isPlayer ? 0.65 : 0.62);
  group.add(shadow);

  const skinMat = new THREE.MeshStandardMaterial({
    color: options.skinColor ?? 0xc7926b,
    roughness: 0.78,
    metalness: 0.02,
  });
  const coatMat = new THREE.MeshStandardMaterial({
    color: options.coatColor,
    roughness: 1.0,
    metalness: 0.04,
    normalMap: options.textures.fabricNormalMap,
    normalScale: new THREE.Vector2(0.28, 0.28),
    roughnessMap: options.textures.fabricRoughnessMap,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: options.shirtColor,
    roughness: 1.0,
    metalness: 0.02,
    normalMap: options.textures.fabricNormalMap,
    normalScale: new THREE.Vector2(0.25, 0.25),
    roughnessMap: options.textures.fabricRoughnessMap,
  });
  const hatMat = new THREE.MeshStandardMaterial({
    color: options.hatColor,
    roughness: 1.0,
    metalness: 0.04,
    normalMap: options.textures.fabricNormalMap,
    normalScale: new THREE.Vector2(0.24, 0.24),
    roughnessMap: options.textures.fabricRoughnessMap,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x3b2416,
    roughness: 1.0,
    metalness: 0.08,
    normalMap: options.textures.leatherNormalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: options.textures.leatherRoughnessMap,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99c4a,
    roughness: 1.0,
    metalness: 1.0,
    normalMap: options.textures.metalNormalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughnessMap: options.textures.metalRoughnessMap,
    metalnessMap: options.textures.metalMetalnessMap,
  });
  const bandanaMat = new THREE.MeshStandardMaterial({
    color: options.bandanaColor,
    roughness: 1.0,
    normalMap: options.textures.fabricNormalMap,
    normalScale: new THREE.Vector2(0.26, 0.26),
    roughnessMap: options.textures.fabricRoughnessMap,
  });
  const trouserMat = new THREE.MeshStandardMaterial({
    color: options.trouserColor,
    roughness: 1.0,
    normalMap: options.textures.fabricNormalMap,
    normalScale: new THREE.Vector2(0.26, 0.26),
    roughnessMap: options.textures.fabricRoughnessMap,
  });

  // Articulated Legs (hip pivot at y=0.88, knee pivot at y=-0.43)
  const makeLeg = (xOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOff, 0.88, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.098, 0.27, 4, 8), trouserMat);
    thigh.scale.set(1.0, 1.0, 1.04);
    thigh.position.y = -0.22;
    thigh.castShadow = true;

    const shin = new THREE.Group();
    shin.position.set(0, -0.43, 0);
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.08, 0.34, 10), leatherMat);
    calf.position.y = -0.16;
    calf.castShadow = true;
    const bootCuff = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.014, 6, 12), leatherMat);
    bootCuff.rotation.x = Math.PI / 2;
    bootCuff.position.y = -0.01;
    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.14, 4, 8), leatherMat);
    boot.rotation.x = Math.PI / 2;
    boot.position.set(0, -0.375, -0.055);
    boot.castShadow = true;
    const heel = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.065, 0.09), leatherMat);
    heel.position.set(0, -0.415, 0.045);
    const spurStrap = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.011, 6, 10), brassMat);
    spurStrap.rotation.x = Math.PI / 2;
    spurStrap.position.set(0, -0.365, 0.03);
    const spurRowel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.012, 8), brassMat);
    spurRowel.rotation.z = Math.PI / 2;
    spurRowel.position.set(0, -0.375, 0.125);
    shin.add(calf, bootCuff, boot, heel, spurStrap, spurRowel);

    leg.add(thigh, shin);
    return { leg, shin };
  };
  const { leg: leftLeg, shin: leftShin } = makeLeg(-0.13);
  const { leg: rightLeg, shin: rightShin } = makeLeg(0.13);
  body.add(leftLeg, rightLeg);

  // Pelvis / sculpted gun belt with brass cartridges & contoured holster
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.255, 0.115, 12), leatherMat);
  belt.scale.set(1.0, 1.0, 0.65);
  belt.position.y = 0.9;
  belt.castShadow = true;
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.085, 0.04), brassMat);
  buckle.position.set(0, 0.9, -0.165);
  const buckleRim = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.048, 0.046), leatherMat);
  buckleRim.position.set(0, 0.9, -0.166);
  const holster = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.04, 0.26, 8), leatherMat);
  holster.scale.set(0.85, 1.0, 1.25);
  holster.position.set(0.265, 0.77, -0.02);
  holster.rotation.z = -0.1;
  holster.castShadow = true;
  const holsterStrap = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.014, 6, 10), leatherMat);
  holsterStrap.rotation.x = Math.PI / 2;
  holsterStrap.position.set(0.15, 0.69, 0);
  body.add(belt, buckle, buckleRim, holster, holsterStrap);

  // Brass cartridge rounds around back/sides of belt
  for (let i = -3; i <= 3; i++) {
    if (Math.abs(i) <= 1) continue;
    const angle = i * 0.38;
    const round = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.068, 6), brassMat);
    round.position.set(Math.sin(angle) * 0.252, 0.9, -Math.cos(angle) * 0.164);
    body.add(round);
  }

  // Torso (rounded shirt + open sculpted duster coat / poncho)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.22, 0.56, 12), shirtMat);
  torso.scale.set(1.02, 1.0, 0.62);
  torso.position.y = 1.22;
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);
  hitMeshes.push(torso);

  const coatTail = new THREE.Group();
  coatTail.position.set(0, 0.96, 0.08);
  body.add(coatTail);

  const dusterParts: THREE.Object3D[] = [];
  let ponchoMesh!: THREE.Object3D;
  let badgeMesh!: THREE.Object3D;

  // Player includes both duster & poncho silhouettes + lawman star badge for live asset swap
  const coatUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.26, 0.56, 12), coatMat);
  coatUpper.scale.set(1.04, 1.0, 0.64);
  coatUpper.position.y = 1.23;
  coatUpper.castShadow = true;
  const lapelL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.04), coatMat);
  lapelL.position.set(-0.11, 1.32, -0.165);
  lapelL.rotation.z = -0.16;
  const lapelR = lapelL.clone();
  lapelR.position.x = 0.11;
  lapelR.rotation.z = 0.16;
  const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.18, 12), leatherMat);
  yoke.scale.set(1.02, 1.0, 0.64);
  yoke.position.set(0, 1.44, 0.01);
  yoke.castShadow = true;
  const tailMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.45, 12), coatMat);
  tailMesh.scale.set(1.05, 1.0, 0.44);
  tailMesh.position.set(0, -0.21, -0.02);
  tailMesh.castShadow = true;
  coatTail.add(tailMesh);
  body.add(coatUpper, lapelL, lapelR, yoke);
  dusterParts.push(coatUpper, lapelL, lapelR, yoke, tailMesh);

  const poncho = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.5, 0.56, 12), coatMat);
  poncho.position.y = 1.24;
  poncho.castShadow = true;
  const ponchoTrim = new THREE.Mesh(new THREE.TorusGeometry(0.475, 0.026, 6, 16), brassMat);
  ponchoTrim.rotation.x = Math.PI / 2;
  ponchoTrim.position.y = 0.99;
  const ponchoGroup = new THREE.Group();
  ponchoGroup.add(poncho, ponchoTrim);
  body.add(ponchoGroup);
  ponchoMesh = ponchoGroup;

  // Marshal gold star badge pinned on left chest
  const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.068, 0), brassMat);
  badge.scale.set(1.0, 1.0, 0.36);
  badge.position.set(-0.14, 1.33, -0.185);
  body.add(badge);
  badgeMesh = badge;

  if (options.archetype === 'drifter') {
    dusterParts.forEach((p) => {
      p.visible = false;
    });
    ponchoGroup.visible = true;
    badge.visible = false;
    hitMeshes.push(poncho);
  } else {
    ponchoGroup.visible = false;
    badge.visible = false;
    hitMeshes.push(coatUpper);
  }

  // Draped Scarf / Bandana
  const bandana = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.195, 0.135, 10), bandanaMat);
  bandana.position.y = 1.5;
  const bandanaKnot = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.16, 6), bandanaMat);
  bandanaKnot.rotation.x = Math.PI;
  bandanaKnot.position.set(0, 1.41, -0.15);
  body.add(bandana, bandanaKnot);

  // Sculpted Head group
  const head = new THREE.Group();
  head.position.y = 1.66;
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), skinMat);
  cranium.scale.set(0.92, 1.08, 0.98);
  cranium.castShadow = true;
  cranium.userData.isHead = true;
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.065, 5), skinMat);
  nose.rotation.x = -Math.PI * 0.44;
  nose.position.set(0, -0.005, -0.148);
  const earL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), skinMat);
  earL.scale.set(0.55, 1.0, 0.8);
  earL.position.set(-0.13, 0, 0.01);
  const earR = earL.clone();
  earR.position.x = 0.13;
  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.148, 10, 8, Math.PI * 0.08, Math.PI * 0.84, Math.PI * 0.12, Math.PI * 0.72),
    new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.9 }),
  );
  hairBack.scale.set(0.94, 1.02, 1.0);
  hairBack.position.set(0, -0.005, 0.012);
  head.add(cranium, nose, earL, earR, hairBack);
  hitMeshes.push(cranium);

  // Hat group with sculpted LatheGeometry Stetson, Marshal Flat-Crown, & Desperado Sombrero
  const hat = new THREE.Group();
  hat.position.y = 0.1;
  const stetsonGroup = new THREE.Group();
  const flatcrownGroup = new THREE.Group();
  const sombreroGroup = new THREE.Group();

  // Sculpted wide-brimmed cattleman Stetson
  const sHat = new THREE.Mesh(buildCowboyHatGeometry('stetson'), hatMat);
  sHat.castShadow = true;
  const sBand = new THREE.Mesh(new THREE.CylinderGeometry(0.163, 0.168, 0.036, 16), leatherMat);
  sBand.scale.set(0.96, 1, 1.12);
  sBand.position.y = 0.036;
  const sConcho = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.022), brassMat);
  sConcho.position.set(0, 0.036, -0.186);
  stetsonGroup.add(sHat, sBand, sConcho);

  // Sculpted Marshal flat-crown hat with gold cord band
  const fHat = new THREE.Mesh(buildCowboyHatGeometry('flatcrown'), hatMat);
  fHat.castShadow = true;
  const fBand = new THREE.Mesh(new THREE.TorusGeometry(0.163, 0.016, 6, 18), brassMat);
  fBand.rotation.x = Math.PI / 2;
  fBand.position.y = 0.038;
  flatcrownGroup.add(fHat, fBand);

  // Sculpted wide-brimmed Desperado Sombrero with high crown & trim ring
  const mHat = new THREE.Mesh(buildCowboyHatGeometry('sombrero'), hatMat);
  mHat.castShadow = true;
  const mRim = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.018, 6, 22), brassMat);
  mRim.rotation.x = Math.PI / 2;
  mRim.position.y = 0.072;
  const mBand = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.052, 16), bandanaMat);
  mBand.position.y = 0.058;
  sombreroGroup.add(mHat, mRim, mBand);

  if (options.archetype === 'gunslinger') {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.255, 0.03, 14), hatMat);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.165, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hatMat);
    dome.position.y = 0.02;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.04, 14), brassMat);
    band.position.y = 0.03;
    hat.add(brim, dome, band);
    stetsonGroup.visible = false;
    flatcrownGroup.visible = false;
    sombreroGroup.visible = false;
  } else {
    stetsonGroup.visible = true;
    flatcrownGroup.visible = false;
    sombreroGroup.visible = false;
  }
  hat.add(stetsonGroup, flatcrownGroup, sombreroGroup);
  head.add(hat);
  body.add(head);

  // Articulated Arms (shoulder pivot y=1.44, elbow pivot y=-0.31)
  const makeArm = (xOff: number) => {
    const arm = new THREE.Group();
    arm.position.set(xOff, 1.44, 0);
    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 8), coatMat);
    shoulderCap.position.set(xOff > 0 ? -0.02 : 0.02, -0.01, 0);
    shoulderCap.castShadow = true;
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.074, 0.21, 4, 8), coatMat);
    upper.position.y = -0.15;
    upper.castShadow = true;

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.31, 0);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.17, 4, 8), coatMat);
    fore.position.set(0, -0.13, -0.01);
    fore.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.012, 6, 10), leatherMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(0, -0.23, -0.02);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), skinMat);
    hand.scale.set(0.92, 1.0, 1.12);
    hand.position.set(0, -0.29, -0.03);
    forearm.add(fore, cuff, hand);

    arm.add(shoulderCap, upper, forearm);
    return { arm, forearm };
  };
  const { arm: leftArm, forearm: leftForearm } = makeArm(-0.33);
  const { arm: rightArm, forearm: rightForearm } = makeArm(0.33);
  body.add(leftArm, rightArm);

  // Weapons mounted in right hand inside forearm pivot
  const revolverGun = buildGunMesh('revolver', options.textures);
  const revolverMesh = revolverGun.group;
  revolverMesh.position.set(0, -0.27, -0.14);
  const repeaterGun = buildGunMesh('repeater', options.textures);
  const repeaterMesh = repeaterGun.group;
  repeaterMesh.position.set(0, -0.25, -0.18);
  repeaterMesh.visible = false;
  rightForearm.add(revolverMesh, repeaterMesh);

  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, -0.23, -0.58);
  rightForearm.add(muzzlePoint);

  let glintMesh: THREE.Sprite | undefined;
  let hpBarBg: THREE.Mesh | undefined;
  let hpBarFill: THREE.Mesh | undefined;

  if (!options.isPlayer) {
    const glintMat = new THREE.SpriteMaterial({
      map: options.textures.glowTex,
      color: options.archetype === 'sharpshooter' ? 0xff4238 : 0xffb347,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    glintMesh = new THREE.Sprite(glintMat);
    glintMesh.scale.set(0.95, 0.95, 1);
    glintMesh.position.copy(muzzlePoint.position);
    rightForearm.add(glintMesh);

    // Subtle floating HP bar shown only once damaged
    hpBarBg = new THREE.Mesh(
      new THREE.PlaneGeometry(0.75, 0.09),
      new THREE.MeshBasicMaterial({ color: 0x160f0a, side: THREE.DoubleSide }),
    );
    hpBarBg.position.set(0, 2.24, 0);
    hpBarBg.visible = false;

    hpBarFill = new THREE.Mesh(
      new THREE.PlaneGeometry(0.69, 0.055),
      new THREE.MeshBasicMaterial({ color: 0xd04032, side: THREE.DoubleSide }),
    );
    hpBarFill.position.set(0, 2.24, 0.01);
    hpBarFill.visible = false;

    group.add(hpBarBg, hpBarFill);
  }

  return {
    group,
    body,
    head,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    leftArm,
    rightArm,
    leftForearm,
    rightForearm,
    coatTail,
    muzzlePoint,
    hat,
    revolverMesh,
    repeaterMesh,
    revolverGun,
    repeaterGun,
    hitMeshes,
    glintMesh,
    hpBarBg,
    hpBarFill,
    materials: {
      coatMat,
      shirtMat,
      hatMat,
      bandanaMat,
      trouserMat,
      leatherMat,
      brassMat,
    },
    outfitVariants: {
      dusterParts,
      ponchoMesh,
      badgeMesh,
      stetsonGroup,
      flatcrownGroup,
      sombreroGroup,
    },
  };
}

export function createHorseRig(textures: ProceduralTextureSet): HorseRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  group.add(createContactShadow(textures.contactShadowTex, 1.35));

  const coatMat = new THREE.MeshStandardMaterial({
    color: 0x733a1e, // Rich chestnut bay
    roughness: 0.68,
    metalness: 0.04,
    normalMap: textures.leatherNormalMap,
    normalScale: new THREE.Vector2(0.32, 0.32),
  });
  const darkHairMat = new THREE.MeshStandardMaterial({
    color: 0x22140d,
    roughness: 0.86,
    normalMap: textures.fabricNormalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x452613,
    roughness: 1.0,
    metalness: 0.08,
    normalMap: textures.leatherNormalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: textures.leatherRoughnessMap,
  });
  const blanketMat = new THREE.MeshStandardMaterial({
    color: 0x8d2b24,
    roughness: 1.0,
    normalMap: textures.fabricNormalMap,
    normalScale: new THREE.Vector2(0.6, 0.6),
    roughnessMap: textures.fabricRoughnessMap,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc89a47,
    roughness: 1.0,
    metalness: 1.0,
    normalMap: textures.metalNormalMap,
    normalScale: new THREE.Vector2(0.4, 0.4),
    roughnessMap: textures.metalRoughnessMap,
    metalnessMap: textures.metalMetalnessMap,
  });
  const hoofMat = new THREE.MeshStandardMaterial({
    color: 0x1c1714,
    roughness: 0.42,
    metalness: 0.18,
  });

  // Organic sculpted barrel torso
  const barrel = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 1.08, 6, 12), coatMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.scale.set(0.95, 1.0, 0.98);
  barrel.position.set(0, 1.24, 0);
  barrel.castShadow = true;
  barrel.receiveShadow = true;
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), coatMat);
  chest.position.set(0, 1.24, -0.74);
  chest.scale.set(0.92, 0.96, 1.02);
  chest.castShadow = true;
  const rump = new THREE.Mesh(new THREE.SphereGeometry(0.39, 12, 10), coatMat);
  rump.position.set(0, 1.27, 0.74);
  rump.scale.set(0.93, 0.96, 1.04);
  rump.castShadow = true;
  const girth = new THREE.Mesh(new THREE.TorusGeometry(0.355, 0.025, 6, 16), leatherMat);
  girth.position.set(0, 1.22, -0.22);
  bodyGroup.add(barrel, chest, rump, girth);

  // Sculpted arched Neck + Head + Snout + Eyes + Bridle + Reins
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 1.38, -0.8);
  const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.185, 0.56, 5, 10), coatMat);
  neck.scale.set(0.86, 1.0, 1.18);
  neck.position.set(0, 0.36, -0.22);
  neck.rotation.x = 0.58;
  neck.castShadow = true;
  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.68, 0.17), darkHairMat);
  mane.position.set(0, 0.45, -0.02);
  mane.rotation.x = 0.58;
  const skull = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.32, 4, 10), coatMat);
  skull.scale.set(0.95, 1.0, 1.06);
  skull.position.set(0, 0.67, -0.58);
  skull.rotation.x = Math.PI / 2 + 0.36;
  skull.castShadow = true;
  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.22, 10), darkHairMat);
  muzzle.position.set(0, 0.51, -0.87);
  muzzle.rotation.x = Math.PI / 2 + 0.36;
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x100c08, roughness: 0.12, metalness: 0.3 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), eyeMat);
  eyeL.position.set(-0.12, 0.72, -0.55);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.12;
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.19, 6), coatMat);
  earL.position.set(-0.09, 0.89, -0.4);
  earL.rotation.z = 0.16;
  const earR = earL.clone();
  earR.position.x = 0.09;
  earR.rotation.z = -0.16;
  const noseband = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.016, 6, 12), leatherMat);
  noseband.position.set(0, 0.56, -0.81);
  noseband.rotation.x = 0.36;
  const bitL = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 6, 10), brassMat);
  bitL.rotation.y = Math.PI / 2;
  bitL.position.set(-0.125, 0.53, -0.83);
  const bitR = bitL.clone();
  bitR.position.x = 0.125;
  const reinL = new THREE.Mesh(
    buildGnarledBranchGeometry(
      [
        [-0.125, 0.53, -0.83],
        [-0.24, 0.34, -0.46],
        [-0.2, 0.32, 0.08],
      ],
      0.014,
      10,
      5,
    ),
    leatherMat,
  );
  const reinR = new THREE.Mesh(
    buildGnarledBranchGeometry(
      [
        [0.125, 0.53, -0.83],
        [0.24, 0.34, -0.46],
        [0.2, 0.32, 0.08],
      ],
      0.014,
      10,
      5,
    ),
    leatherMat,
  );
  neckGroup.add(neck, mane, skull, muzzle, eyeL, eyeR, earL, earR, noseband, bitL, bitR, reinL, reinR);
  bodyGroup.add(neckGroup);

  // Flowing arched TubeGeometry horse tail
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 1.4, 1.02);
  const tailMain = new THREE.Mesh(
    buildGnarledBranchGeometry(
      [
        [0, 0, 0],
        [0, -0.1, 0.18],
        [0, -0.42, 0.25],
        [0, -0.82, 0.2],
      ],
      0.115,
      12,
      8,
    ),
    darkHairMat,
  );
  tailMain.castShadow = true;
  const tailTuft = new THREE.Mesh(
    buildGnarledBranchGeometry(
      [
        [0, -0.22, 0.22],
        [0.04, -0.56, 0.28],
        [-0.02, -0.92, 0.22],
      ],
      0.075,
      8,
      6,
    ),
    darkHairMat,
  );
  tailTuft.castShadow = true;
  tailGroup.add(tailMain, tailTuft);
  bodyGroup.add(tailGroup);

  // Detailed Western saddle: blanket, contoured seat, cantle, swelled pommel horn, stirrups, bedroll & saddlebags
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.11, 0.88), blanketMat);
  blanket.position.set(0, 1.54, 0.02);
  const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.24, 4, 10), leatherMat);
  seat.rotation.x = Math.PI / 2;
  seat.scale.set(1.25, 1.0, 0.36);
  seat.position.set(0, 1.62, 0.02);
  const fork = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.16), leatherMat);
  fork.position.set(0, 1.67, -0.24);
  const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.068, 0.15, 10), brassMat);
  pommel.position.set(0, 1.79, -0.24);
  const cantle = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.2, 12, 1, true, Math.PI * 0.15, Math.PI * 0.7), leatherMat);
  cantle.position.set(0, 1.69, 0.22);
  cantle.rotation.y = Math.PI / 2;
  cantle.material.side = THREE.DoubleSide;
  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.62, 10), blanketMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 1.66, 0.42);
  const bagL = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.18, 4, 8), leatherMat);
  bagL.rotation.x = Math.PI / 2;
  bagL.position.set(-0.39, 1.4, 0.4);
  const bagR = bagL.clone();
  bagR.position.x = 0.39;
  const fenderL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.46, 0.18), leatherMat);
  fenderL.position.set(-0.39, 1.32, 0.02);
  const fenderR = fenderL.clone();
  fenderR.position.x = 0.39;
  const stirrupL = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.014, 6, 12), brassMat);
  stirrupL.rotation.y = Math.PI / 2;
  stirrupL.position.set(-0.39, 1.04, 0.02);
  const stirrupR = stirrupL.clone();
  stirrupR.position.x = 0.39;
  bodyGroup.add(blanket, seat, fork, pommel, cantle, bedroll, bagL, bagR, fenderL, fenderR, stirrupL, stirrupR);

  // 4 Articulated Tapered Legs with fetlocks & flared hooves
  const makeLeg = (x: number, z: number) => {
    const leg = new THREE.Group();
    leg.position.set(x, 1.02, z);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.38, 4, 8), coatMat);
    upper.position.y = -0.27;
    upper.castShadow = true;
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 6), coatMat);
    knee.position.y = -0.5;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.062, 0.38, 8), coatMat);
    lower.position.y = -0.7;
    lower.castShadow = true;
    const fetlock = new THREE.Mesh(new THREE.SphereGeometry(0.074, 8, 6), darkHairMat);
    fetlock.position.y = -0.89;
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.098, 0.125, 10), hoofMat);
    hoof.position.y = -0.95;
    leg.add(upper, knee, lower, fetlock, hoof);
    return leg;
  };
  const legs = [
    makeLeg(-0.23, -0.68), // FL
    makeLeg(0.23, -0.68),  // FR
    makeLeg(-0.24, 0.68),  // BL
    makeLeg(0.24, 0.68),   // BR
  ];
  legs.forEach((l) => bodyGroup.add(l));

  const riderAnchor = new THREE.Object3D();
  riderAnchor.position.set(0, 1.02, 0.04);
  bodyGroup.add(riderAnchor);

  return {
    group,
    bodyGroup,
    neckGroup,
    tailGroup,
    legs,
    riderAnchor,
    maneMesh: mane,
    materials: {
      coatMat,
      darkHairMat,
      leatherMat,
      blanketMat,
      brassMat,
      hoofMat,
    },
  };
}

export function createBuildingMesh(
  b: BuildingFootprint,
  textures: ProceduralTextureSet,
  onAddLanternLight?: (pos: THREE.Vector3) => void,
  onMaterialsCreated?: (mats: BuildingMaterials) => void,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(b.x, 0, b.z);
  group.rotation.y = b.yaw;

  const wallColor =
    b.kind === 'saloon'
      ? 0xffffff
      : b.kind === 'sheriff'
      ? 0xd6c6ad
      : b.kind === 'store'
      ? 0xe8d5b8
      : b.kind === 'gunsmith'
      ? 0xc4b099
      : 0xc9b498;

  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    normalMap: textures.woodNormalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: textures.woodRoughnessMap,
    aoMap: textures.woodAoMap,
    aoMapIntensity: 0.65,
    color: wallColor,
    roughness: 1.0,
    metalness: 0.04,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    map: textures.darkWoodMap,
    normalMap: textures.woodNormalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.woodRoughnessMap,
    roughness: 1.0,
    metalness: 0.04,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a1e,
    normalMap: textures.woodNormalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: textures.woodRoughnessMap,
    roughness: 1.0,
    metalness: 0.05,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xffc66e,
    emissive: 0xffa83d,
    emissiveIntensity: 0.55,
    roughness: 0.14,
    metalness: 0.3,
  });

  if (onMaterialsCreated) {
    onMaterialsCreated({
      wallMat,
      wallBaseColor: wallColor,
      roofMat,
      windowMat,
    });
  }

  // Main structure volume
  const core = new THREE.Mesh(copyUvToUv1(new THREE.BoxGeometry(b.w, b.h, b.d)), wallMat);
  core.position.y = b.h * 0.5;
  core.castShadow = true;
  core.receiveShadow = true;
  group.add(core);

  // Iconic beveled western false-front facade rising above roofline
  const falseH = b.kind === 'saloon' ? 2.4 : 1.55;
  const archStyle: 'arched' | 'stepped' = b.kind === 'saloon' || b.kind === 'sheriff' ? 'arched' : 'stepped';
  const facade = new THREE.Mesh(
    copyUvToUv1(buildSteppedParapetGeometry(b.w + 0.32, falseH, 0.56, archStyle)),
    wallMat,
  );
  facade.position.set(0, b.h - 0.12, b.d * 0.5 - 0.22);
  facade.castShadow = true;
  group.add(facade);

  // Decorative cornice cap & mid-band trim
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.72, 0.3, 0.88), trimMat);
  cornice.position.set(0, b.h + falseH * (archStyle === 'arched' ? 0.58 : 0.68) - 0.1, b.d * 0.5 - 0.2);
  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.45, 0.2, b.d + 0.45), trimMat);
  roofTrim.position.set(0, b.h - 0.08, 0);
  group.add(cornice, roofTrim);

  // Wooden front boardwalk porch + outer fascia plank
  const porchDepth = 2.6;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.8, 0.36, porchDepth), trimMat);
  deck.position.set(0, 0.18, b.d * 0.5 + porchDepth * 0.5);
  deck.receiveShadow = true;
  group.add(deck);

  // Porch roof awning with beam fascia
  const awning = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.66, 0.22, porchDepth + 0.25), roofMat);
  awning.position.set(0, 3.65, b.d * 0.5 + porchDepth * 0.5);
  awning.rotation.x = 0.12;
  awning.castShadow = true;
  const beam = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.4, 0.24, 0.24), trimMat);
  beam.position.set(0, 3.44, b.d * 0.5 + porchDepth - 0.22);
  group.add(awning, beam);

  // Porch posts with plinth bases, capitals, diagonal knee-brace corbels & side balustrades
  const postCount = 4;
  const postXs: number[] = [];
  for (let i = 0; i < postCount; i++) {
    const px = -b.w * 0.44 + (i / (postCount - 1)) * b.w * 0.88;
    postXs.push(px);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.22, 0.22), trimMat);
    post.position.set(px, 1.92, b.d * 0.5 + porchDepth - 0.22);
    post.castShadow = true;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.32), trimMat);
    plinth.position.set(px, 0.46, b.d * 0.5 + porchDepth - 0.22);
    const capital = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.34), trimMat);
    capital.position.set(px, 3.36, b.d * 0.5 + porchDepth - 0.22);
    group.add(post, plinth, capital);

    // Diagonal knee braces along porch beam
    for (const dir of [-1, 1]) {
      if ((i === 0 && dir === -1) || (i === postCount - 1 && dir === 1)) continue;
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.09, 0.11), trimMat);
      brace.position.set(px + dir * 0.24, 3.2, b.d * 0.5 + porchDepth - 0.22);
      brace.rotation.z = dir * 0.72;
      group.add(brace);
    }
  }
  // Porch balustrade railings on flanking outer bays (center stays open for door)
  const pz = b.d * 0.5 + porchDepth - 0.22;
  for (const [xA, xB] of [[postXs[0], postXs[1]], [postXs[2], postXs[3]]]) {
    const span = xB - xA;
    const mid = (xA + xB) * 0.5;
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(span, 0.09, 0.14), trimMat);
    topRail.position.set(mid, 1.08, pz);
    const botRail = new THREE.Mesh(new THREE.BoxGeometry(span, 0.08, 0.11), trimMat);
    botRail.position.set(mid, 0.52, pz);
    group.add(topRail, botRail);
    const balusters = Math.max(3, Math.floor(span / 0.55));
    for (let k = 1; k < balusters; k++) {
      const bx = xA + (k / balusters) * span;
      const picket = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.52, 0.065), trimMat);
      picket.position.set(bx, 0.8, pz);
      group.add(picket);
    }
  }

  // Painted storefront sign on false-front (cleared past parapet bevel)
  const signTex = textures.makeSignTexture(
    b.label,
    b.kind === 'saloon' ? 'THE RUSTY SPUR' : b.kind === 'sheriff' ? 'DEADWOOD GULCH' : undefined,
    b.kind === 'saloon' ? '#4a1c17' : '#2a1e16',
    '#f2e2c2',
  );
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(b.w * 0.7, 1.38),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.65 }),
  );
  sign.position.set(0, b.h + falseH * 0.36, b.d * 0.5 + 0.16);
  group.add(sign);

  // Door frame & curved beveled swinging saloon doors
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.14, 2.75, 0.24), trimMat);
  doorFrame.position.set(0, 1.7, b.d * 0.5 + 0.05);
  const doorLintel = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.18, 0.3), trimMat);
  doorLintel.position.set(0, 3.06, b.d * 0.5 + 0.08);
  const doorRecess = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 2.45, 0.18),
    new THREE.MeshStandardMaterial({ color: 0x191009, roughness: 0.95 }),
  );
  doorRecess.position.set(0, 1.56, b.d * 0.5 + 0.08);
  group.add(doorFrame, doorLintel, doorRecess);

  if (b.kind === 'saloon') {
    const batGeo = buildBatwingDoorGeometry(0.76, 1.24);
    const batL = new THREE.Mesh(batGeo, wallMat);
    batL.position.set(-0.44, 1.42, b.d * 0.5 + 0.24);
    batL.rotation.y = 0.24;
    const batR = new THREE.Mesh(batGeo, wallMat);
    batR.scale.x = -1;
    batR.position.set(0.44, 1.42, b.d * 0.5 + 0.24);
    batR.rotation.y = -0.24;
    group.add(batL, batR);
  }

  // Glowing warm front windows with projecting sills, lintels, mullions & louvered shutters
  const winXs = [-b.w * 0.3, b.w * 0.3];
  const shutterMat = new THREE.MeshStandardMaterial({
    color: b.kind === 'saloon' ? 0x4c241b : 0x3b483d,
    roughness: 0.85,
  });
  const addWindowWithDetail = (wx: number, wy: number) => {
    const wz = b.d * 0.5 + 0.04;
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.42, 0.14), windowMat);
    win.position.set(wx, wy, wz);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.86, 1.72, 0.12), trimMat);
    frame.position.set(wx, wy, wz - 0.02);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.12, 0.28), trimMat);
    sill.position.set(wx, wy - 0.84, wz + 0.07);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.14, 0.22), trimMat);
    lintel.position.set(wx, wy + 0.86, wz + 0.05);
    const mulV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.46, 0.18), trimMat);
    mulV.position.set(wx, wy, wz + 0.02);
    const mulH = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.18), trimMat);
    mulH.position.set(wx, wy + 0.04, wz + 0.02);
    const shL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.56, 0.08), shutterMat);
    shL.position.set(wx - 1.14, wy, wz + 0.03);
    const shR = shL.clone();
    shR.position.x = wx + 1.14;
    group.add(frame, win, sill, lintel, mulV, mulH, shL, shR);
  };
  winXs.forEach((wx) => {
    addWindowWithDetail(wx, 2.0);
    if (b.h > 6.0) {
      addWindowWithDetail(wx, 5.3);
    }
  });

  // Side windows with mullions, projecting sills & vertical corner trim
  const sideZs = [-b.d * 0.22, b.d * 0.2];
  for (const side of [-1, 1]) {
    const sx = side * (b.w * 0.5 + 0.02);
    sideZs.forEach((sz) => {
      const sFrame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.58, 1.66), trimMat);
      sFrame.position.set(sx, 2.4, sz);
      const sGlass = new THREE.Mesh(new THREE.BoxGeometry(0.17, 1.28, 1.32), windowMat);
      sGlass.position.set(sx + side * 0.01, 2.4, sz);
      const sMulV = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.3, 0.075), trimMat);
      sMulV.position.set(sx + side * 0.02, 2.4, sz);
      const sMulH = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.075, 1.36), trimMat);
      sMulH.position.set(sx + side * 0.02, 2.42, sz);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 1.82), trimMat);
      sill.position.set(sx + side * 0.08, 1.6, sz);
      group.add(sFrame, sGlass, sMulV, sMulH, sill);
    });
    const cornerBeam = new THREE.Mesh(new THREE.BoxGeometry(0.3, b.h + 0.2, 0.3), trimMat);
    cornerBeam.position.set(side * (b.w * 0.5), b.h * 0.5, -b.d * 0.5);
    const cornerBeamF = cornerBeam.clone();
    cornerBeamF.position.z = b.d * 0.5;
    group.add(cornerBeam, cornerBeamF);
  }

  // Stove chimney pipe with flanged collar & conical rain cap
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2f2b28,
    metalness: 1.0,
    roughness: 1.0,
    normalMap: textures.metalNormalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.metalRoughnessMap,
    metalnessMap: textures.metalMetalnessMap,
  });
  const cx = b.w * 0.28;
  const cz = -b.d * 0.2;
  const chimneyBase = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.26, 8), ironMat);
  chimneyBase.position.set(cx, b.h + 0.1, cz);
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 1.8, 10), ironMat);
  chimney.position.set(cx, b.h + 0.92, cz);
  chimney.castShadow = true;
  const chimneyCap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.28, 10), ironMat);
  chimneyCap.position.set(cx, b.h + 2.02, cz);
  const capStrut = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.22, 6, 1, true), ironMat);
  capStrut.position.set(cx, b.h + 1.86, cz);
  group.add(chimneyBase, chimney, capStrut, chimneyCap);

  // Wrought-iron bracket & sculpted hanging porch lantern
  const lx = 0;
  const lz = b.d * 0.5 + porchDepth - 0.3;
  const bracketArm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 6), ironMat);
  bracketArm.position.set(lx, 3.4, lz);
  const lanternCage = new THREE.Mesh(buildLanternBodyGeometry(), ironMat);
  lanternCage.position.set(lx, 3.16, lz);
  lanternCage.material = ironMat.clone();
  (lanternCage.material as THREE.MeshStandardMaterial).transparent = true;
  (lanternCage.material as THREE.MeshStandardMaterial).opacity = 0.58;
  const lanternBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe2a3 }),
  );
  lanternBulb.position.set(lx, 3.14, lz);
  const lanternGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowTex,
      color: 0xffb347,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  lanternGlow.scale.set(1.85, 1.85, 1);
  lanternGlow.position.copy(lanternBulb.position);
  group.add(bracketArm, lanternCage, lanternBulb, lanternGlow);

  if (onAddLanternLight) {
    group.updateMatrixWorld(true);
    const wp = new THREE.Vector3();
    lanternBulb.getWorldPosition(wp);
    onAddLanternLight(wp);
  }

  return group;
}

export function createWaterTower(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.darkWoodMap,
    normalMap: textures.woodNormalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.woodRoughnessMap,
    roughness: 1.0,
  });
  const tankMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    normalMap: textures.woodNormalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: textures.woodRoughnessMap,
    aoMap: textures.woodAoMap,
    aoMapIntensity: 0.6,
    roughness: 1.0,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2d2926,
    metalness: 1.0,
    roughness: 1.0,
    normalMap: textures.metalNormalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: textures.metalRoughnessMap,
    metalnessMap: textures.metalMetalnessMap,
  });

  // 4 splayed legs
  const legOffsets = [
    [-1.8, -1.8],
    [1.8, -1.8],
    [-1.8, 1.8],
    [1.8, 1.8],
  ];
  legOffsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 9.2, 0.42), timberMat);
    leg.position.set(lx * 0.88, 4.5, lz * 0.88);
    leg.rotation.z = lx > 0 ? 0.065 : -0.065;
    leg.rotation.x = lz > 0 ? -0.065 : 0.065;
    leg.castShadow = true;
    g.add(leg);
  });

  // Cross braces
  for (let h = 2.6; h <= 7.2; h += 2.3) {
    const brace1 = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.24, 0.24), timberMat);
    brace1.position.set(0, h, 1.55);
    const brace2 = brace1.clone();
    brace2.position.z = -1.55;
    const brace3 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 3.7), timberMat);
    brace3.position.set(1.55, h, 0);
    const brace4 = brace3.clone();
    brace4.position.x = -1.55;
    g.add(brace1, brace2, brace3, brace4);
  }

  // Platform
  const platform = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.35, 5.2), timberMat);
  platform.position.y = 9.0;
  platform.castShadow = true;
  g.add(platform);

  // Cylindrical stave tank
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.35, 4.4, 16), tankMat);
  tank.position.y = 11.3;
  tank.castShadow = true;
  g.add(tank);

  // Iron hoops around tank
  for (const hy of [9.6, 10.7, 11.8, 12.9]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(2.38, 0.06, 6, 20), ironMat);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = hy;
    g.add(hoop);
  }

  // Conical roof + decorative iron finial spire
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.85, 2.3, 18), timberMat);
  roof.position.y = 14.6;
  roof.castShadow = true;
  const finialBase = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), ironMat);
  finialBase.position.y = 15.8;
  const finialSpire = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.85, 6), ironMat);
  finialSpire.position.y = 16.3;
  g.add(roof, finialBase, finialSpire);

  // Exterior wooden ladder climbing to platform
  const railL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 9.2, 0.12), timberMat);
  railL.position.set(-0.34, 4.5, 2.25);
  const railR = railL.clone();
  railR.position.x = 0.34;
  g.add(railL, railR);
  for (let ry = 0.7; ry <= 8.8; ry += 0.68) {
    const rung = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.08), timberMat);
    rung.position.set(0, ry, 2.25);
    g.add(rung);
  }

  // Gravity-fed water spout with flanged nozzle collar inside a shared rotated group
  const spoutGroup = new THREE.Group();
  spoutGroup.position.set(2.26, 10.25, 0);
  spoutGroup.rotation.z = -1.92;
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 2.55, 10), ironMat);
  spout.position.y = 1.275;
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.26, 10), ironMat);
  nozzle.position.y = 2.6;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.18, 10), ironMat);
  collar.position.y = 0.08;
  spoutGroup.add(collar, spout, nozzle);
  g.add(spoutGroup);

  return g;
}

export function createCampGroup(textures: ProceduralTextureSet): {
  group: THREE.Group;
  flameSprite: THREE.Sprite;
  fireLight: THREE.PointLight;
} {
  const g = new THREE.Group();
  const canvasMat = new THREE.MeshStandardMaterial({
    map: textures.canvasFabricMap,
    normalMap: textures.fabricNormalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.fabricRoughnessMap,
    roughness: 1.0,
    side: THREE.DoubleSide,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.darkWoodMap,
    normalMap: textures.woodNormalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.woodRoughnessMap,
    roughness: 1.0,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x5c4c40,
    normalMap: textures.rockNormalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: textures.rockRoughnessMap,
    roughness: 1.0,
  });

  // Stone fire ring
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), stoneMat);
    st.position.set(Math.cos(a) * 0.85, 0.12, Math.sin(a) * 0.85);
    st.scale.set(1.1, 0.65, 1.0);
    g.add(st);
  }

  // Crossed logs
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 1.15, 7), woodMat);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = (i / 3) * Math.PI;
    log.position.y = 0.12;
    g.add(log);
  }

  // Flame sprite
  const flameSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glowTex,
      color: 0xff9a36,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  flameSprite.position.y = 0.65;
  flameSprite.scale.set(1.6, 1.9, 1);
  g.add(flameSprite);

  const fireLight = new THREE.PointLight(0xff9438, 18, 20, 1.8);
  fireLight.position.set(0, 1.1, 0);
  g.add(fireLight);

  // Bench logs
  const bench1 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 2.2, 8), woodMat);
  bench1.rotation.z = Math.PI / 2;
  bench1.position.set(0, 0.22, 2.2);
  bench1.castShadow = true;
  g.add(bench1);

  // A-Frame Canvas Tent
  const tent = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.6, 4), canvasMat);
  tent.position.set(-4.2, 1.3, -1.5);
  tent.rotation.y = Math.PI / 4 + 0.55;
  tent.scale.set(1.0, 1.0, 1.35);
  tent.castShadow = true;
  tent.receiveShadow = true;
  g.add(tent);

  // Supply crate
  const crate = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.85, 0.95),
    new THREE.MeshStandardMaterial({ map: textures.woodMap, roughness: 0.86 }),
  );
  crate.position.set(2.4, 0.42, -1.2);
  crate.rotation.y = 0.4;
  crate.castShadow = true;
  g.add(crate);

  return { group: g, flameSprite, fireLight };
}

export function createBountyBoard(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ map: textures.darkWoodMap, roughness: 0.88 });
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, 0.18), woodMat);
  postL.position.set(-0.95, 1.25, 0);
  const postR = postL.clone();
  postR.position.x = 0.95;
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.25, 0.14), woodMat);
  board.position.set(0, 1.85, 0);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.72), woodMat);
  roof.position.set(0, 2.55, 0);
  roof.rotation.x = 0.12;

  const posterMat = new THREE.MeshStandardMaterial({ map: textures.wantedPosterTex, roughness: 0.9 });
  const poster1 = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.86), posterMat);
  poster1.position.set(-0.42, 1.85, -0.08);
  poster1.rotation.y = Math.PI;
  const poster2 = poster1.clone();
  poster2.position.x = 0.42;
  poster2.rotation.z = -0.05;
  const posterF = poster1.clone();
  posterF.position.set(0, 1.85, 0.08);
  posterF.rotation.y = 0;

  g.add(postL, postR, board, roof, poster1, poster2, posterF);
  return g;
}

export function createWagon(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.darkWoodMap,
    normalMap: textures.woodNormalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.woodRoughnessMap,
    roughness: 1.0,
  });
  const canvasMat = new THREE.MeshStandardMaterial({
    map: textures.canvasFabricMap,
    normalMap: textures.fabricNormalMap,
    normalScale: new THREE.Vector2(0.72, 0.72),
    roughnessMap: textures.fabricRoughnessMap,
    roughness: 1.0,
    side: THREE.DoubleSide,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x2c2824,
    metalness: 1.0,
    roughness: 1.0,
    normalMap: textures.metalNormalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: textures.metalRoughnessMap,
    metalnessMap: textures.metalMetalnessMap,
  });

  // Bed box with vertical framing ribs, driver bench & hitching poles
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.66, 3.6), woodMat);
  bed.position.y = 1.04;
  bed.castShadow = true;
  const bench = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 0.44), woodMat);
  bench.position.set(0, 1.46, -1.35);
  const benchBack = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.24, 0.08), woodMat);
  benchBack.position.set(0, 1.62, -1.16);
  const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.2, 6), woodMat);
  poleL.rotation.x = Math.PI / 2;
  poleL.position.set(-0.34, 0.66, -2.6);
  const poleR = poleL.clone();
  poleR.position.x = 0.34;
  const whiffle = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.08, 0.1), ironMat);
  whiffle.position.set(0, 0.66, -2.05);
  g.add(bed, bench, benchBack, poleL, poleR, whiffle);

  for (const sx of [-0.9, 0.9]) {
    for (const sz of [-1.45, -0.5, 0.5, 1.45]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.11), woodMat);
      slat.position.set(sx, 1.04, sz);
      g.add(slat);
    }
  }

  // Ribbed canvas canopy over bentwood hoop bows
  const canopy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 0.92, 3.3, 16, 1, true, 0, Math.PI),
    canvasMat,
  );
  canopy.rotation.z = Math.PI / 2;
  canopy.rotation.y = Math.PI / 2;
  canopy.position.y = 1.38;
  canopy.castShadow = true;
  g.add(canopy);
  for (const hz of [-1.52, -0.76, 0, 0.76, 1.52]) {
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.935, 0.028, 6, 18, Math.PI), woodMat);
    bow.position.set(0, 1.38, hz);
    g.add(bow);
  }

  // True 12-spoke wooden wheels with iron tires & turned hubs
  const wheelCoords = [
    [-0.98, 0.56, -1.2],
    [0.98, 0.56, -1.2],
    [-0.98, 0.64, 1.2],
    [0.98, 0.64, 1.2],
  ];
  wheelCoords.forEach(([wx, wy, wz]) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(wy, 0.042, 6, 20), ironMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    const felloe = new THREE.Mesh(new THREE.TorusGeometry(wy - 0.045, 0.04, 6, 20), woodMat);
    felloe.rotation.y = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 10), woodMat);
    hub.rotation.z = Math.PI / 2;
    const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.28, 8), ironMat);
    hubCap.rotation.z = Math.PI / 2;
    wg.add(tire, felloe, hub, hubCap);
    for (let s = 0; s < 12; s++) {
      const a = (s / 12) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, wy * 1.88, 5), woodMat);
      spoke.rotation.x = a;
      wg.add(spoke);
    }
    g.add(wg);
  });

  return g;
}

export function createCactus(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x456338, roughness: 0.88 });
  const budMat = new THREE.MeshStandardMaterial({ color: 0xe6a145, roughness: 0.72 });

  const trunk = new THREE.Mesh(buildRibbedCactusColumn(3.45, 0.3, 0.23, 9, 0.18, 10), mat);
  trunk.position.y = 1.72;
  trunk.castShadow = true;
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.235, 10, 8), mat);
  top.position.y = 3.42;

  const armL = new THREE.Mesh(buildRibbedCactusArm(-1, 0.96, 1.38, 0.165, 8), mat);
  armL.position.set(-0.18, 1.9, 0);
  armL.castShadow = true;
  const armLTip = new THREE.Mesh(new THREE.SphereGeometry(0.162, 8, 6), mat);
  armLTip.position.set(-1.08, 3.28, 0);

  const armR = new THREE.Mesh(buildRibbedCactusArm(1, 0.82, 1.15, 0.15, 8), mat);
  armR.position.set(0.18, 1.48, 0);
  armR.castShadow = true;
  const armRTip = new THREE.Mesh(new THREE.SphereGeometry(0.148, 8, 6), mat);
  armRTip.position.set(0.95, 2.63, 0);

  // Small desert blossoms on tips
  const budTop = new THREE.Mesh(new THREE.DodecahedronGeometry(0.068, 0), budMat);
  budTop.position.set(0.04, 3.66, 0.04);
  const budL = budTop.clone();
  budL.position.set(-1.08, 3.45, 0);

  g.add(trunk, top, armL, armLTip, armR, armRTip, budTop, budL);
  return g;
}

export function createPineTree(): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x523724, roughness: 0.94 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x35492c, roughness: 0.9 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.36, 3.8, 9), trunkMat);
  trunk.position.y = 1.9;
  trunk.castShadow = true;
  g.add(trunk);

  // Splayed buttress roots
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.35;
    const root = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 6), trunkMat);
    root.position.set(Math.cos(a) * 0.28, 0.22, Math.sin(a) * 0.28);
    root.rotation.z = -Math.cos(a) * 0.65;
    root.rotation.x = Math.sin(a) * 0.65;
    g.add(root);
  }

  // 5 scalloped drooping evergreen tiers
  const tiers = [
    { y: 2.85, r: 2.25, h: 2.05, lobes: 7, rot: 0.1 },
    { y: 3.95, r: 1.9, h: 1.9, lobes: 7, rot: 0.52 },
    { y: 5.05, r: 1.52, h: 1.75, lobes: 6, rot: 0.95 },
    { y: 6.08, r: 1.12, h: 1.55, lobes: 6, rot: 0.3 },
    { y: 6.95, r: 0.72, h: 1.35, lobes: 5, rot: 1.2 },
  ];
  tiers.forEach((t) => {
    const cone = new THREE.Mesh(buildScallopedPineTier(t.r, t.h, t.lobes, 24), leafMat);
    cone.position.y = t.y;
    cone.rotation.y = t.rot;
    cone.castShadow = true;
    g.add(cone);
  });
  return g;
}

export function createDeadwoodSnag(): THREE.Group {
  const g = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x7a7166, roughness: 0.96 });

  const trunk = new THREE.Mesh(
    buildGnarledBranchGeometry(
      [
        [0, 0, 0],
        [0.14, 1.1, 0.06],
        [0.08, 2.25, -0.12],
        [0.28, 3.65, -0.04],
        [0.18, 4.35, 0.12],
      ],
      0.27,
      14,
      8,
    ),
    barkMat,
  );
  trunk.castShadow = true;

  const branchL = new THREE.Mesh(
    buildGnarledBranchGeometry(
      [
        [0.08, 2.1, -0.05],
        [-0.55, 2.52, 0.18],
        [-1.12, 3.08, 0.32],
        [-1.42, 3.55, 0.2],
      ],
      0.135,
      10,
      7,
    ),
    barkMat,
  );
  branchL.castShadow = true;

  const branchR = new THREE.Mesh(
    buildGnarledBranchGeometry(
      [
        [0.2, 2.75, -0.08],
        [0.72, 3.18, -0.22],
        [1.18, 3.45, -0.1],
        [1.36, 3.92, -0.24],
      ],
      0.115,
      10,
      6,
    ),
    barkMat,
  );
  branchR.castShadow = true;

  const twig = new THREE.Mesh(
    buildGnarledBranchGeometry(
      [
        [-0.68, 2.66, 0.2],
        [-0.78, 3.25, -0.18],
        [-0.96, 3.62, -0.35],
      ],
      0.062,
      8,
      5,
    ),
    barkMat,
  );

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const root = new THREE.Mesh(
      buildGnarledBranchGeometry(
        [
          [0, 0.45, 0],
          [Math.cos(a) * 0.45, 0.12, Math.sin(a) * 0.45],
          [Math.cos(a) * 0.78, -0.04, Math.sin(a) * 0.78],
        ],
        0.13,
        6,
        5,
      ),
      barkMat,
    );
    g.add(root);
  }

  g.add(trunk, branchL, branchR, twig);
  return g;
}

export function createOreBarrels(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x4b413d,
    metalness: 1.0,
    roughness: 1.0,
    normalMap: textures.metalNormalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.metalRoughnessMap,
    metalnessMap: textures.metalMetalnessMap,
  });
  const rustMat = new THREE.MeshStandardMaterial({
    color: 0x7d4628,
    metalness: 0.42,
    roughness: 1.0,
    normalMap: textures.metalNormalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.rockRoughnessMap,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.darkWoodMap,
    normalMap: textures.woodNormalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.woodRoughnessMap,
    roughness: 1.0,
  });

  const makeBarrel = (bx: number, bz: number, h: number, rBase: number, rBulge: number, bodyMat: THREE.Material) => {
    const bg = new THREE.Group();
    bg.position.set(bx, h * 0.5, bz);
    const body = new THREE.Mesh(buildCooperedBarrelGeometry(h, rBase, rBulge, 14), bodyMat);
    body.castShadow = true;
    bg.add(body);
    for (const [hy, hr] of [
      [-h * 0.36, rBase + (rBulge - rBase) * 0.42],
      [-h * 0.16, rBase + (rBulge - rBase) * 0.84],
      [h * 0.16, rBase + (rBulge - rBase) * 0.84],
      [h * 0.36, rBase + (rBulge - rBase) * 0.42],
    ]) {
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(hr, 0.022, 6, 16), rustMat);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.y = hy;
      bg.add(hoop);
    }
    return bg;
  };

  g.add(makeBarrel(-0.36, 0, 1.24, 0.34, 0.44, ironMat));
  g.add(makeBarrel(0.42, 0.25, 1.06, 0.31, 0.4, rustMat));

  // Framed slatted timber crate
  const crateG = new THREE.Group();
  crateG.position.set(0.15, 0.38, -0.62);
  crateG.rotation.y = 0.35;
  const crateCore = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.72, 0.84), woodMat);
  crateCore.castShadow = true;
  crateG.add(crateCore);
  for (const fx of [-0.41, 0.41]) {
    for (const fz of [-0.41, 0.41]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.08), ironMat);
      post.position.set(fx, 0, fz);
      crateG.add(post);
    }
  }
  for (const fy of [-0.34, 0.34]) {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.075, 0.9), woodMat);
    rim.position.y = fy;
    crateG.add(rim);
  }
  g.add(crateG);
  return g;
}

