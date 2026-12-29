import * as THREE from 'three';
import {
  buildFabricPbrSet,
  buildGroundPbrSet,
  buildLeatherPbrSet,
  buildMetalPbrSet,
  buildRockPbrSet,
  buildWoodPbrSet,
} from './pbrMaps';

export interface ProceduralTextureSet {
  woodMap: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  woodNormalMap: THREE.DataTexture;
  woodRoughnessMap: THREE.DataTexture;
  woodAoMap: THREE.DataTexture;
  darkWoodMap: THREE.CanvasTexture;
  bleachedWoodMap: THREE.CanvasTexture;
  ironTimberMap: THREE.CanvasTexture;
  ironTimberNormalMap: THREE.DataTexture;
  ironTimberRoughnessMap: THREE.DataTexture;
  ironTimberMetalnessMap: THREE.DataTexture;
  ironTimberAoMap: THREE.DataTexture;
  appaloosaCoatTex: THREE.CanvasTexture;
  groundMap: THREE.CanvasTexture;
  groundDetailBump: THREE.CanvasTexture;
  groundNormalMap: THREE.DataTexture;
  groundRoughnessMap: THREE.DataTexture;
  groundAoMap: THREE.DataTexture;
  sandstoneMap: THREE.CanvasTexture;
  slateRockMap: THREE.CanvasTexture;
  sandstoneBump: THREE.CanvasTexture;
  rockNormalMap: THREE.DataTexture;
  rockRoughnessMap: THREE.DataTexture;
  rockAoMap: THREE.DataTexture;
  canvasFabricMap: THREE.CanvasTexture;
  fabricNormalMap: THREE.DataTexture;
  fabricRoughnessMap: THREE.DataTexture;
  fabricAoMap: THREE.DataTexture;
  leatherNormalMap: THREE.DataTexture;
  leatherRoughnessMap: THREE.DataTexture;
  metalNormalMap: THREE.DataTexture;
  metalRoughnessMap: THREE.DataTexture;
  metalMetalnessMap: THREE.DataTexture;
  contactShadowTex: THREE.CanvasTexture;
  glowTex: THREE.CanvasTexture;
  wantedPosterTex: THREE.CanvasTexture;
  makeSignTexture: (title: string, subtitle?: string, bg?: string, fg?: string) => THREE.CanvasTexture;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const disposables: THREE.Texture[] = [];

  const track = (tex: THREE.CanvasTexture, isColor: boolean, repeatX = 1, repeatY = 1) => {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = Math.max(1, maxAnisotropy);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    disposables.push(tex);
    return tex;
  };

  const trackData = (
    data: Uint8Array,
    size: number,
    repeatX: number,
    repeatY: number,
  ): THREE.DataTexture => {
    const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = Math.max(1, maxAnisotropy);
    tex.colorSpace = THREE.NoColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    disposables.push(tex);
    return tex;
  };

  // 1. Weathered timber planks (albedo + bump)
  const makeWood = (baseHex: string, plankVar: number, seed: number) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    const rand = seededRand(seed);
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    const planks = 8;
    const ph = 256 / planks;
    for (let i = 0; i < planks; i++) {
      const y = i * ph;
      const shade = Math.round((rand() - 0.5) * plankVar);
      ctx.fillStyle = `rgba(${shade > 0 ? 225 : 22}, ${shade > 0 ? 185 : 14}, ${shade > 0 ? 135 : 8}, ${Math.abs(shade) / 255})`;
      ctx.fillRect(0, y, 256, ph);

      // Wood grain streaks
      for (let g = 0; g < 16; g++) {
        const gy = y + rand() * ph;
        ctx.fillStyle = `rgba(30, 18, 9, ${0.08 + rand() * 0.14})`;
        ctx.fillRect(0, gy, 256, 1 + rand() * 1.4);
      }

      // Plank seam
      ctx.fillStyle = 'rgba(18, 10, 5, 0.72)';
      ctx.fillRect(0, y, 256, 2);

      // Nails
      ctx.fillStyle = 'rgba(28, 24, 20, 0.8)';
      const seamX = Math.floor(40 + rand() * 180);
      ctx.fillRect(seamX, y, 2, ph);
      ctx.fillRect(seamX - 6, y + 6, 2, 2);
      ctx.fillRect(seamX + 6, y + ph - 8, 2, 2);
    }
    return c;
  };

  const woodMap = track(new THREE.CanvasTexture(makeWood('#7f5534', 44, 11)), true, 2, 2);
  const darkWoodMap = track(new THREE.CanvasTexture(makeWood('#4d321e', 34, 29)), true, 2, 2);
  const bleachedWoodMap = track(new THREE.CanvasTexture(makeWood('#b7afa0', 38, 61)), true, 2, 2);

  // Dark cedar + riveted iron boomtown siding
  const ironCanvas = makeWood('#423936', 26, 77);
  const ironCtx = ironCanvas.getContext('2d')!;
  const ir = seededRand(103);
  for (let row = 0; row < 4; row++) {
    const ry = row * 64 + 4;
    ironCtx.fillStyle = 'rgba(58, 62, 68, 0.36)';
    ironCtx.fillRect(0, ry, 256, 56);
    ironCtx.fillStyle = 'rgba(138, 72, 42, 0.22)';
    ironCtx.fillRect(0, ry + 48, 256, 8);
    for (let rx = 14; rx < 256; rx += 32) {
      ironCtx.fillStyle = '#252629';
      ironCtx.beginPath();
      ironCtx.arc(rx, ry + 8, 2.3, 0, Math.PI * 2);
      ironCtx.arc(rx, ry + 48, 2.3, 0, Math.PI * 2);
      ironCtx.fill();
      if (ir() > 0.65) {
        ironCtx.fillStyle = 'rgba(165, 86, 44, 0.28)';
        ironCtx.fillRect(rx - 1, ry + 8, 2.5, 16 + ir() * 16);
      }
    }
  }
  const ironTimberMap = track(new THREE.CanvasTexture(ironCanvas), true, 2, 2);

  // Dappled Appaloosa horse coat texture
  const apCanvas = document.createElement('canvas');
  apCanvas.width = 256;
  apCanvas.height = 256;
  const apCtx = apCanvas.getContext('2d')!;
  apCtx.fillStyle = '#f2ede4';
  apCtx.fillRect(0, 0, 256, 256);
  const ar = seededRand(137);
  for (let i = 0; i < 95; i++) {
    const sx = ar() * 256;
    const sy = ar() * 256;
    const rx = 5 + ar() * 14;
    const ry = 4 + ar() * 10;
    apCtx.fillStyle = ar() > 0.35 ? 'rgba(62, 48, 40, 0.85)' : 'rgba(105, 84, 68, 0.62)';
    apCtx.beginPath();
    apCtx.ellipse(sx, sy, rx, ry, ar() * Math.PI, 0, Math.PI * 2);
    apCtx.fill();
  }
  const appaloosaCoatTex = track(new THREE.CanvasTexture(apCanvas), true, 1, 1);

  // Wood bump
  const wbCanvas = document.createElement('canvas');
  wbCanvas.width = 256;
  wbCanvas.height = 256;
  const wbCtx = wbCanvas.getContext('2d')!;
  wbCtx.fillStyle = '#999999';
  wbCtx.fillRect(0, 0, 256, 256);
  const wr = seededRand(41);
  for (let i = 0; i < 8; i++) {
    const y = i * 32;
    wbCtx.fillStyle = '#202020';
    wbCtx.fillRect(0, y, 256, 3);
    for (let g = 0; g < 18; g++) {
      wbCtx.fillStyle = wr() > 0.5 ? 'rgba(210,210,210,0.22)' : 'rgba(60,60,60,0.25)';
      wbCtx.fillRect(0, y + 3 + wr() * 28, 256, 1.5);
    }
  }
  const woodBump = track(new THREE.CanvasTexture(wbCanvas), false, 2, 2);

  // 2. Ground soil micro-relief bump
  const gbCanvas = document.createElement('canvas');
  gbCanvas.width = 256;
  gbCanvas.height = 256;
  const gbCtx = gbCanvas.getContext('2d')!;
  gbCtx.fillStyle = '#808080';
  gbCtx.fillRect(0, 0, 256, 256);
  const gr = seededRand(73);
  for (let i = 0; i < 1600; i++) {
    const x = gr() * 256;
    const y = gr() * 256;
    const sz = 1 + gr() * 5;
    const v = Math.round(70 + gr() * 115);
    gbCtx.fillStyle = `rgb(${v},${v},${v})`;
    gbCtx.beginPath();
    gbCtx.arc(x, y, sz, 0, Math.PI * 2);
    gbCtx.fill();
  }
  const groundDetailBump = track(new THREE.CanvasTexture(gbCanvas), false, 24, 24);

  // 2b. Subtle gritty desert sand/gravel albedo multiplier
  const gmCanvas = document.createElement('canvas');
  gmCanvas.width = 256;
  gmCanvas.height = 256;
  const gmCtx = gmCanvas.getContext('2d')!;
  gmCtx.fillStyle = '#e8dcc8';
  gmCtx.fillRect(0, 0, 256, 256);
  const gmr = seededRand(88);
  for (let i = 0; i < 2400; i++) {
    const x = gmr() * 256;
    const y = gmr() * 256;
    const r = 0.8 + gmr() * 4.2;
    const warm = gmr() > 0.45;
    gmCtx.fillStyle = warm
      ? `rgba(182, 134, 96, ${0.12 + gmr() * 0.22})`
      : `rgba(118, 82, 54, ${0.1 + gmr() * 0.2})`;
    gmCtx.beginPath();
    gmCtx.arc(x, y, r, 0, Math.PI * 2);
    gmCtx.fill();
  }
  const groundMap = track(new THREE.CanvasTexture(gmCanvas), true, 22, 22);

  // 3. Stratified red sandstone for mesas & boulders
  const ssCanvas = document.createElement('canvas');
  ssCanvas.width = 256;
  ssCanvas.height = 256;
  const ssCtx = ssCanvas.getContext('2d')!;
  const sr = seededRand(99);
  const strata = ['#9b4e31', '#b4623c', '#7d3a24', '#c17347', '#8a432a', '#a85936'];
  let sy = 0;
  while (sy < 256) {
    const sh = 10 + Math.floor(sr() * 24);
    ssCtx.fillStyle = strata[Math.floor(sr() * strata.length)];
    ssCtx.fillRect(0, sy, 256, sh);
    ssCtx.fillStyle = 'rgba(42, 16, 8, 0.25)';
    ssCtx.fillRect(0, sy, 256, 2);
    for (let k = 0; k < 28; k++) {
      ssCtx.fillStyle = sr() > 0.5 ? 'rgba(235, 175, 130, 0.14)' : 'rgba(55, 22, 12, 0.16)';
      ssCtx.fillRect(sr() * 256, sy + sr() * sh, 6 + sr() * 24, 2 + sr() * 3);
    }
    sy += sh;
  }
  const sandstoneMap = track(new THREE.CanvasTexture(ssCanvas), true, 2, 1);

  // Neutral grayscale stratified rock map for Ghost Town limestone & Boomtown slate basalt
  const slCanvas = document.createElement('canvas');
  slCanvas.width = 256;
  slCanvas.height = 256;
  const slCtx = slCanvas.getContext('2d')!;
  const slr = seededRand(151);
  const slStrata = ['#b5b5b5', '#c8c8c8', '#989898', '#d4d4d4', '#a4a4a4', '#bebebe'];
  let sly = 0;
  while (sly < 256) {
    const sh = 10 + Math.floor(slr() * 24);
    slCtx.fillStyle = slStrata[Math.floor(slr() * slStrata.length)];
    slCtx.fillRect(0, sly, 256, sh);
    slCtx.fillStyle = 'rgba(28, 28, 28, 0.24)';
    slCtx.fillRect(0, sly, 256, 2);
    for (let k = 0; k < 28; k++) {
      slCtx.fillStyle = slr() > 0.5 ? 'rgba(245, 245, 245, 0.16)' : 'rgba(35, 35, 35, 0.16)';
      slCtx.fillRect(slr() * 256, sly + slr() * sh, 6 + slr() * 24, 2 + slr() * 3);
    }
    sly += sh;
  }
  const slateRockMap = track(new THREE.CanvasTexture(slCanvas), true, 2, 1);

  const ssbCanvas = document.createElement('canvas');
  ssbCanvas.width = 256;
  ssbCanvas.height = 256;
  const ssbCtx = ssbCanvas.getContext('2d')!;
  ssbCtx.fillStyle = '#808080';
  ssbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 18; i++) {
    const y = Math.floor(sr() * 256);
    ssbCtx.fillStyle = sr() > 0.45 ? '#b8b8b8' : '#3a3a3a';
    ssbCtx.fillRect(0, y, 256, 2 + sr() * 5);
  }
  const sandstoneBump = track(new THREE.CanvasTexture(ssbCanvas), false, 2, 1);

  // 4. Canvas tent fabric
  const cfCanvas = document.createElement('canvas');
  cfCanvas.width = 128;
  cfCanvas.height = 128;
  const cfCtx = cfCanvas.getContext('2d')!;
  cfCtx.fillStyle = '#d4c3a3';
  cfCtx.fillRect(0, 0, 128, 128);
  cfCtx.strokeStyle = 'rgba(110, 86, 56, 0.16)';
  for (let i = 0; i < 128; i += 4) {
    cfCtx.beginPath();
    cfCtx.moveTo(i, 0);
    cfCtx.lineTo(i, 128);
    cfCtx.stroke();
    cfCtx.beginPath();
    cfCtx.moveTo(0, i);
    cfCtx.lineTo(128, i);
    cfCtx.stroke();
  }
  const canvasFabricMap = track(new THREE.CanvasTexture(cfCanvas), true, 2, 2);

  // 5. Soft radial contact shadow disc
  const csCanvas = document.createElement('canvas');
  csCanvas.width = 128;
  csCanvas.height = 128;
  const csCtx = csCanvas.getContext('2d')!;
  const csGrad = csCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  csGrad.addColorStop(0, 'rgba(16, 10, 6, 0.58)');
  csGrad.addColorStop(0.55, 'rgba(16, 10, 6, 0.24)');
  csGrad.addColorStop(1, 'rgba(16, 10, 6, 0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowTex = new THREE.CanvasTexture(csCanvas);
  contactShadowTex.colorSpace = THREE.SRGBColorSpace;
  contactShadowTex.needsUpdate = true;
  disposables.push(contactShadowTex);

  // 6. Soft additive glow sprite for campfire / lantern / muzzle flash
  const glCanvas = document.createElement('canvas');
  glCanvas.width = 128;
  glCanvas.height = 128;
  const glCtx = glCanvas.getContext('2d')!;
  const glGrad = glCtx.createRadialGradient(64, 64, 2, 64, 64, 60);
  glGrad.addColorStop(0, 'rgba(255, 240, 190, 1.0)');
  glGrad.addColorStop(0.35, 'rgba(255, 165, 65, 0.72)');
  glGrad.addColorStop(0.75, 'rgba(210, 75, 20, 0.18)');
  glGrad.addColorStop(1, 'rgba(150, 30, 0, 0.0)');
  glCtx.fillStyle = glGrad;
  glCtx.fillRect(0, 0, 128, 128);
  const glowTex = new THREE.CanvasTexture(glCanvas);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  glowTex.needsUpdate = true;
  disposables.push(glowTex);

  // 7. Wanted poster decal
  const wpCanvas = document.createElement('canvas');
  wpCanvas.width = 128;
  wpCanvas.height = 160;
  const wpCtx = wpCanvas.getContext('2d')!;
  wpCtx.fillStyle = '#dfc9a0';
  wpCtx.fillRect(0, 0, 128, 160);
  wpCtx.strokeStyle = '#3a2618';
  wpCtx.lineWidth = 4;
  wpCtx.strokeRect(6, 6, 116, 148);
  wpCtx.fillStyle = '#2c1810';
  wpCtx.font = 'bold 20px Georgia, serif';
  wpCtx.textAlign = 'center';
  wpCtx.fillText('WANTED', 64, 34);
  wpCtx.fillStyle = '#6b1d18';
  wpCtx.font = 'bold 12px Georgia, serif';
  wpCtx.fillText('DEAD OR ALIVE', 64, 52);
  // Silhouette sketch
  wpCtx.fillStyle = '#2a1d15';
  wpCtx.fillRect(36, 70, 56, 6);
  wpCtx.beginPath();
  wpCtx.arc(64, 84, 15, 0, Math.PI * 2);
  wpCtx.fill();
  wpCtx.fillRect(42, 99, 44, 24);
  wpCtx.fillStyle = '#2c1810';
  wpCtx.font = 'bold 16px Georgia, serif';
  wpCtx.fillText('REWARD $120', 64, 144);
  const wantedPosterTex = new THREE.CanvasTexture(wpCanvas);
  wantedPosterTex.colorSpace = THREE.SRGBColorSpace;
  wantedPosterTex.anisotropy = Math.max(1, maxAnisotropy);
  wantedPosterTex.needsUpdate = true;
  disposables.push(wantedPosterTex);

  const makeSignTexture = (
    title: string,
    subtitle?: string,
    bg = '#2c1d13',
    fg = '#f0dec0',
  ): THREE.CanvasTexture => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#c89b52';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 112);
    ctx.strokeStyle = 'rgba(200, 155, 82, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 480, 96);

    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = subtitle ? 'bold 50px Georgia, serif' : 'bold 58px Georgia, serif';
    ctx.fillText(title, 256, subtitle ? 52 : 64);
    if (subtitle) {
      ctx.fillStyle = '#d4aa6a';
      ctx.font = '600 22px Georgia, serif';
      ctx.fillText(subtitle, 256, 94);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.max(1, maxAnisotropy);
    tex.needsUpdate = true;
    disposables.push(tex);
    return tex;
  };

  // Synthesize seamless PBR tangent-space normal, roughness, AO, and metalness maps
  const woodPbr = buildWoodPbrSet(256, false);
  const woodNormalMap = trackData(woodPbr.normal, woodPbr.size, 2, 2);
  const woodRoughnessMap = trackData(woodPbr.roughness, woodPbr.size, 2, 2);
  const woodAoMap = trackData(woodPbr.ao, woodPbr.size, 2, 2);

  const ironTimberPbr = buildWoodPbrSet(256, true);
  const ironTimberNormalMap = trackData(ironTimberPbr.normal, ironTimberPbr.size, 2, 2);
  const ironTimberRoughnessMap = trackData(ironTimberPbr.roughness, ironTimberPbr.size, 2, 2);
  const ironTimberMetalnessMap = trackData(ironTimberPbr.metalness, ironTimberPbr.size, 2, 2);
  const ironTimberAoMap = trackData(ironTimberPbr.ao, ironTimberPbr.size, 2, 2);

  const groundPbr = buildGroundPbrSet(256);
  const groundNormalMap = trackData(groundPbr.normal, groundPbr.size, 22, 22);
  const groundRoughnessMap = trackData(groundPbr.roughness, groundPbr.size, 22, 22);
  const groundAoMap = trackData(groundPbr.ao, groundPbr.size, 22, 22);

  const rockPbr = buildRockPbrSet(256);
  const rockNormalMap = trackData(rockPbr.normal, rockPbr.size, 2, 1);
  const rockRoughnessMap = trackData(rockPbr.roughness, rockPbr.size, 2, 1);
  const rockAoMap = trackData(rockPbr.ao, rockPbr.size, 2, 1);

  const fabricPbr = buildFabricPbrSet(128);
  const fabricNormalMap = trackData(fabricPbr.normal, fabricPbr.size, 2, 2);
  const fabricRoughnessMap = trackData(fabricPbr.roughness, fabricPbr.size, 2, 2);
  const fabricAoMap = trackData(fabricPbr.ao, fabricPbr.size, 2, 2);

  const leatherPbr = buildLeatherPbrSet(128);
  const leatherNormalMap = trackData(leatherPbr.normal, leatherPbr.size, 2, 2);
  const leatherRoughnessMap = trackData(leatherPbr.roughness, leatherPbr.size, 2, 2);

  const metalPbr = buildMetalPbrSet(128);
  const metalNormalMap = trackData(metalPbr.normal, metalPbr.size, 1, 1);
  const metalRoughnessMap = trackData(metalPbr.roughness, metalPbr.size, 1, 1);
  const metalMetalnessMap = trackData(metalPbr.metalness, metalPbr.size, 1, 1);

  return {
    woodMap,
    woodBump,
    woodNormalMap,
    woodRoughnessMap,
    woodAoMap,
    darkWoodMap,
    bleachedWoodMap,
    ironTimberMap,
    ironTimberNormalMap,
    ironTimberRoughnessMap,
    ironTimberMetalnessMap,
    ironTimberAoMap,
    appaloosaCoatTex,
    groundMap,
    groundDetailBump,
    groundNormalMap,
    groundRoughnessMap,
    groundAoMap,
    sandstoneMap,
    slateRockMap,
    sandstoneBump,
    rockNormalMap,
    rockRoughnessMap,
    rockAoMap,
    canvasFabricMap,
    fabricNormalMap,
    fabricRoughnessMap,
    fabricAoMap,
    leatherNormalMap,
    leatherRoughnessMap,
    metalNormalMap,
    metalRoughnessMap,
    metalMetalnessMap,
    contactShadowTex,
    glowTex,
    wantedPosterTex,
    makeSignTexture,
    dispose: () => {
      disposables.forEach((t) => t.dispose());
    },
  };
}
