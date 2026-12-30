import type * as THREE from 'three';
import type { ButterflyVariant } from '@core/garden-wildlife-paths';
import type { ThreeNamespace } from './room-types';

function fract(v: number): number {
  return v - Math.floor(v);
}

function hash2D(x: number, y: number): number {
  return fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453123);
}

export function noise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy);
  const b = hash2D(ix + 1, iy);
  const c = hash2D(ix, iy + 1);
  const d = hash2D(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

export function fbm2D(x: number, y: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i += 1) {
    val += amp * noise2D(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

function buildNormalFromHeight(
  three: ThreeNamespace,
  heights: Float32Array,
  size: number,
  strength: number,
  repeat: number,
  maxAniso: number
): THREE.DataTexture {
  const data = new Uint8Array(size * size * 4);
  const at = (ix: number, iy: number): number => {
    const x = ((ix % size) + size) % size;
    const y = ((iy % size) + size) % size;
    return heights[y * size + x] ?? 0.5;
  };
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const inv = 1 / Math.hypot(-dx, -dy, 1);
      const nx = -dx * inv;
      const ny = -dy * inv;
      const nz = inv;
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new three.DataTexture(data, size, size, three.RGBAFormat);
  tex.wrapS = three.RepeatWrapping;
  tex.wrapT = three.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = Math.min(4, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

export interface GulshanTextureBundle {
  readonly soilAlbedo: THREE.CanvasTexture;
  readonly soilRoughness: THREE.CanvasTexture;
  readonly soilNormal: THREE.DataTexture;
  readonly stoneAlbedo: THREE.CanvasTexture;
  readonly stoneRoughness: THREE.CanvasTexture;
  readonly stoneNormal: THREE.DataTexture;
  readonly petalAlbedo: THREE.CanvasTexture;
  readonly petalNormal: THREE.DataTexture;
  readonly cliffAlbedo: THREE.CanvasTexture;
  readonly cliffRoughness: THREE.CanvasTexture;
  readonly cliffNormal: THREE.DataTexture;
  readonly barkAlbedo: THREE.CanvasTexture;
  readonly barkNormal: THREE.DataTexture;
  readonly mistSpriteTex: THREE.CanvasTexture;
  readonly canopyCardTex: THREE.CanvasTexture;
  readonly greenLeafCardTex: THREE.CanvasTexture;
  readonly butterflyWings: Readonly<Record<ButterflyVariant, THREE.CanvasTexture>>;
  readonly butterflyUniqueWings: readonly THREE.CanvasTexture[];
  dispose(): void;
}

const UNIQUE_BUTTERFLY_PALETTES: readonly {
  readonly inner: string;
  readonly mid: string;
  readonly rim: string;
  readonly vein: string;
  readonly spot: string;
  readonly style: 'spots' | 'bars' | 'arcs' | 'lace';
}[] = [
  { inner: '#ff5500', mid: '#ff7315', rim: '#1a100c', vein: '#24140c', spot: '#fff5dc', style: 'spots' }, // 01 Monarch Orange
  { inner: '#0a6be0', mid: '#1ca7ff', rim: '#0d1a2c', vein: '#072244', spot: '#dff7ff', style: 'arcs' },  // 02 Electric Blue Morpho
  { inner: '#f7b200', mid: '#ffde24', rim: '#281f0e', vein: '#3f2b0d', spot: '#fffbe0', style: 'bars' },  // 03 Saffron Yellow
  { inner: '#df1d78', mid: '#ff4fa3', rim: '#320f24', vein: '#4d1434', spot: '#ffeef7', style: 'lace' },  // 04 Rose Pink
  { inner: '#09a87c', mid: '#1ee0a8', rim: '#0c2420', vein: '#0c362e', spot: '#e2fff6', style: 'arcs' },  // 05 Emerald Turquoise
  { inner: '#7226f0', mid: '#a855ff', rim: '#1d1033', vein: '#2e1654', spot: '#f2e4ff', style: 'spots' }, // 06 Amethyst Violet
  { inner: '#cf0e30', mid: '#ff2e4c', rim: '#280a10', vein: '#400b17', spot: '#fff0f2', style: 'bars' },  // 07 Crimson Red
  { inner: '#e07a00', mid: '#ff9e2c', rim: '#281709', vein: '#42250b', spot: '#fff3d6', style: 'lace' },  // 08 Amber Gold
  { inner: '#12b6e6', mid: '#38e8ff', rim: '#0b222c', vein: '#0f3645', spot: '#e8fcff', style: 'arcs' },  // 09 Sky Cyan
  { inner: '#d94892', mid: '#f472b6', rim: '#301022', vein: '#4a1834', spot: '#fff0f8', style: 'spots' }, // 10 Blush Magenta
  { inner: '#6db514', mid: '#a3e635', rim: '#1b290a', vein: '#2c420e', spot: '#f4ffe0', style: 'bars' },  // 11 Lime Jade
  { inner: '#dc9308', mid: '#fbbf24', rim: '#291c09', vein: '#442e0c', spot: '#fff9df', style: 'lace' },  // 12 Honey Ochre
  { inner: '#e34b65', mid: '#fb7185', rim: '#2c1018', vein: '#4a1826', spot: '#fff0f2', style: 'arcs' },  // 13 Coral Peach
  { inner: '#5664dc', mid: '#818cf8', rim: '#141736', vein: '#202657', spot: '#eef0ff', style: 'spots' }, // 14 Indigo Pearl
  { inner: '#e8d09e', mid: '#fff3d1', rim: '#3b2b18', vein: '#634826', spot: '#fffcf2', style: 'lace' },  // 15 Ivory Cream-Gold
  { inner: '#e62e6b', mid: '#ff5f8d', rim: '#2e0e1e', vein: '#4a1530', spot: '#fff0f5', style: 'spots' }, // 16 Rose Berry
  { inner: '#00b884', mid: '#00e5a3', rim: '#0a2920', vein: '#0c3d2f', spot: '#e6fff7', style: 'arcs' },  // 17 Mint Teal
  { inner: '#e6be00', mid: '#ffe156', rim: '#2e2508', vein: '#4a3b0d', spot: '#fffbe6', style: 'bars' },  // 18 Buttercup Gold
  { inner: '#8f47e6', mid: '#c084fc', rim: '#211038', vein: '#341957', spot: '#f5edff', style: 'lace' },  // 19 Lilac Orchid
  { inner: '#e04a14', mid: '#ff6b35', rim: '#2b1208', vein: '#451d0e', spot: '#fff2eb', style: 'spots' }, // 20 Tangerine Flame
  { inner: '#19a3b8', mid: '#56cfe1', rim: '#0a252b', vein: '#0f3942', spot: '#e8fcff', style: 'arcs' },  // 21 Lagoon Aqua
  { inner: '#cc0c66', mid: '#f72585', rim: '#2b091a', vein: '#450f29', spot: '#ffebf4', style: 'bars' },  // 22 Vivid Fuchsia
  { inner: '#3ad4ac', mid: '#80ffdb', rim: '#0c2b24', vein: '#134237', spot: '#effffb', style: 'lace' },  // 23 Seafoam Pearl
  { inner: '#e6a817', mid: '#ffd166', rim: '#2e2008', vein: '#4a330d', spot: '#fff9e6', style: 'spots' }, // 24 Warm Marigold
];

function paintUniqueButterflyWingTex(
  three: ThreeNamespace,
  index: number,
  aniso: number
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const p = UNIQUE_BUTTERFLY_PALETTES[index % UNIQUE_BUTTERFLY_PALETTES.length]!;
  ctx.save();
  const fg = ctx.createRadialGradient(22, 108, 12, 118, 92, 175);
  fg.addColorStop(0, p.inner);
  fg.addColorStop(0.58, p.mid);
  fg.addColorStop(0.87, p.rim);
  fg.addColorStop(1, p.rim);

  // Forewing anchored cleanly at thorax edge (x=8)
  ctx.beginPath();
  ctx.moveTo(8, 118);
  ctx.bezierCurveTo(38, 30, 168, 12, 234, 54);
  ctx.bezierCurveTo(248, 98, 214, 146, 148, 148);
  ctx.bezierCurveTo(88, 152, 34, 138, 8, 118);
  ctx.closePath();
  ctx.fillStyle = fg;
  ctx.fill();

  // Hindwing with graceful swallowtail silhouette variation
  ctx.beginPath();
  ctx.moveTo(8, 126);
  ctx.bezierCurveTo(54, 138, 160, 146, 174 + (index % 3) * 6, 184);
  ctx.bezierCurveTo(182, 224, 124, 242, 74, 232);
  ctx.bezierCurveTo(34, 224, 12, 186, 8, 126);
  ctx.closePath();
  ctx.fillStyle = fg;
  ctx.fill();

  // Pattern accent distinct by style
  ctx.save();
  if (p.style === 'arcs') {
    ctx.strokeStyle = p.spot;
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.arc(46, 110, 96, -0.7, 0.32);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(38, 132, 82, 0.25, 1.15);
    ctx.stroke();
  } else if (p.style === 'bars') {
    ctx.strokeStyle = p.vein;
    ctx.globalAlpha = 0.44;
    ctx.lineWidth = 8.0;
    ctx.beginPath();
    ctx.moveTo(84, 34);
    ctx.quadraticCurveTo(116, 98, 88, 148);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(148, 28);
    ctx.quadraticCurveTo(166, 88, 144, 144);
    ctx.stroke();
  } else if (p.style === 'lace') {
    ctx.fillStyle = p.spot;
    ctx.globalAlpha = 0.32;
    for (let k = 0; k < 5; k += 1) {
      ctx.beginPath();
      ctx.ellipse(92 + k * 24, 72 + (k % 2) * 28, 12, 7, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Delicate dark venation lines
  ctx.strokeStyle = p.vein;
  ctx.lineWidth = 3.0;
  ctx.globalAlpha = 0.72;
  for (const [tx, ty] of [
    [214, 62],
    [216, 98],
    [188, 130],
    [152, 178],
    [118, 216],
    [68, 214],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(10, 122);
    ctx.quadraticCurveTo(tx * 0.48, (122 + ty) * 0.48, tx, ty);
    ctx.stroke();
  }

  // Luminous marginal eye-spots
  ctx.globalAlpha = 0.94;
  ctx.fillStyle = p.spot;
  for (const [sx, sy, sr] of [
    [214, 66, 5.8],
    [206, 92, 4.9],
    [188, 118, 4.4],
    [146, 198, 5.2],
    [112, 214, 4.6],
  ] as const) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const tex = new three.CanvasTexture(c);
  tex.colorSpace = three.SRGBColorSpace;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

function paintButterflyWingTex(
  three: ThreeNamespace,
  variant: ButterflyVariant,
  aniso: number
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const pal: Record<
    ButterflyVariant,
    { inner: string; mid: string; rim: string; vein: string; spot: string }
  > = {
    'monarch-orange': {
      inner: '#ff5500',
      mid: '#ff9514',
      rim: '#1a1210',
      vein: '#1d1410',
      spot: '#fff7e0',
    },
    'blue-morpho': {
      inner: '#0c7ce8',
      mid: '#38c8ff',
      rim: '#111926',
      vein: '#0b2542',
      spot: '#e3f9ff',
    },
    'saffron-yellow': {
      inner: '#ffaa00',
      mid: '#ffe442',
      rim: '#261e12',
      vein: '#3a2710',
      spot: '#fffbe6',
    },
    'rose-pink': {
      inner: '#f22c82',
      mid: '#ff7ec1',
      rim: '#361328',
      vein: '#521b38',
      spot: '#fff2f9',
    },
    'emerald-turquoise': {
      inner: '#0cb888',
      mid: '#38f5c4',
      rim: '#0e2420',
      vein: '#0f362e',
      spot: '#e3fff7',
    },
    'amethyst-violet': {
      inner: '#7f2eff',
      mid: '#be84ff',
      rim: '#1e1233',
      vein: '#301b52',
      spot: '#f5e8ff',
    },
    'crimson-ivory': {
      inner: '#e61c44',
      mid: '#ff6484',
      rim: '#280b14',
      vein: '#3d0c1b',
      spot: '#fff9f2',
    },
  };

  const p = pal[variant];

  // Forewing (right side anchored cleanly at left edge x=6 -> hinges cleanly on thorax)
  ctx.save();
  const fg = ctx.createRadialGradient(22, 108, 12, 118, 92, 175);
  fg.addColorStop(0, p.inner);
  fg.addColorStop(0.58, p.mid);
  fg.addColorStop(0.88, p.rim);
  fg.addColorStop(1, p.rim);

  ctx.beginPath();
  ctx.moveTo(8, 118);
  ctx.bezierCurveTo(38, 32, 168, 14, 232, 54);
  ctx.bezierCurveTo(246, 98, 214, 144, 148, 148);
  ctx.bezierCurveTo(88, 152, 34, 138, 8, 118);
  ctx.closePath();
  ctx.fillStyle = fg;
  ctx.fill();

  // Hindwing with gentle swallowtail curve
  ctx.beginPath();
  ctx.moveTo(8, 126);
  ctx.bezierCurveTo(54, 138, 160, 146, 174, 184);
  ctx.bezierCurveTo(180, 224, 124, 242, 74, 232);
  ctx.bezierCurveTo(34, 224, 12, 186, 8, 126);
  ctx.closePath();
  ctx.fillStyle = fg;
  ctx.fill();

  // Delicate dark venation lines radiating cleanly
  ctx.strokeStyle = p.vein;
  ctx.lineWidth = 3.2;
  ctx.globalAlpha = 0.72;
  for (const [tx, ty] of [
    [214, 62],
    [216, 98],
    [188, 130],
    [152, 178],
    [118, 216],
    [68, 214],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(10, 122);
    ctx.quadraticCurveTo(tx * 0.48, (122 + ty) * 0.48, tx, ty);
    ctx.stroke();
  }

  // Luminous marginal eye-spots
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = p.spot;
  for (const [sx, sy, sr] of [
    [214, 66, 5.5],
    [206, 92, 4.8],
    [188, 118, 4.2],
    [146, 198, 5.0],
    [112, 214, 4.5],
  ] as const) {
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const tex = new three.CanvasTexture(c);
  tex.colorSpace = three.SRGBColorSpace;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

export function createGulshanTextureBundle(
  three: ThreeNamespace,
  options: { readonly isMobile: boolean; readonly maxAnisotropy: number }
): GulshanTextureBundle {
  const res = options.isMobile ? 256 : 512;
  const stoneRes = options.isMobile ? 512 : 1024;
  const aniso = Math.min(options.isMobile ? 2 : 4, options.maxAnisotropy);

  // 1. Wet Soil PBR Trio (dark damp loam, gravel grit, moss patches & subtle puddles)
  const soilCanvas = document.createElement('canvas');
  soilCanvas.width = res;
  soilCanvas.height = res;
  const soilRoughCanvas = document.createElement('canvas');
  soilRoughCanvas.width = res;
  soilRoughCanvas.height = res;
  const sCtx = soilCanvas.getContext('2d')!;
  const rCtx = soilRoughCanvas.getContext('2d')!;
  const sImg = sCtx.createImageData(res, res);
  const rImg = rCtx.createImageData(res, res);
  const soilHeights = new Float32Array(res * res);

  for (let y = 0; y < res; y += 1) {
    const ny = (y / res) * 10;
    for (let x = 0; x < res; x += 1) {
      const nx = (x / res) * 10;
      const soilGrain = fbm2D(nx * 2.1, ny * 2.1, 4);
      const puddleMask = fbm2D(nx * 0.55 + 3.2, ny * 0.55 + 7.1, 3);
      const isPuddle = puddleMask > 0.58;
      const puddleBlend = isPuddle ? Math.min(1, (puddleMask - 0.58) * 4.8) : 0;

      const idx = (y * res + x) * 4;
      const h = soilGrain * (1 - puddleBlend * 0.72) + puddleBlend * 0.22;
      soilHeights[y * res + x] = h;

      const lum = 22 + soilGrain * 25 - puddleBlend * 10;
      sImg.data[idx] = Math.max(10, Math.min(72, Math.round(lum * 1.12)));
      sImg.data[idx + 1] = Math.max(9, Math.min(66, Math.round(lum * 0.96)));
      sImg.data[idx + 2] = Math.max(8, Math.min(58, Math.round(lum * 0.84)));
      sImg.data[idx + 3] = 255;

      const roughByte = Math.round((0.84 - puddleBlend * 0.72) * 255);
      rImg.data[idx] = roughByte;
      rImg.data[idx + 1] = roughByte;
      rImg.data[idx + 2] = roughByte;
      rImg.data[idx + 3] = 255;
    }
  }
  sCtx.putImageData(sImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  let seed = 0x5f3c19;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  for (let i = 0; i < 520; i += 1) {
    const px = rand() * res;
    const py = rand() * res;
    const pr = 1.4 + rand() * 3.6;
    const shade = 42 + Math.floor(rand() * 36);
    sCtx.fillStyle = `rgb(${shade}, ${shade - 3}, ${shade - 6})`;
    sCtx.beginPath();
    sCtx.ellipse(px, py, pr, pr * (0.65 + rand() * 0.4), rand() * Math.PI, 0, Math.PI * 2);
    sCtx.fill();
  }
  const petalPalette = ['#9a1f3c', '#d4627e', '#e3c3a8', '#70182e'];
  for (let i = 0; i < 160; i += 1) {
    sCtx.fillStyle = petalPalette[i % petalPalette.length]!;
    sCtx.globalAlpha = 0.75;
    sCtx.beginPath();
    sCtx.ellipse(rand() * res, rand() * res, 2.4 + rand() * 3.2, 1.4 + rand() * 1.8, rand() * Math.PI, 0, Math.PI * 2);
    sCtx.fill();
  }
  sCtx.globalAlpha = 1.0;

  const soilAlbedo = new three.CanvasTexture(soilCanvas);
  soilAlbedo.colorSpace = three.SRGBColorSpace;
  soilAlbedo.wrapS = three.RepeatWrapping;
  soilAlbedo.wrapT = three.RepeatWrapping;
  soilAlbedo.repeat.set(6, 20);
  soilAlbedo.anisotropy = aniso;
  soilAlbedo.needsUpdate = true;

  const soilRoughness = new three.CanvasTexture(soilRoughCanvas);
  soilRoughness.wrapS = three.RepeatWrapping;
  soilRoughness.wrapT = three.RepeatWrapping;
  soilRoughness.repeat.set(6, 20);
  soilRoughness.anisotropy = aniso;
  soilRoughness.needsUpdate = true;

  const soilNormal = buildNormalFromHeight(three, soilHeights, res, 3.2, 6, aniso);
  soilNormal.repeat.set(6, 20);

  // 2. Wet Rain-Kissed Granite / Slate Flagstone PBR Trio (`1024` desktop / `512` mobile)
  const stoneCanvas = document.createElement('canvas');
  stoneCanvas.width = stoneRes;
  stoneCanvas.height = stoneRes;
  const stoneRoughCanvas = document.createElement('canvas');
  stoneRoughCanvas.width = stoneRes;
  stoneRoughCanvas.height = stoneRes;
  const stCtx = stoneCanvas.getContext('2d')!;
  const strCtx = stoneRoughCanvas.getContext('2d')!;
  const stImg = stCtx.createImageData(stoneRes, stoneRes);
  const strImg = strCtx.createImageData(stoneRes, stoneRes);
  const stHeights = new Float32Array(stoneRes * stoneRes);

  for (let y = 0; y < stoneRes; y += 1) {
    const ny = (y / stoneRes) * 8;
    for (let x = 0; x < stoneRes; x += 1) {
      const nx = (x / stoneRes) * 8;
      const fine = fbm2D(nx * 3.1, ny * 3.1, 4);
      const grain = fbm2D(nx * 8.5 + 2.4, ny * 8.5 + 1.9, 2);
      const wetPatch = fbm2D(nx * 0.9 + 5.1, ny * 0.9 + 3.4, 3);
      const isWet = wetPatch > 0.48;
      const wetStrength = isWet ? Math.min(1, (wetPatch - 0.48) * 3.2) : 0;

      const idx = (y * stoneRes + x) * 4;
      stHeights[y * stoneRes + x] = fine * 0.72 + grain * 0.28;

      const mossRim = wetPatch < 0.36 ? Math.min(1, (0.36 - wetPatch) * 5.0) : 0;
      const baseV = (52 + fine * 42 + grain * 14) * (1 - wetStrength * 0.34);
      stImg.data[idx] = Math.round(baseV * (1 - mossRim * 0.45));
      stImg.data[idx + 1] = Math.round(baseV * (1.03 + mossRim * 0.26));
      stImg.data[idx + 2] = Math.round(baseV * (1.09 - mossRim * 0.38));
      stImg.data[idx + 3] = 255;

      // Glossy damp depressions (`0.12`) contrasting with subtly matte stone crowns (`0.42`)
      const roughVal = 0.44 - wetStrength * 0.32 + mossRim * 0.28;
      const rb = Math.max(24, Math.min(240, Math.round(roughVal * 255)));
      strImg.data[idx] = rb;
      strImg.data[idx + 1] = rb;
      strImg.data[idx + 2] = rb;
      strImg.data[idx + 3] = 255;
    }
  }
  stCtx.putImageData(stImg, 0, 0);
  strCtx.putImageData(strImg, 0, 0);

  const stoneAlbedo = new three.CanvasTexture(stoneCanvas);
  stoneAlbedo.colorSpace = three.SRGBColorSpace;
  stoneAlbedo.wrapS = three.RepeatWrapping;
  stoneAlbedo.wrapT = three.RepeatWrapping;
  stoneAlbedo.anisotropy = aniso;
  stoneAlbedo.needsUpdate = true;

  const stoneRoughness = new three.CanvasTexture(stoneRoughCanvas);
  stoneRoughness.wrapS = three.RepeatWrapping;
  stoneRoughness.wrapT = three.RepeatWrapping;
  stoneRoughness.anisotropy = aniso;
  stoneRoughness.needsUpdate = true;

  const stoneNormal = buildNormalFromHeight(three, stHeights, stoneRes, 3.4, 1, aniso);

  // 3. Botanical Micro-Vein Petal Albedo & Normal (`512`)
  const pRes = options.isMobile ? 256 : 512;
  const petalCanvas = document.createElement('canvas');
  petalCanvas.width = pRes;
  petalCanvas.height = pRes;
  const pCtx = petalCanvas.getContext('2d')!;
  const pImg = pCtx.createImageData(pRes, pRes);
  const pHeights = new Float32Array(pRes * pRes);

  for (let y = 0; y < pRes; y += 1) {
    const v = 1 - y / (pRes - 1); // 0 = base throat -> 1 = soft outer edge
    for (let x = 0; x < pRes; x += 1) {
      const u = (x / (pRes - 1)) * 2 - 1;
      const fanAngle = Math.atan2(u, v + 0.16);
      const veins = Math.sin(fanAngle * 24.0 + noise2D(u * 4, v * 4) * 1.4) * 0.5 + 0.5;
      const cellGrain = noise2D(x * 0.18, y * 0.18);
      const height = veins * 0.42 + cellGrain * 0.25 + (1 - Math.abs(u)) * 0.18;
      pHeights[y * pRes + x] = height;

      // Subtle neutral cream-white gradient (deeper throat shade -> airy luminous rim so flower base color tints cleanly)
      const rimGlow = 0.72 + 0.28 * Math.pow(v, 0.75);
      const veinShade = 0.94 + veins * 0.06;
      const cByte = Math.max(150, Math.min(255, Math.round(255 * rimGlow * veinShade)));
      const idx = (y * pRes + x) * 4;
      pImg.data[idx] = cByte;
      pImg.data[idx + 1] = Math.max(145, Math.round(cByte * 0.985));
      pImg.data[idx + 2] = Math.max(145, Math.round(cByte * 0.99));
      pImg.data[idx + 3] = 255;
    }
  }
  pCtx.putImageData(pImg, 0, 0);
  const petalAlbedo = new three.CanvasTexture(petalCanvas);
  petalAlbedo.colorSpace = three.SRGBColorSpace;
  petalAlbedo.anisotropy = aniso;
  petalAlbedo.needsUpdate = true;
  const petalNormal = buildNormalFromHeight(three, pHeights, pRes, 1.45, 1, aniso);

  // 4. Stratified Charcoal-Basalt Rock Cliff PBR Trio
  const cliffRes = options.isMobile ? 256 : 512;
  const cliffCanvas = document.createElement('canvas');
  cliffCanvas.width = cliffRes;
  cliffCanvas.height = cliffRes;
  const cliffRoughCanvas = document.createElement('canvas');
  cliffRoughCanvas.width = cliffRes;
  cliffRoughCanvas.height = cliffRes;
  const cCtx = cliffCanvas.getContext('2d')!;
  const crCtx = cliffRoughCanvas.getContext('2d')!;
  const cImg = cCtx.createImageData(cliffRes, cliffRes);
  const crImg = crCtx.createImageData(cliffRes, cliffRes);
  const cliffHeights = new Float32Array(cliffRes * cliffRes);

  for (let y = 0; y < cliffRes; y += 1) {
    const ny = (y / cliffRes) * 8;
    for (let x = 0; x < cliffRes; x += 1) {
      const nx = (x / cliffRes) * 8;
      const strata = Math.sin(ny * 5.2 + fbm2D(nx * 1.4, ny * 1.4, 3) * 3.8) * 0.5 + 0.5;
      const ridge = 1 - Math.abs(fbm2D(nx * 2.2, ny * 2.2, 4) * 2 - 1);
      const h = strata * 0.42 + ridge * 0.58;
      cliffHeights[y * cliffRes + x] = h;
      const base = 38 + h * 48;
      const idx = (y * cliffRes + x) * 4;
      cImg.data[idx] = Math.round(base * 0.96);
      cImg.data[idx + 1] = Math.round(base * 0.99);
      cImg.data[idx + 2] = Math.round(base * 1.06);
      cImg.data[idx + 3] = 255;
      const rb = Math.round((0.52 + (1 - ridge) * 0.36) * 255);
      crImg.data[idx] = rb;
      crImg.data[idx + 1] = rb;
      crImg.data[idx + 2] = rb;
      crImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  crCtx.putImageData(crImg, 0, 0);
  const cliffAlbedo = new three.CanvasTexture(cliffCanvas);
  cliffAlbedo.colorSpace = three.SRGBColorSpace;
  cliffAlbedo.wrapS = three.RepeatWrapping;
  cliffAlbedo.wrapT = three.RepeatWrapping;
  cliffAlbedo.repeat.set(6, 6);
  cliffAlbedo.anisotropy = aniso;
  cliffAlbedo.needsUpdate = true;

  const cliffRoughness = new three.CanvasTexture(cliffRoughCanvas);
  cliffRoughness.wrapS = three.RepeatWrapping;
  cliffRoughness.wrapT = three.RepeatWrapping;
  cliffRoughness.repeat.set(6, 6);
  cliffRoughness.anisotropy = aniso;
  cliffRoughness.needsUpdate = true;
  const cliffNormal = buildNormalFromHeight(three, cliffHeights, cliffRes, 3.4, 6, aniso);

  // 5. Furrowed Wet Bark Albedo & Normal
  const barkCanvas = document.createElement('canvas');
  barkCanvas.width = 256;
  barkCanvas.height = 256;
  const bCtx = barkCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(256, 256);
  const barkHeights = new Float32Array(256 * 256);
  for (let y = 0; y < 256; y += 1) {
    for (let x = 0; x < 256; x += 1) {
      const f = fbm2D(x * 0.095, y * 0.025, 4);
      const ridge = Math.sin(x * 0.24 + f * 6.0) * 0.5 + 0.5;
      const h = f * 0.55 + ridge * 0.45;
      barkHeights[y * 256 + x] = h;
      const lum = 34 + h * 42;
      const idx = (y * 256 + x) * 4;
      bImg.data[idx] = Math.round(lum * 1.12);
      bImg.data[idx + 1] = Math.round(lum * 0.88);
      bImg.data[idx + 2] = Math.round(lum * 0.72);
      bImg.data[idx + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  const barkAlbedo = new three.CanvasTexture(barkCanvas);
  barkAlbedo.colorSpace = three.SRGBColorSpace;
  barkAlbedo.wrapS = three.RepeatWrapping;
  barkAlbedo.wrapT = three.RepeatWrapping;
  barkAlbedo.repeat.set(2, 4);
  barkAlbedo.anisotropy = aniso;
  barkAlbedo.needsUpdate = true;
  const barkNormal = buildNormalFromHeight(three, barkHeights, 256, 3.6, 2, aniso);
  barkNormal.repeat.set(2, 4);

  // 6. Soft Radial Mist / Bokeh Cloud Sprite (zero box edges)
  const mistCanvas = document.createElement('canvas');
  mistCanvas.width = 256;
  mistCanvas.height = 256;
  const mCtx = mistCanvas.getContext('2d')!;
  const mImg = mCtx.createImageData(256, 256);
  for (let y = 0; y < 256; y += 1) {
    for (let x = 0; x < 256; x += 1) {
      const dx = (x / 255) * 2 - 1;
      const dy = (y / 255) * 2 - 1;
      const dist = Math.hypot(dx, dy);
      const n = fbm2D(x * 0.032 + 1.4, y * 0.032 + 5.7, 3);
      const radial = Math.max(0, 1 - dist / 0.94);
      const alpha = Math.pow(radial, 2.05) * (0.62 + 0.38 * n);
      const idx = (y * 256 + x) * 4;
      mImg.data[idx] = 240;
      mImg.data[idx + 1] = 248;
      mImg.data[idx + 2] = 255;
      mImg.data[idx + 3] = Math.max(0, Math.min(255, Math.round(alpha * 255)));
    }
  }
  mCtx.putImageData(mImg, 0, 0);
  const mistSpriteTex = new three.CanvasTexture(mistCanvas);
  mistSpriteTex.colorSpace = three.SRGBColorSpace;
  mistSpriteTex.needsUpdate = true;

  // 7. Flowering Gulmohar Blossom Cluster Card (`alphaTest: 0.45`)
  const cardCanvas = document.createElement('canvas');
  cardCanvas.width = 256;
  cardCanvas.height = 256;
  const cdCtx = cardCanvas.getContext('2d')!;
  cdCtx.clearRect(0, 0, 256, 256);

  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * Math.PI * 2 + 0.2;
    const rad = 32 + rand() * 64;
    const cx = 128 + Math.cos(a) * rad;
    const cy = 128 + Math.sin(a) * rad;
    cdCtx.fillStyle = i % 2 === 0 ? '#1c3b25' : '#295432';
    cdCtx.beginPath();
    cdCtx.ellipse(cx, cy, 20 + rand() * 10, 9 + rand() * 5, a, 0, Math.PI * 2);
    cdCtx.fill();
  }
  for (let i = 0; i < 24; i += 1) {
    const a = rand() * Math.PI * 2;
    const rad = Math.pow(rand(), 0.75) * 86;
    const cx = 128 + Math.cos(a) * rad;
    const cy = 128 + Math.sin(a) * rad;
    const pr = 10 + rand() * 12;
    const tint = 212 + Math.floor(rand() * 42);
    cdCtx.fillStyle = `rgb(${tint}, ${Math.round(tint * 0.93)}, ${Math.round(tint * 0.95)})`;
    for (let p = 0; p < 5; p += 1) {
      const pa = (p / 5) * Math.PI * 2 + a;
      cdCtx.beginPath();
      cdCtx.ellipse(
        cx + Math.cos(pa) * pr * 0.48,
        cy + Math.sin(pa) * pr * 0.48,
        pr * 0.56,
        pr * 0.40,
        pa,
        0,
        Math.PI * 2
      );
      cdCtx.fill();
    }
  }
  const canopyCardTex = new three.CanvasTexture(cardCanvas);
  canopyCardTex.colorSpace = three.SRGBColorSpace;
  canopyCardTex.anisotropy = aniso;
  canopyCardTex.needsUpdate = true;

  // 8. Pure Leaf Spray Card (for Weeping Willows & Cypresses without pink blossoms)
  const leafCanvas = document.createElement('canvas');
  leafCanvas.width = 256;
  leafCanvas.height = 256;
  const lfCtx = leafCanvas.getContext('2d')!;
  lfCtx.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 34; i += 1) {
    const a = rand() * Math.PI * 2;
    const rad = Math.pow(rand(), 0.65) * 88;
    const cx = 128 + Math.cos(a) * rad;
    const cy = 128 + Math.sin(a) * rad;
    const shade = 190 + Math.floor(rand() * 64);
    lfCtx.fillStyle = `rgb(${Math.round(shade * 0.72)}, ${shade}, ${Math.round(shade * 0.78)})`;
    lfCtx.beginPath();
    lfCtx.ellipse(cx, cy, 18 + rand() * 14, 6 + rand() * 5, a + 0.5, 0, Math.PI * 2);
    lfCtx.fill();
  }
  const greenLeafCardTex = new three.CanvasTexture(leafCanvas);
  greenLeafCardTex.colorSpace = three.SRGBColorSpace;
  greenLeafCardTex.anisotropy = aniso;
  greenLeafCardTex.needsUpdate = true;

  const butterflyWings: Record<ButterflyVariant, THREE.CanvasTexture> = {
    'monarch-orange': paintButterflyWingTex(three, 'monarch-orange', aniso),
    'blue-morpho': paintButterflyWingTex(three, 'blue-morpho', aniso),
    'saffron-yellow': paintButterflyWingTex(three, 'saffron-yellow', aniso),
    'rose-pink': paintButterflyWingTex(three, 'rose-pink', aniso),
    'emerald-turquoise': paintButterflyWingTex(three, 'emerald-turquoise', aniso),
    'amethyst-violet': paintButterflyWingTex(three, 'amethyst-violet', aniso),
    'crimson-ivory': paintButterflyWingTex(three, 'crimson-ivory', aniso),
  };

  const butterflyUniqueWings: THREE.CanvasTexture[] = [];
  for (let i = 0; i < UNIQUE_BUTTERFLY_PALETTES.length; i += 1) {
    butterflyUniqueWings.push(paintUniqueButterflyWingTex(three, i, aniso));
  }

  return {
    soilAlbedo,
    soilRoughness,
    soilNormal,
    stoneAlbedo,
    stoneRoughness,
    stoneNormal,
    petalAlbedo,
    petalNormal,
    cliffAlbedo,
    cliffRoughness,
    cliffNormal,
    barkAlbedo,
    barkNormal,
    mistSpriteTex,
    canopyCardTex,
    greenLeafCardTex,
    butterflyWings,
    butterflyUniqueWings,
    dispose() {
      soilAlbedo.dispose();
      soilRoughness.dispose();
      soilNormal.dispose();
      stoneAlbedo.dispose();
      stoneRoughness.dispose();
      stoneNormal.dispose();
      petalAlbedo.dispose();
      petalNormal.dispose();
      cliffAlbedo.dispose();
      cliffRoughness.dispose();
      cliffNormal.dispose();
      barkAlbedo.dispose();
      barkNormal.dispose();
      mistSpriteTex.dispose();
      canopyCardTex.dispose();
      greenLeafCardTex.dispose();
      for (const tex of Object.values(butterflyWings)) {
        tex.dispose();
      }
      for (const tex of butterflyUniqueWings) {
        tex.dispose();
      }
    },
  };
}

/**
 * Custom GLSL Shallow Wet Puddle Overlay Shader:
 * Micro-ripples from spray droplets + live step/frog expanding splash wave + bright floral/lantern specular sheen
 */
export function createWetPuddleWaterMaterial(
  three: ThreeNamespace,
  timeUniform: { value: number },
  splashUniform?: { value: THREE.Vector4 }
): THREE.ShaderMaterial {
  return new three.ShaderMaterial({
    uniforms: {
      uTime: timeUniform,
      uSplash: splashUniform ?? { value: new three.Vector4(0, 0, -99, 0) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vViewPos;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mvPos = viewMatrix * wp;
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vViewPos;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform vec4 uSplash;

      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p * vec2(1.0, 1.25));
        if (r > 0.96) discard;
        float edgeMask = smoothstep(0.96, 0.36, r);

        float dA = length(p - vec2(-0.28, 0.18));
        float dB = length(p - vec2(0.32, -0.22));
        float rA = sin(dA * 24.0 - uTime * 4.4) * exp(-dA * 3.8) * smoothstep(0.0, 0.5, fract(uTime * 0.45));
        float rB = sin(dB * 22.0 - uTime * 4.1 + 1.9) * exp(-dB * 3.6);

        float splashAge = max(0.0, uTime - uSplash.z);
        float splashAmp = uSplash.w * exp(-splashAge * 1.45) * step(0.0, uSplash.z);
        float dSplash = length(vWorldPos.xz - uSplash.xy);
        float rSplash = sin(dSplash * 19.0 - splashAge * 11.0) * exp(-abs(dSplash - splashAge * 1.35) * 3.8) * splashAmp;

        vec3 n = normalize(vec3((rA + rB + rSplash * 1.6) * 0.28, 1.0, (rA - rB + rSplash * 1.4) * 0.28));
        vec3 v = normalize(vViewPos);
        float fresnel = pow(1.0 - max(0.0, dot(n, v)), 2.5);

        vec3 moonDir = normalize(vec3(0.35, 0.72, -0.58));
        float specMoon = pow(max(0.0, dot(n, normalize(moonDir + v))), 42.0) * 0.80;
        vec3 lanternDir = normalize(vec3(-0.38, 0.36, 0.65));
        float specWarm = pow(max(0.0, dot(n, normalize(lanternDir + v))), 24.0) * 0.72;

        // Reflect twilight-plum sky, dusty rose flora & warm candlelight amber off wet mirror film
        vec3 baseDeep = vec3(0.08, 0.04, 0.09);
        vec3 skyFloral = mix(vec3(0.36, 0.20, 0.34), vec3(0.68, 0.42, 0.38), 0.35 + 0.35 * sin(vUv.x * 6.0));
        vec3 col = mix(baseDeep, skyFloral, fresnel * 0.88);
        col += vec3(1.0, 0.82, 0.62) * specMoon + vec3(1.0, 0.72, 0.38) * specWarm;
        col += vec3(0.92, 0.72, 0.68) * (abs(rA + rB) * 0.24 + abs(rSplash) * 0.65);

        float alpha = clamp((0.42 + fresnel * 0.48 + (specMoon + specWarm + abs(rSplash)) * 0.32) * edgeMask, 0.0, 0.92);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * Adds soft twilight backlit translucency wrap on flower petals (`onBeforeCompile`)
 * so blooms never look like opaque painted cardstock under low garden lighting.
 */
export function attachPetalSubsurfaceWrap(
  mat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial,
  glowHex: number | string,
  strength = 0.24
): void {
  const col = mat.color;
  mat.emissive.set(glowHex).lerp(col, 0.45);
  mat.emissiveIntensity = Math.max(mat.emissiveIntensity, strength);
}

/**
 * Custom GLSL Falling Waterfall Curtain Shader:
 * - Dual-frequency scrolling vertically stretched fBM filaments + slight lateral curl
 * - Bright cyan-white aerated foam streaks tapering into deep nocturnal teal water
 * - Feathered horizontal & top/bottom edges (zero hard rectangular polygon edges)
 */
export function createWaterfallRibbonMaterial(
  three: ThreeNamespace,
  timeUniform: { value: number },
  options: { readonly speedScale?: number; readonly foamBias?: number; readonly opacityScale?: number } = {}
): THREE.ShaderMaterial {
  return new three.ShaderMaterial({
    uniforms: {
      uTime: timeUniform,
      uSpeed: { value: options.speedScale ?? 1.0 },
      uFoamBias: { value: options.foamBias ?? 0.52 },
      uOpacity: { value: options.opacityScale ?? 0.88 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewPos;
      uniform float uTime;
      uniform float uSpeed;

      void main() {
        vUv = uv;
        vec3 pos = position;
        float wave = sin(uv.y * 14.0 + uTime * 5.5 * uSpeed + uv.x * 7.0) * 0.032;
        pos += normal * wave * smoothstep(0.05, 0.45, uv.y) * smoothstep(1.0, 0.65, uv.y);
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalW = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewPos;
      uniform float uTime;
      uniform float uSpeed;
      uniform float uFoamBias;
      uniform float uOpacity;

      float h21(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x),
          mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float waterFbm(vec2 p) {
        float s = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          s += a * vnoise(p);
          p = p * 2.08 + vec2(1.7, 3.1);
          a *= 0.5;
        }
        return s;
      }

      void main() {
        float t = uTime * uSpeed;
        float curl = (vnoise(vec2(vUv.x * 4.5, vUv.y * 5.0 + t * 1.4)) - 0.5) * 0.14;
        float fastLayer = waterFbm(vec2((vUv.x + curl) * 14.0, vUv.y * 4.2 + t * 2.85));
        float slowLayer = waterFbm(vec2((vUv.x - curl * 0.6) * 8.5, vUv.y * 2.6 + t * 1.65));
        float filament = smoothstep(0.32, 0.86, fastLayer * 0.65 + slowLayer * 0.45);

        float crestFroth = smoothstep(0.72, 1.0, vUv.y) * 0.35;
        float splashFroth = smoothstep(0.28, 0.0, vUv.y) * 0.58;
        float foam = clamp(filament * (0.65 + uFoamBias * 0.55) + crestFroth + splashFroth, 0.0, 1.0);

        float edgeMask = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float verticalMask = smoothstep(0.0, 0.09, vUv.y) * smoothstep(1.0, 0.90, vUv.y);
        float streakAlpha = mix(0.28, 0.96, filament) * edgeMask * verticalMask * uOpacity;

        vec3 n = normalize(vNormalW);
        vec3 v = normalize(vViewPos);
        float fresnel = pow(1.0 - max(0.0, abs(dot(n, v))), 2.2);

        vec3 deepWater = vec3(0.16, 0.10, 0.18);
        vec3 moonTint = vec3(0.84, 0.64, 0.68);
        vec3 foamWhite = vec3(1.0, 0.93, 0.86);

        vec3 col = mix(deepWater, moonTint, filament * 0.65 + fresnel * 0.45);
        col = mix(col, foamWhite, smoothstep(0.48, 0.95, foam));

        if (streakAlpha < 0.01) discard;
        gl_FragColor = vec4(col, streakAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: three.DoubleSide,
  });
}

/**
 * Custom GLSL Pond Surface Shader
 */
export function createPondWaterMaterial(
  three: ThreeNamespace,
  timeUniform: { value: number },
  impactsLocal: readonly [THREE.Vector2, THREE.Vector2, THREE.Vector2]
): THREE.ShaderMaterial {
  return new three.ShaderMaterial({
    uniforms: {
      uTime: timeUniform,
      uImpact0: { value: impactsLocal[0] },
      uImpact1: { value: impactsLocal[1] },
      uImpact2: { value: impactsLocal[2] },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec2 vLocalXZ;
      varying vec3 vViewPos;
      uniform float uTime;
      uniform vec2 uImpact0;
      uniform vec2 uImpact1;
      uniform vec2 uImpact2;

      void main() {
        vUv = uv;
        vec3 pos = position;
        vLocalXZ = vec2(pos.x, -pos.y);
        float d0 = length(vLocalXZ - uImpact0);
        float d1 = length(vLocalXZ - uImpact1);
        float d2 = length(vLocalXZ - uImpact2);
        float rip =
          sin(d0 * 11.0 - uTime * 5.2) * exp(-d0 * 1.15) * 0.025 +
          sin(d1 * 12.0 - uTime * 5.6 + 1.4) * exp(-d1 * 1.25) * 0.022 +
          sin(d2 * 10.5 - uTime * 4.9 + 2.7) * exp(-d2 * 1.20) * 0.022;
        pos.z += rip;
        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec2 vLocalXZ;
      varying vec3 vViewPos;
      uniform float uTime;
      uniform vec2 uImpact0;
      uniform vec2 uImpact1;
      uniform vec2 uImpact2;

      float h21(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x),
          mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        float t = uTime;
        float d0 = length(vLocalXZ - uImpact0);
        float d1 = length(vLocalXZ - uImpact1);
        float d2 = length(vLocalXZ - uImpact2);

        float rippleSum =
          sin(d0 * 13.0 - t * 5.5) * exp(-d0 * 0.72) +
          sin(d1 * 14.5 - t * 6.0 + 1.1) * exp(-d1 * 0.80) +
          sin(d2 * 12.2 - t * 5.1 + 2.2) * exp(-d2 * 0.78);

        float capA = vnoise(vLocalXZ * 3.4 + vec2(t * 0.45, -t * 0.32));
        float capB = vnoise(vLocalXZ * 6.2 + vec2(-t * 0.55, t * 0.42));
        vec2 waveSlope = vec2(capA - 0.5, capB - 0.5) * 0.55 + vec2(rippleSum * 0.14);
        vec3 n = normalize(vec3(waveSlope.x, 1.0, waveSlope.y));

        vec3 v = normalize(vViewPos);
        float fresnel = pow(1.0 - max(0.0, dot(n, v)), 3.0);

        vec3 moonDir = normalize(vec3(0.32, 0.76, -0.56));
        vec3 halfMoon = normalize(moonDir + v);
        float specMoon = pow(max(0.0, dot(n, halfMoon)), 48.0) * 0.85;

        vec3 warmDir = normalize(vec3(-0.45, 0.42, 0.78));
        vec3 halfWarm = normalize(warmDir + v);
        float specWarm = pow(max(0.0, dot(n, halfWarm)), 28.0) * 0.28;

        float impactSwirl =
          exp(-d0 * 1.45) * (0.55 + 0.45 * sin(d0 * 18.0 - t * 6.8 + capA * 3.2)) +
          exp(-d1 * 1.60) * (0.50 + 0.50 * sin(d1 * 17.0 - t * 7.2 + capB * 3.2)) +
          exp(-d2 * 1.60) * (0.50 + 0.50 * sin(d2 * 16.5 - t * 6.6 + capA * 3.0));

        float rimDist = length(vec2(vUv.x - 0.5, (vUv.y - 0.5) * 1.15));
        float basinAlpha = smoothstep(0.50, 0.41, rimDist);

        vec3 deepPool = vec3(0.08, 0.04, 0.11);
        vec3 skyReflect = vec3(0.46, 0.26, 0.38);
        vec3 warmHint = vec3(1.0, 0.72, 0.38);
        vec3 col = mix(deepPool, skyReflect, clamp(fresnel * 0.82 + abs(rippleSum) * 0.14, 0.0, 1.0));
        col += vec3(1.0, 0.82, 0.62) * specMoon + warmHint * specWarm;

        float foamMask = smoothstep(0.32, 0.92, impactSwirl + capA * 0.18 * exp(-min(d0, min(d1, d2)) * 0.9));
        col = mix(col, vec3(0.98, 0.90, 0.85), clamp(foamMask, 0.0, 0.92));

        float alpha = clamp(mix(0.72, 0.96, foamMask + fresnel * 0.45) * basinAlpha, 0.0, 1.0);
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * Custom GPU Vertex-Shader Instanced Falling Petals & Whole Blossoms Shader
 */
export function createFallingPetalsMaterial(
  three: ThreeNamespace,
  timeUniform: { value: number }
): THREE.ShaderMaterial {
  return new three.ShaderMaterial({
    uniforms: {
      uTime: timeUniform,
    },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;
      varying vec3 vColor;
      varying float vFade;
      uniform float uTime;

      mat3 rotAxis(float ax, float ay, float az) {
        float cx = cos(ax), sx = sin(ax);
        float cy = cos(ay), sy = sin(ay);
        float cz = cos(az), sz = sin(az);
        return mat3(
          cy * cz, sx * sy * cz - cx * sz, cx * sy * cz + sx * sz,
          cy * sz, sx * sy * sz + cx * cz, cx * sy * sz - sx * cz,
          -sy,     sx * cy,                cx * cy
        );
      }

      void main() {
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(0.92, 0.45, 0.58);
        #endif

        float fallCycle = fract(aSeed.w + uTime * (0.026 + fract(aSeed.y * 1.73) * 0.018));
        float topY = 4.6 + fract(aSeed.y * 3.1) * 2.6;
        float posY = mix(topY, 0.04, fallCycle);

        float fadeIn = smoothstep(0.0, 0.12, fallCycle);
        float fadeOut = smoothstep(1.0, 0.84, fallCycle);
        vFade = fadeIn * fadeOut;

        float swayT = uTime * (0.48 + fract(aSeed.x) * 0.36) + aSeed.y * 12.0;
        float swayX = sin(swayT) * (0.68 + fract(aSeed.z) * 0.72) + cos(swayT * 0.45) * 0.34;
        float swayZ = cos(swayT * 0.68) * (0.62 + fract(aSeed.x * 2.1) * 0.68);

        float rx = uTime * (0.65 + fract(aSeed.x * 5.0) * 0.55) + aSeed.y * 9.0;
        float ry = uTime * (0.52 + fract(aSeed.z * 4.0) * 0.5) + aSeed.x * 7.0;
        float rz = uTime * (0.72 + fract(aSeed.w * 6.0) * 0.5);
        vec3 localPos = rotAxis(rx, ry, rz) * position;

        vec4 worldBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        worldBase.x += swayX;
        worldBase.y = posY;
        worldBase.z += swayZ;

        vec3 finalLocal = localPos + worldBase.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(finalLocal, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vFade;

      void main() {
        if (vFade < 0.02) discard;
        vec3 lit = vColor * 0.92 + vec3(0.16, 0.08, 0.09);
        gl_FragColor = vec4(lit, vFade * 0.92);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: three.DoubleSide,
  });
}

/**
 * Custom GPU Vertex-Shader Instanced Falling Green Leaves ("Hari Pattiyan Ki Barish"):
 * Graceful wider side-to-side leaf flutter, slow buoyant descent, and canopy breeze drift.
 */
export function createFallingGreenLeavesMaterial(
  three: ThreeNamespace,
  timeUniform: { value: number }
): THREE.ShaderMaterial {
  return new three.ShaderMaterial({
    uniforms: {
      uTime: timeUniform,
    },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;
      varying vec3 vColor;
      varying float vFade;
      varying float vShade;
      uniform float uTime;

      mat3 rotAxis(float ax, float ay, float az) {
        float cx = cos(ax), sx = sin(ax);
        float cy = cos(ay), sy = sin(ay);
        float cz = cos(az), sz = sin(az);
        return mat3(
          cy * cz, sx * sy * cz - cx * sz, cx * sy * cz + sx * sz,
          cy * sz, sx * sy * sz + cx * cz, cx * sy * sz - sx * cz,
          -sy,     sx * cy,                cx * cy
        );
      }

      void main() {
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(0.22, 0.72, 0.34);
        #endif

        // Slightly slower, buoyant tumble than petals
        float fallCycle = fract(aSeed.w + uTime * (0.036 + fract(aSeed.y * 1.91) * 0.024));
        float topY = 4.9 + fract(aSeed.y * 2.7) * 2.6;
        float flutterDrop = sin(uTime * 2.4 + aSeed.x * 11.0) * 0.14;
        float posY = mix(topY, 0.05, fallCycle) + flutterDrop * (1.0 - fallCycle);

        float fadeIn = smoothstep(0.0, 0.11, fallCycle);
        float fadeOut = smoothstep(1.0, 0.85, fallCycle);
        vFade = fadeIn * fadeOut;

        float swayT = uTime * (0.68 + fract(aSeed.x) * 0.45) + aSeed.y * 14.0;
        float breezeDrift = sin(uTime * 0.25 + aSeed.z * 6.283) * 0.42;
        float swayX = sin(swayT * 1.45) * (0.62 + fract(aSeed.z) * 0.65) + breezeDrift;
        float swayZ = cos(swayT * 1.05) * (0.45 + fract(aSeed.x * 2.3) * 0.52);

        float rx = sin(swayT * 1.9) * 0.85 + uTime * (0.55 + fract(aSeed.x * 3.0));
        float ry = uTime * (0.72 + fract(aSeed.z * 3.5)) + aSeed.x * 8.0;
        float rz = cos(swayT * 2.2) * 1.15;
        vec3 localPos = rotAxis(rx, ry, rz) * position;
        vShade = 0.78 + 0.28 * (0.5 + 0.5 * sin(rx + rz));

        vec4 worldBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        worldBase.x += swayX;
        worldBase.y = posY;
        worldBase.z += swayZ;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(localPos + worldBase.xyz, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vFade;
      varying float vShade;

      void main() {
        if (vFade < 0.02) discard;
        vec3 lit = vColor * vShade + vec3(0.04, 0.09, 0.05);
        gl_FragColor = vec4(lit, vFade * 0.94);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: three.DoubleSide,
  });
}

/**
 * Pre-bakes a crisp parametric heart signed-distance / ring texture using the exact classic equation:
 *   x(t) = 16 sin^3(t)
 *   y(t) = 13 cos(t) - 5 cos(2t) - 2 cos(3t) - cos(4t)
 * Drives a dual-pulse pearlescent ivory-rose & gold glowing water wavefront with zero runtime loops.
 */
export function createHeartRippleMaterial(
  three: ThreeNamespace
): { readonly material: THREE.ShaderMaterial; dispose(): void } {
  const size = 128;
  const samples = 128;
  const curveX = new Float32Array(samples);
  const curveY = new Float32Array(samples);
  for (let i = 0; i < samples; i += 1) {
    const t = (i / samples) * Math.PI * 2;
    const st = Math.sin(t);
    curveX[i] = (16 * st * st * st) / 18.5;
    curveY[i] = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 18.5;
  }

  const data = new Uint8Array(size * size * 4);
  for (let py = 0; py < size; py += 1) {
    const y = (1 - py / (size - 1)) * 2 - 1;
    for (let px = 0; px < size; px += 1) {
      const x = (px / (size - 1)) * 2 - 1;
      let minDistSq = 99;
      for (let i = 0; i < samples; i += 1) {
        const dx = x - curveX[i]!;
        const dy = y - curveY[i]!;
        const d2 = dx * dx + dy * dy;
        if (d2 < minDistSq) minDistSq = d2;
      }
      const d = Math.sqrt(minDistSq);
      const val = Math.max(0, Math.min(255, Math.round((1 - Math.min(1, d / 0.85)) * 255)));
      const idx = (py * size + px) * 4;
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
  const sdfTex = new three.DataTexture(data, size, size, three.RGBAFormat);
  sdfTex.minFilter = three.LinearFilter;
  sdfTex.magFilter = three.LinearFilter;
  sdfTex.needsUpdate = true;

  const material = new three.ShaderMaterial({
    uniforms: {
      uSdf: { value: sdfTex },
      uPulse: { value: 0 },
      uAlpha: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform sampler2D uSdf;
      uniform float uPulse;
      uniform float uAlpha;

      void main() {
        float h = texture2D(uSdf, vUv).r;
        // Two rhythmic expanding heart wavefronts: pulse 1 leads, pulse 2 echoes behind
        float wave1 = fract(uPulse * 2.0);
        float target1 = 0.94 - wave1 * 0.56;
        float ring1 = exp(-pow((h - target1) / 0.055, 2.0)) * sin(wave1 * 3.14159);

        float wave2 = fract(uPulse * 2.0 + 0.5);
        float target2 = 0.94 - wave2 * 0.56;
        float ring2 = exp(-pow((h - target2) / 0.055, 2.0)) * sin(wave2 * 3.14159) * 0.72;

        float intensity = (ring1 + ring2) * uAlpha;
        if (intensity < 0.015) discard;
        vec3 ivoryRose = vec3(1.0, 0.88, 0.86);
        vec3 goldGlow = vec3(1.0, 0.84, 0.52);
        vec3 col = mix(ivoryRose, goldGlow, clamp(ring2 * 1.4, 0.0, 1.0));
        gl_FragColor = vec4(col * 1.15, clamp(intensity * 0.92, 0.0, 0.95));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: three.AdditiveBlending,
    side: three.DoubleSide,
  });

  return {
    material,
    dispose() {
      sdfTex.dispose();
      material.dispose();
    },
  };
}

/**
 * Attaches dual-harmonic GPU vertex wind sway (`uTime`) to any MeshStandardMaterial / MeshPhysicalMaterial
 * used with `THREE.InstancedMesh` — sweeping slow rolling garden gusts + lively petal flutter.
 * When `bobAmplitude > 0` (lily pads / pool lotuses), gently heaves vertically on water ripples too.
 */
export function attachInstancedWindSway(
  mat: THREE.MeshStandardMaterial,
  timeUniform: { value: number },
  swayAmplitude = 0.078,
  swaySpeed = 1.85,
  bobAmplitude = 0.0
): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = timeUniform;
    shader.uniforms.uSwayAmp = { value: swayAmplitude };
    shader.uniforms.uSwaySpeed = { value: swaySpeed };
    shader.uniforms.uBobAmp = { value: bobAmplitude };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWindTime;
        uniform float uSwayAmp;
        uniform float uSwaySpeed;
        uniform float uBobAmp;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 instT = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          float phase = instT.x * 1.13 + instT.z * 0.87 + uWindTime * uSwaySpeed;
          float gust = sin(instT.x * 0.42 - instT.z * 0.38 + uWindTime * (uSwaySpeed * 0.48));
          float flutter = sin(phase * 2.15 + position.x * 8.0) * 0.24;
          float hWeight = smoothstep(0.0, 0.24, max(0.0, position.y)) * clamp(0.45 + position.y * 1.45, 0.0, 1.85);
          transformed.x += (sin(phase) * 0.72 + gust * 0.45 + flutter) * uSwayAmp * hWeight;
          transformed.z += (cos(phase * 0.84) * 0.65 + gust * 0.32) * uSwayAmp * hWeight;
          if (uBobAmp > 0.0001) {
            transformed.y += sin(phase * 1.35) * uBobAmp;
            transformed.x += cos(phase * 0.9) * uBobAmp * 0.65;
          }
        #endif`
      );
  };
  mat.customProgramCacheKey = () =>
    `gulshan-wind-${swayAmplitude.toFixed(3)}-${swaySpeed.toFixed(2)}-${bobAmplitude.toFixed(4)}`;
}
