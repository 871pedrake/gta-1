import * as THREE from 'three';
import { PaintFinish, TrimFinish } from '../types/vehicle';

export const isSoftwareGl: boolean = (() => {
  if (typeof document === 'undefined') return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

let cachedCarbonTex: THREE.CanvasTexture | null = null;
let cachedTreadTex: THREE.CanvasTexture | null = null;
let cachedFloorTex: THREE.CanvasTexture | null = null;
let cachedShadowTex: THREE.CanvasTexture | null = null;
let cachedCarPlateTex: THREE.CanvasTexture | null = null;
let cachedMotoPlateTex: THREE.CanvasTexture | null = null;
let cachedGrilleColorTex: THREE.CanvasTexture | null = null;
let cachedGrilleBumpTex: THREE.CanvasTexture | null = null;
let cachedDashClusterTex: THREE.CanvasTexture | null = null;
let cachedDashInfoTex: THREE.CanvasTexture | null = null;
let cachedDashMarineTex: THREE.CanvasTexture | null = null;
let cachedDashAvionicsTex: THREE.CanvasTexture | null = null;

export function getCarbonTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedCarbonTex) return cachedCarbonTex;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#18181b';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const even = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = even ? '#27272a' : '#111114';
      ctx.fillRect(x, y, 7, 4);
      ctx.fillStyle = even ? '#1c1c20' : '#2f2f35';
      ctx.fillRect(x, y + 4, 7, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  cachedCarbonTex = tex;
  return tex;
}

export function getTireTreadTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedTreadTex) return cachedTreadTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1b1b1e';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 4;
  for (let y = -16; y < 144; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(64, y + 10);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  cachedTreadTex = tex;
  return tex;
}

export function getStudioFloorTexture(maxAniso = 8): THREE.CanvasTexture {
  if (cachedFloorTex) return cachedFloorTex;
  const size = 1024;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const baseGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.56);
  baseGrad.addColorStop(0, '#1e212a');
  baseGrad.addColorStop(0.48, '#13151c');
  baseGrad.addColorStop(1, '#0c0d12');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Fine calibration metric grid
  ctx.strokeStyle = 'rgba(255,255,255,0.032)';
  ctx.lineWidth = 1;
  const step = size / 24;
  for (let i = 0; i <= 24; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Concentric turntable rings
  const radii = [140, 240, 340, 440];
  radii.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = idx === 2 ? 'rgba(245, 158, 11, 0.22)' : 'rgba(255,255,255,0.075)';
    ctx.lineWidth = idx === 2 ? 2 : 1.25;
    ctx.stroke();
  });

  // Degree ticks around outer ring
  for (let deg = 0; deg < 360; deg += 15) {
    const rad = (deg * Math.PI) / 180;
    const r0 = deg % 45 === 0 ? 426 : 434;
    const r1 = 446;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * r0, cy + Math.sin(rad) * r0);
    ctx.lineTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
    ctx.strokeStyle = deg % 90 === 0 ? 'rgba(245,158,11,0.40)' : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = deg % 90 === 0 ? 2 : 1;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  cachedFloorTex = tex;
  return tex;
}

export function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedShadowTex) return cachedShadowTex;
  const size = 512;
  const cx = size / 2;
  const cy = size / 2;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const drawSoftEllipse = (
    x: number,
    y: number,
    rx: number,
    ry: number,
    stops: Array<[number, string]>,
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [offset, color] of stops) {
      g.addColorStop(offset, color);
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Layer 1: Wide feathered ambient occlusion penumbra (zero visible rectangle boundary)
  drawSoftEllipse(cx, cy, size * 0.44, size * 0.46, [
    [0.0, 'rgba(5, 7, 14, 0.22)'],
    [0.45, 'rgba(5, 7, 14, 0.12)'],
    [0.78, 'rgba(5, 7, 14, 0.03)'],
    [1.0, 'rgba(5, 7, 14, 0)'],
  ]);

  // Layer 2: Soft elongated chassis shadow footprint
  drawSoftEllipse(cx, cy, size * 0.26, size * 0.35, [
    [0.0, 'rgba(4, 6, 12, 0.44)'],
    [0.52, 'rgba(4, 6, 12, 0.28)'],
    [0.82, 'rgba(4, 6, 12, 0.07)'],
    [1.0, 'rgba(4, 6, 12, 0)'],
  ]);

  // Layer 3: Subtle four-corner tire contact ambient pockets
  const wheelOffsets: Array<[number, number]> = [
    [-0.18, -0.22],
    [0.18, -0.22],
    [-0.18, 0.22],
    [0.18, 0.22],
  ];
  for (const [ox, oy] of wheelOffsets) {
    drawSoftEllipse(cx + ox * size, cy + oy * size, size * 0.095, size * 0.135, [
      [0.0, 'rgba(2, 4, 9, 0.34)'],
      [0.55, 'rgba(2, 4, 9, 0.14)'],
      [1.0, 'rgba(2, 4, 9, 0)'],
    ]);
  }

  const tex = new THREE.CanvasTexture(c);
  cachedShadowTex = tex;
  return tex;
}

export function getLicensePlateTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedCarPlateTex) return cachedCarPlateTex;
  const w = 256;
  const h = 72;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // White brushed aluminum base
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal metallic sheen
  const grad = ctx.createLinearGradient(0, 18, 0, h);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.55, '#f1f5f9');
  grad.addColorStop(1, '#e2e8f0');
  ctx.fillStyle = grad;
  ctx.fillRect(2, 20, w - 4, h - 22);

  // Mercosul top blue bar
  ctx.fillStyle = '#003399';
  ctx.fillRect(0, 0, w, 20);

  // Outer perimeter & Mercosul badge accent
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, w - 3, h - 3);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BRASIL', w * 0.5, 10.5);

  // Tiny left emblem ring + right flag badge
  ctx.strokeStyle = '#93c5fd';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(18, 10, 5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#16a34a';
  ctx.fillRect(w - 26, 4, 18, 12);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(w - 17, 5);
  ctx.lineTo(w - 10, 10);
  ctx.lineTo(w - 17, 15);
  ctx.lineTo(w - 24, 10);
  ctx.closePath();
  ctx.fill();

  // Bold Mercosul characters
  ctx.fillStyle = '#09090b';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GC5E026', w * 0.5, 47);

  // Mounting screw dots
  ctx.fillStyle = '#64748b';
  [12, w - 12].forEach((sx) => {
    ctx.beginPath();
    ctx.arc(sx, 28, 2.2, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  cachedCarPlateTex = tex;
  return tex;
}

export function getMotoPlateTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedMotoPlateTex) return cachedMotoPlateTex;
  const w = 192;
  const h = 136;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 28, 0, h);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#e2e8f0');
  ctx.fillStyle = grad;
  ctx.fillRect(3, 28, w - 6, h - 31);

  ctx.fillStyle = '#003399';
  ctx.fillRect(0, 0, w, 28);

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BRASIL', w * 0.5, 14.5);

  ctx.fillStyle = '#16a34a';
  ctx.fillRect(w - 28, 6, 20, 14);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(w - 18, 7.5);
  ctx.lineTo(w - 10, 13);
  ctx.lineTo(w - 18, 18.5);
  ctx.lineTo(w - 26, 13);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#09090b';
  ctx.font = 'bold 42px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GC5', w * 0.5, 58);
  ctx.fillText('0E26', w * 0.5, 104);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  cachedMotoPlateTex = tex;
  return tex;
}

function getGrilleMeshTextures(maxAniso = 4): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  if (cachedGrilleColorTex && cachedGrilleBumpTex) {
    return { map: cachedGrilleColorTex, bumpMap: cachedGrilleBumpTex };
  }

  const w = 128;
  const h = 128;

  const drawHexPattern = (ctx: CanvasRenderingContext2D, isBump: boolean) => {
    ctx.fillStyle = isBump ? '#181818' : '#050507';
    ctx.fillRect(0, 0, w, h);

    const r = 10;
    const dx = r * 1.73205;
    const dy = r * 1.5;

    ctx.strokeStyle = isBump ? '#e5e5e5' : '#26262c';
    ctx.lineWidth = isBump ? 3.2 : 2.6;

    for (let row = -1; row < Math.ceil(h / dy) + 2; row++) {
      for (let col = -1; col < Math.ceil(w / dx) + 2; col++) {
        const cx = col * dx + (row % 2 !== 0 ? dx * 0.5 : 0);
        const cy = row * dy;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (Math.PI / 3) * k + Math.PI / 6;
          const px = cx + (r * 0.92) * Math.cos(ang);
          const py = cy + (r * 0.92) * Math.sin(ang);
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
  };

  const cColor = document.createElement('canvas');
  cColor.width = w;
  cColor.height = h;
  drawHexPattern(cColor.getContext('2d')!, false);
  const map = new THREE.CanvasTexture(cColor);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 4);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;

  const cBump = document.createElement('canvas');
  cBump.width = w;
  cBump.height = h;
  drawHexPattern(cBump.getContext('2d')!, true);
  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(9, 4);
  bumpMap.anisotropy = maxAniso;

  cachedGrilleColorTex = map;
  cachedGrilleBumpTex = bumpMap;
  return { map, bumpMap };
}

function getDashClusterTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedDashClusterTex) return cachedDashClusterTex;
  const w = 512;
  const h = 224;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#050a14');
  bg.addColorStop(1, '#0b1424');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Outer soft glowing border
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  const drawGauge = (
    cx: number,
    cy: number,
    r: number,
    needleRatio: number,
    redStart: number,
    mainText: string,
    subText: string,
    ringColor: string,
  ) => {
    const startA = Math.PI * 0.78;
    const spanA = Math.PI * 1.44;

    // Dial face
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#070e1c';
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.38)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Base arc & redline zone
    ctx.beginPath();
    ctx.arc(cx, cy, r - 11, startA, startA + spanA * redStart);
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r - 11, startA + spanA * redStart, startA + spanA);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Major ticks
    for (let i = 0; i <= 10; i++) {
      const a = startA + (i / 10) * spanA;
      const r0 = i % 2 === 0 ? r - 23 : r - 18;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8));
      ctx.strokeStyle = i / 10 >= redStart ? '#f87171' : '#e2e8f0';
      ctx.lineWidth = i % 2 === 0 ? 3 : 1.5;
      ctx.stroke();
    }

    // Center text
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(mainText, cx, cy + 20);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(subText, cx, cy + 40);

    // Glowing needle
    const na = startA + needleRatio * spanA;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(na) * (r - 16), cy + Math.sin(na) * (r - 16));
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fill();
  };

  drawGauge(112, 114, 84, 0.36, 0.78, '084', 'KM/H', '#38bdf8');
  drawGauge(400, 114, 84, 0.54, 0.75, '4.8', 'x1000 RPM', '#22d3ee');

  // Center telemetry pill + gear indicator + fuel/temp bars
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(208, 28, 96, 168);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(208, 28, 96, 168);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SPORT+', 256, 48);

  ctx.fillStyle = '#22c55e';
  ctx.font = 'bold 42px monospace';
  ctx.fillText('D4', 256, 94);

  // Fuel & temp segmented bars
  const drawBar = (y: number, label: string, ratio: number, color: string) => {
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, 218, y);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(218, y + 6, 76, 8);
    ctx.fillStyle = color;
    ctx.fillRect(218, y + 6, Math.round(76 * ratio), 8);
  };
  drawBar(128, 'COMB', 0.76, '#38bdf8');
  drawBar(158, 'TEMP', 0.52, '#f59e0b');

  // Top telltale icons
  [
    ['#22c55e', 226],
    ['#38bdf8', 246],
    ['#f59e0b', 266],
    ['#22c55e', 286],
  ].forEach(([col, ix]) => {
    ctx.beginPath();
    ctx.arc(ix as number, 184, 4, 0, Math.PI * 2);
    ctx.fillStyle = col as string;
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  cachedDashClusterTex = tex;
  return tex;
}

function getDashInfoTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedDashInfoTex) return cachedDashInfoTex;
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#09111e';
  ctx.fillRect(0, 0, w, h);

  // Left navigation vector map box
  ctx.fillStyle = '#0f1c2e';
  ctx.fillRect(14, 14, 290, 194);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 290, 194);

  // Street grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 3;
  for (let gx = 40; gx < 300; gx += 48) {
    ctx.beginPath();
    ctx.moveTo(gx, 14);
    ctx.lineTo(gx - 22, 208);
    ctx.stroke();
  }
  for (let gy = 40; gy < 200; gy += 42) {
    ctx.beginPath();
    ctx.moveTo(14, gy);
    ctx.lineTo(304, gy + 12);
    ctx.stroke();
  }

  // Highlighted GPS navigation path
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(148, 194);
  ctx.lineTo(148, 122);
  ctx.lineTo(222, 84);
  ctx.lineTo(268, 34);
  ctx.stroke();

  // Navigation position arrow
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(148, 152);
  ctx.lineTo(136, 174);
  ctx.lineTo(148, 168);
  ctx.lineTo(160, 174);
  ctx.closePath();
  ctx.fill();

  // Right media & climate widgets
  ctx.fillStyle = '#132238';
  ctx.fillRect(318, 14, 180, 92);
  ctx.fillRect(318, 116, 180, 92);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('NAV · CENTRO', 332, 38);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('1.4 KM · 4 MIN', 332, 68);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px sans-serif';
  ctx.fillText('AV. BEIRA-MAR', 332, 90);

  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('ÁUDIO & CLIMA', 332, 140);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('21.5°C  AUTO', 332, 174);

  // Bottom dock bar
  ctx.fillStyle = '#060c17';
  ctx.fillRect(14, 216, 484, 28);
  ['#38bdf8', '#22c55e', '#f59e0b', '#a855f7', '#ef4444'].forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(42 + i * 94, 223, 38, 14);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  cachedDashInfoTex = tex;
  return tex;
}

function getDashMarineTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedDashMarineTex) return cachedDashMarineTex;
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#041424';
  ctx.fillRect(0, 0, w, h);

  // Chartplotter radar & bathymetry area
  ctx.fillStyle = '#07223a';
  ctx.fillRect(16, 16, 300, 224);
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, 300, 224);

  const rx = 166;
  const ry = 128;
  [36, 68, 98].forEach((r) => {
    ctx.beginPath();
    ctx.arc(rx, ry, r, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  // Radar sweep sector
  ctx.beginPath();
  ctx.moveTo(rx, ry);
  ctx.arc(rx, ry, 98, -1.35, -0.55);
  ctx.closePath();
  ctx.fillStyle = 'rgba(34, 211, 238, 0.28)';
  ctx.fill();

  // Coastline contour & GPS track
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(28, 220);
  ctx.quadraticCurveTo(95, 165, 130, 180);
  ctx.quadraticCurveTo(210, 200, 305, 150);
  ctx.stroke();

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(166, 128);
  ctx.lineTo(228, 52);
  ctx.stroke();

  // Right marine readouts (SOG, Depth, Twin RPM)
  ctx.fillStyle = '#0a2942';
  ctx.fillRect(328, 16, 168, 224);
  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('CHARTPLOTTER', 342, 38);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px monospace';
  ctx.fillText('28.4 KT', 342, 74);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('PROF: 14.2m', 342, 104);
  ctx.fillText('HDG: 042°', 342, 128);

  // Twin engine bar graphs
  [0.74, 0.72].forEach((ratio, idx) => {
    const by = 154 + idx * 36;
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(`ENG ${idx + 1}`, 342, by);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(342, by + 6, 136, 12);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(342, by + 6, Math.round(136 * ratio), 12);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  cachedDashMarineTex = tex;
  return tex;
}

function getDashAvionicsTexture(maxAniso = 4): THREE.CanvasTexture {
  if (cachedDashAvionicsTex) return cachedDashAvionicsTex;
  const w = 768;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#030812';
  ctx.fillRect(0, 0, w, h);

  // Subtle glass-cockpit bezel dividers
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  // === ZONE 1 (LEFT): PFD - Primary Flight Display ===
  const px = 14;
  const py = 14;
  const pw = 252;
  const ph = 228;
  ctx.save();
  ctx.beginPath();
  ctx.rect(px, py, pw, ph);
  ctx.clip();

  const hx = px + pw * 0.5;
  const hy = py + ph * 0.54;
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(px, py, pw, hy - py);
  ctx.fillStyle = '#713f12';
  ctx.fillRect(px, hy, pw, py + ph - hy);

  // FMA Autopilot Top Bar
  ctx.fillStyle = '#09111e';
  ctx.fillRect(px, py, pw, 22);
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('AP1', px + 10, py + 15);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('HDG 090', px + 64, py + 15);
  ctx.fillStyle = '#e879f9';
  ctx.fillText('ALT 12400', px + 148, py + 15);

  // Horizon & pitch ladder
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px, hy);
  ctx.lineTo(px + pw, hy);
  ctx.stroke();
  [-56, -38, -20, 20, 38, 56].forEach((dy, idx) => {
    const halfTick = idx % 2 === 0 ? 30 : 16;
    ctx.beginPath();
    ctx.moveTo(hx - halfTick, hy + dy);
    ctx.lineTo(hx + halfTick, hy + dy);
    ctx.stroke();
  });

  // Bank angle arc
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(hx, hy, 78, -Math.PI * 0.78, -Math.PI * 0.22);
  ctx.stroke();

  // Yellow Flight Director & Pitch Chevron
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(hx - 38, hy);
  ctx.lineTo(hx - 12, hy);
  ctx.lineTo(hx, hy + 11);
  ctx.lineTo(hx + 12, hy);
  ctx.lineTo(hx + 38, hy);
  ctx.stroke();

  // Airspeed & Altitude side tapes
  ctx.fillStyle = 'rgba(8, 15, 28, 0.88)';
  ctx.fillRect(px, py + 24, 48, ph - 24);
  ctx.fillRect(px + pw - 56, py + 24, 56, ph - 24);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  for (let ty = py + 36; ty < py + ph - 12; ty += 16) {
    ctx.beginPath();
    ctx.moveTo(px + 38, ty);
    ctx.lineTo(px + 48, ty);
    ctx.moveTo(px + pw - 56, ty);
    ctx.lineTo(px + pw - 46, ty);
    ctx.stroke();
  }
  ctx.fillStyle = '#020617';
  ctx.fillRect(px + 2, hy - 14, 46, 26);
  ctx.fillRect(px + pw - 56, hy - 14, 54, 26);
  ctx.strokeStyle = '#4ade80';
  ctx.strokeRect(px + 2, hy - 14, 46, 26);
  ctx.strokeRect(px + pw - 56, hy - 14, 54, 26);
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('245', px + 8, hy + 4);
  ctx.fillText('12400', px + pw - 52, hy + 4);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 10px monospace';
  ctx.fillText('IAS KT', px + 4, py + ph - 8);
  ctx.fillText('ALT FT', px + pw - 50, py + ph - 8);
  ctx.restore();

  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(px, py, pw, ph);

  // === ZONE 2 (CENTER): EICAS / Engine Gauges / Caution Matrix ===
  const cx = 278;
  const cy = 14;
  const cw = 212;
  const ch = 228;
  ctx.fillStyle = '#07101d';
  ctx.fillRect(cx, cy, cw, ch);
  ctx.strokeStyle = '#475569';
  ctx.strokeRect(cx, cy, cw, ch);

  // Caution / Warning Matrix Bar
  const pills = [
    { label: 'MSTR', bg: '#7f1d1d', fg: '#fca5a5' },
    { label: 'TRQ', bg: '#78350f', fg: '#fde047' },
    { label: 'HYD', bg: '#14532d', fg: '#86efac' },
    { label: 'GEAR', bg: '#14532d', fg: '#86efac' },
  ];
  pills.forEach((p, i) => {
    const bx = cx + 8 + i * 50;
    ctx.fillStyle = p.bg;
    ctx.fillRect(bx, cy + 8, 46, 20);
    ctx.fillStyle = p.fg;
    ctx.font = 'bold 10px monospace';
    ctx.fillText(p.label, bx + 7, cy + 22);
  });

  // Twin circular N1 / RPM & EGT dial arcs
  [0, 1].forEach((row) => {
    [0, 1].forEach((col) => {
      const gx = cx + 56 + col * 98;
      const gy = cy + 78 + row * 68;
      const r = 24;
      ctx.beginPath();
      ctx.arc(gx, gy, r, Math.PI * 0.75, Math.PI * 2.25);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(gx, gy, r, Math.PI * 0.75, Math.PI * (row === 0 ? 1.92 : 1.72));
      ctx.strokeStyle = row === 0 ? '#22c55e' : '#f59e0b';
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(row === 0 ? '94%' : '680°', gx - 14, gy + 4);
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 9px monospace';
      ctx.fillText(row === 0 ? `N1 #${col + 1}` : `EGT #${col + 1}`, gx - 16, gy + 22);
    });
  });

  // Bottom Status Strip (Fuel, Radio, Flaps)
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(cx + 8, cy + ch - 38, cw - 16, 30);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('COM1 118.40   XPDR 1200', cx + 14, cy + ch - 19);

  // === ZONE 3 (RIGHT): MFD - Tactical Compass / Navigation / Radar ===
  const rx = 502;
  const ry = 14;
  const rw = 252;
  const rh = 228;
  const mx = rx + rw * 0.5;
  const my = ry + rh * 0.54;
  ctx.fillStyle = '#050f1c';
  ctx.fillRect(rx, ry, rw, rh);
  ctx.strokeStyle = '#475569';
  ctx.strokeRect(rx, ry, rw, rh);

  // Weather radar sweep cells
  ctx.fillStyle = 'rgba(34, 197, 94, 0.20)';
  ctx.beginPath();
  ctx.arc(mx + 42, my - 34, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
  ctx.beginPath();
  ctx.arc(mx + 46, my - 38, 11, 0, Math.PI * 2);
  ctx.fill();

  // Concentric range rings
  [78, 52, 26].forEach((rad, i) => {
    ctx.beginPath();
    ctx.arc(mx, my, rad, 0, Math.PI * 2);
    ctx.strokeStyle = i === 0 ? '#38bdf8' : 'rgba(56, 189, 248, 0.38)';
    ctx.lineWidth = i === 0 ? 2 : 1.2;
    ctx.stroke();
  });

  // Magenta flight plan track + waypoints
  ctx.strokeStyle = '#e879f9';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(mx, my + 62);
  ctx.lineTo(mx, my - 12);
  ctx.lineTo(mx + 32, my - 66);
  ctx.stroke();

  // Ownship triangle
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(mx, my - 9);
  ctx.lineTo(mx - 7, my + 8);
  ctx.lineTo(mx + 7, my + 8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('HDG 090°', rx + 10, ry + 20);
  ctx.fillStyle = '#e879f9';
  ctx.fillText('NAV · RWY27', rx + rw - 90, ry + 20);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('GS 258KT   RNG 40NM', rx + 10, ry + rh - 10);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  cachedDashAvionicsTex = tex;
  return tex;
}

export interface VehicleMaterialSet {
  body: THREE.MeshStandardMaterial;
  secondary: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
  interior: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  windowTrim: THREE.MeshStandardMaterial;
  panelGap: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  alloy: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  mirrorGlass: THREE.MeshStandardMaterial;
  exhaustBore: THREE.MeshStandardMaterial;
  amberSignal: THREE.MeshStandardMaterial;
  signalLeft: THREE.MeshStandardMaterial;
  signalRight: THREE.MeshStandardMaterial;
  liveryStripe: THREE.MeshStandardMaterial;
  brakeDisc: THREE.MeshStandardMaterial;
  caliper: THREE.MeshStandardMaterial;
  headlight: THREE.MeshStandardMaterial;
  drlLed: THREE.MeshStandardMaterial;
  headlightLens: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  taillight: THREE.MeshStandardMaterial;
  taillightLens: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  licensePlate: THREE.MeshStandardMaterial;
  motoPlate: THREE.MeshStandardMaterial;
  sirenRed: THREE.MeshStandardMaterial;
  sirenBlue: THREE.MeshStandardMaterial;
  sirenAmber: THREE.MeshStandardMaterial;
  dashCluster: THREE.MeshStandardMaterial;
  dashInfo: THREE.MeshStandardMaterial;
  dashMarine: THREE.MeshStandardMaterial;
  dashAvionics: THREE.MeshStandardMaterial;
  grille: THREE.MeshStandardMaterial;
  grilleMesh: THREE.MeshStandardMaterial;
  safetyYellow: THREE.MeshStandardMaterial;
  transitBlue: THREE.MeshStandardMaterial;
  dispose: () => void;
}

interface CitySharedVehicleMaterials {
  interiorDark: THREE.MeshStandardMaterial;
  chrome: THREE.MeshStandardMaterial;
  alloy: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  glass: THREE.MeshStandardMaterial;
  headlightLens: THREE.MeshStandardMaterial;
  taillightLens: THREE.MeshStandardMaterial;
  licensePlate: THREE.MeshStandardMaterial;
  motoPlate: THREE.MeshStandardMaterial;
  mirrorGlass: THREE.MeshStandardMaterial;
  exhaustBore: THREE.MeshStandardMaterial;
  amberSignal: THREE.MeshStandardMaterial;
  brakeDisc: THREE.MeshStandardMaterial;
  headlight: THREE.MeshStandardMaterial;
  drlLed: THREE.MeshStandardMaterial;
  taillight: THREE.MeshStandardMaterial;
  sirenRed: THREE.MeshStandardMaterial;
  sirenBlue: THREE.MeshStandardMaterial;
  sirenAmber: THREE.MeshStandardMaterial;
  dashCluster: THREE.MeshStandardMaterial;
  dashInfo: THREE.MeshStandardMaterial;
  dashMarine: THREE.MeshStandardMaterial;
  dashAvionics: THREE.MeshStandardMaterial;
  grille: THREE.MeshStandardMaterial;
  grilleMesh: THREE.MeshStandardMaterial;
  windowTrim: THREE.MeshStandardMaterial;
  panelGap: THREE.MeshStandardMaterial;
  safetyYellow: THREE.MeshStandardMaterial;
  transitBlue: THREE.MeshStandardMaterial;
}

let cachedCityVehicleMats: CitySharedVehicleMaterials | null = null;

function getCitySharedVehicleMaterials(maxAniso: number): CitySharedVehicleMaterials {
  if (cachedCityVehicleMats) return cachedCityVehicleMats;
  const grilleTex = getGrilleMeshTextures(maxAniso);
  cachedCityVehicleMats = {
    interiorDark: new THREE.MeshStandardMaterial({ color: 0x26262b, metalness: 0.05, roughness: 0.85 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xf4f4f5, metalness: 0.92, roughness: 0.14 }),
    alloy: new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.88, roughness: 0.22 }),
    rubber: new THREE.MeshStandardMaterial({
      color: 0x1b1b1f,
      map: getTireTreadTexture(maxAniso),
      metalness: 0.04,
      roughness: 0.88,
    }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x3b6e8c,
      metalness: 0.08,
      roughness: 0.08,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
    headlightLens: new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      metalness: 0.14,
      roughness: 0.06,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    taillightLens: new THREE.MeshStandardMaterial({
      color: 0xfca5a5,
      metalness: 0.12,
      roughness: 0.08,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    licensePlate: new THREE.MeshStandardMaterial({
      map: getLicensePlateTexture(maxAniso),
      metalness: 0.16,
      roughness: 0.38,
    }),
    motoPlate: new THREE.MeshStandardMaterial({
      map: getMotoPlateTexture(maxAniso),
      metalness: 0.16,
      roughness: 0.38,
    }),
    mirrorGlass: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.98, roughness: 0.05 }),
    exhaustBore: new THREE.MeshStandardMaterial({ color: 0x09090b, metalness: 0.1, roughness: 0.95 }),
    amberSignal: new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.75,
      roughness: 0.2,
    }),
    brakeDisc: new THREE.MeshStandardMaterial({ color: 0xa1a1aa, metalness: 0.85, roughness: 0.34 }),
    headlight: new THREE.MeshStandardMaterial({
      color: 0xfefce8,
      emissive: 0xfef3c7,
      emissiveIntensity: 1.3,
      roughness: 0.14,
      metalness: 0.1,
    }),
    drlLed: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 1.85,
      roughness: 0.1,
      metalness: 0.05,
    }),
    taillight: new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 1.15,
      roughness: 0.18,
      metalness: 0.1,
    }),
    sirenRed: new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    }),
    sirenBlue: new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    }),
    sirenAmber: new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      roughness: 0.22,
    }),
    dashCluster: new THREE.MeshStandardMaterial({
      map: getDashClusterTexture(maxAniso),
      emissive: 0xffffff,
      emissiveMap: getDashClusterTexture(maxAniso),
      emissiveIntensity: 0.55,
      roughness: 0.24,
      metalness: 0.1,
    }),
    dashInfo: new THREE.MeshStandardMaterial({
      map: getDashInfoTexture(maxAniso),
      emissive: 0xffffff,
      emissiveMap: getDashInfoTexture(maxAniso),
      emissiveIntensity: 0.55,
      roughness: 0.24,
      metalness: 0.1,
    }),
    dashMarine: new THREE.MeshStandardMaterial({
      map: getDashMarineTexture(maxAniso),
      emissive: 0xffffff,
      emissiveMap: getDashMarineTexture(maxAniso),
      emissiveIntensity: 0.55,
      roughness: 0.24,
      metalness: 0.1,
    }),
    dashAvionics: new THREE.MeshStandardMaterial({
      map: getDashAvionicsTexture(maxAniso),
      emissive: 0xffffff,
      emissiveMap: getDashAvionicsTexture(maxAniso),
      emissiveIntensity: 0.55,
      roughness: 0.24,
      metalness: 0.1,
    }),
    grille: new THREE.MeshStandardMaterial({ color: 0x121216, metalness: 0.5, roughness: 0.55 }),
    grilleMesh: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: grilleTex.map,
      bumpMap: grilleTex.bumpMap,
      bumpScale: 0.008,
      metalness: 0.35,
      roughness: 0.58,
    }),
    windowTrim: new THREE.MeshStandardMaterial({ color: 0x141418, metalness: 0.22, roughness: 0.44 }),
    panelGap: new THREE.MeshStandardMaterial({
      color: 0x070709,
      metalness: 0.04,
      roughness: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    safetyYellow: new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.18, roughness: 0.32 }),
    transitBlue: new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.06, roughness: 0.76 }),
  };
  return cachedCityVehicleMats;
}

export function createVehicleMaterials(
  primaryColor: string,
  secondaryColor: string,
  accentColor: string,
  interiorColor: string,
  finish: PaintFinish,
  trimStyle: TrimFinish,
  maxAniso = 4,
  options?: { cityMode?: boolean; stripeColor?: string; enableSirens?: boolean },
): VehicleMaterialSet {
  const isMatte = finish === 'matte';
  const isMetallic = finish === 'metallic' || finish === 'pearl';

  if (options?.cityMode) {
    const shared = getCitySharedVehicleMaterials(maxAniso);
    const body = new THREE.MeshStandardMaterial({
      color: new THREE.Color(primaryColor),
      metalness: isMatte ? 0.22 : isMetallic ? 0.65 : 0.38,
      roughness: isMatte ? 0.39 : finish === 'pearl' ? 0.25 : isMetallic ? 0.27 : 0.30,
      envMapIntensity: 1.25,
    });
    const secondary = new THREE.MeshStandardMaterial({
      color: new THREE.Color(secondaryColor),
      metalness: 0.35,
      roughness: 0.42,
    });
    const accent = new THREE.MeshStandardMaterial({
      color: new THREE.Color(accentColor),
      metalness: 0.4,
      roughness: 0.32,
    });
    const trim = new THREE.MeshStandardMaterial({
      color:
        trimStyle === 'chrome'
          ? 0xe4e4e7
          : trimStyle === 'carbon'
            ? 0x27272a
            : trimStyle === 'painted'
              ? new THREE.Color(primaryColor)
              : 0x18181b,
      metalness: trimStyle === 'chrome' ? 0.9 : trimStyle === 'carbon' ? 0.25 : 0.12,
      roughness: trimStyle === 'chrome' ? 0.14 : trimStyle === 'carbon' ? 0.36 : 0.72,
    });

    const liveryStripe = new THREE.MeshStandardMaterial({
      color: new THREE.Color(options?.stripeColor ?? accentColor),
      metalness: 0.25,
      roughness: 0.22,
    });

    // Lightweight per-vehicle untextured emitter materials so blinkers, headlights,
    // and sirens animate independently per vehicle without breaking mesh merging
    const signalLeft = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.1,
      roughness: 0.2,
    });
    const signalRight = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.1,
      roughness: 0.2,
    });
    const headlight = new THREE.MeshStandardMaterial({
      color: 0xfefce8,
      emissive: 0xfef3c7,
      emissiveIntensity: 1.65,
      roughness: 0.14,
      metalness: 0.1,
    });

    const owned = [body, secondary, accent, trim, liveryStripe, signalLeft, signalRight, headlight];
    let sirenRed = shared.sirenRed;
    let sirenBlue = shared.sirenBlue;
    let sirenAmber = shared.sirenAmber;
    if (options?.enableSirens) {
      sirenRed = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      });
      sirenBlue = new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        emissive: 0x3b82f6,
        emissiveIntensity: 1.8,
        roughness: 0.2,
      });
      sirenAmber = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.6,
        roughness: 0.22,
      });
      owned.push(sirenRed, sirenBlue, sirenAmber);
    }

    return {
      body,
      secondary,
      accent,
      interior: shared.interiorDark,
      trim,
      windowTrim: shared.windowTrim,
      panelGap: shared.panelGap,
      chrome: shared.chrome,
      alloy: shared.alloy,
      rubber: shared.rubber,
      glass: shared.glass,
      mirrorGlass: shared.mirrorGlass,
      exhaustBore: shared.exhaustBore,
      amberSignal: shared.amberSignal,
      signalLeft,
      signalRight,
      liveryStripe,
      brakeDisc: shared.brakeDisc,
      caliper: accent,
      headlight,
      drlLed: headlight,
      headlightLens: shared.headlightLens,
      taillight: shared.taillight,
      taillightLens: shared.taillightLens,
      licensePlate: shared.licensePlate,
      motoPlate: shared.motoPlate,
      sirenRed,
      sirenBlue,
      sirenAmber,
      dashCluster: shared.dashCluster,
      dashInfo: shared.dashInfo,
      dashMarine: shared.dashMarine,
      dashAvionics: shared.dashAvionics,
      grille: shared.grille,
      grilleMesh: shared.grilleMesh,
      safetyYellow: shared.safetyYellow,
      transitBlue: shared.transitBlue,
      dispose: () => {
        owned.forEach((m) => m.dispose());
      },
    };
  }

  const body = new THREE.MeshStandardMaterial({
    color: new THREE.Color(primaryColor),
    metalness: isMatte ? 0.22 : isMetallic ? 0.65 : 0.38,
    roughness: isMatte ? 0.39 : finish === 'pearl' ? 0.25 : isMetallic ? 0.27 : 0.30,
    envMapIntensity: 0.95,
  });

  const secondary = new THREE.MeshStandardMaterial({
    color: new THREE.Color(secondaryColor),
    metalness: 0.35,
    roughness: 0.42,
  });

  const accent = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentColor),
    metalness: 0.4,
    roughness: 0.3,
  });

  const interior = new THREE.MeshStandardMaterial({
    color: new THREE.Color(interiorColor),
    metalness: 0.05,
    roughness: 0.85,
  });

  const trim = new THREE.MeshStandardMaterial({
    color:
      trimStyle === 'chrome'
        ? 0xe4e4e7
        : trimStyle === 'carbon'
          ? 0x27272a
          : trimStyle === 'painted'
            ? new THREE.Color(primaryColor)
            : 0x18181b,
    map: trimStyle === 'carbon' ? getCarbonTexture(maxAniso) : null,
    metalness: trimStyle === 'chrome' ? 0.94 : trimStyle === 'carbon' ? 0.25 : 0.1,
    roughness: trimStyle === 'chrome' ? 0.12 : trimStyle === 'carbon' ? 0.34 : 0.72,
  });

  const chrome = new THREE.MeshStandardMaterial({
    color: 0xf4f4f5,
    metalness: 0.96,
    roughness: 0.1,
  });

  const alloy = new THREE.MeshPhysicalMaterial({
    color: 0xd4d4d8,
    metalness: 0.92,
    roughness: 0.2,
    anisotropy: 0.65,
    clearcoat: 0.4,
  });

  const rubber = new THREE.MeshStandardMaterial({
    color: 0x1b1b1f,
    map: getTireTreadTexture(maxAniso),
    metalness: 0.04,
    roughness: 0.88,
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x5c829c,
    metalness: 0.05,
    roughness: 0.05,
    transmission: 0,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    ior: 1.45,
    reflectivity: 0.35,
    clearcoat: 0.35,
    clearcoatRoughness: 0.06,
    envMapIntensity: 0.45,
    side: THREE.DoubleSide,
  });

  const mirrorGlass = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.98,
    roughness: 0.04,
  });

  const exhaustBore = new THREE.MeshStandardMaterial({
    color: 0x09090b,
    metalness: 0.12,
    roughness: 0.95,
  });

  const amberSignal = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.85,
    roughness: 0.18,
    metalness: 0.1,
  });

  const signalLeft = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.85,
    roughness: 0.18,
    metalness: 0.1,
  });

  const signalRight = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.85,
    roughness: 0.18,
    metalness: 0.1,
  });

  const liveryStripe = new THREE.MeshStandardMaterial({
    color: new THREE.Color(options?.stripeColor ?? accentColor),
    metalness: 0.25,
    roughness: 0.2,
  });

  const brakeDisc = new THREE.MeshStandardMaterial({
    color: 0xa1a1aa,
    metalness: 0.88,
    roughness: 0.32,
  });

  const caliper = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentColor),
    metalness: 0.35,
    roughness: 0.3,
  });

  const headlight = new THREE.MeshStandardMaterial({
    color: 0xfefce8,
    emissive: 0xfef3c7,
    emissiveIntensity: 2.2,
    roughness: 0.10,
    metalness: 0.08,
  });

  const drlLed = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.5,
    roughness: 0.06,
    metalness: 0.04,
  });

  const headlightLens = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.0,
    roughness: 0.04,
    transmission: isSoftwareGl ? 0 : 0.92,
    thickness: 0.055,
    ior: 1.5,
    reflectivity: 0.88,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.45,
    transparent: true,
    opacity: isSoftwareGl ? 0.28 : 1.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const licensePlate = new THREE.MeshStandardMaterial({
    map: getLicensePlateTexture(maxAniso),
    metalness: 0.18,
    roughness: 0.34,
  });

  const motoPlate = new THREE.MeshStandardMaterial({
    map: getMotoPlateTexture(maxAniso),
    metalness: 0.18,
    roughness: 0.34,
  });

  const taillight = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xff1e2d,
    emissiveIntensity: 1.9,
    roughness: 0.12,
    metalness: 0.08,
  });

  const taillightLens = new THREE.MeshPhysicalMaterial({
    color: 0xfef2f2,
    attenuationColor: new THREE.Color(0xdc2626),
    attenuationDistance: 0.14,
    metalness: 0.0,
    roughness: 0.05,
    transmission: isSoftwareGl ? 0 : 0.88,
    thickness: 0.05,
    ior: 1.5,
    reflectivity: 0.85,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.4,
    transparent: true,
    opacity: isSoftwareGl ? 0.34 : 1.0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const sirenRed = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  const sirenBlue = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x3b82f6,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  const sirenAmber = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.3,
    roughness: 0.22,
  });

  const dashClusterTex = getDashClusterTexture(maxAniso);
  const dashCluster = new THREE.MeshStandardMaterial({
    map: dashClusterTex,
    emissive: 0xffffff,
    emissiveMap: dashClusterTex,
    emissiveIntensity: 0.72,
    roughness: 0.18,
    metalness: 0.12,
  });

  const dashInfoTex = getDashInfoTexture(maxAniso);
  const dashInfo = new THREE.MeshStandardMaterial({
    map: dashInfoTex,
    emissive: 0xffffff,
    emissiveMap: dashInfoTex,
    emissiveIntensity: 0.70,
    roughness: 0.18,
    metalness: 0.12,
  });

  const dashMarineTex = getDashMarineTexture(maxAniso);
  const dashMarine = new THREE.MeshStandardMaterial({
    map: dashMarineTex,
    emissive: 0xffffff,
    emissiveMap: dashMarineTex,
    emissiveIntensity: 0.74,
    roughness: 0.18,
    metalness: 0.12,
  });

  const dashAvionicsTex = getDashAvionicsTexture(maxAniso);
  const dashAvionics = new THREE.MeshStandardMaterial({
    map: dashAvionicsTex,
    emissive: 0xffffff,
    emissiveMap: dashAvionicsTex,
    emissiveIntensity: 0.75,
    roughness: 0.18,
    metalness: 0.12,
  });

  const grille = new THREE.MeshStandardMaterial({
    color: 0x121216,
    metalness: 0.5,
    roughness: 0.55,
  });

  const studioGrilleTex = getGrilleMeshTextures(maxAniso);
  const grilleMesh = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: studioGrilleTex.map,
    bumpMap: studioGrilleTex.bumpMap,
    bumpScale: 0.010,
    metalness: 0.36,
    roughness: 0.56,
  });

  const windowTrim = new THREE.MeshStandardMaterial({
    color: 0x141418,
    metalness: 0.24,
    roughness: 0.40,
  });

  const panelGap = new THREE.MeshStandardMaterial({
    color: 0x070709,
    metalness: 0.04,
    roughness: 0.94,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const safetyYellow = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.18,
    roughness: 0.32,
  });

  const transitBlue = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    metalness: 0.06,
    roughness: 0.76,
  });

  const all = [
    body,
    secondary,
    accent,
    interior,
    trim,
    windowTrim,
    panelGap,
    chrome,
    alloy,
    rubber,
    glass,
    mirrorGlass,
    exhaustBore,
    amberSignal,
    signalLeft,
    signalRight,
    liveryStripe,
    brakeDisc,
    caliper,
    headlight,
    drlLed,
    headlightLens,
    taillight,
    taillightLens,
    licensePlate,
    motoPlate,
    sirenRed,
    sirenBlue,
    sirenAmber,
    dashCluster,
    dashInfo,
    dashMarine,
    dashAvionics,
    grille,
    grilleMesh,
    safetyYellow,
    transitBlue,
  ];

  return {
    body,
    secondary,
    accent,
    interior,
    trim,
    windowTrim,
    panelGap,
    chrome,
    alloy,
    rubber,
    glass,
    mirrorGlass,
    exhaustBore,
    amberSignal,
    signalLeft,
    signalRight,
    liveryStripe,
    brakeDisc,
    caliper,
    headlight,
    drlLed,
    headlightLens,
    taillight,
    taillightLens,
    licensePlate,
    motoPlate,
    sirenRed,
    sirenBlue,
    sirenAmber,
    dashCluster,
    dashInfo,
    dashMarine,
    dashAvionics,
    grille,
    grilleMesh,
    safetyYellow,
    transitBlue,
    dispose: () => {
      all.forEach((m) => m.dispose());
    },
  };
}
