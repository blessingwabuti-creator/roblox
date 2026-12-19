import * as THREE from 'three';
import type { FaceStyle, PantsStyle, ShirtStyle } from '../../shared/types.ts';

const cache = new Map<string, THREE.CanvasTexture>();

function makeCanvas(w = 256, h = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function drawStud(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, strength = 0.16) {
  // Subtle recessed ring shadow
  ctx.beginPath();
  ctx.arc(cx, cy + 2, r + 2, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(0,0,0,${strength})`;
  ctx.fill();

  // Top highlight rim
  const grad = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.28, r * 0.1, cx, cy, r);
  grad.addColorStop(0, `rgba(255,255,255,${strength * 1.4})`);
  grad.addColorStop(0.7, `rgba(255,255,255,${strength * 0.25})`);
  grad.addColorStop(1, `rgba(0,0,0,${strength * 0.55})`);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Crisp inner bevel
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(255,255,255,${strength * 0.9})`;
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function getTiledTexture(
  kind:
    | 'grass'
    | 'studs'
    | 'wood'
    | 'brick'
    | 'stone'
    | 'sand'
    | 'lava'
    | 'checkered'
    | 'grid'
    | 'gold'
    | 'bounce',
  repeatX: number,
  repeatY: number,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const key = `${kind}_${repeatX.toFixed(1)}_${repeatY.toFixed(1)}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);

  if (kind === 'studs' || kind === 'gold') {
    ctx.fillStyle = kind === 'gold' ? '#fde047' : '#ffffff';
    ctx.fillRect(0, 0, 256, 256);
    // Subtle tile seam
    ctx.strokeStyle = 'rgba(0,0,0,0.06)';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, 253, 253);
    const step = 64;
    for (let y = step / 2; y < 256; y += step) {
      for (let x = step / 2; x < 256; x += step) {
        drawStud(ctx, x, y, 16, kind === 'gold' ? 0.14 : 0.18);
      }
    }
  } else if (kind === 'grass') {
    ctx.fillStyle = '#4eb849';
    ctx.fillRect(0, 0, 256, 256);
    // Soft grass color variation speckles
    for (let i = 0; i < 240; i++) {
      const gx = (i * 73) % 256;
      const gy = (i * 137) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(134, 239, 172, 0.22)' : 'rgba(21, 128, 61, 0.16)';
      ctx.fillRect(gx, gy, 8 + (i % 6), 8 + (i % 5));
    }
    const step = 64;
    for (let y = step / 2; y < 256; y += step) {
      for (let x = step / 2; x < 256; x += step) {
        drawStud(ctx, x, y, 15, 0.14);
      }
    }
  } else if (kind === 'sand') {
    ctx.fillStyle = '#f3d999';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 320; i++) {
      const sx = (i * 97) % 256;
      const sy = (i * 53) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(180, 130, 50, 0.16)';
      ctx.fillRect(sx, sy, 5, 5);
    }
  } else if (kind === 'stone') {
    ctx.fillStyle = '#dbe3ec';
    ctx.fillRect(0, 0, 256, 256);
    // Subtle paving stone grid
    const size = 64;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const shade = ((r * 7 + c * 13) % 5) * 4;
        ctx.fillStyle = `rgb(${224 - shade}, ${231 - shade}, ${239 - shade})`;
        ctx.fillRect(c * size + 2, r * size + 2, size - 4, size - 4);
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 2;
        ctx.strokeRect(c * size + 3, r * size + 3, size - 6, size - 6);
      }
    }
  } else if (kind === 'wood') {
    ctx.fillStyle = '#c68b59';
    ctx.fillRect(0, 0, 256, 256);
    const plankH = 64;
    for (let p = 0; p < 4; p++) {
      const y = p * plankH;
      ctx.fillStyle = p % 2 === 0 ? '#c88d5b' : '#bc8251';
      ctx.fillRect(0, y + 2, 256, plankH - 4);
      ctx.fillStyle = 'rgba(92, 54, 24, 0.18)';
      for (let g = 0; g < 6; g++) {
        ctx.fillRect(0, y + 10 + g * 8, 256, 2);
      }
      ctx.fillStyle = 'rgba(65, 38, 16, 0.35)';
      ctx.fillRect(0, y, 256, 3);
      const nailX = p % 2 === 0 ? 128 : 64;
      ctx.fillRect(nailX, y, 3, plankH);
    }
  } else if (kind === 'brick') {
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(0, 0, 256, 256);
    const bh = 64;
    const bw = 128;
    for (let r = 0; r < 4; r++) {
      const offset = r % 2 === 0 ? 0 : 64;
      for (let c = -1; c < 3; c++) {
        const bx = c * bw + offset;
        const by = r * bh;
        ctx.fillStyle = (r + c) % 2 === 0 ? '#d9534f' : '#cc4945';
        ctx.fillRect(bx + 4, by + 4, bw - 8, bh - 8);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(bx + 4, by + 4, bw - 8, 8);
      }
    }
  } else if (kind === 'lava') {
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 40; i++) {
      const lx = (i * 83) % 256;
      const ly = (i * 149) % 256;
      const r = 16 + (i % 24);
      const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, r);
      g.addColorStop(0, i % 2 === 0 ? '#fef08a' : '#facc15');
      g.addColorStop(0.55, '#f97316');
      g.addColorStop(1, 'rgba(185, 28, 28, 0.25)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'checkered') {
    const sq = 64;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#0284c7';
        ctx.fillRect(c * sq, r * sq, sq, sq);
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 250);
  } else if (kind === 'grid') {
    ctx.fillStyle = '#eef2f6';
    ctx.fillRect(0, 0, 256, 256);
    // Clean build grid tile (represents 2×2 stud block unit per repeat)
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 5;
    ctx.strokeRect(2.5, 2.5, 251, 251);
    drawStud(ctx, 64, 64, 16, 0.11);
    drawStud(ctx, 192, 64, 16, 0.11);
    drawStud(ctx, 64, 192, 16, 0.11);
    drawStud(ctx, 192, 192, 16, 0.11);
  } else if (kind === 'bounce') {
    ctx.fillStyle = '#84cc16';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#ecfccb';
    ctx.lineWidth = 14;
    ctx.strokeRect(18, 18, 220, 220);
    // Up chevron / spring target
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(64, 148);
    ctx.lineTo(128, 84);
    ctx.lineTo(192, 148);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(84, 190);
    ctx.lineTo(128, 146);
    ctx.lineTo(172, 190);
    ctx.stroke();
  }

  const tex = finalizeTexture(canvas, repeatX, repeatY, maxAnisotropy, true);
  cache.set(key, tex);
  return tex;
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, spikes: number, outerR: number, innerR: number) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
  ctx.fill();
}

export function getFaceTexture(skinColor: string, face: FaceStyle = 'smile'): THREE.CanvasTexture {
  const key = `face_${skinColor}_${face}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = skinColor;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle rosy cheeks on friendlier faces
  if (face === 'smile' || face === 'wink' || face === 'grin' || face === 'cat' || face === 'starry') {
    ctx.fillStyle = 'rgba(244, 114, 182, 0.28)';
    ctx.beginPath();
    ctx.ellipse(62, 138, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(194, 138, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#1e293b';
  ctx.fillStyle = '#1e293b';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (face === 'cool') {
    // Classic Roblox-style sunglasses
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(42, 86, 78, 46);
    ctx.fillRect(136, 86, 78, 46);
    ctx.fillRect(114, 98, 28, 10);
    // Bridge & temples
    ctx.fillRect(20, 96, 24, 9);
    ctx.fillRect(212, 96, 24, 9);
    // Crisp specular glare stripes
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.moveTo(56, 92);
    ctx.lineTo(74, 92);
    ctx.lineTo(54, 126);
    ctx.lineTo(44, 126);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(150, 92);
    ctx.lineTo(168, 92);
    ctx.lineTo(148, 126);
    ctx.lineTo(138, 126);
    ctx.closePath();
    ctx.fill();
    // Confident smirk
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(96, 168);
    ctx.quadraticCurveTo(136, 180, 168, 156);
    ctx.stroke();
  } else if (face === 'wink') {
    // Left open eye
    ctx.beginPath();
    ctx.ellipse(90, 108, 13, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(95, 101, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Right winking arc
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(166, 114, 16, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    // Cheerful smile
    ctx.beginPath();
    ctx.arc(128, 128, 42, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();
  } else if (face === 'grin') {
    ctx.beginPath();
    ctx.ellipse(90, 104, 13, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(166, 104, 13, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(95, 97, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(171, 97, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Big open D grin
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(128, 140, 44, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(92, 140, 72, 15);
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.ellipse(128, 174, 22, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (face === 'surprised') {
    ctx.beginPath();
    ctx.arc(90, 102, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(166, 102, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(96, 95, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(172, 95, 5.5, 0, Math.PI * 2);
    ctx.fill();
    // Raised eyebrows
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(90, 82, 18, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(166, 82, 18, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    // O mouth
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(128, 162, 18, 22, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (face === 'serious') {
    // Determined brows + narrow eyes
    ctx.beginPath();
    ctx.ellipse(90, 112, 12, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(166, 112, 12, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(68, 86);
    ctx.lineTo(110, 96);
    ctx.moveTo(188, 86);
    ctx.lineTo(146, 96);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(96, 164);
    ctx.lineTo(160, 164);
    ctx.stroke();
  } else if (face === 'cat') {
    ctx.beginPath();
    ctx.ellipse(90, 108, 13, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(166, 108, 13, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(95, 101, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(171, 101, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Cute :3 mouth
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(110, 150, 18, 0, Math.PI * 0.95);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(146, 150, 18, Math.PI * 0.05, Math.PI);
    ctx.stroke();
  } else if (face === 'starry') {
    ctx.fillStyle = '#f59e0b';
    drawStar(ctx, 90, 106, 5, 24, 10);
    drawStar(ctx, 166, 106, 5, 24, 10);
    ctx.fillStyle = '#fef08a';
    drawStar(ctx, 90, 106, 5, 12, 5);
    drawStar(ctx, 166, 106, 5, 12, 5);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 130, 40, Math.PI * 0.14, Math.PI * 0.86);
    ctx.stroke();
  } else {
    // Classic smile
    ctx.beginPath();
    ctx.ellipse(90, 108, 13, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(166, 108, 13, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(95, 101, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(171, 101, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 126, 42, Math.PI * 0.16, Math.PI * 0.84);
    ctx.stroke();
  }

  const tex = finalizeTexture(canvas, 1, 1, 4, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  cache.set(key, tex);
  return tex;
}

export function getShirtTexture(shirtColor: string, style: ShirtStyle = 'plain'): THREE.CanvasTexture {
  const key = `shirt_${shirtColor}_${style}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = shirtColor;
  ctx.fillRect(0, 0, 256, 256);

  if (style === 'striped') {
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    for (let y = 26; y < 256; y += 52) {
      ctx.fillRect(0, y, 256, 20);
    }
  } else if (style === 'hoodie') {
    // Neck opening
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(128, 0, 48, 0, Math.PI);
    ctx.fill();
    // Drawstrings
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(108, 20);
    ctx.lineTo(104, 98);
    ctx.moveTo(148, 20);
    ctx.lineTo(152, 98);
    ctx.stroke();
    // Kangaroo pocket
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath();
    ctx.moveTo(58, 170);
    ctx.lineTo(198, 170);
    ctx.lineTo(212, 238);
    ctx.lineTo(44, 238);
    ctx.closePath();
    ctx.fill();
  } else if (style === 'tux') {
    // Crisp white dress shirt center + dark jacket lapels + bow tie
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(78, 0);
    ctx.lineTo(178, 0);
    ctx.lineTo(152, 165);
    ctx.lineTo(104, 165);
    ctx.closePath();
    ctx.fill();
    // Lapel accent tint using player's shirtColor
    ctx.fillStyle = shirtColor;
    ctx.beginPath();
    ctx.moveTo(76, 0);
    ctx.lineTo(102, 0);
    ctx.lineTo(108, 145);
    ctx.lineTo(66, 90);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(180, 0);
    ctx.lineTo(154, 0);
    ctx.lineTo(148, 145);
    ctx.lineTo(190, 90);
    ctx.closePath();
    ctx.fill();
    // Bow tie
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(128, 36);
    ctx.lineTo(96, 18);
    ctx.lineTo(96, 54);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(128, 36);
    ctx.lineTo(160, 18);
    ctx.lineTo(160, 54);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(120, 26, 16, 20);
    // Buttons
    ctx.fillStyle = '#e2e8f0';
    for (const by of [92, 128, 190]) {
      ctx.beginPath();
      ctx.arc(128, by, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'varsity') {
    // Classic cream sleeves hint & center snap strip + S patch
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 26, 256);
    ctx.fillRect(230, 0, 26, 256);
    ctx.fillRect(122, 0, 12, 256);
    ctx.fillStyle = '#facc15';
    ctx.font = '800 84px "Bricolage Grotesque", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('S', 76, 108);
    // Waistband stripes
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 224, 256, 12);
    ctx.fillRect(0, 242, 256, 8);
  } else if (style === 'flannel') {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let x = 0; x < 256; x += 64) ctx.fillRect(x, 0, 22, 256);
    for (let y = 0; y < 256; y += 64) ctx.fillRect(0, y, 256, 22);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    for (let x = 44; x < 256; x += 64) ctx.fillRect(x, 0, 6, 256);
    for (let y = 44; y < 256; y += 64) ctx.fillRect(0, y, 256, 6);
  } else if (style === 'star') {
    ctx.fillStyle = '#facc15';
    drawStar(ctx, 128, 124, 5, 68, 28);
    ctx.fillStyle = '#fef9c3';
    drawStar(ctx, 128, 124, 5, 36, 15);
  } else if (style === 'checkered') {
    const s = 42.67;
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 6; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? shirtColor : '#ffffff';
        ctx.fillRect(c * s, r * s, s + 1, s + 1);
      }
    }
  } else {
    // Plain tee subtle collar
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(0, 0, 256, 12);
  }

  const tex = finalizeTexture(canvas, 1, 1, 4, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  cache.set(key, tex);
  return tex;
}

export function getPantsTexture(pantsColor: string, style: PantsStyle = 'jeans', skinColor = '#fbd3b0'): THREE.CanvasTexture {
  const key = `pants_${pantsColor}_${style}_${skinColor}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(128, 256);
  ctx.fillStyle = pantsColor;
  ctx.fillRect(0, 0, 128, 256);

  if (style === 'shorts') {
    ctx.fillStyle = skinColor;
    ctx.fillRect(0, 138, 128, 118);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(0, 132, 128, 8);
  } else if (style === 'joggers') {
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillRect(10, 0, 10, 224);
    ctx.fillRect(108, 0, 10, 224);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, 226, 128, 30);
  } else if (style === 'slacks') {
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(61, 0, 6, 256);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, 240, 128, 16);
  } else if (style === 'camo') {
    const blobs = [
      { x: 24, y: 40, r: 26, c: 'rgba(20, 83, 45, 0.55)' },
      { x: 96, y: 80, r: 30, c: 'rgba(120, 53, 15, 0.48)' },
      { x: 30, y: 150, r: 28, c: 'rgba(15, 23, 42, 0.42)' },
      { x: 94, y: 200, r: 24, c: 'rgba(20, 83, 45, 0.55)' },
    ];
    for (const b of blobs) {
      ctx.fillStyle = b.c;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Classic jeans seams + cuffs
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(8, 0, 3, 256);
    ctx.fillRect(117, 0, 3, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(0, 234, 128, 8);
  }

  const tex = finalizeTexture(canvas, 1, 1, 4, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  cache.set(key, tex);
  return tex;
}

export function getNBucksTexture(): THREE.CanvasTexture {
  const key = 'nbucks_token';
  const cached = cache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(0, 0, 256, 256);

  // Outer bright gold ring
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fillStyle = '#facc15';
  ctx.fill();

  // Inner emerald enamel disc
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.fillStyle = '#15803d';
  ctx.fill();

  // Subtle gold inner rim
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Bold "N" emblem for NBucks
  ctx.fillStyle = '#fef9c3';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 132px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.fillText('N', 128, 134);

  const tex = finalizeTexture(canvas, 1, 1, 4, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  cache.set(key, tex);
  return tex;
}

export function getSignTexture(title: string, subtitle: string, bg: string, fg: string): THREE.CanvasTexture {
  const key = `sign_${title}_${bg}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(512, 192);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 192);

  // Subtle toy-brick inner border
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 488, 168);

  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 84px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.fillText(title, 256, subtitle ? 82 : 98);

  if (subtitle) {
    ctx.font = '700 32px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.globalAlpha = 0.88;
    ctx.fillText(subtitle, 256, 142);
    ctx.globalAlpha = 1;
  }

  const tex = finalizeTexture(canvas, 1, 1, 4, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  cache.set(key, tex);
  return tex;
}

export function getSkyTexture(topHex: string, horizonHex: string): THREE.CanvasTexture {
  const key = `sky_${topHex}_${horizonHex}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(64, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.55, horizonHex);
  grad.addColorStop(0.75, '#f0f9ff');
  grad.addColorStop(1, horizonHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 512);

  const tex = finalizeTexture(canvas, 1, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  cache.set(key, tex);
  return tex;
}

export function getContactShadowTexture(): THREE.CanvasTexture {
  const key = 'contact_shadow';
  const cached = cache.get(key);
  if (cached) return cached;

  const [canvas, ctx] = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(15, 23, 42, 0.48)');
  g.addColorStop(0.55, 'rgba(15, 23, 42, 0.18)');
  g.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  const tex = finalizeTexture(canvas, 1, 1, 1, true);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  cache.set(key, tex);
  return tex;
}
