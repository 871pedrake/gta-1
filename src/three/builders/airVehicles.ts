import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { VehicleConcept, WheelStyle } from '../../types/vehicle';
import { VehicleMaterialSet } from '../materials';
import {
  BuiltVehicle,
  createCockpitScreenMesh,
  createExtrudedProfile,
  createHeadlightBeamMesh,
  createRoundedBoxGeo,
  enableShadows,
  makeStrutBetween,
  registerOpenable,
  setCockpitCameraFocus,
  tagPart,
} from './types';
import { createCraftedWheel } from './wheelsAndInterior';

// =========================================================================
// SHARED AIRCRAFT HELPERS
// =========================================================================

function buildSculptedWing(
  span: number,
  rootChord: number,
  tipChord: number,
  sweepZ: number,
  thickness: number,
  dihedralY: number,
  mats: VehicleMaterialSet,
  opts: {
    hasWinglet?: boolean;
    hasAileronAccent?: boolean;
    hasFlapFairings?: boolean;
    hasNavLights?: boolean;
    isDelta?: boolean;
    cityMode?: boolean;
  } = {},
): THREE.Group {
  const wingGrp = new THREE.Group();
  const halfSpan = span * 0.5;
  const radSegs = opts.cityMode ? 14 : 32;

  [-1, 1].forEach((side) => {
    const tipLeadZ = tipChord * (opts.isDelta ? 0.42 : 0.45) - sweepZ;
    const tipTrailZ = -tipChord * (opts.isDelta ? 0.58 : 0.55) - sweepZ;
    const rootLeadZ = rootChord * 0.52;
    const rootTrailZ = -rootChord * 0.48;

    // Build CCW Shape cleanly on each side (no negative scale winding inversion!)
    const s = new THREE.Shape();
    if (side > 0) {
      s.moveTo(0, rootLeadZ);
      if (opts.isDelta) {
        s.quadraticCurveTo(halfSpan * 0.35, rootChord * 0.18 - sweepZ * 0.35, halfSpan, tipLeadZ);
      } else {
        s.lineTo(halfSpan, tipLeadZ);
      }
      s.lineTo(halfSpan, tipTrailZ);
      s.lineTo(0, rootTrailZ);
    } else {
      s.moveTo(0, rootLeadZ);
      s.lineTo(0, rootTrailZ);
      s.lineTo(-halfSpan, tipTrailZ);
      if (opts.isDelta) {
        s.quadraticCurveTo(-halfSpan * 0.35, rootChord * 0.18 - sweepZ * 0.35, -halfSpan, tipLeadZ);
      } else {
        s.lineTo(-halfSpan, tipLeadZ);
      }
    }
    s.closePath();

    const wGeo = new THREE.ExtrudeGeometry(s, {
      depth: thickness,
      steps: opts.cityMode ? 1 : 2,
      bevelEnabled: true,
      bevelThickness: thickness * 0.34,
      bevelSize: thickness * 0.28,
      bevelSegments: opts.cityMode ? 2 : 5,
      curveSegments: opts.cityMode ? 10 : 18,
    });
    wGeo.rotateX(Math.PI / 2);
    wGeo.translate(0, thickness * 0.5, 0);

    // Sculpt true cambered airfoil cross-section & spanwise thickness taper
    const pos = wGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const uSpan = THREE.MathUtils.clamp(Math.abs(px) / Math.max(0.1, halfSpan), 0, 1);
      const zLead = opts.isDelta
        ? THREE.MathUtils.lerp(rootLeadZ, tipLeadZ, Math.pow(uSpan, 0.85))
        : THREE.MathUtils.lerp(rootLeadZ, tipLeadZ, uSpan);
      const zTrail = THREE.MathUtils.lerp(rootTrailZ, tipTrailZ, uSpan);
      const chordHere = Math.max(0.08, zLead - zTrail);
      const cFrac = THREE.MathUtils.clamp((zLead - pz) / chordHere, 0, 1);

      const spanTaper = THREE.MathUtils.lerp(1.0, 0.56, Math.pow(uSpan, 1.15));
      const airfoilEnv = THREE.MathUtils.clamp(
        0.30 + 0.94 * Math.sqrt(Math.max(0.015, cFrac)) * (1 - 0.72 * cFrac),
        0.26,
        1.06,
      );
      const camber = 0.08 * thickness * Math.sin(cFrac * Math.PI) * (1 - 0.35 * uSpan);
      pos.setY(i, py * spanTaper * airfoilEnv + camber);
    }
    pos.needsUpdate = true;
    wGeo.computeVertexNormals();

    const wingPivot = new THREE.Group();
    const wMesh = new THREE.Mesh(wGeo, mats.body);
    wingPivot.add(wMesh);

    // Trailing-edge flap / aileron trim strip
    if (opts.hasAileronAccent) {
      const stripLen = halfSpan * 0.72;
      const stripAngle = Math.atan2(tipTrailZ - rootTrailZ, halfSpan);
      const strip = new THREE.Mesh(
        createRoundedBoxGeo(stripLen, thickness * 0.48, tipChord * 0.22, 0.014, opts.cityMode ? 1 : 3, 8),
        mats.secondary,
      );
      strip.position.set(
        side * (halfSpan * 0.52),
        0,
        THREE.MathUtils.lerp(rootTrailZ * 0.94, tipTrailZ * 0.94, 0.52),
      );
      strip.rotation.y = side * stripAngle;
      wingPivot.add(strip);
    }

    // Smooth LatheGeometry teardrop flap track fairings under executive/cargo wings
    if (opts.hasFlapFairings && !opts.cityMode) {
      const fPts = [
        new THREE.Vector2(0.0, -0.38),
        new THREE.Vector2(0.042, -0.18),
        new THREE.Vector2(0.068, 0.05),
        new THREE.Vector2(0.064, 0.22),
        new THREE.Vector2(0.0, 0.34),
      ];
      const fGeo = createSmoothLatheGeo(fPts, 22, 0.88, 1.0, 1.0, Math.PI / 2);
      [0.34, 0.62].forEach((ft) => {
        const fz = THREE.MathUtils.lerp(rootTrailZ * 0.90, tipTrailZ * 0.90, ft);
        const fairing = new THREE.Mesh(fGeo, mats.secondary);
        fairing.position.set(side * (halfSpan * ft), -thickness * 0.56, fz);
        wingPivot.add(fairing);
      });
    }

    // Beveled swept blended winglets (ExtrudeGeometry)
    if (opts.hasWinglet) {
      const wlH = Math.max(0.48, tipChord * 0.92);
      const wlShape = new THREE.Shape();
      wlShape.moveTo(-tipChord * 0.44, 0);
      wlShape.lineTo(tipChord * 0.38, 0);
      wlShape.quadraticCurveTo(tipChord * 0.14, wlH * 0.55, -tipChord * 0.18, wlH);
      wlShape.lineTo(-tipChord * 0.58, wlH);
      wlShape.quadraticCurveTo(-tipChord * 0.52, wlH * 0.45, -tipChord * 0.44, 0);
      wlShape.closePath();

      const wlGeo = createExtrudedProfile(
        wlShape,
        Math.max(0.045, thickness * 0.65),
        0.014,
        0.014,
        opts.cityMode ? 1 : 3,
        10,
      );
      const wlet = new THREE.Mesh(wlGeo, mats.accent);
      wlet.position.set(side * (halfSpan - 0.01), 0, -sweepZ - tipChord * 0.06);
      wlet.rotation.z = -side * 0.24;
      wingPivot.add(wlet);
    }

    // Smooth LatheGeometry aerodynamic wingtip navigation pods + rounded lenses
    if (opts.hasNavLights !== false) {
      const podLen = tipChord * 0.88;
      const podR = Math.max(0.048, thickness * 0.64);
      const tipPts = [
        new THREE.Vector2(0.0, -podLen * 0.54),
        new THREE.Vector2(podR * 0.72, -podLen * 0.32),
        new THREE.Vector2(podR, 0.0),
        new THREE.Vector2(podR * 0.86, podLen * 0.34),
        new THREE.Vector2(0.0, podLen * 0.52),
      ];
      const tipCap = new THREE.Mesh(
        createSmoothLatheGeo(tipPts, radSegs, 0.90, 1.0, 1.0, Math.PI / 2),
        mats.trim,
      );
      tipCap.position.set(side * halfSpan, 0, -sweepZ - tipChord * 0.05);

      const navGeo = new THREE.SphereGeometry(podR * 0.62, opts.cityMode ? 12 : 20, opts.cityMode ? 8 : 14);
      navGeo.scale(0.85, 0.78, 1.35);
      const nav = new THREE.Mesh(navGeo, side < 0 ? mats.sirenRed : mats.sirenBlue);
      nav.position.set(side * (halfSpan + 0.02), 0, -sweepZ + tipChord * 0.28);
      wingPivot.add(tipCap, nav);
    }

    wingPivot.rotation.z = side * Math.atan2(dihedralY, halfSpan);
    wingGrp.add(wingPivot);
  });

  return wingGrp;
}

function buildSculptedFin(
  height: number,
  rootChord: number,
  tipChord: number,
  sweepZ: number,
  thickness: number,
  mat: THREE.Material,
  rudderMat: THREE.Material,
  cityMode = false,
): THREE.Group {
  const grp = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-rootChord * 0.5, 0);
  s.lineTo(rootChord * 0.5, 0);
  s.quadraticCurveTo(rootChord * 0.30 - sweepZ * 0.4, height * 0.55, tipChord * 0.45 - sweepZ, height);
  s.lineTo(-tipChord * 0.55 - sweepZ, height);
  s.closePath();

  const geo = createExtrudedProfile(s, thickness, 0.026, 0.026, cityMode ? 2 : 5, cityMode ? 8 : 16, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const uH = THREE.MathUtils.clamp(py / Math.max(0.1, height), 0, 1);
    const localChord = THREE.MathUtils.lerp(rootChord, tipChord, uH);
    const centerZ = THREE.MathUtils.lerp(0, -sweepZ - tipChord * 0.05, uH);
    const cFrac = THREE.MathUtils.clamp((centerZ + localChord * 0.5 - pz) / Math.max(0.1, localChord), 0, 1);
    const airfoil = THREE.MathUtils.clamp(0.32 + 0.88 * Math.sqrt(Math.max(0.02, cFrac)) * (1 - 0.68 * cFrac), 0.30, 1.02);
    pos.setX(i, pos.getX(i) * THREE.MathUtils.lerp(1.0, 0.58, uH) * airfoil);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  grp.add(mesh);

  // Smooth LatheGeometry aerodynamic bullet tip fairing on vertical fin
  const capLen = tipChord * 0.92;
  const capR = thickness * 0.46;
  const capPts = [
    new THREE.Vector2(0.0, -capLen * 0.52),
    new THREE.Vector2(capR * 0.78, -capLen * 0.25),
    new THREE.Vector2(capR, 0.10),
    new THREE.Vector2(0.0, capLen * 0.52),
  ];
  const tipCap = new THREE.Mesh(
    createSmoothLatheGeo(capPts, cityMode ? 14 : 28, 0.85, 1.0, 1.0, Math.PI / 2),
    rudderMat,
  );
  tipCap.position.set(0, height + 0.015, -sweepZ - tipChord * 0.05);
  grp.add(tipCap);

  return grp;
}

function createSmoothLatheGeo(
  points: THREE.Vector2[],
  radialSegs: number,
  scaleX = 1,
  scaleY = 1,
  scaleZ = 1,
  rotateXRad = 0,
): THREE.BufferGeometry {
  const raw = new THREE.LatheGeometry(points, radialSegs);
  if (rotateXRad !== 0) {
    raw.rotateX(rotateXRad);
  }
  if (scaleX !== 1 || scaleY !== 1 || scaleZ !== 1) {
    raw.scale(scaleX, scaleY, scaleZ);
  }
  raw.deleteAttribute('normal');
  raw.deleteAttribute('uv');
  const geo = mergeVertices(raw, 1e-4);
  raw.dispose();
  geo.computeVertexNormals();
  return geo;
}

function createCurvedWindshieldGeo(
  wBot: number,
  wTop: number,
  hLen: number,
  bowBot: number,
  bowTop: number,
  domeCrown: number,
  segX = 28,
  segY = 16,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1, 1, segX, segY);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i); // [-0.5, 0.5]
    const py = pos.getY(i); // [-0.5, 0.5]
    const v = py + 0.5; // 0 bottom -> 1 top
    const u = px * 2; // -1 left -> +1 right
    const halfW = THREE.MathUtils.lerp(wBot * 0.5, wTop * 0.5, v);
    const bowAtV = THREE.MathUtils.lerp(bowBot, bowTop, v);
    const wrapZ = (1 - u * u) * bowAtV;
    const crownZ = Math.sin(v * Math.PI) * (1 - u * u * 0.5) * domeCrown;
    pos.setXYZ(i, u * halfW, py * hLen, wrapZ + crownZ);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createFlushWindshieldGeo(
  wBot: number,
  wTop: number,
  wsBotY: number,
  wsBotZ: number,
  wsTopY: number,
  wsTopZ: number,
  bowBot: number,
  bowTop: number,
  domeCrown: number,
  segX = 28,
  segY = 16,
): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1, 1, segX, segY);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i); // [-0.5, 0.5]
    const py = pos.getY(i); // [-0.5, 0.5]
    const v = py + 0.5; // 0 bottom -> 1 top
    const u = px * 2; // -1 left -> +1 right
    const halfW = THREE.MathUtils.lerp(wBot * 0.5, wTop * 0.5, v);
    const bowAtV = THREE.MathUtils.lerp(bowBot, bowTop, v);
    const crownEnv = Math.sin(v * Math.PI) * (1 - u * u * 0.48);
    const y = THREE.MathUtils.lerp(wsBotY, wsTopY, v) + crownEnv * domeCrown * 0.34;
    const z = THREE.MathUtils.lerp(wsBotZ, wsTopZ, v) + (1 - u * u) * bowAtV + crownEnv * domeCrown;
    pos.setXYZ(i, u * halfW, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createCurvedBowBarGeo(
  w: number,
  h: number,
  d: number,
  bowAmount: number,
  segX = 22,
): THREE.BufferGeometry {
  const raw = new THREE.BoxGeometry(w, h, d, segX, 4, 4);
  raw.deleteAttribute('normal');
  raw.deleteAttribute('uv');
  const geo = mergeVertices(raw, 1e-4);
  raw.dispose();

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const hw = Math.max(0.01, w * 0.5);
  const hy = Math.max(0.005, h * 0.5);
  const hz = Math.max(0.005, d * 0.5);
  const r = Math.min(h * 0.36, d * 0.36, 0.025);
  const ix = Math.max(0.001, hw - r);
  const iy = Math.max(0.001, hy - r);
  const iz = Math.max(0.001, hz - r);

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const cx = THREE.MathUtils.clamp(x, -ix, ix);
    const cy = THREE.MathUtils.clamp(y, -iy, iy);
    const cz = THREE.MathUtils.clamp(z, -iz, iz);
    const dx = x - cx;
    const dy = y - cy;
    const dz = z - cz;
    const len = Math.hypot(dx, dy, dz);
    if (len > 1e-6) {
      const s = r / len;
      x = cx + dx * s;
      y = cy + dy * s;
      z = cz + dz * s;
    }
    const u = THREE.MathUtils.clamp(x / hw, -1, 1);
    z += (1 - u * u) * bowAmount;
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function sculptHelicopterTubVertices(
  geo: THREE.BufferGeometry,
  cabH: number,
  cf: number,
  isApache: boolean,
  isStealth: boolean,
): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const noseTaper = isApache || isStealth ? 0.34 : 0.28;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const tY = THREE.MathUtils.clamp(y / Math.max(0.1, cabH), 0, 1);
    const tZ = THREE.MathUtils.clamp(z / Math.max(0.1, cf), -1, 1);

    // Organic boat-hull belly tuck & upper cabin tumblehome
    const bellyScale = tY < 0.26 ? 1 - 0.16 * Math.pow(1 - tY / 0.26, 1.8) : 1;
    const tumbleScale = tY > 0.56 ? 1 - 0.08 * Math.pow((tY - 0.56) / 0.44, 1.4) : 1;
    // Longitudinal planform curve toward nose & tail boom
    const fwdTaper = tZ > 0.22 ? 1 - noseTaper * Math.pow((tZ - 0.22) / 0.78, 1.55) : 1;
    const aftTaper = tZ < -0.22 ? 1 - 0.24 * Math.pow((-tZ - 0.22) / 0.78, 1.45) : 1;

    x *= bellyScale * tumbleScale * fwdTaper * aftTaper;
    // Gently dome bottom belly centerline downward for aerodynamic hull cross-section
    if (tY < 0.08) {
      const bellyCurve = (1 - Math.min(1, Math.abs(x) / 0.85)) * 0.035;
      y -= bellyCurve * (1 - tY / 0.08);
    }
    pos.setXYZ(i, x, y, z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function createHeliAirfoilBladeGeo(
  chord: number,
  length: number,
  thickness: number,
  bevelSegs = 3,
): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const hw = chord * 0.5;
  s.moveTo(-hw * 0.78, 0);
  s.lineTo(hw * 0.86, 0);
  s.quadraticCurveTo(hw * 0.94, length * 0.90, hw * 0.56, length);
  s.lineTo(-hw * 0.58, length);
  s.quadraticCurveTo(-hw * 0.88, length * 0.88, -hw * 0.78, 0);
  s.closePath();

  const b = Math.min(thickness * 0.42, chord * 0.16);
  const innerD = Math.max(0.004, thickness - b * 2);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: innerD,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b * 1.15,
    bevelSegments: bevelSegs,
    curveSegments: 10,
  });
  geo.translate(0, 0, -innerD * 0.5);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function buildBladeRotorAssembly(
  bladeCount: number,
  radius: number,
  bladeChord: number,
  mats: VehicleMaterialSet,
  tipMat: THREE.Material,
  hasLongbowDome = false,
  cityMode = false,
): THREE.Group {
  const rotor = new THREE.Group();
  const radSegs = cityMode ? 18 : 36;

  // High-segment main mast shaft + sculpted collar
  const mastGeo = new THREE.CylinderGeometry(0.085, 0.118, 0.48, radSegs);
  mastGeo.computeVertexNormals();
  const mast = new THREE.Mesh(mastGeo, mats.trim);
  mast.position.y = -0.05;
  rotor.add(mast);

  // Sculpted LatheGeometry swashplate assembly (lower stationary + upper rotating ring)
  const swashPts = [
    new THREE.Vector2(0.08, -0.04),
    new THREE.Vector2(0.21, -0.04),
    new THREE.Vector2(0.225, -0.015),
    new THREE.Vector2(0.165, 0.0),
    new THREE.Vector2(0.225, 0.015),
    new THREE.Vector2(0.20, 0.04),
    new THREE.Vector2(0.08, 0.04),
  ];
  const swash = new THREE.Mesh(createSmoothLatheGeo(swashPts, radSegs), mats.alloy);
  swash.position.y = 0.03;
  rotor.add(swash);

  // Aerodynamic LatheGeometry central rotor hub spinner dome
  const hubPts = [
    new THREE.Vector2(0.0, 0.12),
    new THREE.Vector2(0.26, 0.13),
    new THREE.Vector2(0.28, 0.18),
    new THREE.Vector2(0.22, 0.25),
    new THREE.Vector2(0.11, 0.295),
    new THREE.Vector2(0.0, 0.31),
  ];
  const hubCap = new THREE.Mesh(createSmoothLatheGeo(hubPts, radSegs), mats.secondary);
  rotor.add(hubCap);

  for (let b = 0; b < bladeCount; b++) {
    const angle = (b / bladeCount) * Math.PI * 2;
    const arm = new THREE.Group();
    arm.rotation.y = angle;

    // Blade grip yoke cuff + pitch damper collar
    const grip = new THREE.Mesh(
      createRoundedBoxGeo(bladeChord * 0.84, 0.068, 0.36, 0.02, cityMode ? 2 : 3, 10),
      mats.trim,
    );
    grip.position.set(0, 0.185, 0.29);
    arm.add(grip);

    if (!cityMode) {
      arm.add(
        makeStrutBetween(
          new THREE.Vector3(0.065, 0.04, 0.19),
          new THREE.Vector3(0.065, 0.185, 0.25),
          0.013,
          0.013,
          mats.chrome,
          14,
        ),
      );
    }

    // Tapered beveled airfoil blade + high-vis tip section
    const bladeLen = radius - 0.36;
    const mainLen = bladeLen * 0.86;
    const bladeGeo = createHeliAirfoilBladeGeo(bladeChord, mainLen, 0.028, cityMode ? 1 : 3);
    const blade = new THREE.Mesh(bladeGeo, mats.trim);
    blade.position.set(0, 0.18, 0.38);
    blade.rotation.x = 0.014;
    arm.add(blade);

    const tipGeo = createHeliAirfoilBladeGeo(bladeChord * 0.82, bladeLen * 0.14, 0.026, cityMode ? 1 : 2);
    const tip = new THREE.Mesh(tipGeo, tipMat);
    tip.position.set(0, 0.18 - mainLen * Math.sin(0.014), 0.38 + mainLen * Math.cos(0.014));
    tip.rotation.x = 0.014;
    arm.add(tip);

    rotor.add(arm);
  }

  // Apache AN/APG-78 Longbow mast-mounted millimeter-wave radar dome (smooth LatheGeometry)
  if (hasLongbowDome) {
    const rNeckGeo = new THREE.CylinderGeometry(0.10, 0.115, 0.28, radSegs);
    rNeckGeo.computeVertexNormals();
    const rNeck = new THREE.Mesh(rNeckGeo, mats.trim);
    rNeck.position.y = 0.36;

    const domePts = [
      new THREE.Vector2(0.0, 0.42),
      new THREE.Vector2(0.32, 0.43),
      new THREE.Vector2(0.41, 0.48),
      new THREE.Vector2(0.39, 0.55),
      new THREE.Vector2(0.24, 0.61),
      new THREE.Vector2(0.0, 0.63),
    ];
    const rDome = new THREE.Mesh(createSmoothLatheGeo(domePts, radSegs), mats.secondary);
    rotor.add(rNeck, rDome);
  }

  return rotor;
}

function buildTurbineFan(
  radius: number,
  bladeCount: number,
  mats: VehicleMaterialSet,
  withSpinner = true,
  cityMode = false,
): THREE.Group {
  const fan = new THREE.Group();
  const radSegs = cityMode ? 16 : 36;

  const hubGeo = new THREE.CylinderGeometry(radius * 0.28, radius * 0.30, 0.08, radSegs);
  hubGeo.rotateX(Math.PI / 2);
  hubGeo.computeVertexNormals();
  const hub = new THREE.Mesh(hubGeo, mats.trim);
  fan.add(hub);

  if (withSpinner) {
    const spinPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(radius * 0.29, 0.02),
      new THREE.Vector2(radius * 0.24, radius * 0.26),
      new THREE.Vector2(radius * 0.13, radius * 0.50),
      new THREE.Vector2(0.0, radius * 0.65),
    ];
    const cone = new THREE.Mesh(
      createSmoothLatheGeo(spinPts, radSegs, 1, 1, 1, Math.PI / 2),
      mats.chrome,
    );
    cone.position.z = 0.02;
    fan.add(cone);

    const stripeGeo = new THREE.TorusGeometry(radius * 0.19, radius * 0.025, 10, radSegs);
    stripeGeo.computeVertexNormals();
    const stripe = new THREE.Mesh(stripeGeo, mats.accent);
    stripe.position.set(0, 0, radius * 0.32);
    fan.add(stripe);
  }

  for (let b = 0; b < bladeCount; b++) {
    const arm = new THREE.Group();
    arm.rotation.z = (b / bladeCount) * Math.PI * 2;
    const bladeGeo = createHeliAirfoilBladeGeo(radius * 0.18, radius * 0.72, 0.018, cityMode ? 1 : 2);
    bladeGeo.rotateX(-Math.PI / 2);
    const blade = new THREE.Mesh(bladeGeo, b % 2 === 0 ? mats.alloy : mats.chrome);
    blade.position.y = radius * 0.25;
    blade.rotation.y = 0.50;
    arm.add(blade);
    fan.add(arm);
  }

  return fan;
}

function buildAfterburnerFlame(radius: number, length: number): THREE.Group {
  const flameGroup = new THREE.Group();

  const makeCone = (r: number, len: number) => {
    const geo = new THREE.ConeGeometry(r, len, 18, 1, true);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, -len * 0.5);
    return geo;
  };

  const matCore = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const matMid = new THREE.MeshBasicMaterial({
    color: 0xff7b00,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const matOuter = new THREE.MeshBasicMaterial({
    color: 0xff2a00,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const matShock = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  const core = new THREE.Mesh(makeCone(radius * 0.58, length * 0.55), matCore);
  const mid = new THREE.Mesh(makeCone(radius * 0.92, length), matMid);
  const outer = new THREE.Mesh(makeCone(radius * 1.18, length * 1.28), matOuter);

  const diamond1 = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.34, 12, 10), matShock);
  diamond1.scale.set(0.85, 0.85, 1.85);
  diamond1.position.z = -length * 0.24;

  const diamond2 = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.24, 12, 10), matShock);
  diamond2.scale.set(0.8, 0.8, 1.7);
  diamond2.position.z = -length * 0.50;

  [core, mid, outer, diamond1, diamond2].forEach((m) => {
    m.userData.noShadow = true;
    m.renderOrder = 4;
  });

  flameGroup.userData.extraMaterials = [matCore, matMid, matOuter, matShock];
  flameGroup.add(outer, mid, core, diamond1, diamond2);
  return flameGroup;
}

// =========================================================================
// COMPLEX AVIATION COCKPIT & GLASS-DECK HELPERS
// =========================================================================

function createAvionicsZoneMesh(
  w: number,
  h: number,
  mat: THREE.Material,
  u0: number,
  u1: number,
  v0 = 0.02,
  v1 = 0.98,
  tiltUpRad = 0,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(w, h);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, THREE.MathUtils.lerp(u0, u1, u), THREE.MathUtils.lerp(v0, v1, v));
  }
  uv.needsUpdate = true;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.set(tiltUpRad, Math.PI, 0);
  mesh.userData.noShadow = true;
  return mesh;
}

function buildGaugeCluster(
  cols: number,
  rows: number,
  spacingX: number,
  spacingY: number,
  dialR: number,
  mats: VehicleMaterialSet,
): THREE.Group {
  const grp = new THREE.Group();
  const bezelGeo = new THREE.TorusGeometry(dialR, dialR * 0.16, 8, 18);
  const faceGeo = new THREE.CylinderGeometry(dialR * 0.92, dialR * 0.92, 0.008, 16);
  faceGeo.rotateX(Math.PI / 2);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const gx = (c - (cols - 1) * 0.5) * spacingX;
      const gy = ((rows - 1) * 0.5 - r) * spacingY;
      const face = new THREE.Mesh(faceGeo, mats.dashCluster);
      face.position.set(gx, gy, -0.003);
      face.rotation.z = ((r * cols + c) * 0.7) % (Math.PI * 2);
      face.userData.noShadow = true;
      const bezel = new THREE.Mesh(bezelGeo, mats.chrome);
      bezel.position.set(gx, gy, -0.007);
      const needle = new THREE.Mesh(
        new THREE.BoxGeometry(dialR * 0.11, dialR * 0.72, 0.004),
        (r + c) % 2 === 0 ? mats.sirenAmber : mats.chrome,
      );
      needle.position.set(gx, gy + dialR * 0.14, -0.009);
      needle.rotation.z = -0.6 + (r * 0.5 + c * 0.7);
      grp.add(face, bezel, needle);
    }
  }
  return grp;
}

function buildRotaryKnobBank(
  count: number,
  spanW: number,
  radius: number,
  mats: VehicleMaterialSet,
): THREE.Group {
  const grp = new THREE.Group();
  const bodyGeo = new THREE.CylinderGeometry(radius, radius * 1.12, 0.016, 12);
  bodyGeo.rotateX(Math.PI / 2);
  const capGeo = new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, 0.008, 10);
  capGeo.rotateX(Math.PI / 2);

  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const kx = THREE.MathUtils.lerp(-spanW * 0.5, spanW * 0.5, t);
    const knob = new THREE.Mesh(bodyGeo, mats.trim);
    knob.position.set(kx, 0, -0.006);
    const cap = new THREE.Mesh(capGeo, i % 2 === 0 ? mats.chrome : mats.alloy);
    cap.position.set(kx, 0, -0.013);
    grp.add(knob, cap);
  }
  return grp;
}

function buildBeveledMfdUnit(
  w: number,
  h: number,
  mat: THREE.Material,
  u0: number,
  u1: number,
  mats: VehicleMaterialSet,
  withSoftkeys = true,
): THREE.Group {
  const grp = new THREE.Group();
  const bezel = new THREE.Mesh(
    createRoundedBoxGeo(w + 0.022, h + 0.022, 0.018, 0.005, 2, 6),
    mats.trim,
  );
  bezel.position.z = 0.002;
  const screen = createAvionicsZoneMesh(w, h, mat, u0, u1, 0.04, 0.96);
  screen.position.z = -0.0085;
  grp.add(bezel, screen);

  if (withSoftkeys) {
    const keyGeo = new THREE.BoxGeometry(0.011, 0.006, 0.006);
    const keyCount = 5;
    for (let k = 0; k < keyCount; k++) {
      const kx = THREE.MathUtils.lerp(-w * 0.36, w * 0.36, k / (keyCount - 1));
      const botKey = new THREE.Mesh(keyGeo, mats.alloy);
      botKey.position.set(kx, -h * 0.5 - 0.005, -0.008);
      grp.add(botKey);
    }
    [-w * 0.5 - 0.006, w * 0.5 + 0.006].forEach((sx) => {
      const knob = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0055, 0.006, 0.009, 10).rotateX(Math.PI / 2),
        mats.chrome,
      );
      knob.position.set(sx, -h * 0.34, -0.009);
      grp.add(knob);
    });
  }
  return grp;
}

function buildSculptedCyclicStick(
  basePos: THREE.Vector3,
  gripPos: THREE.Vector3,
  mats: VehicleMaterialSet,
): THREE.Group {
  const grp = new THREE.Group();
  const bootGeo = new THREE.CylinderGeometry(0.022, 0.040, 0.055, 14);
  bootGeo.computeVertexNormals();
  const boot = new THREE.Mesh(bootGeo, mats.grille);
  boot.position.set(basePos.x, basePos.y + 0.025, basePos.z);

  const mid = new THREE.Vector3(
    basePos.x,
    THREE.MathUtils.lerp(basePos.y, gripPos.y, 0.42),
    basePos.z + 0.03,
  );
  const shaftCurve = new THREE.CatmullRomCurve3([basePos, mid, gripPos]);
  const shaftGeo = new THREE.TubeGeometry(shaftCurve, 12, 0.013, 12, false);
  shaftGeo.computeVertexNormals();
  const shaft = new THREE.Mesh(shaftGeo, mats.trim);

  const grip = new THREE.Mesh(
    createRoundedBoxGeo(0.032, 0.072, 0.044, 0.011, 2, 8),
    mats.windowTrim,
  );
  grip.position.set(gripPos.x, gripPos.y + 0.024, gripPos.z - 0.006);
  grip.rotation.x = 0.18;

  const pickleBtn = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 6), mats.sirenRed);
  pickleBtn.position.set(gripPos.x, gripPos.y + 0.048, gripPos.z - 0.024);
  const hatBtn = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 6), mats.sirenBlue);
  hatBtn.position.set(gripPos.x + 0.010, gripPos.y + 0.054, gripPos.z - 0.010);

  grp.add(boot, shaft, grip, pickleBtn, hatBtn);
  return grp;
}

function buildSculptedYokeAssembly(
  yx: number,
  yokeY: number,
  panelZ: number,
  mats: VehicleMaterialSet,
): THREE.Group {
  const grp = new THREE.Group();
  const colGeo = new THREE.CylinderGeometry(0.016, 0.020, 0.17, 14);
  colGeo.rotateX(Math.PI / 2);
  colGeo.computeVertexNormals();
  const col = new THREE.Mesh(colGeo, mats.chrome);
  col.position.set(yx, yokeY, panelZ - 0.125);

  const collarGeo = new THREE.CylinderGeometry(0.026, 0.032, 0.032, 14);
  collarGeo.rotateX(Math.PI / 2);
  const collar = new THREE.Mesh(collarGeo, mats.grille);
  collar.position.set(yx, yokeY, panelZ - 0.068);

  const hub = new THREE.Mesh(
    createRoundedBoxGeo(0.058, 0.048, 0.032, 0.012, 2, 8),
    mats.trim,
  );
  hub.position.set(yx, yokeY, panelZ - 0.205);

  const hornCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(yx - 0.088, yokeY + 0.056, panelZ - 0.205),
    new THREE.Vector3(yx - 0.084, yokeY - 0.012, panelZ - 0.205),
    new THREE.Vector3(yx, yokeY - 0.018, panelZ - 0.205),
    new THREE.Vector3(yx + 0.084, yokeY - 0.012, panelZ - 0.205),
    new THREE.Vector3(yx + 0.088, yokeY + 0.056, panelZ - 0.205),
  ]);
  const hornGeo = new THREE.TubeGeometry(hornCurve, 20, 0.0135, 12, false);
  hornGeo.computeVertexNormals();
  const horns = new THREE.Mesh(hornGeo, mats.interior);

  const trimSwitch = new THREE.Mesh(
    new THREE.BoxGeometry(0.014, 0.016, 0.010),
    mats.sirenAmber,
  );
  trimSwitch.position.set(yx + 0.082, yokeY + 0.042, panelZ - 0.214);

  grp.add(col, collar, hub, horns, trimSwitch);
  return grp;
}

function buildSwitchConsoleBank(
  w: number,
  d: number,
  mats: VehicleMaterialSet,
  rows = 2,
  cols = 5,
): THREE.Group {
  const grp = new THREE.Group();
  const base = new THREE.Mesh(createRoundedBoxGeo(w, 0.022, d, 0.006, 2, 6), mats.grille);
  grp.add(base);
  const swGeo = new THREE.CylinderGeometry(0.0035, 0.004, 0.018, 6);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const sx = THREE.MathUtils.lerp(-w * 0.36, w * 0.36, cols === 1 ? 0.5 : c / (cols - 1));
      const sz = THREE.MathUtils.lerp(-d * 0.30, d * 0.30, rows === 1 ? 0.5 : r / (rows - 1));
      const sw = new THREE.Mesh(swGeo, (r + c) % 3 === 0 ? mats.sirenAmber : mats.chrome);
      sw.position.set(sx, 0.016, sz);
      sw.rotation.x = r % 2 === 0 ? 0.25 : -0.25;
      grp.add(sw);
    }
  }
  return grp;
}

function buildMultiLeverPedestal(
  pedW: number,
  pedH: number,
  pedD: number,
  leverCount: number,
  mats: VehicleMaterialSet,
  withFmsScreen = true,
  withTrimWheel = true,
): THREE.Group {
  const grp = new THREE.Group();
  const housing = new THREE.Mesh(
    createRoundedBoxGeo(pedW, pedH, pedD, 0.024, 2, 8),
    mats.grille,
  );
  housing.position.y = pedH * 0.5;
  grp.add(housing);

  const deckTop = new THREE.Mesh(
    createRoundedBoxGeo(pedW * 0.92, 0.02, pedD * 0.92, 0.008, 2, 6),
    mats.trim,
  );
  deckTop.position.y = pedH + 0.004;
  grp.add(deckTop);

  // Slotted throttle quadrant gate + multi-engine thrust/prop/condition levers
  const gateW = Math.min(pedW * 0.72, 0.036 * leverCount + 0.04);
  const gate = new THREE.Mesh(
    createRoundedBoxGeo(gateW, 0.026, pedD * 0.34, 0.008, 1, 4),
    mats.windowTrim,
  );
  gate.position.set(0, pedH + 0.022, pedD * 0.16);
  grp.add(gate);

  const stalkGeo = new THREE.CylinderGeometry(0.0055, 0.0065, 0.088, 8);
  const knobGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.028, 10);
  knobGeo.rotateZ(Math.PI / 2);

  for (let i = 0; i < leverCount; i++) {
    const lx =
      leverCount === 1
        ? 0
        : THREE.MathUtils.lerp(-gateW * 0.38, gateW * 0.38, i / (leverCount - 1));
    const tilt = 0.22 + (i % 2) * 0.14;
    const stalk = new THREE.Mesh(stalkGeo, mats.chrome);
    stalk.position.set(lx, pedH + 0.064, pedD * 0.16);
    stalk.rotation.x = tilt;
    const kMat =
      i === leverCount - 1
        ? mats.sirenRed
        : i === 0
          ? mats.trim
          : i === 1 && leverCount >= 3
            ? mats.sirenBlue
            : mats.sirenAmber;
    const knob = new THREE.Mesh(knobGeo, kMat);
    knob.position.set(
      lx,
      pedH + 0.064 + Math.cos(tilt) * 0.045,
      pedD * 0.16 + Math.sin(tilt) * 0.045,
    );
    grp.add(stalk, knob);
  }

  if (withFmsScreen) {
    const fmsScr = createCockpitScreenMesh(pedW * 0.76, pedD * 0.42, mats.dashInfo, 1.44);
    fmsScr.position.set(0, pedH + 0.018, -pedD * 0.19);
    grp.add(fmsScr);
  }

  if (withTrimWheel) {
    [-1, 1].forEach((side) => {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.062, 0.062, 0.016, 16).rotateZ(Math.PI / 2),
        mats.trim,
      );
      wheel.position.set(side * (pedW * 0.52), pedH * 0.68, pedD * 0.10);
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.018, 0.022, 0.045),
        mats.chrome,
      );
      stripe.position.set(side * (pedW * 0.52), pedH * 0.68 + 0.052, pedD * 0.10);
      grp.add(wheel, stripe);
    });
  }

  return grp;
}

// =========================================================================
// 1. SCULPTED AERODYNAMIC HELICOPTER BUILDER (Bell VIP, Rescue, Police, Apache, Stealth, Skycrane)
// =========================================================================
export function buildHelicopterVehicle(
  v: VehicleConcept,
  mats: VehicleMaterialSet,
  animated: BuiltVehicle['animatedParts'],
  cityMode = false,
): THREE.Group {
  const group = new THREE.Group();
  const { length, width, height } = v.dimensions;
  const g = v.geometry;
  const halfL = length / 2;

  const isApache = v.id === 98;
  const isStealth = v.id === 99;
  const isSkycrane = v.id === 100;
  const isVIP = v.id === 97;
  const isRescue = v.id === 49;
  const isPolice = v.id === 48;

  const radSegs = cityMode ? 20 : 40;

  // Enhance metallic PBR reflections & transparent cabin glass in studio mode
  if (!cityMode) {
    const finish = v.palette.finish;
    if (finish === 'metallic' || finish === 'pearl') {
      mats.body.metalness = 0.78;
      mats.body.roughness = 0.20;
      mats.body.envMapIntensity = 1.45;
    } else if (finish === 'gloss') {
      mats.body.metalness = 0.48;
      mats.body.roughness = 0.18;
      mats.body.envMapIntensity = 1.35;
    } else {
      mats.body.metalness = 0.34;
      mats.body.roughness = 0.36;
      mats.body.envMapIntensity = 1.15;
    }
    mats.body.needsUpdate = true;

    mats.secondary.metalness = Math.max(mats.secondary.metalness, 0.56);
    mats.secondary.roughness = Math.min(mats.secondary.roughness, 0.26);
    mats.secondary.envMapIntensity = 1.35;
    mats.secondary.needsUpdate = true;
  }

  const heliGlass = cityMode
    ? mats.glass
    : new THREE.MeshStandardMaterial({
        color: isStealth ? 0x1e293b : 0x8be0ff,
        metalness: 0.18,
        roughness: 0.05,
        transparent: true,
        opacity: isStealth ? 0.42 : 0.28,
        envMapIntensity: 1.65,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

  // Authentic fuselage width (never stretch VHC-98 stub-wing width across fuselage!)
  const fuseW = isApache
    ? Math.min(1.36, width * 0.36)
    : isSkycrane
      ? Math.min(1.96, width * 0.64)
      : Math.min(2.08, width * 0.72);
  const cabBaseY = isSkycrane ? g.groundClearance + 0.84 : g.groundClearance + 0.24;
  const cabH = isApache ? height * 0.38 : isSkycrane ? height * 0.36 : height * 0.46;
  const fuseLen = length * (isApache ? 0.50 : isSkycrane ? 0.42 : 0.48);
  const cabCenterZ = length * (isSkycrane ? 0.14 : 0.08);
  const cabFrontZ = cabCenterZ + fuseLen * 0.5;
  const cabRearZ = cabCenterZ - fuseLen * 0.5;
  const cowlY = cabBaseY + cabH * (isApache ? 0.42 : 0.40);
  const roofY = cabBaseY + cabH;

  // 1. Hollowed Sculpted Fuselage Tub (ExtrudeGeometry + chamfer bevel + deep clear cockpit cavity)
  const tubShape = new THREE.Shape();
  const cf = fuseLen * 0.5;
  const noseTip = isStealth || isApache ? cf + 0.34 : cf + 0.24;
  const floorH = Math.max(0.11, cabH * 0.105);
  const cowlRelY = cowlY - cabBaseY;
  const bulkZ = -cf * (isApache ? 0.42 : 0.28);
  const wsTopRelZ = isApache ? -cf * 0.26 : cf * 0.10;
  const wsBotRelZ = isStealth || isApache ? cf * 0.78 : cf * 0.74;

  if (isSkycrane) {
    tubShape.moveTo(-cf, cabH * 0.48);
    tubShape.lineTo(-cf * 0.12, cabH * 0.48);
    tubShape.lineTo(0, 0.03);
    tubShape.lineTo(noseTip * 0.82, 0.04);
    tubShape.quadraticCurveTo(noseTip * 0.99, cowlRelY * 0.36, noseTip * 0.95, cowlRelY * 0.84);
    tubShape.lineTo(wsBotRelZ, cowlRelY);
    tubShape.lineTo(wsBotRelZ - 0.06, floorH);
    tubShape.lineTo(-cf * 0.06, floorH);
    tubShape.lineTo(-cf * 0.08, cabH * 0.86);
    tubShape.lineTo(-cf, cabH * 0.86);
    tubShape.closePath();
  } else {
    tubShape.moveTo(-cf, cabH * 0.24);
    tubShape.quadraticCurveTo(-cf * 0.72, 0.02, -cf * 0.35, 0.0);
    tubShape.lineTo(cf * 0.56, 0.0);
    if (isStealth || isApache) {
      tubShape.quadraticCurveTo(cf * 0.90, 0.05, noseTip * 0.96, cowlRelY * 0.62);
      tubShape.lineTo(wsBotRelZ, cowlRelY);
    } else {
      tubShape.quadraticCurveTo(noseTip * 0.94, 0.05, noseTip * 0.95, cowlRelY * 0.78);
      tubShape.lineTo(wsBotRelZ, cowlRelY);
    }
    // Deep cockpit & cabin floor recess extending all the way under the instrument pedestal
    tubShape.lineTo(wsBotRelZ - 0.08, floorH);
    tubShape.lineTo(bulkZ, floorH);
    // Smooth curved rear cabin bulkhead rising to turbine deck
    tubShape.quadraticCurveTo(bulkZ - 0.10, cabH * 0.56, bulkZ - 0.16, cabH * 0.94);
    tubShape.lineTo(-cf + 0.14, cabH * 0.94);
    tubShape.quadraticCurveTo(-cf, cabH * 0.86, -cf, cabH * 0.68);
    tubShape.closePath();
  }

  const tubBevel = isStealth || isApache ? 0.058 : 0.085;
  const tubGeo = createExtrudedProfile(
    tubShape,
    fuseW * 0.92,
    tubBevel,
    tubBevel,
    cityMode ? 3 : 6,
    cityMode ? 12 : 28,
    cityMode ? 4 : 8,
  );
  if (!isSkycrane) {
    sculptHelicopterTubVertices(tubGeo, cabH, cf, isApache, isStealth);
  }
  const tubMesh = new THREE.Mesh(tubGeo, mats.body);
  tubMesh.position.set(0, cabBaseY, cabCenterZ);
  tagPart(tubMesh, 'Fuselagem Aerodinâmica Esculpida', 0, 0.15, 0.1);
  group.add(tubMesh);

  // 1B. Smooth Aerodynamic Nose Cone (starts strictly forward of wsBotZ so it NEVER clips cockpit!)
  const noseStartRelZ = wsBotRelZ + 0.02;
  const noseLen = Math.max(0.45, noseTip - noseStartRelZ);
  const nosePts: THREE.Vector2[] = [];
  const noseSamples = cityMode ? 10 : 18;
  for (let i = 0; i <= noseSamples; i++) {
    const t = i / noseSamples;
    const r =
      t === 1
        ? 0
        : isApache || isStealth
          ? Math.pow(Math.cos(t * Math.PI * 0.5), 0.76)
          : Math.pow(Math.cos(t * Math.PI * 0.5), 0.58);
    nosePts.push(new THREE.Vector2(r, t * noseLen));
  }
  const noseGeo = createSmoothLatheGeo(
    nosePts,
    radSegs,
    fuseW * (isApache || isStealth ? 0.42 : 0.45),
    cowlRelY * (isSkycrane ? 0.40 : 0.45),
    1,
    Math.PI / 2,
  );
  const noseMesh = new THREE.Mesh(noseGeo, mats.body);
  noseMesh.position.set(
    0,
    cabBaseY + cowlRelY * (isSkycrane ? 0.46 : 0.48),
    cabCenterZ + noseStartRelZ,
  );
  tagPart(noseMesh, 'Nariz Aerodinâmico em Gota', 0, 0.05, 0.32);
  group.add(noseMesh);

  // Sculpted Rear Cabin C-Pillars, Side Cheek Fairings & Curved Livery Stripe
  [-1, 1].forEach((side) => {
    const cheekShape = new THREE.Shape();
    const chkLen = fuseLen * 0.30;
    const chkH = cowlRelY * 0.86;
    cheekShape.moveTo(-chkLen * 0.5, 0);
    cheekShape.lineTo(chkLen * 0.25, 0.03);
    cheekShape.quadraticCurveTo(chkLen * 0.54, chkH * 0.35, chkLen * 0.48, chkH * 0.78);
    cheekShape.lineTo(chkLen * 0.16, chkH);
    cheekShape.lineTo(-chkLen * 0.5, chkH * 0.96);
    cheekShape.closePath();

    const cheekGeo = createExtrudedProfile(
      cheekShape,
      fuseW * 0.13,
      0.04,
      0.04,
      cityMode ? 2 : 5,
      cityMode ? 10 : 20,
      3,
    );
    const cPos = cheekGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cPos.count; i++) {
      const cz = cPos.getZ(i);
      const tF = THREE.MathUtils.clamp((cz + chkLen * 0.5) / chkLen, 0, 1);
      const xShift = -side * Math.pow(tF, 1.55) * (fuseW * 0.08);
      cPos.setX(i, cPos.getX(i) * (1 - tF * 0.22) + xShift);
    }
    cPos.needsUpdate = true;
    cheekGeo.computeVertexNormals();

    const cheek = new THREE.Mesh(cheekGeo, mats.body);
    cheek.position.set(side * (fuseW * 0.425), cabBaseY + 0.03, cabFrontZ - fuseLen * 0.15);
    group.add(cheek);

    const rqShape = new THREE.Shape();
    const rqLen = fuseLen * 0.32;
    rqShape.moveTo(-rqLen * 0.5, cabH * 0.18);
    rqShape.quadraticCurveTo(0, 0.02, rqLen * 0.5, 0.02);
    rqShape.lineTo(rqLen * 0.5, cabH * 0.90);
    rqShape.quadraticCurveTo(0, cabH * 0.94, -rqLen * 0.5, cabH * 0.76);
    rqShape.closePath();

    const rqGeo = createExtrudedProfile(
      rqShape,
      fuseW * 0.15,
      0.05,
      0.05,
      cityMode ? 2 : 5,
      cityMode ? 10 : 20,
      3,
    );
    const rqPos = rqGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < rqPos.count; i++) {
      const rz = rqPos.getZ(i);
      const ry = rqPos.getY(i);
      const tAft = THREE.MathUtils.clamp((rqLen * 0.5 - rz) / rqLen, 0, 1);
      const tUp = THREE.MathUtils.clamp(ry / cabH, 0, 1);
      const xPull = -side * (Math.pow(tAft, 1.45) * fuseW * 0.07 + Math.pow(tUp, 1.5) * fuseW * 0.035);
      rqPos.setX(i, rqPos.getX(i) + xPull);
    }
    rqPos.needsUpdate = true;
    rqGeo.computeVertexNormals();

    const rearQuarter = new THREE.Mesh(rqGeo, mats.body);
    rearQuarter.position.set(side * (fuseW * 0.415), cabBaseY + 0.02, cabRearZ + fuseLen * 0.17);
    group.add(rearQuarter);

    if (!isSkycrane) {
      const qWin = new THREE.Mesh(
        createRoundedBoxGeo(0.032, cabH * 0.36, fuseLen * 0.18, 0.04, cityMode ? 2 : 4, 14),
        heliGlass,
      );
      qWin.position.set(side * (fuseW * 0.445), cabBaseY + cabH * 0.66, cabRearZ + fuseLen * 0.21);
      qWin.rotation.y = -side * 0.08;
      qWin.userData.noShadow = true;
      qWin.renderOrder = 2;
      group.add(qWin);
    }

    const stripePts = isSkycrane
      ? [
          new THREE.Vector3(side * (fuseW * 0.46), cabBaseY + cowlRelY * 0.52, cabCenterZ + 0.06),
          new THREE.Vector3(side * (fuseW * 0.47), cabBaseY + cowlRelY * 0.52, cabFrontZ - fuseLen * 0.24),
          new THREE.Vector3(side * (fuseW * 0.39), cabBaseY + cowlRelY * 0.52, cabFrontZ - fuseLen * 0.10),
        ]
      : [
          new THREE.Vector3(side * (fuseW * 0.43), cabBaseY + cowlRelY * 0.58, cabRearZ + fuseLen * 0.08),
          new THREE.Vector3(side * (fuseW * 0.475), cabBaseY + cowlRelY * 0.55, cabCenterZ),
          new THREE.Vector3(side * (fuseW * 0.455), cabBaseY + cowlRelY * 0.54, cabFrontZ - fuseLen * 0.22),
          new THREE.Vector3(side * (fuseW * 0.36), cabBaseY + cowlRelY * 0.54, cabFrontZ - fuseLen * 0.06),
        ];
    const stripeGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(stripePts),
      cityMode ? 12 : 24,
      0.022,
      cityMode ? 8 : 14,
      false,
    );
    stripeGeo.computeVertexNormals();
    const stripe = new THREE.Mesh(stripeGeo, mats.liveryStripe);
    group.add(stripe);
  });

  // 2. Curved Panoramic Bubble Windshield, Contoured Roof Crown & Curved Mullions
  const wsTopZ = cabCenterZ + wsTopRelZ;
  const wsBotZ = cabCenterZ + wsBotRelZ;
  const wsTopY = roofY - 0.03;
  const wsBotY = cowlY;
  const wsSpanZ = wsBotZ - wsTopZ;
  const wsSpanY = wsTopY - wsBotY;
  const wsLen = Math.hypot(wsSpanZ, wsSpanY);
  const wsAngle = Math.atan2(wsSpanZ, wsSpanY);
  const bowBot = isStealth || isApache ? 0.14 : 0.24;
  const bowTop = isStealth || isApache ? 0.08 : 0.12;
  const domeCrown = isStealth || isApache ? 0.03 : 0.075;

  const roofSpineLen = Math.max(0.6, wsTopZ - cabRearZ);
  const roofCrownShape = new THREE.Shape();
  roofCrownShape.moveTo(-fuseW * 0.38, -0.05);
  roofCrownShape.lineTo(fuseW * 0.38, -0.05);
  roofCrownShape.quadraticCurveTo(fuseW * 0.38, 0.06, 0, 0.09);
  roofCrownShape.quadraticCurveTo(-fuseW * 0.38, 0.06, -fuseW * 0.38, -0.05);
  roofCrownShape.closePath();
  const roofCrownGeo = new THREE.ExtrudeGeometry(roofCrownShape, {
    depth: roofSpineLen,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.038,
    bevelSegments: cityMode ? 2 : 5,
    curveSegments: cityMode ? 10 : 20,
  });
  roofCrownGeo.translate(0, 0, -roofSpineLen * 0.5);
  roofCrownGeo.computeVertexNormals();
  const roofCrown = new THREE.Mesh(roofCrownGeo, mats.body);
  roofCrown.position.set(0, roofY - 0.02, (wsTopZ + cabRearZ) * 0.5);
  group.add(roofCrown);

  const wsWBot = fuseW * 0.80;
  const wsWTop = fuseW * 0.74;
  const wsHeader = new THREE.Mesh(
    createCurvedBowBarGeo(wsWTop * 1.04, 0.070, 0.12, bowTop, cityMode ? 12 : 24),
    mats.body,
  );
  wsHeader.position.set(0, wsTopY, wsTopZ);
  const wsCowl = new THREE.Mesh(
    createCurvedBowBarGeo(wsWBot * 1.02, 0.064, 0.12, bowBot, cityMode ? 12 : 24),
    mats.trim,
  );
  wsCowl.position.set(0, wsBotY, wsBotZ);
  group.add(wsHeader, wsCowl);

  const wsGlassGeo = createFlushWindshieldGeo(
    wsWBot,
    wsWTop,
    wsBotY,
    wsBotZ,
    wsTopY,
    wsTopZ,
    bowBot,
    bowTop,
    domeCrown,
    cityMode ? 12 : 28,
    cityMode ? 8 : 16,
  );
  const wsGlass = new THREE.Mesh(wsGlassGeo, heliGlass);
  wsGlass.userData.noShadow = true;
  wsGlass.renderOrder = 2;
  if (!cityMode) {
    wsGlass.userData.extraMaterials = [heliGlass];
  }
  tagPart(wsGlass, 'Para-brisa Panorâmico Curvo', 0, 0.25, 0.45);
  group.add(wsGlass);

  [-1, 1].forEach((side) => {
    const pillarPts = [
      new THREE.Vector3(side * (wsWBot * 0.50), wsBotY - 0.02, wsBotZ),
      new THREE.Vector3(
        side * THREE.MathUtils.lerp(wsWBot, wsWTop, 0.5) * 0.50,
        (wsBotY + wsTopY) * 0.5 + domeCrown * 0.34,
        (wsBotZ + wsTopZ) * 0.5 + domeCrown,
      ),
      new THREE.Vector3(side * (wsWTop * 0.50), wsTopY + 0.02, wsTopZ),
    ];
    const pillarGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(pillarPts),
      cityMode ? 8 : 16,
      0.032,
      cityMode ? 10 : 18,
      false,
    );
    pillarGeo.computeVertexNormals();
    group.add(new THREE.Mesh(pillarGeo, mats.body));

    const cwShape = new THREE.Shape();
    cwShape.moveTo(0, 0);
    cwShape.lineTo(wsSpanZ * 0.85, 0);
    cwShape.lineTo(0, wsSpanY * 0.88);
    cwShape.closePath();
    const cwGeo = new THREE.ExtrudeGeometry(cwShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
      curveSegments: 8,
    });
    cwGeo.translate(0, 0, -0.008);
    cwGeo.rotateY(-Math.PI / 2);
    cwGeo.computeVertexNormals();
    const cheekGlass = new THREE.Mesh(cwGeo, heliGlass);
    cheekGlass.position.set(side * (fuseW * 0.395), wsBotY + 0.02, wsTopZ + 0.04);
    cheekGlass.rotation.y = side * 0.05;
    cheekGlass.rotation.z = side * 0.06;
    cheekGlass.userData.noShadow = true;
    cheekGlass.renderOrder = 2;
    group.add(cheekGlass);
  });

  const centerPts = [
    new THREE.Vector3(0, wsBotY - 0.01, wsBotZ + bowBot),
    new THREE.Vector3(
      0,
      (wsBotY + wsTopY) * 0.5 + domeCrown * 0.34,
      (wsBotZ + wsTopZ) * 0.5 + (bowBot + bowTop) * 0.5 + domeCrown,
    ),
    new THREE.Vector3(0, wsTopY + 0.01, wsTopZ + bowTop),
  ];
  const centerPostGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(centerPts),
    cityMode ? 8 : 18,
    0.020,
    cityMode ? 10 : 18,
    false,
  );
  centerPostGeo.computeVertexNormals();
  group.add(new THREE.Mesh(centerPostGeo, mats.trim));

  if (!isApache && !isStealth && !isSkycrane) {
    [-1, 1].forEach((side) => {
      const chinGeo = createCurvedWindshieldGeo(
        fuseW * 0.26,
        fuseW * 0.22,
        cowlRelY * 0.34,
        0.04,
        0.03,
        0.02,
        cityMode ? 8 : 14,
        cityMode ? 6 : 10,
      );
      const chinGlass = new THREE.Mesh(chinGeo, heliGlass);
      chinGlass.position.set(
        side * (fuseW * 0.19),
        cabBaseY + cowlRelY * 0.62,
        cabCenterZ + noseStartRelZ + noseLen * 0.52,
      );
      chinGlass.rotation.x = -0.82;
      chinGlass.rotation.y = side * 0.26;
      chinGlass.userData.noShadow = true;
      chinGlass.renderOrder = 2;
      group.add(chinGlass);
    });
  }

  // 3. Detailed Cutaway Cockpit Interior + Complex Multi-Zone Glass Flight Deck
  const interior = new THREE.Group();
  interior.userData.xrayRole = 'interior';
  const seatFloorY = cabBaseY + floorH + tubBevel + 0.012;
  const frontSeatZ = isApache ? cabCenterZ + cf * 0.30 : cabCenterZ + cf * 0.18;
  const panelZ = wsBotZ - 0.28;
  const panelCenterY = Math.max(seatFloorY + 0.30, cowlY - 0.04);

  // Dark matte cockpit floor mat, center tunnel, side sill bolsters & rear cockpit bulkhead
  if (!cityMode) {
    const floorSpanZ = Math.max(0.9, (wsBotZ - 0.12) - (cabCenterZ + bulkZ));
    const floorMat = new THREE.Mesh(
      createRoundedBoxGeo(fuseW * 0.76, 0.022, floorSpanZ, 0.008, 2, 6),
      mats.windowTrim,
    );
    floorMat.position.set(0, seatFloorY - 0.006, (wsBotZ - 0.12 + cabCenterZ + bulkZ) * 0.5);
    interior.add(floorMat);

    // Side cockpit sill trim & map pockets along both cabin walls
    [-1, 1].forEach((side) => {
      const sillTrim = new THREE.Mesh(
        createRoundedBoxGeo(0.085, 0.22, floorSpanZ * 0.72, 0.02, 2, 6),
        mats.trim,
      );
      sillTrim.position.set(side * (fuseW * 0.375), seatFloorY + 0.11, frontSeatZ + 0.12);
      interior.add(sillTrim);
    });

    const rearBulk = new THREE.Mesh(
      createRoundedBoxGeo(fuseW * 0.74, cabH * 0.58, 0.06, 0.02, 2, 6),
      mats.trim,
    );
    rearBulk.position.set(0, seatFloorY + cabH * 0.27, cabCenterZ + bulkZ + 0.06);
    interior.add(rearBulk);
  }

  const buildHeliSeat = (sx: number, sy: number, sz: number) => {
    const sGrp = new THREE.Group();
    const cushion = new THREE.Mesh(createRoundedBoxGeo(0.36, 0.085, 0.38, 0.03, 3, 10), mats.interior);
    cushion.position.y = 0.08;
    const back = new THREE.Mesh(createRoundedBoxGeo(0.34, 0.44, 0.09, 0.03, 3, 10), mats.interior);
    back.position.set(0, 0.31, -0.15);
    back.rotation.x = -0.16;
    const head = new THREE.Mesh(createRoundedBoxGeo(0.20, 0.15, 0.08, 0.025, 3, 8), mats.accent);
    head.position.set(0, 0.56, -0.20);
    sGrp.add(cushion, back, head);
    if (!cityMode) {
      [-0.085, 0.085].forEach((hx) => {
        const strap = new THREE.Mesh(
          createRoundedBoxGeo(0.038, 0.34, 0.018, 0.005, 1, 4),
          mats.accent,
        );
        strap.position.set(hx, 0.33, -0.105);
        strap.rotation.x = -0.16;
        sGrp.add(strap);
      });
      const buckle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.016, 10).rotateX(Math.PI / 2),
        mats.chrome,
      );
      buckle.position.set(0, 0.16, 0.02);
      sGrp.add(buckle);
    }
    sGrp.position.set(sx, sy, sz);
    return sGrp;
  };

  if (isApache) {
    interior.add(buildHeliSeat(0, seatFloorY, frontSeatZ));
    interior.add(buildHeliSeat(0, seatFloorY + 0.15, frontSeatZ - 0.68));
    interior.add(
      buildSculptedCyclicStick(
        new THREE.Vector3(0, seatFloorY + 0.01, frontSeatZ + 0.24),
        new THREE.Vector3(0, seatFloorY + 0.34, frontSeatZ + 0.18),
        mats,
      ),
    );
    if (!cityMode) {
      [-1, 1].forEach((side) => {
        const sc = new THREE.Mesh(
          createRoundedBoxGeo(0.11, 0.12, 0.56, 0.02, 2, 6),
          mats.grille,
        );
        sc.position.set(side * (fuseW * 0.26), seatFloorY + 0.10, frontSeatZ + 0.08);
        const bank = buildSwitchConsoleBank(0.09, 0.32, mats, 4, 2);
        bank.position.set(side * (fuseW * 0.26), seatFloorY + 0.165, frontSeatZ + 0.08);
        interior.add(sc, bank);
      });
    }
  } else {
    [-fuseW * 0.21, fuseW * 0.21].forEach((sx) => {
      interior.add(buildHeliSeat(sx, seatFloorY, frontSeatZ));
      interior.add(
        buildSculptedCyclicStick(
          new THREE.Vector3(sx, seatFloorY + 0.01, frontSeatZ + 0.24),
          new THREE.Vector3(sx, seatFloorY + 0.33, frontSeatZ + 0.18),
          mats,
        ),
      );
      const collective = makeStrutBetween(
        new THREE.Vector3(sx - 0.175, seatFloorY + 0.06, frontSeatZ - 0.04),
        new THREE.Vector3(sx - 0.175, seatFloorY + 0.23, frontSeatZ + 0.20),
        0.013,
        0.016,
        mats.trim,
        12,
      );
      const twistCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.020, 0.020, 0.09, 12).rotateX(Math.PI / 2 - 0.6),
        mats.windowTrim,
      );
      twistCollar.position.set(sx - 0.175, seatFloorY + 0.18, frontSeatZ + 0.12);
      const collHead = new THREE.Mesh(
        createRoundedBoxGeo(0.042, 0.032, 0.072, 0.008, 2, 6),
        mats.secondary,
      );
      collHead.position.set(sx - 0.175, seatFloorY + 0.24, frontSeatZ + 0.22);
      interior.add(collective, twistCollar, collHead);
    });
    if (v.unitySpec.seats >= 4 && !isSkycrane) {
      const rearRowZ = cabCenterZ - cf * 0.12;
      [-fuseW * 0.21, fuseW * 0.21].forEach((sx) => {
        interior.add(buildHeliSeat(sx, seatFloorY, rearRowZ));
      });
    }
  }

  // Sculpted Helicopter Multi-Tier Instrument Console, Pedestal Column & Anti-Glare Eyebrow
  const panelW = isApache ? fuseW * 0.56 : fuseW * 0.72;
  const glareDepth = 0.24;
  const consoleColumnH = Math.max(0.22, panelCenterY - seatFloorY);
  const consoleStand = new THREE.Mesh(
    createRoundedBoxGeo(panelW * 0.88, consoleColumnH, glareDepth, 0.03, 2, 8),
    mats.grille,
  );
  consoleStand.position.set(0, seatFloorY + consoleColumnH * 0.5, panelZ + 0.08);

  const glareTop = new THREE.Mesh(
    createRoundedBoxGeo(panelW * 1.02, 0.034, glareDepth + 0.10, 0.014, 2, 8),
    mats.secondary,
  );
  glareTop.position.set(0, panelCenterY + 0.128, panelZ + 0.04);
  interior.add(consoleStand, glareTop);

  // Main Angled Glass-Cockpit Flight Deck facing pilots (-Z)
  const mfdPanelGrp = new THREE.Group();
  mfdPanelGrp.position.set(0, panelCenterY, panelZ - 0.045);
  mfdPanelGrp.rotation.x = 0.24;

  const deckH = 0.22;
  const mfdHousing = new THREE.Mesh(
    createRoundedBoxGeo(panelW * 0.96, deckH, 0.034, 0.012, 2, 8),
    mats.windowTrim,
  );
  mfdPanelGrp.add(mfdHousing);

  if (isApache) {
    [-panelW * 0.26, panelW * 0.26].forEach((mx, idx) => {
      const mfdUnit = buildBeveledMfdUnit(
        panelW * 0.30,
        0.126,
        mats.dashAvionics,
        idx === 0 ? 0.0 : 0.64,
        idx === 0 ? 0.37 : 1.0,
        mats,
        !cityMode,
      );
      mfdUnit.position.set(mx, -0.014, -0.015);
      mfdPanelGrp.add(mfdUnit);
    });
    const tedacFrame = new THREE.Mesh(
      createRoundedBoxGeo(panelW * 0.22, 0.115, 0.045, 0.01, 2, 6),
      mats.trim,
    );
    tedacFrame.position.set(0, -0.008, -0.024);
    const tedacScreen = createAvionicsZoneMesh(panelW * 0.18, 0.09, mats.dashAvionics, 0.38, 0.63);
    tedacScreen.position.set(0, -0.008, -0.048);
    mfdPanelGrp.add(tedacFrame, tedacScreen);
  } else {
    const leftPfd = buildBeveledMfdUnit(
      panelW * 0.27,
      0.132,
      mats.dashAvionics,
      0.0,
      0.37,
      mats,
      !cityMode,
    );
    leftPfd.position.set(-panelW * 0.30, -0.014, -0.015);
    const rightMfd = buildBeveledMfdUnit(
      panelW * 0.27,
      0.132,
      mats.dashAvionics,
      0.64,
      1.0,
      mats,
      !cityMode,
    );
    rightMfd.position.set(panelW * 0.30, -0.014, -0.015);
    const centerEicas = buildBeveledMfdUnit(
      panelW * 0.16,
      0.088,
      mats.dashAvionics,
      0.37,
      0.64,
      mats,
      false,
    );
    centerEicas.position.set(0, -0.038, -0.015);
    mfdPanelGrp.add(leftPfd, rightMfd, centerEicas);
  }

  if (!cityMode) {
    // Top Master Warning (Red) & Master Caution (Amber) Annunciator Bar + Autopilot Strip
    [-panelW * 0.34, panelW * 0.34].forEach((wx) => {
      const warnLed = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.016, 0.010), mats.sirenRed);
      warnLed.position.set(wx - 0.022, deckH * 0.39, -0.019);
      const cautLed = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.016, 0.010), mats.sirenAmber);
      cautLed.position.set(wx + 0.022, deckH * 0.39, -0.019);
      mfdPanelGrp.add(warnLed, cautLed);
    });

    const apBar = createCockpitScreenMesh(panelW * 0.36, 0.024, mats.dashInfo, 0);
    apBar.position.set(0, deckH * 0.39, -0.0185);
    mfdPanelGrp.add(apBar);

    const standbyCluster = buildGaugeCluster(
      3,
      1,
      0.048,
      0.048,
      0.019,
      mats,
    );
    standbyCluster.position.set(0, isApache ? 0.068 : 0.034, -0.017);
    mfdPanelGrp.add(standbyCluster);

    const rotaryBank = buildRotaryKnobBank(6, panelW * 0.72, 0.010, mats);
    rotaryBank.position.set(0, -deckH * 0.43, -0.016);
    mfdPanelGrp.add(rotaryBank);

    if (!isApache) {
      const pedH = Math.max(0.14, panelCenterY - seatFloorY - 0.06);
      const pedestal = buildMultiLeverPedestal(
        0.22,
        pedH,
        0.48,
        2,
        mats,
        true,
        false,
      );
      pedestal.position.set(0, seatFloorY, (frontSeatZ + panelZ) * 0.5 + 0.04);
      interior.add(pedestal);

      const ovhdGrp = new THREE.Group();
      const ovhdPanel = new THREE.Mesh(
        createRoundedBoxGeo(fuseW * 0.34, 0.048, 0.42, 0.016, 2, 6),
        mats.trim,
      );
      const ovhdSwitches = buildSwitchConsoleBank(fuseW * 0.28, 0.32, mats, 3, 5);
      ovhdSwitches.rotation.x = Math.PI;
      ovhdSwitches.position.y = -0.022;
      const rotorBrake = new THREE.Mesh(
        new THREE.CylinderGeometry(0.009, 0.011, 0.13, 10),
        mats.sirenRed,
      );
      rotorBrake.position.set(0.08, -0.055, 0.04);
      rotorBrake.rotation.x = 0.55;
      ovhdGrp.add(ovhdPanel, ovhdSwitches, rotorBrake);
      ovhdGrp.position.set(0, roofY - 0.085, wsTopZ + 0.14);
      ovhdGrp.rotation.x = 0.22;
      interior.add(ovhdGrp);
    }

    const cockpitGlow = new THREE.PointLight(0x38bdf8, 0.85, 2.5, 1.7);
    cockpitGlow.position.set(0, panelCenterY + 0.16, panelZ - 0.30);
    interior.add(cockpitGlow);
  }
  interior.add(mfdPanelGrp);
  tagPart(interior, 'Cabine Interior com Aviônica Glass Cockpit', 0, 0.2, 0.2);
  group.add(interior);

  // Clean interior camera framed neatly on pilot flight deck + cyclic + pedestal (zero clipped seat edge!)
  const eyeZ = frontSeatZ + 0.10;
  const wsFrac = THREE.MathUtils.clamp((eyeZ - wsTopZ) / Math.max(0.2, wsSpanZ), 0, 1);
  const glassClearY = THREE.MathUtils.lerp(wsTopY, wsBotY, wsFrac) - 0.24;
  const eyeY = Math.min(seatFloorY + 0.52, glassClearY);
  setCockpitCameraFocus(
    group,
    new THREE.Vector3(isApache ? 0 : -fuseW * 0.14, eyeY, eyeZ),
    new THREE.Vector3(isApache ? 0 : -fuseW * 0.04, panelCenterY - 0.015, panelZ - 0.04),
  );

  // 4. Sculpted One-Piece Extruded Cabin Doors with Carved Window Aperture & Handle
  if (!cityMode) {
    [-1, 1].forEach((side) => {
      const hDoor = new THREE.Group();
      const dLen = fuseLen * (isApache ? 0.28 : 0.35);
      const dH = cabH * (isApache ? 0.42 : 0.70);
      const halfDL = dLen * 0.5;
      const halfDH = dH * 0.5;
      const cr = 0.08;

      // Single extruded rounded door shell with window cutout hole!
      const dShape = new THREE.Shape();
      dShape.moveTo(-halfDL + cr, -halfDH);
      dShape.lineTo(halfDL - cr, -halfDH);
      dShape.quadraticCurveTo(halfDL, -halfDH, halfDL, -halfDH + cr);
      dShape.lineTo(halfDL, halfDH - cr);
      dShape.quadraticCurveTo(halfDL, halfDH, halfDL - cr, halfDH);
      dShape.lineTo(-halfDL + cr, halfDH);
      dShape.quadraticCurveTo(-halfDL, halfDH, -halfDL, halfDH - cr);
      dShape.lineTo(-halfDL, -halfDH + cr);
      dShape.quadraticCurveTo(-halfDL, -halfDH, -halfDL + cr, -halfDH);

      const wBot = -halfDH * 0.08;
      const wTop = halfDH * 0.80;
      const wF = halfDL * 0.78;
      const wR = -halfDL * 0.78;
      const wr = 0.055;
      const wHole = new THREE.Path();
      wHole.moveTo(wR + wr, wBot);
      wHole.lineTo(wF - wr, wBot);
      wHole.quadraticCurveTo(wF, wBot, wF, wBot + wr);
      wHole.lineTo(wF, wTop - wr);
      wHole.quadraticCurveTo(wF, wTop, wF - wr, wTop);
      wHole.lineTo(wR + wr, wTop);
      wHole.quadraticCurveTo(wR, wTop, wR, wTop - wr);
      wHole.lineTo(wR, wBot + wr);
      wHole.quadraticCurveTo(wR, wBot, wR + wr, wBot);
      dShape.holes.push(wHole);

      const dGeo = createExtrudedProfile(dShape, 0.058, 0.016, 0.016, 4, 18, 2);
      const dFrame = new THREE.Mesh(dGeo, mats.body);

      const dWin = new THREE.Mesh(
        createRoundedBoxGeo(0.022, (wTop - wBot) * 0.98, (wF - wR) * 0.98, 0.03, 3, 14),
        heliGlass,
      );
      dWin.position.y = (wBot + wTop) * 0.5;
      dWin.userData.noShadow = true;
      dWin.renderOrder = 2;

      const handle = new THREE.Mesh(
        createRoundedBoxGeo(0.032, 0.032, 0.14, 0.012, 2, 8),
        mats.chrome,
      );
      handle.position.set(side * 0.024, -halfDH * 0.24, halfDL * 0.52);

      hDoor.add(dFrame, dWin, handle);
      hDoor.position.set(
        side * (fuseW * 0.445),
        cabBaseY + floorH + dH * 0.50,
        cabCenterZ + (isApache ? 0.68 : 0.02),
      );
      tagPart(
        hDoor,
        isApache
          ? (side < 0 ? 'Escotilha Blindada Esquerda' : 'Escotilha Blindada Direita')
          : (side < 0 ? 'Porta Deslizante Esquerda' : 'Porta Deslizante Direita'),
        side * 0.4,
        0,
        isApache ? 0.15 : -0.3,
      );
      group.add(hDoor);
      registerOpenable(
        animated,
        hDoor,
        isApache ? 'Escotilhas Apache' : 'Portas Helicóptero',
        isApache ? { y: -side * 0.68 } : {},
        isApache ? new THREE.Vector3(side * 0.12, 0, 0) : new THREE.Vector3(side * 0.14, 0, -dLen * 0.92),
      );
    });
  }

  // 5. Aerodynamic Sculpted Overhead Turbine Cowling + Contoured LatheGeometry Engine Nacelles
  const turbDeckY = roofY + 0.06;
  const turbLen = fuseLen * (isSkycrane ? 0.68 : 0.54);
  const turbZ = cabCenterZ - fuseLen * 0.14;
  const tHalf = turbLen * 0.5;

  const turbShape = new THREE.Shape();
  turbShape.moveTo(-tHalf * 1.08, -0.08);
  turbShape.lineTo(tHalf * 0.92, -0.08);
  turbShape.quadraticCurveTo(tHalf * 1.02, 0.16, tHalf * 0.56, 0.28);
  turbShape.lineTo(-tHalf * 0.24, 0.30);
  turbShape.quadraticCurveTo(-tHalf * 0.88, 0.24, -tHalf * 1.08, -0.08);
  turbShape.closePath();

  const turbMainGeo = createExtrudedProfile(
    turbShape,
    fuseW * 0.62,
    0.11,
    0.11,
    cityMode ? 3 : 6,
    cityMode ? 12 : 24,
    cityMode ? 3 : 6,
  );
  // Gently taper turbine cowling width toward front and rear ends
  const tmPos = turbMainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < tmPos.count; i++) {
    const tz = tmPos.getZ(i);
    const ty = tmPos.getY(i);
    const tZ = THREE.MathUtils.clamp(tz / Math.max(0.1, tHalf), -1, 1);
    const endNarrow = 1 - 0.24 * Math.pow(Math.abs(tZ), 1.65);
    const topNarrow = ty > 0.05 ? 1 - 0.14 * THREE.MathUtils.clamp((ty - 0.05) / 0.25, 0, 1) : 1;
    tmPos.setX(i, tmPos.getX(i) * endNarrow * topNarrow);
  }
  tmPos.needsUpdate = true;
  turbMainGeo.computeVertexNormals();

  const turbMain = new THREE.Mesh(turbMainGeo, mats.secondary);
  turbMain.position.set(0, turbDeckY + 0.04, turbZ);
  tagPart(turbMain, 'Conjunto Turboeixo Aerodinâmico Superior', 0, 0.45, 0);
  group.add(turbMain);

  // Twin side contoured LatheGeometry engine pods / turbine cowlings + exhaust nozzles + intake screens
  [-1, 1].forEach((side) => {
    const podX = side * (isApache || isSkycrane ? fuseW * 0.54 : fuseW * 0.26);
    const podY = isApache ? turbDeckY - 0.02 : turbDeckY + 0.14;
    const podLen = turbLen * 0.88;
    const podR = isApache ? 0.23 : 0.175;

    // Smooth LatheGeometry nacelle barrel (rounded intake lip -> contoured body -> tapered rear fairing)
    const podPts = [
      new THREE.Vector2(podR * 0.58, -podLen * 0.50),
      new THREE.Vector2(podR * 0.84, -podLen * 0.36),
      new THREE.Vector2(podR * 0.98, -podLen * 0.15),
      new THREE.Vector2(podR * 1.00, podLen * 0.18),
      new THREE.Vector2(podR * 0.94, podLen * 0.38),
      new THREE.Vector2(podR * 0.78, podLen * 0.48),
      new THREE.Vector2(podR * 0.62, podLen * 0.50),
    ];
    const pod = new THREE.Mesh(
      createSmoothLatheGeo(podPts, radSegs, 1, 1, 1, Math.PI / 2),
      mats.secondary,
    );
    pod.position.set(podX, podY, turbZ);

    const intakeLipGeo = new THREE.TorusGeometry(podR * 0.74, podR * 0.16, cityMode ? 10 : 18, radSegs);
    intakeLipGeo.computeVertexNormals();
    const intakeLip = new THREE.Mesh(intakeLipGeo, mats.chrome);
    intakeLip.position.set(podX, podY, turbZ + podLen * 0.48);

    const intakeScreenGeo = new THREE.CylinderGeometry(podR * 0.64, podR * 0.64, 0.03, radSegs);
    intakeScreenGeo.rotateX(Math.PI / 2);
    const intakeScreen = new THREE.Mesh(intakeScreenGeo, mats.grilleMesh);
    intakeScreen.position.set(podX, podY, turbZ + podLen * 0.44);

    // Tapered metallic exhaust nozzle + dark bore
    const exGeo = new THREE.CylinderGeometry(podR * 0.54, podR * 0.72, 0.30, radSegs);
    exGeo.rotateX(Math.PI / 2);
    exGeo.computeVertexNormals();
    const exhaust = new THREE.Mesh(exGeo, mats.chrome);
    exhaust.rotation.y = side * 0.22;
    exhaust.position.set(podX + side * 0.05, podY, turbZ - podLen * 0.50);

    const exBoreGeo = new THREE.CylinderGeometry(podR * 0.44, podR * 0.44, 0.06, radSegs);
    exBoreGeo.rotateX(Math.PI / 2);
    const exBore = new THREE.Mesh(exBoreGeo, mats.exhaustBore);
    exBore.rotation.y = side * 0.22;
    exBore.position.set(podX + side * 0.08, podY, turbZ - podLen * 0.62);

    group.add(pod, intakeLip, intakeScreen, exhaust, exBore);
  });

  if (isPolice || isRescue || isApache) {
    const wsCutter = new THREE.Mesh(
      createRoundedBoxGeo(0.028, 0.24, 0.16, 0.008, 2, 8),
      mats.trim,
    );
    wsCutter.position.set(0, roofY + 0.12, wsTopZ + 0.05);
    wsCutter.rotation.x = 0.48;
    group.add(wsCutter);
  }

  // 6. Smooth LatheGeometry Aft Fuselage Fillet & Tapered Tail Boom (40 radial segments, computeVertexNormals!)
  const boomStartZ = cabRearZ + fuseLen * 0.22;
  const boomEndZ = -halfL + 0.42;
  const boomLen = Math.max(2.4, boomStartZ - boomEndZ);
  const boomY = cabBaseY + cabH * (isSkycrane ? 0.78 : 0.70);

  const boomPts: THREE.Vector2[] = [];
  const boomSamples = cityMode ? 12 : 24;
  for (let i = 0; i <= boomSamples; i++) {
    const t = i / boomSamples; // 0 = rear tip -> 1 = cabin transition collar
    let r: number;
    if (t < 0.76) {
      // Sleek tapered structural tail cone
      const bt = t / 0.76;
      r = THREE.MathUtils.lerp(0.125, 0.26, bt);
    } else {
      // Smooth aerodynamic bell-mouth fillet merging into aft cabin bulkhead
      const ft = (t - 0.76) / 0.24;
      const smooth = ft * ft * (3 - 2 * ft);
      r = THREE.MathUtils.lerp(0.26, 0.56, smooth);
    }
    boomPts.push(new THREE.Vector2(r, (t - 0.5) * boomLen));
  }
  const boomGeo = createSmoothLatheGeo(
    boomPts,
    radSegs,
    fuseW * 0.46,
    cabH * 0.46,
    1,
    Math.PI / 2,
  );
  const boom = new THREE.Mesh(boomGeo, mats.body);
  boom.position.set(0, boomY, (boomStartZ + boomEndZ) * 0.5);
  tagPart(boom, 'Cone de Cauda Aerodinâmico', 0, 0.2, -0.65);
  group.add(boom);

  // Horizontal stabilizer with sculpted beveled endplate winglets
  const hStabZ = boomEndZ + boomLen * 0.28;
  const hStab = new THREE.Mesh(
    createRoundedBoxGeo(fuseW * 0.92, 0.055, 0.42, 0.022, cityMode ? 2 : 4, 12),
    mats.body,
  );
  hStab.position.set(0, boomY, hStabZ);
  group.add(hStab);
  [-1, 1].forEach((side) => {
    const endFin = new THREE.Mesh(
      createRoundedBoxGeo(0.042, 0.34, 0.36, 0.016, cityMode ? 2 : 3, 10),
      mats.accent,
    );
    endFin.position.set(side * (fuseW * 0.46), boomY + 0.04, hStabZ);
    group.add(endFin);
  });

  // Ventral tail skid / guard fin (high-segment smooth strut)
  const vSkid = makeStrutBetween(
    new THREE.Vector3(0, boomY - 0.12, boomEndZ + 0.48),
    new THREE.Vector3(0, boomY - 0.42, boomEndZ + 0.14),
    0.022,
    0.018,
    mats.trim,
    cityMode ? 10 : 18,
  );
  group.add(vSkid);

  // Vertical tail fin + Fenestron ducted tail fan (VIP & Stealth) OR articulated airfoil tail rotor
  const useFenestron = isVIP || isStealth;
  if (isStealth) {
    [-1, 1].forEach((side) => {
      const sFin = buildSculptedFin(0.95, 0.68, 0.38, 0.42, 0.055, mats.body, mats.accent, cityMode);
      sFin.position.set(side * 0.12, boomY + 0.04, boomEndZ + 0.20);
      sFin.rotation.z = -side * 0.34;
      group.add(sFin);
    });
  } else {
    const vFin = buildSculptedFin(
      height * 0.36,
      0.72,
      0.40,
      0.38,
      0.075,
      mats.body,
      mats.sirenRed,
      cityMode,
    );
    vFin.position.set(0, boomY + 0.04, boomEndZ + 0.18);
    tagPart(vFin, 'Deriva Vertical de Cauda', 0, 0.35, -0.75);
    group.add(vFin);
  }

  const tailRotor = new THREE.Group();
  const trRadius = 0.56;
  if (useFenestron) {
    // Ducted Fenestron shroud (smooth high-segment Torus/Lathe)
    const shroudGeo = new THREE.TorusGeometry(trRadius * 0.85, 0.088, cityMode ? 12 : 22, radSegs);
    shroudGeo.computeVertexNormals();
    const shroud = new THREE.Mesh(shroudGeo, mats.body);
    shroud.rotation.y = Math.PI / 2;
    shroud.position.set(0, boomY + 0.42, boomEndZ + 0.10);
    group.add(shroud);

    const hubGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.14, radSegs);
    hubGeo.rotateZ(Math.PI / 2);
    hubGeo.computeVertexNormals();
    tailRotor.add(new THREE.Mesh(hubGeo, mats.trim));

    for (let b = 0; b < 6; b++) {
      const tBlade = new THREE.Mesh(
        createRoundedBoxGeo(0.024, trRadius * 1.45, 0.075, 0.008, 2, 8),
        mats.accent,
      );
      tBlade.rotation.x = (b / 6) * Math.PI;
      tailRotor.add(tBlade);
    }
    tailRotor.position.set(0, boomY + 0.42, boomEndZ + 0.10);
    tagPart(tailRotor, 'Rotor Antipar Fenestron Carenado', 0.35, 0.35, -0.75);
  } else {
    const gbPts = [
      new THREE.Vector2(0.0, -0.09),
      new THREE.Vector2(0.125, -0.08),
      new THREE.Vector2(0.11, 0.06),
      new THREE.Vector2(0.065, 0.11),
      new THREE.Vector2(0.0, 0.125),
    ];
    const gearbox = new THREE.Mesh(createSmoothLatheGeo(gbPts, radSegs), mats.trim);
    gearbox.rotation.z = -Math.PI / 2;
    tailRotor.add(gearbox);

    for (let b = 0; b < 4; b++) {
      const tBlade = new THREE.Mesh(
        createRoundedBoxGeo(0.022, trRadius * 1.9, 0.095, 0.009, cityMode ? 1 : 3, 10),
        mats.accent,
      );
      tBlade.rotation.x = (b / 4) * Math.PI;
      tBlade.position.x = 0.09;
      tailRotor.add(tBlade);
    }
    tailRotor.position.set(0.10, boomY + height * 0.30, boomEndZ + 0.02);
    tagPart(tailRotor, 'Rotor Antipar de Cauda', 0.4, 0.35, -0.75);
  }
  tailRotor.userData.rotorAxis = 'x';
  group.add(tailRotor);

  // 7. Landing Gear (Apache Taildragger, Skycrane Quad, or Smooth Curved Tubular Skids w/ Arched Crosstubes)
  if (isApache) {
    [-1, 1].forEach((side) => {
      const w = createCraftedWheel(0.28, 0.16, 'aircraft_gear', mats, side > 0, false, cityMode);
      w.position.set(side * (fuseW * 0.72), 0.28, cabFrontZ - 0.55);
      group.add(w);
      animated.wheels.push(w);
      group.add(
        makeStrutBetween(
          new THREE.Vector3(side * (fuseW * 0.36), cabBaseY + 0.14, cabFrontZ - 0.65),
          new THREE.Vector3(side * (fuseW * 0.72), 0.28, cabFrontZ - 0.55),
          0.04,
          0.032,
          mats.trim,
          cityMode ? 10 : 20,
        ),
        makeStrutBetween(
          new THREE.Vector3(side * (fuseW * 0.36), cabBaseY + 0.20, cabFrontZ - 0.30),
          new THREE.Vector3(side * (fuseW * 0.72), 0.28, cabFrontZ - 0.55),
          0.03,
          0.028,
          mats.trim,
          cityMode ? 10 : 20,
        ),
      );
    });
    const tw = createCraftedWheel(0.16, 0.10, 'aircraft_gear', mats, true, false, cityMode);
    tw.position.set(0, 0.16, boomEndZ + 0.20);
    group.add(
      tw,
      makeStrutBetween(
        new THREE.Vector3(0, 0.16, boomEndZ + 0.20),
        new THREE.Vector3(0, boomY - 0.08, boomEndZ + 0.34),
        0.028,
        0.032,
        mats.trim,
        cityMode ? 10 : 18,
      ),
    );
    animated.wheels.push(tw);
  } else if (isSkycrane) {
    const zFront = cabCenterZ + 0.45;
    const zRear = cabRearZ - 0.45;
    const rearOutrigger = new THREE.Mesh(
      createRoundedBoxGeo(fuseW * 1.12, 0.14, 0.18, 0.04, 3, 10),
      mats.secondary,
    );
    rearOutrigger.position.set(0, boomY - 0.06, zRear);
    group.add(rearOutrigger);

    [-1, 1].forEach((side) => {
      const wFront = createCraftedWheel(0.30, 0.18, 'heavy_truck', mats, side > 0, false, cityMode);
      wFront.position.set(side * (fuseW * 0.68), 0.30, zFront);
      group.add(wFront);
      animated.wheels.push(wFront);
      group.add(
        makeStrutBetween(
          new THREE.Vector3(side * (fuseW * 0.38), cabBaseY + cabH * 0.46, zFront),
          new THREE.Vector3(side * (fuseW * 0.68), 0.30, zFront),
          0.05,
          0.045,
          mats.secondary,
          cityMode ? 12 : 22,
        ),
        makeStrutBetween(
          new THREE.Vector3(side * (fuseW * 0.36), cabBaseY + cabH * 0.22, zFront + 0.42),
          new THREE.Vector3(side * (fuseW * 0.64), 0.65, zFront),
          0.032,
          0.032,
          mats.trim,
          cityMode ? 10 : 18,
        ),
      );

      const wRear = createCraftedWheel(0.30, 0.18, 'heavy_truck', mats, side > 0, false, cityMode);
      wRear.position.set(side * (fuseW * 0.68), 0.30, zRear);
      group.add(wRear);
      animated.wheels.push(wRear);
      group.add(
        makeStrutBetween(
          new THREE.Vector3(side * (fuseW * 0.54), boomY - 0.06, zRear),
          new THREE.Vector3(side * (fuseW * 0.68), 0.30, zRear),
          0.05,
          0.045,
          mats.secondary,
          cityMode ? 12 : 22,
        ),
        makeStrutBetween(
          new THREE.Vector3(side * (fuseW * 0.38), cabBaseY + cabH * 0.50, cabRearZ + 0.18),
          new THREE.Vector3(side * (fuseW * 0.64), 0.78, zRear),
          0.034,
          0.032,
          mats.trim,
          cityMode ? 10 : 18,
        ),
      );
    });
  } else {
    // Smooth Tubular Helicopter Skids with Arched Crosstubes & Rounded Tip Caps
    const skidX = fuseW * 0.50;
    const skidY = 0.055;
    const skidMat = isVIP ? mats.chrome : mats.trim;
    const tubeRadSegs = cityMode ? 10 : 20;
    [-1, 1].forEach((side) => {
      const skidPts = [
        new THREE.Vector3(side * skidX, skidY, cabRearZ + 0.15),
        new THREE.Vector3(side * skidX, skidY, cabCenterZ),
        new THREE.Vector3(side * skidX, skidY, cabFrontZ - 0.18),
        new THREE.Vector3(side * skidX, skidY + 0.19, cabFrontZ + 0.15),
      ];
      const runnerGeo = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(skidPts),
        cityMode ? 16 : 36,
        0.042,
        tubeRadSegs,
        false,
      );
      runnerGeo.computeVertexNormals();
      const runner = new THREE.Mesh(runnerGeo, skidMat);
      tagPart(runner, 'Esqui de Pouso Tubular', side * 0.35, -0.25, 0);
      group.add(runner);

      // Smooth hemispherical skid end-caps
      [skidPts[0], skidPts[3]].forEach((endPt) => {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.042, tubeRadSegs, 14), skidMat);
        cap.position.copy(endPt);
        group.add(cap);
      });

      // Gracefully arched front & rear skid crosstubes anchored into fuselage belly
      [cabCenterZ + fuseLen * 0.22, cabCenterZ - fuseLen * 0.22].forEach((sz) => {
        const archPts = [
          new THREE.Vector3(side * (fuseW * 0.24), cabBaseY + 0.08, sz - 0.06),
          new THREE.Vector3(side * (skidX * 0.76), cabBaseY * 0.65 + skidY * 0.35, sz - 0.03),
          new THREE.Vector3(side * skidX, skidY + 0.04, sz),
          new THREE.Vector3(side * skidX, skidY, sz),
        ];
        const archGeo = new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(archPts),
          cityMode ? 10 : 22,
          0.033,
          tubeRadSegs,
          false,
        );
        archGeo.computeVertexNormals();
        group.add(new THREE.Mesh(archGeo, skidMat));
      });

      if (isVIP || isPolice || isRescue) {
        const stepBar = new THREE.Mesh(
          createRoundedBoxGeo(0.11, 0.032, fuseLen * 0.36, 0.014, 3, 10),
          isVIP ? mats.chrome : mats.alloy,
        );
        stepBar.position.set(side * (skidX + 0.03), skidY + 0.12, cabCenterZ);
        group.add(stepBar);
      }
    });
  }

  // 8. Main Rotor Hub, LatheGeometry Swashplate, Pitch Links & Airfoil Blades
  const mainRotor = buildBladeRotorAssembly(
    isVIP || isSkycrane || isRescue ? 5 : 4,
    length * 0.44,
    isSkycrane || isApache ? 0.24 : 0.19,
    mats,
    isStealth ? mats.accent : mats.sirenAmber,
    isApache,
    cityMode,
  );
  mainRotor.position.set(0, turbDeckY + 0.28, cabCenterZ - fuseLen * 0.06);
  mainRotor.userData.rotorAxis = 'y';
  tagPart(mainRotor, isApache ? 'Rotor Tático com Radar Longbow' : 'Rotor Principal Articulado', 0, 0.9, 0);
  group.add(mainRotor);
  animated.rotors.push(mainRotor, tailRotor);

  // 9. Role-Specific Helicopter Details (Apache Gunship, Police FLIR/Searchlight, Rescue Hoist, Skycrane Winch)
  if (isApache) {
    const tads = new THREE.Mesh(
      createRoundedBoxGeo(0.36, 0.24, 0.34, 0.06, 3, 12),
      mats.secondary,
    );
    tads.position.set(0, cabBaseY + 0.14, cabCenterZ + noseTip + 0.04);
    const flirEyeGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.12, radSegs);
    flirEyeGeo.rotateX(Math.PI / 2);
    flirEyeGeo.computeVertexNormals();
    const flirEye = new THREE.Mesh(flirEyeGeo, mats.sirenBlue);
    flirEye.position.set(0.08, cabBaseY + 0.14, cabCenterZ + noseTip + 0.19);
    const gunTurretGeo = new THREE.CylinderGeometry(0.075, 0.095, 0.18, radSegs);
    gunTurretGeo.computeVertexNormals();
    const gunTurret = new THREE.Mesh(gunTurretGeo, mats.trim);
    gunTurret.position.set(0, cabBaseY - 0.04, cabCenterZ + noseTip - 0.35);
    const gunBarrelGeo = new THREE.CylinderGeometry(0.026, 0.032, 0.95, radSegs);
    gunBarrelGeo.rotateX(Math.PI / 2);
    gunBarrelGeo.computeVertexNormals();
    const gunBarrel = new THREE.Mesh(gunBarrelGeo, mats.trim);
    gunBarrel.position.set(0, cabBaseY - 0.08, cabCenterZ + noseTip + 0.10);
    group.add(tads, flirEye, gunTurret, gunBarrel);

    const wingBaseZ = cabCenterZ - 0.85;
    const stubWings = buildSculptedWing(
      width * 0.94,
      0.85,
      0.55,
      0.16,
      0.09,
      -0.06,
      mats,
      { hasNavLights: true, cityMode },
    );
    stubWings.position.set(0, cabBaseY + cabH * 0.44, wingBaseZ);
    tagPart(stubWings, 'Asas Táticas com Foguetes e Mísseis', 0, 0.25, 0);
    group.add(stubWings);

    [-1, 1].forEach((side) => {
      const podX = side * (width * 0.26);
      const podY = cabBaseY + cabH * 0.26;
      const podPylon = new THREE.Mesh(
        createRoundedBoxGeo(0.08, cabH * 0.20, 0.52, 0.02, 2, 8),
        mats.trim,
      );
      podPylon.position.set(podX, cabBaseY + cabH * 0.35, wingBaseZ);
      const podGeo = new THREE.CylinderGeometry(0.15, 0.15, 1.05, radSegs);
      podGeo.rotateX(Math.PI / 2);
      podGeo.computeVertexNormals();
      const pod = new THREE.Mesh(podGeo, mats.secondary);
      pod.position.set(podX, podY, wingBaseZ);
      const podCapGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.04, radSegs);
      podCapGeo.rotateX(Math.PI / 2);
      podCapGeo.computeVertexNormals();
      const podCap = new THREE.Mesh(podCapGeo, mats.accent);
      podCap.position.set(podX, podY, wingBaseZ + 0.53);
      group.add(podPylon, pod, podCap);

      const rackX = side * (width * 0.39);
      const rackPylon = new THREE.Mesh(
        createRoundedBoxGeo(0.08, cabH * 0.20, 0.46, 0.02, 2, 8),
        mats.trim,
      );
      rackPylon.position.set(rackX, cabBaseY + cabH * 0.35, wingBaseZ);
      const rackBar = new THREE.Mesh(
        createRoundedBoxGeo(0.22, 0.05, 0.42, 0.015, 2, 8),
        mats.trim,
      );
      rackBar.position.set(rackX, podY + 0.04, wingBaseZ);
      group.add(rackPylon, rackBar);

      [-0.06, 0.06].forEach((mx) => {
        const hfGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.15, cityMode ? 12 : 22);
        hfGeo.rotateX(Math.PI / 2);
        hfGeo.computeVertexNormals();
        const hellfire = new THREE.Mesh(hfGeo, mats.trim);
        hellfire.position.set(rackX + mx, podY, wingBaseZ + 0.03);
        group.add(hellfire);
      });
    });
  }

  // Twin recessed nose/chin landing spotlights + beams & directional blinkers
  [-1, 1].forEach((side) => {
    const landLamp = new THREE.Mesh(
      createRoundedBoxGeo(0.11, 0.075, 0.07, 0.024, 3, 10),
      mats.headlight,
    );
    landLamp.position.set(side * (fuseW * 0.22), cabBaseY + 0.11, cabCenterZ + noseTip - 0.14);
    const landBeam = createHeadlightBeamMesh(5.8, 1.15, 0.28);
    landBeam.position.set(side * (fuseW * 0.22), cabBaseY + 0.11, cabCenterZ + noseTip - 0.10);
    const sideBlink = new THREE.Mesh(
      createRoundedBoxGeo(0.05, 0.045, 0.14, 0.018, 2, 8),
      side < 0 ? mats.signalLeft : mats.signalRight,
    );
    sideBlink.position.set(side * (fuseW * 0.455), cabBaseY + cowlRelY * 0.65, cabCenterZ + 0.15);
    group.add(landLamp, landBeam, sideBlink);
    animated.headlightBeams.push(landBeam);
  });

  if (isPolice) {
    // High-segment FLIR gyro-ball + LatheGeometry Nightsun searchlight + split police strobe bar
    const flirGeo = new THREE.SphereGeometry(0.175, radSegs, cityMode ? 14 : 26);
    flirGeo.computeVertexNormals();
    const flir = new THREE.Mesh(flirGeo, mats.trim);
    flir.position.set(0, cabBaseY + 0.02, cabCenterZ + noseTip - 0.14);
    const lensGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.08, radSegs);
    lensGeo.rotateX(Math.PI / 2);
    lensGeo.computeVertexNormals();
    const lens = new THREE.Mesh(lensGeo, mats.sirenBlue);
    lens.position.set(0, cabBaseY + 0.02, cabCenterZ + noseTip + 0.02);

    const searchPts = [
      new THREE.Vector2(0.0, -0.15),
      new THREE.Vector2(0.125, -0.12),
      new THREE.Vector2(0.132, 0.06),
      new THREE.Vector2(0.115, 0.14),
    ];
    const search = new THREE.Mesh(
      createSmoothLatheGeo(searchPts, radSegs, 1, 1, 1, Math.PI / 2),
      mats.chrome,
    );
    search.position.set(-fuseW * 0.42, cabBaseY + 0.16, cabFrontZ - 0.22);

    const searchLensGeo = new THREE.CylinderGeometry(0.098, 0.098, 0.04, radSegs);
    searchLensGeo.rotateX(Math.PI / 2);
    searchLensGeo.computeVertexNormals();
    const searchLens = new THREE.Mesh(searchLensGeo, mats.headlight);
    searchLens.position.set(-fuseW * 0.42, cabBaseY + 0.16, cabFrontZ - 0.08);

    const searchBeam = createHeadlightBeamMesh(7.2, 1.45, 0.34);
    searchBeam.position.set(-fuseW * 0.42, cabBaseY + 0.16, cabFrontZ - 0.06);
    animated.headlightBeams.push(searchBeam);

    const podW = fuseW * 0.26;
    const pBarRed = new THREE.Mesh(createRoundedBoxGeo(podW, 0.08, 0.16, 0.024, 3, 10), mats.sirenRed);
    pBarRed.position.set(-podW * 0.52, turbDeckY + 0.28, turbZ + turbLen * 0.34);
    const pBarBlue = new THREE.Mesh(createRoundedBoxGeo(podW, 0.08, 0.16, 0.024, 3, 10), mats.sirenBlue);
    pBarBlue.position.set(podW * 0.52, turbDeckY + 0.28, turbZ + turbLen * 0.34);
    const bellyPod = new THREE.Mesh(createRoundedBoxGeo(0.22, 0.07, 0.14, 0.024, 3, 10), mats.sirenRed);
    bellyPod.position.set(0, cabBaseY - 0.03, cabCenterZ);
    group.add(flir, lens, search, searchLens, searchBeam, pBarRed, pBarBlue, bellyPod);
  }

  if (isRescue) {
    const rPodW = fuseW * 0.20;
    const rBarL = new THREE.Mesh(createRoundedBoxGeo(rPodW, 0.085, 0.16, 0.024, 3, 10), mats.sirenRed);
    rBarL.position.set(-rPodW * 1.04, turbDeckY + 0.28, turbZ + turbLen * 0.34);
    const rBarC = new THREE.Mesh(createRoundedBoxGeo(rPodW, 0.085, 0.16, 0.024, 3, 10), mats.sirenAmber);
    rBarC.position.set(0, turbDeckY + 0.28, turbZ + turbLen * 0.34);
    const rBarR = new THREE.Mesh(createRoundedBoxGeo(rPodW, 0.085, 0.16, 0.024, 3, 10), mats.sirenBlue);
    rBarR.position.set(rPodW * 1.04, turbDeckY + 0.28, turbZ + turbLen * 0.34);
    group.add(rBarL, rBarC, rBarR);
    [-1, 1].forEach((side) => {
      const chinPod = new THREE.Mesh(
        createRoundedBoxGeo(0.09, 0.055, 0.07, 0.018, 2, 8),
        side < 0 ? mats.sirenRed : mats.sirenBlue,
      );
      chinPod.position.set(side * (fuseW * 0.34), cabBaseY + 0.18, cabFrontZ - 0.12);
      group.add(chinPod);
    });
    const tailStrobe = new THREE.Mesh(
      createRoundedBoxGeo(0.08, 0.09, 0.12, 0.024, 3, 10),
      mats.sirenRed,
    );
    tailStrobe.position.set(0, boomY + height * 0.42, boomEndZ - 0.12);
    group.add(tailStrobe);
  }

  if (isRescue || g.attachments.includes('heli_winch')) {
    const winchBoom = makeStrutBetween(
      new THREE.Vector3(fuseW * 0.42, roofY - 0.05, cabCenterZ + 0.15),
      new THREE.Vector3(fuseW * 0.68, roofY + 0.10, cabCenterZ + 0.15),
      0.032,
      0.028,
      mats.accent,
      cityMode ? 10 : 18,
    );
    const winchDrum = new THREE.Mesh(
      createRoundedBoxGeo(0.24, 0.22, 0.36, 0.05, 3, 12),
      mats.accent,
    );
    winchDrum.position.set(fuseW * 0.56, roofY - 0.04, cabCenterZ + 0.15);
    tagPart(winchDrum, 'Guincho Lateral de Salvamento', 0.45, 0.15, 0);
    group.add(winchBoom, winchDrum);

    if (isSkycrane) {
      const craneBeaconL = new THREE.Mesh(
        createRoundedBoxGeo(fuseW * 0.20, 0.09, 0.18, 0.024, 3, 10),
        mats.sirenRed,
      );
      craneBeaconL.position.set(-fuseW * 0.11, turbDeckY + 0.28, turbZ + turbLen * 0.34);
      const craneBeaconR = new THREE.Mesh(
        createRoundedBoxGeo(fuseW * 0.20, 0.09, 0.18, 0.024, 3, 10),
        mats.sirenAmber,
      );
      craneBeaconR.position.set(fuseW * 0.11, turbDeckY + 0.28, turbZ + turbLen * 0.34);
      group.add(craneBeaconL, craneBeaconR);

      const slingMount = new THREE.Mesh(
        createRoundedBoxGeo(0.46, 0.16, 0.65, 0.05, 3, 12),
        mats.accent,
      );
      slingMount.position.set(0, cabBaseY + cabH * 0.42, cabCenterZ - fuseLen * 0.28);
      const cableGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.48, cityMode ? 10 : 18);
      cableGeo.computeVertexNormals();
      const cable = new THREE.Mesh(cableGeo, mats.chrome);
      cable.position.set(0, cabBaseY + cabH * 0.20, cabCenterZ - fuseLen * 0.28);
      const hookGeo = new THREE.TorusGeometry(0.09, 0.024, cityMode ? 10 : 16, cityMode ? 16 : 28, Math.PI * 1.4);
      hookGeo.computeVertexNormals();
      const hook = new THREE.Mesh(hookGeo, mats.accent);
      hook.position.set(0, cabBaseY + cabH * 0.05, cabCenterZ - fuseLen * 0.28);
      group.add(slingMount, cable, hook);
    }
  }

  enableShadows(group);
  return group;
}

// =========================================================================
// 2. SCULPTED ORGANIC AIRPLANE & SUPERSONIC JET BUILDER (VHC-87..96)
// =========================================================================

interface FuselageStation {
  z: number;
  centerY: number;
  rx: number;
  ryTop: number;
  ryBot: number;
  chineSharp?: number;
  flatBottom?: number;
  cockpitDrop?: number;
}

function createLoftedFuselageGeo(
  zSteps: number,
  radSegs: number,
  evalStation: (t: number) => FuselageStation,
): THREE.BufferGeometry {
  const ringVerts = radSegs + 1;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= zSteps; iz++) {
    const t = iz / zSteps; // 0 = tail -> 1 = nose
    const st = evalStation(t);
    const chineP = st.chineSharp ?? 0; // 0 = smooth ellipse, >0 = sharp chine at equator (F-22 stealth)
    const flatB = st.flatBottom ?? 0; // 0 = round belly, 1 = flattened cargo/fighter floor
    const cDrop = st.cockpitDrop ?? 0;

    for (let ir = 0; ir <= radSegs; ir++) {
      const theta = (ir / radSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Apply subtle superellipse shaping for chine sharpness when desired
      const xDir = Math.sign(cosT);
      const xMag = Math.pow(Math.abs(cosT), 1 - chineP * 0.28);
      const x = xDir * st.rx * xMag;

      let yOffset: number;
      if (sinT >= 0) {
        const yExp = 1 + chineP * 0.35;
        yOffset = st.ryTop * Math.pow(sinT, yExp);
        if (cDrop > 0 && sinT > 0.16) {
          const arcMask = Math.pow((sinT - 0.16) / 0.84, 0.62);
          yOffset = Math.max(-st.ryBot * 0.28, yOffset - cDrop * arcMask);
        }
      } else {
        const absSin = -sinT;
        const roundY = st.ryBot * Math.pow(absSin, 1 + chineP * 0.22);
        const flatY = st.ryBot * Math.min(1, absSin * 1.45);
        yOffset = -THREE.MathUtils.lerp(roundY, flatY, flatB);
      }

      positions.push(x, st.centerY + yOffset, st.z);
    }
  }

  for (let iz = 0; iz < zSteps; iz++) {
    for (let ir = 0; ir < radSegs; ir++) {
      const a = iz * ringVerts + ir;
      const b = a + 1;
      const c = (iz + 1) * ringVerts + ir;
      const d = c + 1;
      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  const raw = new THREE.BufferGeometry();
  raw.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  raw.setIndex(indices);
  const geo = mergeVertices(raw, 1e-4);
  raw.dispose();
  geo.computeVertexNormals();
  return geo;
}

function createSculptedAircraftSeat(
  mats: VehicleMaterialSet,
  isFighter = false,
  cityMode = false,
): THREE.Group {
  const sGrp = new THREE.Group();
  const cushion = new THREE.Mesh(createRoundedBoxGeo(0.34, 0.085, 0.36, 0.03, 3, 10), mats.interior);
  cushion.position.y = 0.05;
  const back = new THREE.Mesh(createRoundedBoxGeo(0.32, 0.40, 0.085, 0.03, 3, 10), mats.interior);
  back.position.set(0, 0.26, -0.14);
  back.rotation.x = -0.15;
  const head = new THREE.Mesh(createRoundedBoxGeo(0.19, 0.14, 0.075, 0.025, 3, 8), mats.accent);
  head.position.set(0, 0.49, -0.18);
  sGrp.add(cushion, back, head);

  if (!cityMode) {
    [-0.075, 0.075].forEach((hx) => {
      const belt = new THREE.Mesh(
        createRoundedBoxGeo(0.034, 0.30, 0.016, 0.004, 1, 4),
        mats.accent,
      );
      belt.position.set(hx, 0.28, -0.095);
      belt.rotation.x = -0.15;
      sGrp.add(belt);
    });
    const buckle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.014, 10).rotateX(Math.PI / 2),
      mats.chrome,
    );
    buckle.position.set(0, 0.12, 0.02);
    sGrp.add(buckle);
    if (isFighter) {
      const ejectLoop = new THREE.Mesh(
        new THREE.TorusGeometry(0.034, 0.008, 8, 14),
        mats.sirenAmber,
      );
      ejectLoop.position.set(0, 0.08, 0.16);
      ejectLoop.rotation.x = 0.45;
      sGrp.add(ejectLoop);
    }
  }
  return sGrp;
}

function createAeroWeaponOrTankGeo(
  radius: number,
  bodyLen: number,
  radSegs: number,
  isDropTank = false,
): THREE.BufferGeometry {
  const half = bodyLen * 0.5;
  const pts: THREE.Vector2[] = isDropTank
    ? [
        new THREE.Vector2(0.0, -half),
        new THREE.Vector2(radius * 0.52, -half * 0.72),
        new THREE.Vector2(radius * 0.94, -half * 0.32),
        new THREE.Vector2(radius, 0.0),
        new THREE.Vector2(radius * 0.94, half * 0.36),
        new THREE.Vector2(radius * 0.54, half * 0.78),
        new THREE.Vector2(0.0, half),
      ]
    : [
        new THREE.Vector2(0.0, -half),
        new THREE.Vector2(radius * 0.92, -half * 0.96),
        new THREE.Vector2(radius, half * 0.68),
        new THREE.Vector2(radius * 0.62, half * 0.88),
        new THREE.Vector2(0.0, half),
      ];
  return createSmoothLatheGeo(pts, radSegs, 1, 1, 1, Math.PI / 2);
}

export function buildAirplaneOrJetVehicle(
  v: VehicleConcept,
  mats: VehicleMaterialSet,
  wheelStyle: WheelStyle,
  animated: BuiltVehicle['animatedParts'],
  cityMode = false,
): THREE.Group {
  const group = new THREE.Group();
  const { length, width, height } = v.dimensions;
  const g = v.geometry;
  const halfL = length / 2;

  const isJet = g.archetype === 'jet';
  const isCessna = v.id === 87;
  const isSeaplane = v.id === 88 || g.attachments.includes('seaplane_floats');
  const isBiplane = v.id === 89 || g.attachments.includes('biplane_wings');
  const isKingAir = v.id === 90;
  const isCargoProp = v.id === 91;
  const isLearJet = v.id === 92;
  const isF22 = v.id === 93;
  const isF16 = v.id === 94;
  const isAcroJet = v.id === 95;
  const isConcorde = v.id === 96;

  const isFighter = isF22 || isF16 || isAcroJet;
  const isTwinProp = isKingAir || isCargoProp || g.attachments.includes('twin_prop_nacelles');

  const radSegs = cityMode ? 20 : 40;
  const zSteps = cityMode ? 16 : 34;

  // Enhance PBR metallic/gloss/matte reflections & dedicated transparent reflective cabin glass
  if (!cityMode) {
    const finish = v.palette.finish;
    if (finish === 'metallic' || finish === 'pearl') {
      mats.body.metalness = 0.80;
      mats.body.roughness = 0.18;
      mats.body.envMapIntensity = 1.50;
    } else if (finish === 'gloss') {
      mats.body.metalness = 0.50;
      mats.body.roughness = 0.17;
      mats.body.envMapIntensity = 1.38;
    } else {
      mats.body.metalness = 0.36;
      mats.body.roughness = 0.34;
      mats.body.envMapIntensity = 1.18;
    }
    mats.body.needsUpdate = true;

    mats.secondary.metalness = Math.max(mats.secondary.metalness, 0.58);
    mats.secondary.roughness = Math.min(mats.secondary.roughness, 0.25);
    mats.secondary.envMapIntensity = 1.38;
    mats.secondary.needsUpdate = true;
  }

  const aeroGlass = cityMode
    ? mats.glass
    : new THREE.MeshStandardMaterial({
        color: isF22 ? 0xd97706 : isFighter ? 0x93c5fd : 0x8be0ff,
        metalness: isF22 ? 0.32 : 0.18,
        roughness: 0.04,
        transparent: true,
        opacity: isF22 ? 0.44 : 0.30,
        envMapIntensity: 1.75,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

  const fuseW = isFighter
    ? Math.min(1.44, width * 0.16)
    : isConcorde
      ? 1.34
      : isCargoProp
        ? 1.94
        : Math.min(1.48, width * 0.14);
  const fuseH = isCargoProp ? height * 0.42 : height * 0.36;
  const fuseY = isSeaplane ? g.groundClearance + 0.88 : g.groundClearance + fuseH * 0.58;

  // Parameterized cockpit bay intervals locked to actual seat/panel/canopy stations
  const tBayStart = isConcorde
    ? 0.63
    : isFighter
      ? 0.42
      : isBiplane
        ? 0.41
        : isLearJet
          ? 0.60
          : isKingAir
            ? 0.57
            : isCargoProp
              ? 0.59
              : 0.52;
  const tTop = isConcorde
    ? 0.66
    : isLearJet
      ? 0.64
      : isKingAir
        ? 0.61
        : isCargoProp
          ? 0.63
          : 0.56;
  const tBot = isConcorde
    ? 0.80
    : isFighter
      ? 0.74
      : isBiplane
        ? 0.69
        : Math.min(0.80, tTop + Math.min(0.17, 1.38 / length));
  const tBayEnd = isConcorde ? 0.82 : isFighter ? 0.74 : isBiplane ? 0.69 : tBot + 0.02;

  // 1. Sculpted Organic Multi-Station Lofted Fuselage (ZERO flat plank/box fuselage!)
  const evalFuselageAt = (t: number, withBay = true): FuselageStation => {
    const z = THREE.MathUtils.lerp(-halfL, halfL, t);
    const halfW = fuseW * 0.5;
    const halfH = fuseH * 0.5;

    if (isConcorde) {
      let rx = halfW * 0.96;
      let ryTop = halfH * 0.94;
      let ryBot = halfH * 0.90;
      let centerY = 0;

      if (t < 0.22) {
        const u = t / 0.22;
        const taper = Math.pow(Math.sin(u * Math.PI * 0.5), 0.72);
        rx *= 0.14 + 0.86 * taper;
        ryTop *= 0.14 + 0.86 * taper;
        ryBot *= 0.14 + 0.86 * taper;
        centerY = (1 - u) * halfH * 0.14;
      } else if (t > 0.75) {
        const u = (t - 0.75) / 0.25;
        const noseTaper = Math.pow(Math.cos(u * Math.PI * 0.5), 0.76);
        rx *= noseTaper;
        ryTop *= noseTaper * (1 - 0.10 * u);
        ryBot *= noseTaper;
        centerY = -Math.pow(u, 1.45) * halfH * 0.44;
      }

      const wsBay =
        withBay && t > tBayStart && t < tBayEnd
          ? Math.sin(((t - tBayStart) / (tBayEnd - tBayStart)) * Math.PI)
          : 0;
      return { z, centerY, rx, ryTop, ryBot, cockpitDrop: wsBay * halfH * 1.45 };
    }

    if (isFighter) {
      const chineSharp = isF22 ? 0.72 : 0.18;
      let rx = halfW * (isF22 ? 1.06 : 0.96);
      let ryTop = halfH * 0.92;
      let ryBot = halfH * 0.84;
      let centerY = 0;

      if (t < 0.14) {
        const u = t / 0.14;
        const aft = 0.58 + 0.42 * Math.sin(u * Math.PI * 0.5);
        rx *= aft;
        ryTop *= aft;
        ryBot *= aft;
      } else if (t > 0.67) {
        const u = (t - 0.67) / 0.33;
        const noseTaper = Math.pow(Math.cos(u * Math.PI * 0.5), 0.68);
        rx *= noseTaper;
        ryTop *= noseTaper;
        ryBot *= noseTaper;
        centerY = -Math.pow(u, 1.5) * halfH * 0.16;
      }

      const cBay =
        withBay && t > tBayStart && t < tBayEnd
          ? Math.sin(((t - tBayStart) / (tBayEnd - tBayStart)) * Math.PI)
          : 0;
      return {
        z,
        centerY,
        rx,
        ryTop,
        ryBot,
        chineSharp,
        flatBottom: isF22 ? 0.75 : 0.25,
        cockpitDrop: cBay * halfH * 1.45,
      };
    }

    if (isBiplane) {
      let rx = halfW * 0.96;
      let ryTop = halfH * 0.96;
      let ryBot = halfH * 0.94;
      let centerY = 0;

      if (t < 0.40) {
        const u = t / 0.40;
        const aft = Math.pow(Math.sin(u * Math.PI * 0.5), 0.72);
        rx *= 0.14 + 0.86 * aft;
        ryTop *= 0.16 + 0.84 * aft;
        ryBot *= 0.16 + 0.84 * aft;
      } else if (t > 0.84) {
        const u = (t - 0.84) / 0.16;
        const lip = Math.cos(u * Math.PI * 0.5) * 0.15 + 0.85;
        rx *= lip;
        ryTop *= lip;
        ryBot *= lip;
      }
      const cBay =
        withBay && t > tBayStart && t < tBayEnd
          ? Math.sin(((t - tBayStart) / (tBayEnd - tBayStart)) * Math.PI)
          : 0;
      return { z, centerY, rx, ryTop, ryBot, cockpitDrop: cBay * halfH * 1.42 };
    }

    if (isCargoProp) {
      let rx = halfW * 0.98;
      let ryTop = halfH * 1.06;
      let ryBot = halfH * 0.92;
      let centerY = 0;

      if (t < 0.28) {
        const u = t / 0.28;
        const aft = 0.24 + 0.76 * Math.sin(u * Math.PI * 0.5);
        rx *= aft;
        ryTop *= 0.28 + 0.72 * Math.sin(u * Math.PI * 0.5);
        ryBot *= 0.20 + 0.80 * Math.pow(u, 0.7);
        centerY = (1 - u) * halfH * 0.34;
      } else if (t > tBot) {
        const u = (t - tBot) / (1 - tBot);
        const nose = Math.pow(Math.cos(u * Math.PI * 0.5), 0.58);
        rx *= nose;
        ryTop *= nose;
        ryBot *= nose;
        centerY = -Math.pow(u, 1.3) * halfH * 0.14;
      }
      const wsBay =
        withBay && t > tBayStart && t < tBayEnd
          ? Math.sin(((t - tBayStart) / (tBayEnd - tBayStart)) * Math.PI)
          : 0;
      return { z, centerY, rx, ryTop, ryBot, flatBottom: 0.75, chineSharp: 0.15, cockpitDrop: wsBay * halfH * 1.42 };
    }

    // GA Cessna, Seaplane, King Air, LearJet
    let rx = halfW * 0.96;
    let ryTop = halfH * (isLearJet ? 1.0 : 1.08);
    let ryBot = halfH * 0.90;
    let centerY = 0;

    if (t < 0.34) {
      const u = t / 0.34;
      const aft = 0.12 + 0.88 * Math.pow(Math.sin(u * Math.PI * 0.5), 0.72);
      rx *= aft;
      ryTop *= aft;
      ryBot *= aft;
      centerY = (1 - u) * halfH * 0.16;
    } else if (t > tBot) {
      const u = (t - tBot) / (1 - tBot);
      const nose = Math.pow(Math.cos(u * Math.PI * 0.5), isLearJet ? 0.70 : 0.56);
      rx *= nose;
      ryTop *= nose * 0.86;
      ryBot *= nose;
      centerY = -Math.pow(u, 1.3) * halfH * 0.16;
    }

    const wsBay =
      withBay && t > tBayStart && t < tBayEnd
        ? Math.sin(((t - tBayStart) / (tBayEnd - tBayStart)) * Math.PI)
        : 0;
    return { z, centerY, rx, ryTop, ryBot, cockpitDrop: wsBay * halfH * 1.45 };
  };

  const fuseGrp = new THREE.Group();
  const fuseGeo = createLoftedFuselageGeo(zSteps, radSegs, evalFuselageAt);
  const fuseMesh = new THREE.Mesh(fuseGeo, mats.body);
  fuseGrp.add(fuseMesh);

  // Role-specific nose radomes, stealth chines, F-16 LEX & NACA radial cowl
  if (isF22) {
    // Swept beveled stealth nose chines & twin side DSI intake fairings
    [-1, 1].forEach((side) => {
      const chineShape = new THREE.Shape();
      chineShape.moveTo(0, 0);
      chineShape.lineTo(0, length * 0.38);
      chineShape.quadraticCurveTo(side * fuseW * 0.14, length * 0.22, side * fuseW * 0.26, 0);
      chineShape.closePath();
      const chineGeo = new THREE.ExtrudeGeometry(chineShape, {
        depth: 0.055,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.025,
        bevelSegments: cityMode ? 2 : 4,
        curveSegments: 10,
      });
      chineGeo.rotateX(Math.PI / 2);
      chineGeo.computeVertexNormals();
      const chine = new THREE.Mesh(chineGeo, mats.body);
      chine.position.set(side * (fuseW * 0.36), 0.02, halfL * 0.12);
      fuseGrp.add(chine);
    });
  } else if (isF16) {
    // Swept blended LEX strakes + smooth LatheGeometry ventral chin air intake scoop
    [-1, 1].forEach((side) => {
      const lexShape = new THREE.Shape();
      lexShape.moveTo(0, -length * 0.12);
      lexShape.lineTo(0, length * 0.22);
      lexShape.quadraticCurveTo(side * fuseW * 0.28, length * 0.06, side * fuseW * 0.34, -length * 0.12);
      lexShape.closePath();
      const lexGeo = new THREE.ExtrudeGeometry(lexShape, {
        depth: 0.06,
        bevelEnabled: true,
        bevelThickness: 0.028,
        bevelSize: 0.028,
        bevelSegments: cityMode ? 2 : 4,
        curveSegments: 12,
      });
      lexGeo.rotateX(Math.PI / 2);
      lexGeo.computeVertexNormals();
      const lex = new THREE.Mesh(lexGeo, mats.body);
      lex.position.set(side * (fuseW * 0.38), 0.06, length * 0.04);
      fuseGrp.add(lex);
    });

    const scoopPts = [
      new THREE.Vector2(0.0, -length * 0.13),
      new THREE.Vector2(0.24, -length * 0.06),
      new THREE.Vector2(0.28, length * 0.06),
      new THREE.Vector2(0.26, length * 0.12),
      new THREE.Vector2(0.18, length * 0.13),
    ];
    const chinScoop = new THREE.Mesh(
      createSmoothLatheGeo(scoopPts, radSegs, fuseW * 1.15, 0.62, 1, Math.PI / 2),
      mats.trim,
    );
    chinScoop.position.set(0, -fuseH * 0.44, length * 0.14);
    const chinLipGeo = new THREE.TorusGeometry(0.22, 0.036, 12, radSegs);
    chinLipGeo.scale(fuseW * 0.95, 0.56, 1);
    chinLipGeo.computeVertexNormals();
    const chinLip = new THREE.Mesh(chinLipGeo, mats.grille);
    chinLip.position.set(0, -fuseH * 0.44, length * 0.27);
    fuseGrp.add(chinScoop, chinLip);
  } else if (isBiplane) {
    // Sculpted LatheGeometry NACA radial engine cowling + 7 radial cylinders + TubeGeometry exhaust ring
    const cowlPts = [
      new THREE.Vector2(fuseW * 0.44, -0.26),
      new THREE.Vector2(fuseW * 0.49, -0.05),
      new THREE.Vector2(fuseW * 0.48, 0.18),
      new THREE.Vector2(fuseW * 0.36, 0.28),
      new THREE.Vector2(fuseW * 0.24, 0.28),
    ];
    const cowl = new THREE.Mesh(
      createSmoothLatheGeo(cowlPts, radSegs, 1, 1, 1, Math.PI / 2),
      mats.secondary,
    );
    cowl.position.set(0, 0, halfL * 0.80);
    fuseGrp.add(cowl);

    const cylGeo = new THREE.CylinderGeometry(0.062, 0.054, 0.26, cityMode ? 12 : 20);
    cylGeo.computeVertexNormals();
    for (let c = 0; c < 7; c++) {
      const ang = (c / 7) * Math.PI * 2;
      const cyl = new THREE.Mesh(cylGeo, mats.alloy);
      cyl.position.set(Math.cos(ang) * (fuseW * 0.36), Math.sin(ang) * (fuseW * 0.36), halfL * 0.84);
      cyl.rotation.z = ang - Math.PI / 2;
      fuseGrp.add(cyl);
    }

    const ringGeo = new THREE.TorusGeometry(fuseW * 0.42, 0.032, 12, radSegs);
    ringGeo.computeVertexNormals();
    fuseGrp.add(new THREE.Mesh(ringGeo, mats.chrome).translateZ(halfL * 0.68));
  } else if (isCessna || isSeaplane) {
    // Beveled twin engine cooling intakes on cowl front
    [-1, 1].forEach((side) => {
      const grill = new THREE.Mesh(
        createRoundedBoxGeo(0.20, 0.11, 0.06, 0.025, 3, 10),
        mats.grille,
      );
      grill.position.set(side * (fuseW * 0.20), -0.03, halfL - 0.32);
      fuseGrp.add(grill);
    });
  }

  // Curved TubeGeometry livery stripes hugging the exact lofted fuselage wall!
  [-1, 1].forEach((side) => {
    const stripePts: THREE.Vector3[] = [];
    const stripeSamples = 10;
    for (let i = 0; i <= stripeSamples; i++) {
      const t = THREE.MathUtils.lerp(0.18, 0.80, i / stripeSamples);
      const st = evalFuselageAt(t);
      stripePts.push(new THREE.Vector3(side * (st.rx * 0.995), st.centerY + 0.03, st.z));
    }
    const stripeGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(stripePts),
      cityMode ? 12 : 24,
      0.024,
      cityMode ? 8 : 16,
      false,
    );
    stripeGeo.computeVertexNormals();
    fuseGrp.add(new THREE.Mesh(stripeGeo, mats.liveryStripe));
  });

  fuseGrp.position.set(0, fuseY, 0);
  tagPart(fuseGrp, isJet ? 'Fuselagem Supersônica Orgânica' : 'Fuselagem Aeronáutica Esculpida', 0, 0.15, 0);
  group.add(fuseGrp);

  // 2. Detailed Cockpit Interior + Aircraft-Specific Complex Glass/Analog/HOTAS Flight Decks
  const seatCount = isAcroJet || isFighter ? (isAcroJet ? 2 : 1) : Math.min(2, v.unitySpec.seats);
  const cockpitInterior = new THREE.Group();
  cockpitInterior.userData.xrayRole = 'interior';

  const frontSeatT = isFighter
    ? (isAcroJet ? 0.59 : 0.55)
    : isBiplane
      ? 0.51
      : isConcorde
        ? 0.685
        : tTop + 0.025;
  const panelT = isFighter || isBiplane
    ? frontSeatT + Math.min(0.13, 0.98 / length)
    : Math.min(tBot - 0.025, frontSeatT + Math.min(0.13, 0.96 / length));

  const stSeat = evalFuselageAt(frontSeatT, false);
  const stPanel = evalFuselageAt(panelT, false);
  const frontSeatZ = stSeat.z;
  const panelZ = stPanel.z;
  const seatFloorY = fuseY + stSeat.centerY - stSeat.ryBot * 0.19;
  const panelY = fuseY + stPanel.centerY + stPanel.ryTop * (isFighter || isBiplane ? 0.24 : 0.16);
  const glareW = isFighter
    ? Math.min(stPanel.rx * 1.24, fuseW * 0.58)
    : isBiplane
      ? stPanel.rx * 1.18
      : Math.min(stPanel.rx * 1.48, fuseW * 0.76);

  // Dark cockpit tub liner & rear bulkhead so inside view has rich dark interior trim
  if (!cityMode) {
    const bayStartSt = evalFuselageAt(tBayStart, false);
    const bayEndSt = evalFuselageAt(tBayEnd, false);
    const tubLen = Math.max(0.9, bayEndSt.z - bayStartSt.z - 0.12);
    const floorLiner = new THREE.Mesh(
      createRoundedBoxGeo(stSeat.rx * 1.32, 0.024, tubLen, 0.008, 2, 6),
      mats.grille,
    );
    floorLiner.position.set(0, seatFloorY - 0.008, (bayStartSt.z + bayEndSt.z) * 0.5);
    cockpitInterior.add(floorLiner);
  }

  for (let s = 0; s < seatCount; s++) {
    const seat = createSculptedAircraftSeat(mats, isFighter, cityMode);
    const sz = isFighter ? frontSeatZ - s * 0.74 : frontSeatZ;
    const sx = seatCount === 2 && !isFighter ? (s === 0 ? -Math.min(0.21, stSeat.rx * 0.34) : Math.min(0.21, stSeat.rx * 0.34)) : 0;
    seat.position.set(sx, seatFloorY, sz);
    cockpitInterior.add(seat);
  }

  // Glare-shield housing + support column down to cockpit floor
  const standH = Math.max(0.16, panelY - seatFloorY);
  const panelStand = new THREE.Mesh(
    createRoundedBoxGeo(glareW * 0.88, standH, 0.20, 0.025, 2, 8),
    mats.grille,
  );
  panelStand.position.set(0, seatFloorY + standH * 0.5, panelZ + 0.05);
  const glareTop = new THREE.Mesh(
    createRoundedBoxGeo(glareW * 1.02, 0.028, 0.24, 0.012, 2, 8),
    mats.secondary,
  );
  glareTop.position.set(0, panelY + 0.102, panelZ + 0.02);
  cockpitInterior.add(panelStand, glareTop);

  // Main Aviation Instrument Deck facing pilots (-Z), tailored by aircraft class!
  const aeroPanelGrp = new THREE.Group();
  aeroPanelGrp.position.set(0, panelY + 0.005, panelZ - 0.068);
  aeroPanelGrp.rotation.x = 0.22;
  const aeroDeckH = isFighter ? 0.175 : isBiplane || isCessna || isSeaplane ? 0.19 : 0.185;
  const aeroBezel = new THREE.Mesh(
    createRoundedBoxGeo(glareW * 0.96, aeroDeckH, 0.028, 0.010, 2, 8),
    mats.windowTrim,
  );
  aeroPanelGrp.add(aeroBezel);

  if (isFighter) {
    // 3-MFD Tactical Fighter Panel + Up-Front Controller (UFC) + Standby Gauge + Master Caution LEDs
    const ufc = createCockpitScreenMesh(glareW * 0.28, 0.044, mats.dashInfo, 0);
    ufc.position.set(0, aeroDeckH * 0.26, -0.0155);
    const mfdL = buildBeveledMfdUnit(glareW * 0.25, 0.10, mats.dashAvionics, 0.0, 0.37, mats, !cityMode);
    mfdL.position.set(-glareW * 0.31, -0.016, -0.014);
    const mfdC = buildBeveledMfdUnit(glareW * 0.25, 0.084, mats.dashAvionics, 0.64, 1.0, mats, false);
    mfdC.position.set(0, -0.028, -0.014);
    const mfdR = buildBeveledMfdUnit(glareW * 0.25, 0.10, mats.dashAvionics, 0.37, 0.64, mats, !cityMode);
    mfdR.position.set(glareW * 0.31, -0.016, -0.014);
    aeroPanelGrp.add(ufc, mfdL, mfdC, mfdR);

    if (!cityMode) {
      [-glareW * 0.34, glareW * 0.34].forEach((wx) => {
        const mc = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.008), mats.sirenAmber);
        mc.position.set(wx, aeroDeckH * 0.36, -0.016);
        aeroPanelGrp.add(mc);
      });
      const stby = buildGaugeCluster(2, 1, 0.040, 0.040, 0.016, mats);
      stby.position.set(-glareW * 0.24, aeroDeckH * 0.35, -0.014);
      const rotaries = buildRotaryKnobBank(4, glareW * 0.44, 0.008, mats);
      rotaries.position.set(0, -aeroDeckH * 0.42, -0.015);
      aeroPanelGrp.add(stby, rotaries);
    }

    // Elevated Optical Holographic HUD Combiner + Collimator Lens
    const hudBase = new THREE.Mesh(
      createRoundedBoxGeo(0.17, 0.024, 0.09, 0.006, 2, 6),
      mats.trim,
    );
    hudBase.position.set(0, panelY + 0.118, panelZ - 0.01);
    const hudLens = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.038, 0.014, 16),
      mats.dashAvionics,
    );
    hudLens.position.set(0, panelY + 0.130, panelZ - 0.01);
    const hudGlass = new THREE.Mesh(
      createRoundedBoxGeo(0.145, 0.115, 0.006, 0.002, 1, 4),
      aeroGlass,
    );
    hudGlass.position.set(0, panelY + 0.185, panelZ - 0.026);
    hudGlass.rotation.x = 0.56;
    hudGlass.userData.noShadow = true;
    hudGlass.renderOrder = 2;
    if (!cityMode) {
      hudGlass.userData.extraMaterials = [aeroGlass];
    }
    cockpitInterior.add(hudBase, hudLens, hudGlass);

    if (!cityMode) {
      cockpitInterior.add(
        buildSculptedCyclicStick(
          new THREE.Vector3(0, seatFloorY + 0.01, frontSeatZ + 0.24),
          new THREE.Vector3(0, seatFloorY + 0.25, frontSeatZ + 0.18),
          mats,
        ),
      );

      [-1, 1].forEach((side) => {
        const scX = side * Math.min(0.24, stSeat.rx * 0.48);
        const sideConsole = new THREE.Mesh(
          createRoundedBoxGeo(0.10, 0.11, 0.52, 0.018, 2, 6),
          mats.grille,
        );
        sideConsole.position.set(scX, seatFloorY + 0.07, frontSeatZ + 0.10);
        const swBank = buildSwitchConsoleBank(0.085, 0.34, mats, 4, 2);
        swBank.position.set(scX, seatFloorY + 0.132, frontSeatZ + 0.06);
        const auxDisp = createCockpitScreenMesh(0.075, 0.12, mats.dashInfo, 1.45);
        auxDisp.position.set(scX, seatFloorY + 0.134, frontSeatZ + 0.25);
        cockpitInterior.add(sideConsole, swBank, auxDisp);
      });
      // Split Right/Left HOTAS Afterburner Throttle Quadrant
      const scThrX = Math.min(0.24, stSeat.rx * 0.48);
      const hotasThr = new THREE.Mesh(
        createRoundedBoxGeo(0.056, 0.048, 0.072, 0.012, 2, 6),
        mats.secondary,
      );
      hotasThr.position.set(scThrX, seatFloorY + 0.165, frontSeatZ + 0.18);
      cockpitInterior.add(hotasThr);
    }
  } else if (isCessna || isSeaplane || isBiplane) {
    // Classic GA / Seaplane / Biplane: Authentic 6-Pack Round Steam Gauges + Center Garmin MFD & Radio Stack
    const sixPack = buildGaugeCluster(
      3,
      2,
      glareW * 0.135,
      0.056,
      Math.min(0.025, glareW * 0.052),
      mats,
    );
    sixPack.position.set(glareW * 0.24, 0.008, -0.014);
    aeroPanelGrp.add(sixPack);

    const garminMfd = buildBeveledMfdUnit(
      glareW * 0.22,
      0.106,
      mats.dashAvionics,
      0.64,
      1.0,
      mats,
      !cityMode,
    );
    garminMfd.position.set(-glareW * 0.04, 0.008, -0.014);
    const radioStack = createCockpitScreenMesh(glareW * 0.24, 0.112, mats.dashInfo, 0);
    radioStack.position.set(-glareW * 0.30, 0.008, -0.0155);
    aeroPanelGrp.add(garminMfd, radioStack);

    if (!cityMode) {
      const rotaries = buildRotaryKnobBank(5, glareW * 0.72, 0.0085, mats);
      rotaries.position.set(0, -aeroDeckH * 0.40, -0.015);
      aeroPanelGrp.add(rotaries);

      const compass = new THREE.Mesh(
        createRoundedBoxGeo(0.052, 0.042, 0.042, 0.01, 2, 6),
        mats.trim,
      );
      compass.position.set(0, panelY + 0.132, panelZ - 0.03);
      cockpitInterior.add(compass);
    }
  } else {
    // Executive Jet / Multi-Turboprop / Concorde: Full 4-Screen EFIS Glass Deck + Dual EICAS + Autopilot MCP
    const capPfd = buildBeveledMfdUnit(glareW * 0.18, 0.10, mats.dashAvionics, 0.0, 0.37, mats, !cityMode);
    capPfd.position.set(glareW * 0.36, -0.018, -0.014);
    const capNd = buildBeveledMfdUnit(glareW * 0.18, 0.10, mats.dashAvionics, 0.64, 1.0, mats, !cityMode);
    capNd.position.set(glareW * 0.14, -0.018, -0.014);
    const centerEicas = buildBeveledMfdUnit(glareW * 0.14, 0.10, mats.dashAvionics, 0.37, 0.64, mats, false);
    centerEicas.position.set(-glareW * 0.05, -0.018, -0.014);
    const foNd = buildBeveledMfdUnit(glareW * 0.19, 0.10, mats.dashAvionics, 0.64, 1.0, mats, !cityMode);
    foNd.position.set(-glareW * 0.31, -0.018, -0.014);
    aeroPanelGrp.add(capPfd, capNd, centerEicas, foNd);

    if (!cityMode) {
      const mcpScreen = createCockpitScreenMesh(glareW * 0.54, 0.026, mats.dashInfo, 0);
      mcpScreen.position.set(0, aeroDeckH * 0.32, -0.016);
      const mcpKnobs = buildRotaryKnobBank(4, glareW * 0.44, 0.0085, mats);
      mcpKnobs.position.set(0, aeroDeckH * 0.32, -0.018);
      aeroPanelGrp.add(mcpScreen, mcpKnobs);

      [-glareW * 0.38, glareW * 0.38].forEach((wx) => {
        const mw = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.014, 0.009), mats.sirenRed);
        mw.position.set(wx - 0.018, aeroDeckH * 0.34, -0.017);
        const mc = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.014, 0.009), mats.sirenAmber);
        mc.position.set(wx + 0.018, aeroDeckH * 0.34, -0.017);
        aeroPanelGrp.add(mw, mc);
      });

      const stbyTri = buildGaugeCluster(1, 2, 0.04, 0.044, 0.015, mats);
      stbyTri.position.set(-glareW * 0.16, -0.018, -0.014);
      aeroPanelGrp.add(stbyTri);
    }
  }
  cockpitInterior.add(aeroPanelGrp);

  if (!isFighter) {
    // Sculpted Ram's-Horn Control Yokes (or classic stick on Biplane) + Multi-Engine Center Throttle Pedestal
    if (isBiplane) {
      cockpitInterior.add(
        buildSculptedCyclicStick(
          new THREE.Vector3(0, seatFloorY + 0.01, frontSeatZ + 0.24),
          new THREE.Vector3(0, seatFloorY + 0.27, frontSeatZ + 0.18),
          mats,
        ),
      );
    } else {
      const yokeOffset = Math.min(0.21, stSeat.rx * 0.34);
      const yokeXList = seatCount === 2 ? [-yokeOffset, yokeOffset] : [0];
      yokeXList.forEach((yx) => {
        cockpitInterior.add(buildSculptedYokeAssembly(yx, panelY - 0.045, panelZ, mats));
      });
    }

    if (!cityMode) {
      const leverCount = isCargoProp || isConcorde ? 4 : isKingAir ? 4 : isCessna || isSeaplane || isBiplane ? 3 : 2;
      const pedH = Math.max(0.11, panelY - seatFloorY - 0.06);
      const thrPed = buildMultiLeverPedestal(
        isCargoProp || isConcorde || isLearJet || isKingAir ? 0.20 : 0.15,
        pedH,
        0.38,
        leverCount,
        mats,
        !(isCessna || isSeaplane || isBiplane),
        isLearJet || isKingAir || isCargoProp || isConcorde,
      );
      thrPed.position.set(0, seatFloorY, (frontSeatZ + panelZ) * 0.5 + 0.03);
      cockpitInterior.add(thrPed);
    }
  }

  if (!cityMode) {
    const aeroGlow = new THREE.PointLight(0x38bdf8, 0.85, 2.5, 1.7);
    aeroGlow.position.set(0, panelY + 0.16, panelZ - 0.24);
    cockpitInterior.add(aeroGlow);
  }
  tagPart(cockpitInterior, 'Cockpit com Aviônica Avançada e Controles', 0, 0.2, 0.2);
  group.add(cockpitInterior);

  // Set unobstructed Captain (+X) Interior Camera strictly inside canopy/windshield bay
  const eyeZ = frontSeatZ + 0.09;
  const eyeX = seatCount === 2 && !isFighter && !isBiplane ? Math.min(0.15, stSeat.rx * 0.24) : 0;
  const lookX = seatCount === 2 && !isFighter && !isBiplane ? Math.min(0.05, stPanel.rx * 0.09) : 0;
  let eyeY = seatFloorY + 0.42;
  if (!isFighter && !isBiplane) {
    const stTopTmp = evalFuselageAt(tTop, false);
    const stBotTmp = evalFuselageAt(tBot, false);
    const wsTopYTmp = fuseY + stTopTmp.centerY + stTopTmp.ryTop * 0.94;
    const wsBotYTmp = fuseY + stBotTmp.centerY + stBotTmp.ryTop * 0.56;
    const f = THREE.MathUtils.clamp((eyeZ - stTopTmp.z) / Math.max(0.2, stBotTmp.z - stTopTmp.z), 0, 1);
    const glassY = THREE.MathUtils.lerp(wsTopYTmp, wsBotYTmp, f);
    eyeY = Math.min(eyeY, glassY - 0.14);
  }
  setCockpitCameraFocus(
    group,
    new THREE.Vector3(eyeX, eyeY, eyeZ),
    new THREE.Vector3(lookX, panelY + 0.01, panelZ - 0.04),
  );

  if (isFighter) {
    // Open-bottom Sculpted Teardrop Bubble Canopy + Perimeter Sill Rails (never obstructs interior view!)
    const canopyPivot = new THREE.Group();
    const stBayA = evalFuselageAt(tBayStart, false);
    const stBayB = evalFuselageAt(tBayEnd, false);
    const cRearZ = stBayA.z;
    const cLen = Math.max(1.2, stBayB.z - stBayA.z);
    const baseSt = evalFuselageAt((tBayStart + tBayEnd) * 0.5, false);
    canopyPivot.position.set(0, fuseY + baseSt.ryTop * 0.42, cRearZ);

    const sillPts: THREE.Vector3[] = [];
    const sillSteps = 12;
    for (let i = 0; i <= sillSteps; i++) {
      const t = i / sillSteps;
      const tear = Math.pow(Math.sin(t * Math.PI), 0.62);
      sillPts.push(new THREE.Vector3(-baseSt.rx * 0.68 * tear, 0.015, t * cLen));
    }
    for (let i = sillSteps - 1; i >= 0; i--) {
      const t = i / sillSteps;
      const tear = Math.pow(Math.sin(t * Math.PI), 0.62);
      sillPts.push(new THREE.Vector3(baseSt.rx * 0.68 * tear, 0.015, t * cLen));
    }
    const sillGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(sillPts),
      cityMode ? 16 : 28,
      0.024,
      10,
      false,
    );
    sillGeo.computeVertexNormals();
    canopyPivot.add(new THREE.Mesh(sillGeo, mats.trim));

    // Open upper-arch lofted canopy shell (theta 0..PI only -> no bottom floor plane!)
    const cZSteps = cityMode ? 12 : 24;
    const cRSteps = cityMode ? 10 : 18;
    const cPos: number[] = [];
    const cIdx: number[] = [];
    const cRing = cRSteps + 1;
    for (let iz = 0; iz <= cZSteps; iz++) {
      const t = iz / cZSteps;
      const tear = Math.pow(Math.sin(t * Math.PI), 0.62);
      const rx = baseSt.rx * 0.68 * tear;
      const ry = fuseH * 0.46 * tear * (1 - 0.14 * (1 - t));
      const cz = t * cLen;
      for (let ir = 0; ir <= cRSteps; ir++) {
        const theta = (ir / cRSteps) * Math.PI;
        cPos.push(Math.cos(theta) * rx, 0.01 + Math.sin(theta) * ry, cz);
      }
    }
    for (let iz = 0; iz < cZSteps; iz++) {
      for (let ir = 0; ir < cRSteps; ir++) {
        const a = iz * cRing + ir;
        const b = a + 1;
        const c = (iz + 1) * cRing + ir;
        const d = c + 1;
        cIdx.push(a, b, d, a, d, c);
      }
    }
    const canopyRaw = new THREE.BufferGeometry();
    canopyRaw.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
    canopyRaw.setIndex(cIdx);
    const canopyGeo = mergeVertices(canopyRaw, 1e-4);
    canopyRaw.dispose();
    canopyGeo.computeVertexNormals();

    const canopy = new THREE.Mesh(canopyGeo, aeroGlass);
    canopy.userData.noShadow = true;
    canopy.renderOrder = 2;
    if (!cityMode) {
      canopy.userData.extraMaterials = [aeroGlass];
    }
    canopyPivot.add(canopy);

    const bowPts = [
      new THREE.Vector3(-baseSt.rx * 0.66, 0.02, cLen * 0.54),
      new THREE.Vector3(0, fuseH * 0.46, cLen * 0.56),
      new THREE.Vector3(baseSt.rx * 0.66, 0.02, cLen * 0.54),
    ];
    const bowGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bowPts), 16, 0.022, 12, false);
    bowGeo.computeVertexNormals();
    canopyPivot.add(new THREE.Mesh(bowGeo, mats.trim));

    tagPart(canopyPivot, 'Canopy Bolha Esculpido em Titânio', 0, 0.45, 0.2);
    group.add(canopyPivot);
    if (!cityMode) {
      registerOpenable(animated, canopyPivot, 'Canopy do Caça', { x: -0.66 });
    }
  } else if (isBiplane) {
    const coamingGeo = new THREE.TorusGeometry(stSeat.rx * 0.78, 0.052, cityMode ? 8 : 16, radSegs);
    coamingGeo.scale(1.0, 1.35, 1.0);
    coamingGeo.computeVertexNormals();
    const coaming = new THREE.Mesh(coamingGeo, mats.interior);
    coaming.rotation.x = Math.PI / 2;
    coaming.position.set(0, panelY + 0.06, (frontSeatZ + panelZ) * 0.5);

    const aeroScreen = new THREE.Mesh(
      createCurvedWindshieldGeo(stPanel.rx * 1.18, stPanel.rx * 0.86, 0.24, 0.09, 0.06, 0.03, cityMode ? 8 : 16, 8),
      aeroGlass,
    );
    aeroScreen.position.set(0, panelY + 0.16, panelZ + 0.04);
    aeroScreen.rotation.x = -0.46;
    aeroScreen.userData.noShadow = true;
    aeroScreen.renderOrder = 2;
    if (!cityMode) {
      aeroScreen.userData.extraMaterials = [aeroGlass];
    }
    tagPart(aeroScreen, 'Para-brisa Curvo Clássico Biplano', 0, 0.35, 0.2);
    group.add(coaming, aeroScreen);
  } else {
    // Curved Wrap-Around Panoramic Windshield + Curved TubeGeometry Mullions (100% flush with tTop/tBot bay!)
    const stBot = evalFuselageAt(tBot, false);
    const stTop = evalFuselageAt(tTop, false);
    const wsBotZ = stBot.z;
    const wsTopZ = stTop.z;
    const wsBotY = fuseY + stBot.centerY + stBot.ryTop * 0.56;
    const wsTopY = fuseY + stTop.centerY + stTop.ryTop * 0.94;
    const wsSpanZ = wsBotZ - wsTopZ;
    const wsSpanY = wsTopY - wsBotY;
    const wsWBot = stBot.rx * 1.62;
    const wsWTop = stTop.rx * 1.48;
    const bowBot = isConcorde ? 0.28 : 0.20;
    const bowTop = isConcorde ? 0.16 : 0.12;

    const wsGlass = new THREE.Mesh(
      createFlushWindshieldGeo(
        wsWBot,
        wsWTop,
        wsBotY,
        wsBotZ,
        wsTopY,
        wsTopZ,
        bowBot,
        bowTop,
        0.045,
        cityMode ? 12 : 28,
        cityMode ? 8 : 16,
      ),
      aeroGlass,
    );
    wsGlass.userData.noShadow = true;
    wsGlass.renderOrder = 2;
    if (!cityMode) {
      wsGlass.userData.extraMaterials = [aeroGlass];
    }
    tagPart(wsGlass, 'Para-brisa Panorâmico Curvo', 0, 0.35, 0.3);
    group.add(wsGlass);

    const wsHeader = new THREE.Mesh(
      createCurvedBowBarGeo(wsWTop * 1.04, 0.056, 0.11, bowTop, cityMode ? 12 : 24),
      mats.body,
    );
    wsHeader.position.set(0, wsTopY, wsTopZ);
    const wsCowl = new THREE.Mesh(
      createCurvedBowBarGeo(wsWBot * 1.02, 0.056, 0.11, bowBot, cityMode ? 12 : 24),
      mats.trim,
    );
    wsCowl.position.set(0, wsBotY, wsBotZ);
    group.add(wsHeader, wsCowl);

    const centerPts = [
      new THREE.Vector3(0, wsBotY - 0.01, wsBotZ + bowBot),
      new THREE.Vector3(0, (wsBotY + wsTopY) * 0.5, (wsBotZ + wsTopZ) * 0.5 + (bowBot + bowTop) * 0.5 + 0.04),
      new THREE.Vector3(0, wsTopY + 0.01, wsTopZ + bowTop),
    ];
    const centerMullion = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(centerPts), cityMode ? 8 : 16, 0.020, cityMode ? 10 : 18, false),
      mats.trim,
    );
    group.add(centerMullion);

    [-1, 1].forEach((side) => {
      const pPts = [
        new THREE.Vector3(side * (wsWBot * 0.50), wsBotY, wsBotZ),
        new THREE.Vector3(side * (wsWTop * 0.50), wsTopY, wsTopZ),
      ];
      const aPillar = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pPts), 8, 0.028, cityMode ? 10 : 18, false),
        mats.body,
      );
      group.add(aPillar);

      const sideWinGeo = createCurvedWindshieldGeo(
        wsSpanZ * 0.72,
        wsSpanZ * 0.56,
        wsSpanY * 0.76,
        0.03,
        0.025,
        0.02,
        10,
        6,
      );
      const sideCockpitWin = new THREE.Mesh(sideWinGeo, aeroGlass);
      sideCockpitWin.position.set(
        side * ((stBot.rx + stTop.rx) * 0.485),
        (wsBotY + wsTopY) * 0.5,
        (wsBotZ + wsTopZ) * 0.5 - 0.06,
      );
      sideCockpitWin.rotation.y = side * (Math.PI * 0.5 - 0.10);
      sideCockpitWin.userData.noShadow = true;
      sideCockpitWin.renderOrder = 2;
      group.add(sideCockpitWin);
    });
  }

  // Oval/Rounded Passenger Cabin Porthole Windows & Curved Beveled Airstair Door
  if (v.unitySpec.seats >= 4 && !isFighter) {
    const winCount = isConcorde ? 8 : Math.min(6, Math.max(2, Math.floor(v.unitySpec.seats / 2)));
    [-1, 1].forEach((side) => {
      for (let i = 0; i < winCount; i++) {
        const tWin = isConcorde
          ? THREE.MathUtils.lerp(0.64, 0.30, i / Math.max(1, winCount - 1))
          : THREE.MathUtils.lerp(0.60, 0.36, i / Math.max(1, winCount - 1));
        const stW = evalFuselageAt(tWin);
        const wPane = new THREE.Mesh(
          createRoundedBoxGeo(0.035, isConcorde ? 0.15 : 0.19, isConcorde ? 0.20 : 0.25, 0.055, 3, 12),
          aeroGlass,
        );
        wPane.position.set(side * (stW.rx * 0.96), fuseY + stW.centerY + stW.ryTop * 0.34, stW.z);
        wPane.userData.noShadow = true;
        wPane.renderOrder = 2;
        group.add(wPane);
      }
    });

    if (!cityMode) {
      const doorSt = evalFuselageAt(0.62);
      const doorPivot = new THREE.Group();
      doorPivot.position.set(-doorSt.rx * 0.97, fuseY - doorSt.ryBot * 0.35, doorSt.z);
      const stairDoor = new THREE.Mesh(
        createRoundedBoxGeo(0.055, fuseH * 0.54, 0.72, 0.025, 3, 12),
        mats.secondary,
      );
      stairDoor.position.set(0, fuseH * 0.26, 0);
      doorPivot.add(stairDoor);
      for (let st = 1; st <= 3; st++) {
        const step = new THREE.Mesh(
          createRoundedBoxGeo(0.16, 0.028, 0.54, 0.01, 2, 8),
          mats.alloy,
        );
        step.position.set(-0.08, st * (fuseH * 0.14), 0);
        doorPivot.add(step);
      }
      tagPart(doorPivot, 'Escada de Embarque / Porta Cabine', -0.45, 0, 0);
      group.add(doorPivot);
      registerOpenable(animated, doorPivot, 'Porta Escada Aeronave', { z: 1.48 });
    }
  }

  // Rear lowering cargo ramp on tactical cargo turboprop (VHC-91)
  if (!cityMode && isCargoProp) {
    const rampPivot = new THREE.Group();
    rampPivot.position.set(0, fuseY - fuseH * 0.12, -halfL * 0.56);
    const ramp = new THREE.Mesh(
      createRoundedBoxGeo(fuseW * 0.68, 0.09, length * 0.16, 0.025, 3, 10),
      mats.secondary,
    );
    ramp.position.set(0, 0, -length * 0.08);
    rampPivot.add(ramp);
    tagPart(rampPivot, 'Rampa Traseira de Carga', 0, -0.25, -0.5);
    group.add(rampPivot);
    registerOpenable(animated, rampPivot, 'Rampa de Carga', { x: -0.44 });
  }

  // 3. Sculpted Cambered Airfoil Wings + Wing Struts / Missiles / Drop Tanks
  const isHighWing = isCessna || isSeaplane || isCargoProp;
  const wingY = isConcorde
    ? fuseY - fuseH * 0.16
    : isFighter || isLearJet || isKingAir
      ? fuseY - fuseH * 0.08
      : isBiplane
        ? fuseY - fuseH * 0.24
        : fuseY + fuseH * 0.42;
  const wingZ = isConcorde ? -length * 0.08 : isFighter ? -0.35 : 0.25;

  const mainWing = buildSculptedWing(
    width * 0.94,
    isConcorde ? length * 0.54 : isFighter ? length * 0.36 : length * 0.18,
    isConcorde ? 0.55 : isFighter ? length * 0.10 : length * 0.10,
    isConcorde ? length * 0.28 : isFighter ? length * 0.24 : isKingAir || isLearJet ? length * 0.11 : 0.22,
    isCargoProp ? 0.15 : 0.10,
    isKingAir || isLearJet ? 0.32 : isBiplane ? 0.18 : 0.04,
    mats,
    {
      hasWinglet: isKingAir || isLearJet,
      hasAileronAccent: true,
      hasFlapFairings: isKingAir || isCargoProp || isLearJet,
      isDelta: isConcorde || isF22,
      cityMode,
    },
  );
  mainWing.position.set(0, wingY, wingZ);
  tagPart(
    mainWing,
    isConcorde ? 'Asas Ogivais Duplo Delta' : isFighter ? 'Asas em Delta Enflechadas' : 'Asas Aerodinâmicas com Flaps e Winglets',
    0,
    0.2,
    0,
  );
  group.add(mainWing);

  // Sculpted LatheGeometry Wingtip Missiles & Aerodynamic Underwing Drop Tanks
  if (g.attachments.includes('wingtip_missiles') || g.attachments.includes('drop_tanks')) {
    const tipZ = wingZ - (isFighter ? length * 0.24 : 0.22);
    [-1, 1].forEach((side) => {
      if (g.attachments.includes('wingtip_missiles')) {
        const rail = new THREE.Mesh(
          createRoundedBoxGeo(0.12, 0.065, 1.35, 0.02, 2, 8),
          mats.trim,
        );
        rail.position.set(side * (width * 0.47 + 0.03), wingY + 0.04, tipZ);
        const missile = new THREE.Mesh(
          createAeroWeaponOrTankGeo(0.056, 1.94, cityMode ? 14 : 28, false),
          mats.liveryStripe,
        );
        missile.position.set(side * (width * 0.47 + 0.10), wingY + 0.04, tipZ + 0.12);
        group.add(rail, missile);
      }
      if (g.attachments.includes('drop_tanks')) {
        const pylon = new THREE.Mesh(
          createRoundedBoxGeo(0.06, 0.22, 0.72, 0.018, 2, 8),
          mats.trim,
        );
        pylon.position.set(side * (width * 0.26), wingY - 0.12, wingZ - 0.12);
        const tank = new THREE.Mesh(
          createAeroWeaponOrTankGeo(0.165, 2.08, cityMode ? 16 : 32, true),
          mats.secondary,
        );
        tank.position.set(side * (width * 0.26), wingY - 0.28, wingZ - 0.08);
        group.add(pylon, tank);
      }
    });
  }

  // Biplane upper wing + N-struts + cabane struts OR Cessna high-wing V-struts
  if (isBiplane) {
    const upWingY = fuseY + fuseH * 0.92;
    const upperWing = buildSculptedWing(width * 0.92, length * 0.17, length * 0.14, 0.12, 0.09, 0.08, mats, {
      hasAileronAccent: true,
      cityMode,
    });
    upperWing.position.set(0, upWingY, wingZ + 0.22);
    tagPart(upperWing, 'Asa Superior Biplano com Cabane', 0, 0.55, 0);
    group.add(upperWing);
    [-1, 1].forEach((side) => {
      [0.32, 0.10].forEach((wx) => {
        group.add(
          makeStrutBetween(
            new THREE.Vector3(side * width * wx, wx > 0.2 ? wingY : fuseY + fuseH * 0.34, wingZ + 0.18),
            new THREE.Vector3(side * width * wx, upWingY, wingZ + 0.32),
            0.026,
            0.026,
            mats.trim,
            cityMode ? 10 : 18,
          ),
          makeStrutBetween(
            new THREE.Vector3(side * width * wx, wx > 0.2 ? wingY : fuseY + fuseH * 0.34, wingZ - 0.16),
            new THREE.Vector3(side * width * wx, upWingY, wingZ - 0.02),
            0.026,
            0.026,
            mats.trim,
            cityMode ? 10 : 18,
          ),
        );
      });
    });
  } else if (isHighWing && !isCargoProp) {
    [-1, 1].forEach((side) => {
      group.add(
        makeStrutBetween(
          new THREE.Vector3(side * (fuseW * 0.36), fuseY - fuseH * 0.18, 0.25),
          new THREE.Vector3(side * (width * 0.26), wingY - 0.02, 0.28),
          0.028,
          0.028,
          mats.trim,
          cityMode ? 10 : 18,
        ),
      );
    });
  }

  // 4. Sculpted Tail Empennage (T-Tail on King Air & LearJet, Canted Twin Fins on F-22)
  const tailZ = -halfL + length * 0.12;
  const isTTail = isKingAir || isLearJet;
  const vFinH = height * (isTTail ? 0.46 : 0.44);

  if (isF22) {
    [-1, 1].forEach((side) => {
      const fin = buildSculptedFin(vFinH, length * 0.18, length * 0.08, 0.42, 0.065, mats.body, mats.accent, cityMode);
      fin.position.set(side * (fuseW * 0.42), fuseY + fuseH * 0.22, tailZ + 0.12);
      fin.rotation.z = -side * 0.32;
      tagPart(fin, 'Deriva Dupla Inclinada Stealth', side * 0.3, 0.35, -0.55);
      group.add(fin);
    });
  } else {
    const vFin = buildSculptedFin(vFinH, length * 0.16, length * 0.085, 0.38, 0.08, mats.body, mats.accent, cityMode);
    vFin.position.set(0, fuseY + fuseH * 0.18, tailZ + 0.10);
    tagPart(vFin, 'Estabilizador Vertical e Leme', 0, 0.45, -0.55);
    group.add(vFin);
  }

  if (!isConcorde) {
    const hStab = buildSculptedWing(
      width * (isFighter ? 0.48 : 0.34),
      length * 0.11,
      length * 0.055,
      isFighter || isTTail ? 0.28 : 0.10,
      0.06,
      isTTail ? 0 : 0.04,
      mats,
      { hasNavLights: false, hasAileronAccent: true, cityMode },
    );
    hStab.position.set(
      0,
      isTTail ? fuseY + fuseH * 0.18 + vFinH - 0.06 : fuseY + (isFighter ? 0.02 : fuseH * 0.14),
      isTTail ? tailZ - 0.26 : tailZ,
    );
    tagPart(hStab, isTTail ? 'Empenagem Horizontal T-Tail' : 'Estabilizador Horizontal', 0, 0.25, -0.55);
    group.add(hStab);
  }

  // 5. High-Segment LatheGeometry Propulsion (Turboprops, Lear Turbofans, Fighter Petal Nozzles, Concorde Olympus)
  const makeSpinnerProp = (
    px: number,
    py: number,
    pz: number,
    propRadius: number,
    blades = 3,
  ) => {
    const pGrp = new THREE.Group();
    const shaftGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.28, radSegs);
    shaftGeo.rotateX(Math.PI / 2);
    shaftGeo.computeVertexNormals();
    const shaft = new THREE.Mesh(shaftGeo, mats.trim);
    shaft.position.z = -0.10;
    pGrp.add(shaft);

    const spinPts = [
      new THREE.Vector2(0.0, -0.02),
      new THREE.Vector2(0.15, 0.0),
      new THREE.Vector2(0.135, 0.12),
      new THREE.Vector2(0.085, 0.24),
      new THREE.Vector2(0.0, 0.34),
    ];
    const spinner = new THREE.Mesh(
      createSmoothLatheGeo(spinPts, radSegs, 1, 1, 1, Math.PI / 2),
      mats.chrome,
    );
    spinner.position.z = 0.02;
    pGrp.add(spinner);

    const bandGeo = new THREE.TorusGeometry(0.125, 0.016, 10, radSegs);
    bandGeo.computeVertexNormals();
    const spinnerBand = new THREE.Mesh(bandGeo, mats.accent);
    spinnerBand.position.set(0, 0, 0.12);
    pGrp.add(spinnerBand);

    const innerFan = buildTurbineFan(0.16, 8, mats, false, cityMode);
    innerFan.position.z = -0.05;
    pGrp.add(innerFan);

    for (let b = 0; b < blades; b++) {
      const arm = new THREE.Group();
      arm.rotation.z = (b / blades) * Math.PI * 2;
      const bladeGeo = createHeliAirfoilBladeGeo(0.095, propRadius * 0.92, 0.022, cityMode ? 1 : 3);
      bladeGeo.rotateX(-Math.PI / 2);
      const blade = new THREE.Mesh(bladeGeo, mats.trim);
      blade.position.y = 0.06;
      blade.rotation.y = 0.28;
      arm.add(blade);
      pGrp.add(arm);
    }
    pGrp.position.set(px, py, pz);
    pGrp.userData.spinSpeed = 16;
    tagPart(pGrp, 'Hélice Aeronáutica Giratória', 0, 0, 0.6);
    group.add(pGrp);
    animated.propellers.push(pGrp);
  };

  if (isLearJet) {
    // Smooth LatheGeometry aft-fuselage twin turbofan nacelles + contoured pylons + exhaust flames
    [-1, 1].forEach((side) => {
      const nacX = side * (fuseW * 0.78);
      const nacY = fuseY + fuseH * 0.26;
      const nacZ = -halfL * 0.44;
      group.add(
        makeStrutBetween(
          new THREE.Vector3(side * (fuseW * 0.36), nacY, nacZ),
          new THREE.Vector3(nacX, nacY, nacZ),
          0.075,
          0.075,
          mats.body,
          cityMode ? 10 : 20,
        ),
      );
      const nacGrp = new THREE.Group();
      nacGrp.position.set(nacX, nacY, nacZ);

      const nacPts = [
        new THREE.Vector2(0.18, -0.78),
        new THREE.Vector2(0.23, -0.58),
        new THREE.Vector2(0.27, -0.15),
        new THREE.Vector2(0.275, 0.32),
        new THREE.Vector2(0.25, 0.65),
        new THREE.Vector2(0.21, 0.78),
      ];
      const nac = new THREE.Mesh(
        createSmoothLatheGeo(nacPts, radSegs, 1, 1, 1, Math.PI / 2),
        mats.secondary,
      );
      const ringGeo = new THREE.TorusGeometry(0.22, 0.04, 12, radSegs);
      ringGeo.computeVertexNormals();
      const ring = new THREE.Mesh(ringGeo, mats.chrome);
      ring.position.z = 0.77;

      const intakeFan = buildTurbineFan(0.20, 10, mats, true, cityMode);
      intakeFan.position.z = 0.78;
      intakeFan.userData.spinSpeed = 22;
      animated.propellers.push(intakeFan);

      const nozPts = [
        new THREE.Vector2(0.16, -0.14),
        new THREE.Vector2(0.195, -0.02),
        new THREE.Vector2(0.21, 0.14),
      ];
      const rearNozzle = new THREE.Mesh(
        createSmoothLatheGeo(nozPts, radSegs, 1, 1, 1, Math.PI / 2),
        mats.trim,
      );
      rearNozzle.position.z = -0.78;

      const rearTurbine = buildTurbineFan(0.16, 10, mats, false, cityMode);
      rearTurbine.position.z = -0.88;
      rearTurbine.userData.spinSpeed = 24;
      animated.propellers.push(rearTurbine);

      const glowGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.14, radSegs);
      glowGeo.rotateX(Math.PI / 2);
      const glow = new THREE.Mesh(glowGeo, mats.sirenAmber);
      glow.position.z = -0.82;

      const flame = buildAfterburnerFlame(0.17, 1.45);
      flame.position.z = -0.90;
      animated.afterburners.push(flame);

      nacGrp.add(nac, ring, intakeFan, rearNozzle, rearTurbine, glow, flame);
      tagPart(nacGrp, 'Turbina Turbofan Traseira com Chama', side * 0.35, 0.15, -0.35);
      group.add(nacGrp);
    });
  } else if (isConcorde) {
    // Sculpted beveled twin underwing Olympus intake cowls + central splitter + 4 LatheGeometry petal exhaust nozzles!
    [-1, 1].forEach((side) => {
      const boxGrp = new THREE.Group();
      boxGrp.position.set(side * (width * 0.20), wingY - 0.19, wingZ - 0.45);

      const box = new THREE.Mesh(
        createRoundedBoxGeo(0.76, 0.35, 2.24, 0.065, cityMode ? 2 : 4, 14),
        mats.secondary,
      );
      const intakeLip = new THREE.Mesh(
        createRoundedBoxGeo(0.70, 0.28, 0.10, 0.035, 3, 12),
        mats.trim,
      );
      intakeLip.position.z = 1.12;
      const intakeVoid = new THREE.Mesh(
        createRoundedBoxGeo(0.62, 0.22, 0.06, 0.025, 2, 10),
        mats.grille,
      );
      intakeVoid.position.z = 1.14;
      const splitterVane = new THREE.Mesh(
        createRoundedBoxGeo(0.05, 0.24, 0.22, 0.015, 2, 8),
        mats.chrome,
      );
      splitterVane.position.z = 1.12;
      boxGrp.add(box, intakeLip, intakeVoid, splitterVane);

      const nozPts = [
        new THREE.Vector2(0.125, -0.24),
        new THREE.Vector2(0.155, -0.05),
        new THREE.Vector2(0.165, 0.20),
      ];
      const nozGeo = createSmoothLatheGeo(nozPts, radSegs, 1, 1, 1, Math.PI / 2);

      [-0.18, 0.18].forEach((nx) => {
        const frontFan = buildTurbineFan(0.115, 10, mats, true, cityMode);
        frontFan.position.set(nx, 0, 1.18);
        frontFan.userData.spinSpeed = 22;
        animated.propellers.push(frontFan);

        const noz = new THREE.Mesh(nozGeo, mats.trim);
        noz.position.set(nx, 0, -1.24);
        const glowGeo = new THREE.CylinderGeometry(0.10, 0.10, 0.34, radSegs);
        glowGeo.rotateX(Math.PI / 2);
        const glow = new THREE.Mesh(glowGeo, mats.sirenAmber);
        glow.position.set(nx, 0, -1.20);

        const rearFan = buildTurbineFan(0.11, 10, mats, false, cityMode);
        rearFan.position.set(nx, 0, -1.44);
        rearFan.userData.spinSpeed = 24;
        animated.propellers.push(rearFan);

        const flame = buildAfterburnerFlame(0.135, 1.65);
        flame.position.set(nx, 0, -1.44);
        animated.afterburners.push(flame);

        boxGrp.add(frontFan, noz, glow, rearFan, flame);
      });

      tagPart(boxGrp, 'Turbinas Olympus com Pós-Combustão', side * 0.35, -0.15, -0.35);
      group.add(boxGrp);
    });
  } else if (isFighter) {
    const nozzleCount = isF22 || isAcroJet ? 2 : 1;
    const fNozPts = [
      new THREE.Vector2(0.22, -0.32),
      new THREE.Vector2(0.29, -0.08),
      new THREE.Vector2(0.34, 0.28),
    ];
    const fNozGeo = createSmoothLatheGeo(fNozPts, radSegs, 1, 1, 1, Math.PI / 2);

    for (let i = 0; i < nozzleCount; i++) {
      const nx = nozzleCount === 2 ? (i === 0 ? -fuseW * 0.26 : fuseW * 0.26) : 0;
      const nozzleGrp = new THREE.Group();
      const shroud = new THREE.Mesh(
        isF22
          ? createRoundedBoxGeo(0.42, 0.24, 0.62, 0.055, 3, 12)
          : fNozGeo,
        mats.trim,
      );
      nozzleGrp.add(shroud);

      const glowGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.46, radSegs);
      glowGeo.rotateX(Math.PI / 2);
      const glow = new THREE.Mesh(glowGeo, mats.sirenAmber);
      glow.position.z = 0.04;
      nozzleGrp.add(glow);

      const rearTurbine = buildTurbineFan(isF22 ? 0.145 : 0.20, 10, mats, false, cityMode);
      rearTurbine.position.z = -0.28;
      rearTurbine.userData.spinSpeed = 24;
      nozzleGrp.add(rearTurbine);
      animated.propellers.push(rearTurbine);

      const flame = buildAfterburnerFlame(isF22 ? 0.18 : 0.24, isF22 || isF16 ? 2.2 : 1.75);
      flame.position.z = -0.32;
      nozzleGrp.add(flame);
      animated.afterburners.push(flame);

      nozzleGrp.position.set(nx, fuseY, -halfL + 0.22);
      tagPart(nozzleGrp, 'Turbina Jato Pós-Combustor', nx * 0.3, 0, -0.65);
      group.add(nozzleGrp);
    }
    if (!isF16) {
      [-1, 1].forEach((side) => {
        const intake = new THREE.Mesh(
          createRoundedBoxGeo(0.30, 0.26, 0.96, 0.055, 3, 12),
          mats.grille,
        );
        intake.position.set(side * (fuseW * 0.46), fuseY - 0.02, length * 0.08);
        const intakeFan = buildTurbineFan(0.115, 10, mats, true, cityMode);
        intakeFan.position.set(side * (fuseW * 0.46), fuseY - 0.02, length * 0.08 + 0.49);
        intakeFan.userData.spinSpeed = 22;
        animated.propellers.push(intakeFan);
        group.add(intake, intakeFan);
      });
    } else {
      const chinFan = buildTurbineFan(0.105, 10, mats, true, cityMode);
      chinFan.position.set(0, fuseY - fuseH * 0.44, length * 0.27);
      chinFan.userData.spinSpeed = 22;
      animated.propellers.push(chinFan);
      group.add(chinFan);
    }
  } else if (isTwinProp) {
    // Smooth LatheGeometry turboprop nacelles + chin scoop + high-segment chrome exhaust stubs + 4-blade props
    const nacPts = [
      new THREE.Vector2(0.0, -0.82),
      new THREE.Vector2(0.14, -0.52),
      new THREE.Vector2(0.24, -0.10),
      new THREE.Vector2(0.25, 0.42),
      new THREE.Vector2(0.21, 0.72),
      new THREE.Vector2(0.15, 0.80),
    ];
    const nacGeo = createSmoothLatheGeo(nacPts, radSegs, 0.92, 1.02, 1, Math.PI / 2);

    [-1, 1].forEach((side) => {
      const nacX = side * (width * 0.22);
      const nacY = wingY - 0.05;
      const nacZ = wingZ + 0.35;
      const nac = new THREE.Mesh(nacGeo, mats.secondary);
      nac.position.set(nacX, nacY, nacZ);

      const chin = new THREE.Mesh(
        createRoundedBoxGeo(0.26, 0.14, 0.54, 0.05, 3, 12),
        mats.grille,
      );
      chin.position.set(nacX, nacY - 0.22, nacZ + 0.44);
      const chinFan = buildTurbineFan(0.065, 8, mats, true, cityMode);
      chinFan.position.set(nacX, nacY - 0.22, nacZ + 0.72);
      chinFan.userData.spinSpeed = 22;
      animated.propellers.push(chinFan);

      const exGeo = new THREE.CylinderGeometry(0.05, 0.062, 0.24, radSegs);
      exGeo.computeVertexNormals();
      const exhaust = new THREE.Mesh(exGeo, mats.chrome);
      exhaust.rotation.z = side * 0.45;
      exhaust.position.set(nacX + side * 0.24, nacY - 0.04, nacZ + 0.30);
      tagPart(nac, 'Nacele Turboélice Aerodinâmica', side * 0.35, 0, 0.2);
      group.add(nac, chin, chinFan, exhaust);
      makeSpinnerProp(nacX, nacY + 0.03, nacZ + 0.86, isCargoProp ? 1.05 : 0.84, 4);
    });
  } else {
    makeSpinnerProp(0, fuseY, halfL - 0.02, 0.92, isBiplane ? 2 : 3);
    [-1, 1].forEach((side) => {
      const pipeGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.42, radSegs);
      pipeGeo.rotateX(Math.PI / 2);
      pipeGeo.computeVertexNormals();
      const pipe = new THREE.Mesh(pipeGeo, mats.chrome);
      pipe.position.set(side * (fuseW * 0.34), fuseY - fuseH * 0.38, length * 0.24);
      group.add(pipe);
    });
  }

  // 6. Landing Gear / Hydrodynamic Boat-Hull Amphibious Floats & Teardrop Wheel Pants
  if (isSeaplane) {
    // Sculpted hydrodynamic boat-hull floats (tapered bow + step + beveled chine + rudder)
    const floatLen = length * 0.58;
    const floatGeo = createLoftedFuselageGeo(cityMode ? 14 : 26, cityMode ? 16 : 28, (t) => {
      const z = THREE.MathUtils.lerp(-floatLen * 0.5, floatLen * 0.5, t);
      const bow = t > 0.65 ? Math.pow(Math.cos(((t - 0.65) / 0.35) * Math.PI * 0.5), 0.7) : 1;
      const stern = t < 0.20 ? 0.30 + 0.70 * Math.sin((t / 0.20) * Math.PI * 0.5) : 1;
      const stepY = t < 0.46 ? 0.035 : 0;
      return {
        z,
        centerY: stepY + (t > 0.72 ? Math.pow((t - 0.72) / 0.28, 1.4) * 0.08 : 0),
        rx: 0.24 * bow * stern,
        ryTop: 0.19 * bow * stern,
        ryBot: 0.20 * bow * stern,
        chineSharp: 0.55,
      };
    });

    [-1, 1].forEach((side) => {
      const pontoon = new THREE.Mesh(floatGeo, mats.secondary);
      pontoon.position.set(side * 1.15, 0.22, 0.30);
      const rudder = new THREE.Mesh(
        createRoundedBoxGeo(0.032, 0.22, 0.18, 0.012, 2, 8),
        mats.accent,
      );
      rudder.position.set(side * 1.15, 0.16, 0.30 - floatLen * 0.50);
      tagPart(pontoon, 'Flutuador Anfíbio Hidrodinâmico', side * 0.4, -0.3, 0);
      group.add(pontoon, rudder);

      [0.65, -0.45].forEach((sz) => {
        group.add(
          makeStrutBetween(
            new THREE.Vector3(side * 1.15, 0.38, sz),
            new THREE.Vector3(side * (fuseW * 0.30), fuseY - fuseH * 0.30, sz - 0.08),
            0.035,
            0.035,
            mats.trim,
            cityMode ? 10 : 18,
          ),
        );
      });
      group.add(
        makeStrutBetween(
          new THREE.Vector3(-1.15, 0.38, 0.25),
          new THREE.Vector3(1.15, 0.38, 0.25),
          0.024,
          0.024,
          mats.trim,
          cityMode ? 10 : 18,
        ),
      );
    });
  } else {
    const wr = Math.max(0.20, g.wheelRadius || 0.26);
    const makeTeardropPant = (radius: number) => {
      const pPts = [
        new THREE.Vector2(0.0, -radius * 1.35),
        new THREE.Vector2(radius * 0.56, -radius * 0.65),
        new THREE.Vector2(radius * 0.72, 0.0),
        new THREE.Vector2(radius * 0.66, radius * 0.70),
        new THREE.Vector2(0.0, radius * 1.15),
      ];
      return createSmoothLatheGeo(pPts, cityMode ? 16 : 28, 0.52, 0.85, 1, Math.PI / 2);
    };

    const addGearPant = (gx: number, gy: number, gz: number, radius: number) => {
      if (!isCessna && !isBiplane) return;
      const pant = new THREE.Mesh(makeTeardropPant(radius), mats.body);
      pant.position.set(gx, gy + radius * 0.16, gz);
      group.add(pant);
    };

    if (isBiplane) {
      [-1, 1].forEach((side) => {
        const mg = createCraftedWheel(wr, wr * 0.56, wheelStyle, mats, side > 0, false, cityMode);
        mg.position.set(side * (fuseW * 0.85), wr, length * 0.18);
        group.add(mg);
        animated.wheels.push(mg);
        addGearPant(side * (fuseW * 0.85), wr, length * 0.18, wr);
        group.add(
          makeStrutBetween(
            new THREE.Vector3(side * (fuseW * 0.85), wr, length * 0.18),
            new THREE.Vector3(side * (fuseW * 0.30), fuseY - fuseH * 0.30, length * 0.14),
            0.032,
            0.036,
            mats.chrome,
            cityMode ? 10 : 18,
          ),
        );
      });
      const tw = createCraftedWheel(wr * 0.48, wr * 0.34, wheelStyle, mats, true, false, cityMode);
      tw.position.set(0, wr * 0.48, -halfL + 0.45);
      group.add(
        tw,
        makeStrutBetween(
          new THREE.Vector3(0, wr * 0.48, -halfL + 0.45),
          new THREE.Vector3(0, fuseY - fuseH * 0.12, -halfL + 0.58),
          0.022,
          0.024,
          mats.trim,
          cityMode ? 10 : 16,
        ),
      );
      animated.wheels.push(tw);
    } else {
      const noseZ = length * (isConcorde ? 0.24 : 0.30);
      const noseSteerPivot = new THREE.Group();
      noseSteerPivot.position.set(0, 0, noseZ);
      const noseGear = createCraftedWheel(wr * 0.80, wr * 0.52, wheelStyle, mats, true, false, cityMode);
      noseGear.position.set(0, wr * 0.80, 0);
      noseSteerPivot.add(noseGear);
      animated.wheels.push(noseGear);
      animated.steeringPivots.push(noseSteerPivot);
      if (isCessna || isBiplane) {
        const pant = new THREE.Mesh(makeTeardropPant(wr * 0.80), mats.body);
        pant.position.set(0, wr * 0.80 * 1.16, 0);
        noseSteerPivot.add(pant);
      }
      noseSteerPivot.add(
        makeStrutBetween(
          new THREE.Vector3(0, wr * 0.80, 0),
          new THREE.Vector3(0, fuseY - fuseH * 0.28, -0.08),
          0.036,
          0.042,
          mats.chrome,
          cityMode ? 10 : 18,
        ),
      );
      group.add(noseSteerPivot);

      if (isCargoProp) {
        [-1, 1].forEach((side) => {
          const sponson = new THREE.Mesh(
            createRoundedBoxGeo(0.55, 0.65, 2.25, 0.14, 4, 14),
            mats.secondary,
          );
          sponson.position.set(side * (fuseW * 0.56), fuseY - fuseH * 0.25, -0.35);
          group.add(sponson);
        });
      }

      const mainZ = isConcorde ? -0.85 : -0.35;
      [-1, 1].forEach((side) => {
        const mx = side * (isCargoProp ? fuseW * 0.62 : fuseW * 0.92);
        const mainGear = createCraftedWheel(wr, wr * 0.62, wheelStyle, mats, side > 0, isCargoProp || isConcorde, cityMode);
        mainGear.position.set(mx, wr, mainZ);
        tagPart(mainGear, 'Trem de Pouso Principal', side * 0.35, -0.25, 0);
        group.add(mainGear);
        animated.wheels.push(mainGear);
        addGearPant(mx, wr, mainZ, wr);
        group.add(
          makeStrutBetween(
            new THREE.Vector3(mx, wr, mainZ),
            new THREE.Vector3(side * (fuseW * 0.34), fuseY - fuseH * 0.28, mainZ),
            0.04,
            0.046,
            mats.chrome,
            cityMode ? 10 : 18,
          ),
        );
      });
    }
  }

  // Nose landing lights + beams & port/starboard directional blinkers on all airplanes & jets
  [-1, 1].forEach((side) => {
    const landLamp = new THREE.Mesh(
      createRoundedBoxGeo(0.11, 0.07, 0.08, 0.025, 3, 10),
      mats.headlight,
    );
    landLamp.position.set(side * (fuseW * 0.20), fuseY - fuseH * 0.20, halfL * 0.56);
    const beam = createHeadlightBeamMesh(5.5, 1.05, 0.14);
    beam.position.set(side * (fuseW * 0.20), fuseY - fuseH * 0.20, halfL * 0.60);
    const wingBlink = new THREE.Mesh(
      createRoundedBoxGeo(0.09, 0.055, 0.16, 0.02, 3, 10),
      side < 0 ? mats.signalLeft : mats.signalRight,
    );
    wingBlink.position.set(side * (fuseW * 0.44), fuseY + 0.02, wingZ + 0.18);
    group.add(landLamp, beam, wingBlink);
    animated.headlightBeams.push(beam);
  });

  enableShadows(group);
  return group;
}

