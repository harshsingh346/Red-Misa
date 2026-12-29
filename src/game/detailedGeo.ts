import * as THREE from 'three';

/**
 * Pure procedural geometry builders for Red Mesa's detailed frontier assets.
 * Every builder returns indexed/standard BufferGeometry with valid normals & UVs.
 */

export function buildCooperedBarrelGeometry(
  height = 0.94,
  baseRadius = 0.3,
  bulgeRadius = 0.39,
  radialSegs = 16,
): THREE.LatheGeometry {
  const halfH = height * 0.5;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -halfH),
    new THREE.Vector2(baseRadius * 0.96, -halfH),
    new THREE.Vector2(baseRadius, -halfH + height * 0.04),
    new THREE.Vector2(baseRadius + (bulgeRadius - baseRadius) * 0.65, -halfH + height * 0.24),
    new THREE.Vector2(bulgeRadius, 0),
    new THREE.Vector2(baseRadius + (bulgeRadius - baseRadius) * 0.65, halfH - height * 0.24),
    new THREE.Vector2(baseRadius, halfH - height * 0.04),
    new THREE.Vector2(baseRadius * 0.92, halfH),
    new THREE.Vector2(baseRadius * 0.86, halfH - height * 0.055),
    new THREE.Vector2(0.0, halfH - height * 0.055),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.computeVertexNormals();
  return geo;
}

export function buildRibbedCactusColumn(
  height: number,
  radiusBottom: number,
  radiusTop: number,
  ribs = 9,
  ribDepth = 0.19,
  heightSegs = 10,
): THREE.BufferGeometry {
  const radialSegs = Math.max(16, ribs * 4);
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, radialSegs, heightSegs, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.001) continue;
    const angle = Math.atan2(z, x);
    const v = (y + height * 0.5) / Math.max(0.001, height);
    // Taper ribbing smoothly near rounded crown & ground base
    const env = Math.sin(Math.min(1, Math.max(0, v)) * Math.PI);
    const flute = Math.cos(angle * ribs) * ribDepth * (0.35 + 0.65 * env);
    const scale = 1 + flute;
    pos.setXYZ(i, x * scale, y, z * scale);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildRibbedCactusArm(
  side: -1 | 1,
  reach: number,
  rise: number,
  radius: number,
  ribs = 8,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(side * reach * 0.68, -0.06, 0),
    new THREE.Vector3(side * reach, 0.24, 0),
    new THREE.Vector3(side * reach * 0.98, rise * 0.62, 0),
    new THREE.Vector3(side * reach * 0.94, rise, 0),
  ]);
  const geo = new THREE.TubeGeometry(curve, 14, radius, ribs * 2, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const center = new THREE.Vector3();
  const offset = new THREE.Vector3();

  // Subtle fluting around tube rings
  const ringVerts = ribs * 2 + 1;
  for (let s = 0; s <= 14; s++) {
    const t = s / 14;
    curve.getPointAt(t, center);
    const taper = 0.85 + 0.22 * Math.sin(t * Math.PI);
    for (let j = 0; j < ringVerts; j++) {
      const idx = s * ringVerts + j;
      if (idx >= pos.count) break;
      offset.set(pos.getX(idx) - center.x, pos.getY(idx) - center.y, pos.getZ(idx) - center.z);
      const flute = 1 + ((j % 2 === 0 ? 1 : -1) * 0.14);
      offset.multiplyScalar(taper * flute);
      pos.setXYZ(idx, center.x + offset.x, center.y + offset.y, center.z + offset.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildScallopedPineTier(
  radius: number,
  height: number,
  lobes = 7,
  radialSegs = 28,
): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, radialSegs, 3, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const halfH = height * 0.5;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.001) continue;
    const angle = Math.atan2(z, x);
    const t = (halfH - y) / Math.max(0.001, height); // 0 apex -> 1 skirt
    const wave = Math.sin(angle * lobes) * 0.18 + Math.cos(angle * lobes * 2) * 0.06;
    const radialScale = 1 + wave * t;
    const droop = -Math.max(0, wave) * t * height * 0.24 - t * t * height * 0.08;
    pos.setXYZ(i, x * radialScale, y + droop, z * radialScale);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildCowboyHatGeometry(style: 'stetson' | 'flatcrown' | 'sombrero'): THREE.LatheGeometry {
  let pts: THREE.Vector2[];
  if (style === 'stetson') {
    pts = [
      new THREE.Vector2(0.0, 0.21),
      new THREE.Vector2(0.11, 0.205),
      new THREE.Vector2(0.145, 0.175),
      new THREE.Vector2(0.155, 0.095),
      new THREE.Vector2(0.165, 0.02),
      new THREE.Vector2(0.24, 0.002),
      new THREE.Vector2(0.32, 0.014),
      new THREE.Vector2(0.365, 0.056),
      new THREE.Vector2(0.352, 0.072),
      new THREE.Vector2(0.305, 0.036),
      new THREE.Vector2(0.23, 0.018),
      new THREE.Vector2(0.162, 0.032),
    ];
  } else if (style === 'flatcrown') {
    pts = [
      new THREE.Vector2(0.0, 0.18),
      new THREE.Vector2(0.145, 0.18),
      new THREE.Vector2(0.156, 0.165),
      new THREE.Vector2(0.158, 0.025),
      new THREE.Vector2(0.23, 0.004),
      new THREE.Vector2(0.325, 0.014),
      new THREE.Vector2(0.335, 0.03),
      new THREE.Vector2(0.235, 0.022),
      new THREE.Vector2(0.16, 0.036),
    ];
  } else {
    pts = [
      new THREE.Vector2(0.0, 0.30),
      new THREE.Vector2(0.085, 0.285),
      new THREE.Vector2(0.135, 0.215),
      new THREE.Vector2(0.175, 0.055),
      new THREE.Vector2(0.29, 0.014),
      new THREE.Vector2(0.42, 0.016),
      new THREE.Vector2(0.485, 0.068),
      new THREE.Vector2(0.465, 0.085),
      new THREE.Vector2(0.405, 0.038),
      new THREE.Vector2(0.275, 0.03),
      new THREE.Vector2(0.175, 0.068),
    ];
  }
  const geo = new THREE.LatheGeometry(pts, 20);
  if (style === 'stetson') {
    // Classic cattleman side-curl & pinch-front crown crease
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const r = Math.hypot(x, z);
      // Roll brim edges upward on left & right sides, dip front/back
      const sideCurl = Math.pow(Math.max(0, r - 0.165) / 0.2, 1.5) * 0.065;
      const sideAmt = (x * x - z * z) / Math.max(0.01, r * r);
      const crease = y > 0.165 && r < 0.14 ? -Math.exp(-x * x * 180) * 0.036 : 0;
      const elongateZ = style === 'stetson' ? 1.12 : 1.0;
      pos.setXYZ(i, x * 0.96, y + sideCurl * sideAmt + crease, z * elongateZ);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildSteppedParapetGeometry(
  width: number,
  height: number,
  depth = 0.56,
  archStyle: 'arched' | 'stepped' = 'stepped',
): THREE.ExtrudeGeometry {
  const hw = width * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  if (archStyle === 'arched') {
    shape.lineTo(hw, height * 0.58);
    shape.lineTo(hw * 0.58, height * 0.58);
    shape.quadraticCurveTo(hw * 0.42, height * 1.12, 0, height * 1.12);
    shape.quadraticCurveTo(-hw * 0.42, height * 1.12, -hw * 0.58, height * 0.58);
    shape.lineTo(-hw, height * 0.58);
  } else {
    shape.lineTo(hw, height * 0.68);
    shape.lineTo(hw * 0.62, height * 0.68);
    shape.lineTo(hw * 0.56, height);
    shape.lineTo(-hw * 0.56, height);
    shape.lineTo(-hw * 0.62, height * 0.68);
    shape.lineTo(-hw, height * 0.68);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 12,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

export function buildBatwingDoorGeometry(width = 0.78, height = 1.24): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(width, 0);
  shape.lineTo(width, height * 0.72);
  shape.quadraticCurveTo(width * 0.75, height * 1.05, width * 0.45, height * 0.85);
  shape.quadraticCurveTo(width * 0.2, height * 0.72, 0, height * 0.78);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.015,
    bevelSegments: 1,
    curveSegments: 8,
  });
  geo.translate(-width * 0.5, -height * 0.5, -0.03);
  geo.computeVertexNormals();
  return geo;
}

export function buildGnarledBranchGeometry(
  points: Array<[number, number, number]>,
  radius: number,
  tubularSegs = 14,
  radialSegs = 7,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const geo = new THREE.TubeGeometry(curve, tubularSegs, radius, radialSegs, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const center = new THREE.Vector3();
  const ringVerts = radialSegs + 1;

  for (let s = 0; s <= tubularSegs; s++) {
    const t = s / tubularSegs;
    curve.getPointAt(t, center);
    const taper = Math.max(0.18, 1.0 - t * 0.78);
    for (let j = 0; j < ringVerts; j++) {
      const idx = s * ringVerts + j;
      if (idx >= pos.count) break;
      const dx = (pos.getX(idx) - center.x) * taper;
      const dy = (pos.getY(idx) - center.y) * taper;
      const dz = (pos.getZ(idx) - center.z) * taper;
      pos.setXYZ(idx, center.x + dx, center.y + dy, center.z + dz);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildLanternBodyGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, -0.18),
    new THREE.Vector2(0.095, -0.175),
    new THREE.Vector2(0.082, -0.115),
    new THREE.Vector2(0.115, -0.02),
    new THREE.Vector2(0.09, 0.08),
    new THREE.Vector2(0.125, 0.115),
    new THREE.Vector2(0.075, 0.155),
    new THREE.Vector2(0.02, 0.195),
    new THREE.Vector2(0.0, 0.2),
  ];
  const geo = new THREE.LatheGeometry(pts, 10);
  geo.computeVertexNormals();
  return geo;
}
