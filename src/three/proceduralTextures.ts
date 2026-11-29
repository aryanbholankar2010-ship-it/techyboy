import * as THREE from 'three';

const plotLabelCache = new Map<string, THREE.CanvasTexture>();
let cachedTileTexture: THREE.CanvasTexture | null = null;
let cachedContactShadowTex: THREE.CanvasTexture | null = null;
let cachedStoreSignTex: THREE.CanvasTexture | null = null;

export function getPlotLabelTexture(
  plotNumber: string,
  dimsText: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const key = `${plotNumber}|${dimsText}`;
  const existing = plotLabelCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 128);
  ctx.fillStyle = 'rgba(6, 14, 34, 0.78)';
  ctx.beginPath();
  ctx.roundRect(12, 14, 232, 100, 14);
  ctx.fill();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#e0f2fe';
  ctx.font = '700 44px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plotNumber, 128, 52);

  ctx.fillStyle = '#7dd3fc';
  ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(dimsText, 128, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  plotLabelCache.set(key, tex);
  return tex;
}

export function createRoadSignTexture(
  label: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.beginPath();
  ctx.roundRect(14, 18, 740, 92, 14);
  ctx.fill();

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 384, 64, 700);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export const GATE_SIGN_TEXT = 'SAMRUDHI NAGAR';

export function drawGateSignCanvas(
  tex: THREE.CanvasTexture,
  charCount: number = GATE_SIGN_TEXT.length,
  showCursor = false,
  showSubtitle = true,
): void {
  const canvas = tex.image as HTMLCanvasElement | undefined;
  if (!canvas || typeof canvas.getContext !== 'function') return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 1024, 192);

  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 1008, 176);

  const clamped = Math.max(0, Math.min(GATE_SIGN_TEXT.length, Math.floor(charCount)));
  const visibleTitle = GATE_SIGN_TEXT.slice(0, clamped);
  const displayTitle = showCursor && clamped < GATE_SIGN_TEXT.length ? `${visibleTitle}|` : visibleTitle;

  ctx.fillStyle = '#fef3c7';
  ctx.font = '700 60px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(displayTitle, 512, 74);

  if (showSubtitle) {
    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText('PROPOSED ENTRANCE · 7-ACRE PRELIMINARY PLAN · ACCESS UNVERIFIED', 512, 136);
  }

  tex.needsUpdate = true;
}

export function createGateSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  drawGateSignCanvas(tex, GATE_SIGN_TEXT.length, false, true);
  return tex;
}

export function getInteriorFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  if (cachedTileTexture) return cachedTileTexture;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  cachedTileTexture = tex;
  return tex;
}

export function getContactShadowTexture(): THREE.CanvasTexture {
  if (cachedContactShadowTex) return cachedContactShadowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.55)');
  grad.addColorStop(0.6, 'rgba(2, 6, 23, 0.22)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  cachedContactShadowTex = tex;
  return tex;
}

export function getStoreSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  if (cachedStoreSignTex) return cachedStoreSignTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, 0, 512, 22);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 120);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('COMMERCIAL STORE', 256, 76);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  cachedStoreSignTex = tex;
  return tex;
}

export function disposePlotLabelCache() {
  plotLabelCache.forEach((t) => t.dispose());
  plotLabelCache.clear();
  cachedStoreSignTex?.dispose();
  cachedStoreSignTex = null;
}
