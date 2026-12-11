import * as THREE from 'three';

export interface WorldTextureSet {
  grass: THREE.CanvasTexture;
  grassBump: THREE.CanvasTexture;
  forestGrass: THREE.CanvasTexture;
  dirtTrail: THREE.CanvasTexture;
  dirtBump: THREE.CanvasTexture;
  cobblestone: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  gymStone: THREE.CanvasTexture;
  stoneBump: THREE.CanvasTexture;
  roofRed: THREE.CanvasTexture;
  roofTerracotta: THREE.CanvasTexture;
  roofBlue: THREE.CanvasTexture;
  roofSlateLab: THREE.CanvasTexture;
  roofBump: THREE.CanvasTexture;
  stuccoWall: THREE.CanvasTexture;
  stuccoBump: THREE.CanvasTexture;
  labWall: THREE.CanvasTexture;
  gymBrick: THREE.CanvasTexture;
  brickBump: THREE.CanvasTexture;
  woodPlanks: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  treeBark: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  whiteFence: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  tallGrassBlade: THREE.CanvasTexture;
  martSign: THREE.CanvasTexture;
  healEmblem: THREE.CanvasTexture;
  gymEmblem: THREE.CanvasTexture;
  woodSign: THREE.CanvasTexture;
  pollenSprite: THREE.CanvasTexture;
  dispose(): void;
}

interface TexturePair {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create 2D canvas context for procedural texture.');
  }
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeat: boolean,
  isColor = true,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 8;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Draws a callback wrapped across tile boundaries for seamless tiling. */
function drawWrapped(
  size: number,
  x: number,
  y: number,
  margin: number,
  draw: (ox: number, oy: number) => void
): void {
  const xs = [x];
  const ys = [y];
  if (x < margin) xs.push(x + size);
  if (x > size - margin) xs.push(x - size);
  if (y < margin) ys.push(y + size);
  if (y > size - margin) ys.push(y - size);
  for (const ox of xs) {
    for (const oy of ys) {
      draw(ox, oy);
    }
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function createGrassPair(seed = 101): TexturePair {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const rand = mulberry32(seed);

  // Rich painterly sunlit Ghibli meadow green (carefully balanced below bloom threshold)
  ctx.fillStyle = '#5fb34a';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  // Layered warm sunlit dapples & lush deep turf pockets
  for (let i = 0; i < 68; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 30 + rand() * 68;
    const warm = rand() > 0.44;
    drawWrapped(size, x, y, r + 4, (ox, oy) => {
      const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, r);
      grad.addColorStop(0, warm ? 'rgba(138, 206, 84, 0.34)' : 'rgba(56, 134, 52, 0.30)');
      grad.addColorStop(1, 'rgba(95, 179, 74, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fill();

      const bGrad = bCtx.createRadialGradient(ox, oy, 0, ox, oy, r);
      bGrad.addColorStop(0, warm ? 'rgba(170,170,170,0.22)' : 'rgba(70,70,70,0.22)');
      bGrad.addColorStop(1, 'rgba(112,112,112,0)');
      bCtx.fillStyle = bGrad;
      bCtx.beginPath();
      bCtx.arc(ox, oy, r, 0, Math.PI * 2);
      bCtx.fill();
    });
  }

  // Painterly curved grass tufts & blade strokes
  const bladeColors = ['#4d9c3b', '#74c454', '#428c35', '#87cf61', '#58aa44', '#97d86c'];
  for (let i = 0; i < 1450; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = 7 + rand() * 14;
    const tilt = (rand() - 0.5) * 7;
    const lw = 1.5 + rand() * 1.4;
    const color = bladeColors[Math.floor(rand() * bladeColors.length)];
    drawWrapped(size, x, y, 20, (ox, oy) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.quadraticCurveTo(ox + tilt * 0.5, oy - h * 0.55, ox + tilt, oy - h);
      ctx.stroke();

      bCtx.strokeStyle = 'rgba(215,215,215,0.45)';
      bCtx.lineWidth = lw;
      bCtx.beginPath();
      bCtx.moveTo(ox, oy);
      bCtx.lineTo(ox + tilt, oy - h);
      bCtx.stroke();
    });
  }

  // Tiny lush 3-leaf clovers
  for (let i = 0; i < 84; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 3.2 + rand() * 2.2;
    const baseAngle = rand() * Math.PI * 2;
    const col = rand() > 0.5 ? '#3d8b35' : '#78ca56';
    drawWrapped(size, x, y, 14, (ox, oy) => {
      ctx.fillStyle = col;
      bCtx.fillStyle = '#c8c8c8';
      for (let k = 0; k < 3; k++) {
        const a = baseAngle + (k * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(ox + Math.cos(a) * r * 0.8, oy + Math.sin(a) * r * 0.8, r * 0.65, 0, Math.PI * 2);
        ctx.fill();
        bCtx.beginPath();
        bCtx.arc(ox + Math.cos(a) * r * 0.8, oy + Math.sin(a) * r * 0.8, r * 0.6, 0, Math.PI * 2);
        bCtx.fill();
      }
    });
  }

  // Delicate meadow wildflowers (daisies, buttercups, pastel sky blossoms)
  const petalPalettes = [
    { petal: '#f6f4e4', center: '#eab838' },
    { petal: '#f5d95e', center: '#d97d1e' },
    { petal: '#fae2ec', center: '#f282a4' },
    { petal: '#cfeaf8', center: '#f2c44c' },
  ];
  for (let i = 0; i < 34; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const pal = petalPalettes[Math.floor(rand() * petalPalettes.length)];
    const pr = 2.6 + rand() * 1.6;
    drawWrapped(size, x, y, 12, (ox, oy) => {
      ctx.fillStyle = pal.petal;
      for (let p = 0; p < 5; p++) {
        const a = (p * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.arc(ox + Math.cos(a) * pr * 1.15, oy + Math.sin(a) * pr * 1.15, pr * 0.72, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = pal.center;
      ctx.beginPath();
      ctx.arc(ox, oy, pr * 0.62, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  return {
    map: finalizeTexture(canvas, true, true),
    bump: finalizeTexture(bCanvas, true, false),
  };
}

export function createGrassTexture(seed = 101): THREE.CanvasTexture {
  const pair = createGrassPair(seed);
  pair.bump.dispose();
  return pair.map;
}

export function createForestGrassTexture(seed = 202): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const rand = mulberry32(seed);

  ctx.fillStyle = '#367c40';
  ctx.fillRect(0, 0, size, size);

  // Mossy shade pockets & sunlit canopy dapples
  for (let i = 0; i < 72; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 28 + rand() * 64;
    const roll = rand();
    drawWrapped(size, x, y, r + 4, (ox, oy) => {
      const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, r);
      if (roll > 0.7) {
        grad.addColorStop(0, 'rgba(130, 198, 86, 0.34)');
      } else if (roll > 0.35) {
        grad.addColorStop(0, 'rgba(32, 92, 44, 0.38)');
      } else {
        grad.addColorStop(0, 'rgba(72, 148, 66, 0.30)');
      }
      grad.addColorStop(1, 'rgba(54, 124, 64, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Lush woodland fern/grass strokes
  const greens = ['#266632', '#47944a', '#63b455', '#1f572b', '#7ec262'];
  for (let i = 0; i < 1400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = 6 + rand() * 13;
    const tilt = (rand() - 0.5) * 7;
    const col = greens[Math.floor(rand() * greens.length)];
    drawWrapped(size, x, y, 18, (ox, oy) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(ox + tilt, oy - h);
      ctx.stroke();
    });
  }

  // Tiny woodland clovers & fallen golden leaves
  for (let i = 0; i < 56; i++) {
    const x = rand() * size;
    const y = rand() * size;
    drawWrapped(size, x, y, 12, (ox, oy) => {
      ctx.fillStyle = rand() > 0.35 ? '#6cc258' : '#d6e388';
      ctx.beginPath();
      ctx.ellipse(ox, oy, 3.2 + rand() * 2.2, 2.0 + rand() * 1.2, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  return finalizeTexture(canvas, true, true);
}

function createDirtTrailPair(seed = 303): TexturePair {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const rand = mulberry32(seed);

  ctx.fillStyle = '#cda96e';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);

  // Soft warm sandy earth mottling & subtle footpath compaction
  for (let i = 0; i < 88; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 24 + rand() * 60;
    const light = rand() > 0.46;
    drawWrapped(size, x, y, r + 4, (ox, oy) => {
      const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, r);
      grad.addColorStop(0, light ? 'rgba(226, 198, 144, 0.40)' : 'rgba(164, 122, 70, 0.32)');
      grad.addColorStop(1, 'rgba(205, 169, 110, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fill();

      const bg = bCtx.createRadialGradient(ox, oy, 0, ox, oy, r);
      bg.addColorStop(0, light ? 'rgba(155,155,155,0.22)' : 'rgba(72,72,72,0.22)');
      bg.addColorStop(1, 'rgba(120,120,120,0)');
      bCtx.fillStyle = bg;
      bCtx.beginPath();
      bCtx.arc(ox, oy, r, 0, Math.PI * 2);
      bCtx.fill();
    });
  }

  // Fine warm soil & quartz sand speckles
  for (let i = 0; i < 2200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const hi = rand() > 0.5;
    ctx.fillStyle = hi ? 'rgba(242, 224, 184, 0.45)' : 'rgba(136, 98, 56, 0.36)';
    ctx.fillRect(x, y, 2.2, 2.2);
    bCtx.fillStyle = hi ? 'rgba(175,175,175,0.3)' : 'rgba(80,80,80,0.3)';
    bCtx.fillRect(x, y, 2.2, 2.2);
  }

  // Sculpted river pebbles with matching bump dome height!
  const pebbleColors = ['#ae9068', '#bfa67f', '#927958', '#d4c3a4', '#a0815b', '#b89f7c'];
  for (let i = 0; i < 210; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 4 + rand() * 8.5;
    const ry = rx * (0.62 + rand() * 0.32);
    const angle = rand() * Math.PI;
    const col = pebbleColors[Math.floor(rand() * pebbleColors.length)];
    drawWrapped(size, x, y, rx + 6, (ox, oy) => {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(angle);
      ctx.fillStyle = 'rgba(98, 70, 38, 0.38)';
      ctx.beginPath();
      ctx.ellipse(1.4, 2.0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(250, 240, 218, 0.42)';
      ctx.beginPath();
      ctx.ellipse(-rx * 0.25, -ry * 0.25, rx * 0.44, ry * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      bCtx.save();
      bCtx.translate(ox, oy);
      bCtx.rotate(angle);
      const bGrad = bCtx.createRadialGradient(0, 0, 0, 0, 0, rx);
      bGrad.addColorStop(0, '#f2f2f2');
      bGrad.addColorStop(0.7, '#c0c0c0');
      bGrad.addColorStop(1, '#585858');
      bCtx.fillStyle = bGrad;
      bCtx.beginPath();
      bCtx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      bCtx.fill();
      bCtx.restore();
    });
  }

  return {
    map: finalizeTexture(canvas, true, true),
    bump: finalizeTexture(bCanvas, true, false),
  };
}

export function createDirtTrailTexture(seed = 303): THREE.CanvasTexture {
  const pair = createDirtTrailPair(seed);
  pair.bump.dispose();
  return pair.map;
}

function createCobblestonePair(seed = 404): TexturePair {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const rand = mulberry32(seed);

  // Recessed warm sandy mortar grout
  ctx.fillStyle = '#8b816d';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#242424';
  bCtx.fillRect(0, 0, size, size);

  const rows = 10;
  const rowH = size / rows;
  const stoneTones = ['#cfc6b4', '#c2b8a3', '#dad1be', '#b8ae99', '#c7bda9', '#d4cab5'];

  for (let r = 0; r < rows; r++) {
    const cols = 7;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const jitterX = (rand() - 0.5) * 6;
      const jitterY = (rand() - 0.5) * 4;
      const x = c * colW + offset + jitterX;
      const y = r * rowH + jitterY;
      const w = colW - 7.5 + (rand() - 0.5) * 3;
      const h = rowH - 7.5 + (rand() - 0.5) * 3;
      const radius = 10 + rand() * 5;
      const tone = stoneTones[Math.floor(rand() * stoneTones.length)];
      const bumpVal = Math.floor(195 + rand() * 48);

      const drawStone = (sx: number, sy: number) => {
        // Grout shadow
        ctx.fillStyle = 'rgba(58, 52, 42, 0.45)';
        roundRect(ctx, sx + 2, sy + 2.6, w, h, radius);
        ctx.fill();

        // Main cobble
        ctx.fillStyle = tone;
        roundRect(ctx, sx, sy, w, h, radius);
        ctx.fill();

        // Sunlit top-left edge highlight
        ctx.strokeStyle = 'rgba(255, 250, 235, 0.45)';
        ctx.lineWidth = 2.2;
        roundRect(ctx, sx + 2, sy + 2, w - 4, h - 4, Math.max(3, radius - 2));
        ctx.stroke();

        // Organic stone pore grain
        ctx.fillStyle = 'rgba(100, 92, 78, 0.16)';
        ctx.beginPath();
        ctx.arc(sx + w * 0.62, sy + h * 0.54, 3.6, 0, Math.PI * 2);
        ctx.fill();

        // Crisp beveled height plateau on bump canvas
        bCtx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
        roundRect(bCtx, sx + 1.5, sy + 1.5, w - 3, h - 3, radius);
        bCtx.fill();
        bCtx.strokeStyle = '#909090';
        bCtx.lineWidth = 3;
        roundRect(bCtx, sx + 1, sy + 1, w - 2, h - 2, radius);
        bCtx.stroke();
      };

      drawStone(x, y);
      if (x < 0) drawStone(x + size, y);
      if (x + w > size) drawStone(x - size, y);
    }
  }

  // Tiny cheerful moss clusters nestled in mortar corners
  for (let i = 0; i < 42; i++) {
    const mx = rand() * size;
    const my = Math.floor(rand() * rows) * rowH;
    ctx.fillStyle = 'rgba(92, 154, 72, 0.55)';
    ctx.beginPath();
    ctx.arc(mx, my, 3 + rand() * 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: finalizeTexture(canvas, true, true),
    bump: finalizeTexture(bCanvas, true, false),
  };
}

export function createCobblestoneTexture(seed = 404): THREE.CanvasTexture {
  const pair = createCobblestonePair(seed);
  pair.bump.dispose();
  return pair.map;
}

function createGymStonePair(seed = 505): TexturePair {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const rand = mulberry32(seed);

  ctx.fillStyle = '#625748';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#282828';
  bCtx.fillRect(0, 0, size, size);

  const tiles = 4;
  const tileSize = size / tiles;
  const tones = ['#9e907a', '#948670', '#aa9c86', '#8d7f6a'];

  for (let r = 0; r < tiles; r++) {
    for (let c = 0; c < tiles; c++) {
      const x = c * tileSize + 4;
      const y = r * tileSize + 4;
      const w = tileSize - 8;
      const h = tileSize - 8;
      ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
      roundRect(ctx, x, y, w, h, 7);
      ctx.fill();

      ctx.strokeStyle = 'rgba(232, 220, 196, 0.36)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5);

      bCtx.fillStyle = '#d8d8d8';
      roundRect(bCtx, x + 2, y + 2, w - 4, h - 4, 6);
      bCtx.fill();

      // Chisel & sandstone mineral flecks
      for (let k = 0; k < 48; k++) {
        const fx = x + 4 + rand() * (w - 8);
        const fy = y + 4 + rand() * (h - 8);
        const hi = rand() > 0.5;
        ctx.fillStyle = hi ? 'rgba(238, 226, 204, 0.24)' : 'rgba(56, 48, 38, 0.24)';
        ctx.fillRect(fx, fy, 3, 3);
        bCtx.fillStyle = hi ? '#efefef' : '#969696';
        bCtx.fillRect(fx, fy, 3, 3);
      }
    }
  }

  return {
    map: finalizeTexture(canvas, true, true),
    bump: finalizeTexture(bCanvas, true, false),
  };
}

export function createGymStoneTexture(seed = 505): THREE.CanvasTexture {
  const pair = createGymStonePair(seed);
  pair.bump.dispose();
  return pair.map;
}

function createShingledRoofPair(
  baseHex: string,
  highlightHex: string,
  shadowHex: string,
  seed: number,
  scalloped = true
): TexturePair {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const rand = mulberry32(seed);

  ctx.fillStyle = shadowHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#222222';
  bCtx.fillRect(0, 0, size, size);

  const rows = 10;
  const cols = 10;
  const rowH = size / rows;
  const colW = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    const y = r * rowH;
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const shadeShift = (rand() - 0.5) * 0.14;

      const drawTile = (tx: number) => {
        ctx.save();
        // Cast lip shadow under each overlapping shingle
        ctx.fillStyle = 'rgba(18, 10, 14, 0.34)';
        if (scalloped) {
          ctx.beginPath();
          ctx.moveTo(tx + 1.5, y);
          ctx.lineTo(tx + colW - 1.5, y);
          ctx.lineTo(tx + colW - 1.5, y + rowH * 0.68);
          ctx.quadraticCurveTo(tx + colW * 0.5, y + rowH + 6, tx + 1.5, y + rowH * 0.68);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(tx + 1.5, y + 3, colW - 3, rowH);
        }

        const grad = ctx.createLinearGradient(tx, y, tx, y + rowH);
        grad.addColorStop(0, highlightHex);
        grad.addColorStop(0.36, baseHex);
        grad.addColorStop(1, shadowHex);
        ctx.fillStyle = grad;

        ctx.beginPath();
        if (scalloped) {
          ctx.moveTo(tx + 1.5, y);
          ctx.lineTo(tx + colW - 1.5, y);
          ctx.lineTo(tx + colW - 1.5, y + rowH * 0.64);
          ctx.quadraticCurveTo(tx + colW * 0.5, y + rowH + 2, tx + 1.5, y + rowH * 0.64);
        } else {
          ctx.rect(tx + 1.5, y, colW - 3, rowH - 2.5);
        }
        ctx.closePath();
        ctx.fill();

        if (shadeShift !== 0) {
          ctx.fillStyle =
            shadeShift > 0
              ? `rgba(255, 248, 232, ${shadeShift.toFixed(2)})`
              : `rgba(18, 12, 22, ${(-shadeShift).toFixed(2)})`;
          ctx.fill();
        }

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.20)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.restore();

        // Bump gradient sloping up from top tuck to thick overlapping bottom edge
        const bGrad = bCtx.createLinearGradient(tx, y, tx, y + rowH);
        bGrad.addColorStop(0, '#5a5a5a');
        bGrad.addColorStop(0.85, '#e8e8e8');
        bGrad.addColorStop(1, '#ffffff');
        bCtx.fillStyle = bGrad;
        bCtx.beginPath();
        if (scalloped) {
          bCtx.moveTo(tx + 2, y + 1);
          bCtx.lineTo(tx + colW - 2, y + 1);
          bCtx.lineTo(tx + colW - 2, y + rowH * 0.64);
          bCtx.quadraticCurveTo(tx + colW * 0.5, y + rowH + 1, tx + 2, y + rowH * 0.64);
        } else {
          bCtx.rect(tx + 2, y + 1, colW - 4, rowH - 3);
        }
        bCtx.closePath();
        bCtx.fill();
      };

      drawTile(x);
      if (x < 0) drawTile(x + size);
      if (x + colW > size) drawTile(x - size);
    }
  }

  return {
    map: finalizeTexture(canvas, true, true),
    bump: finalizeTexture(bCanvas, true, false),
  };
}

export function createShingledRoofTexture(
  baseHex: string,
  highlightHex: string,
  shadowHex: string,
  seed: number,
  scalloped = true
): THREE.CanvasTexture {
  const pair = createShingledRoofPair(baseHex, highlightHex, shadowHex, seed, scalloped);
  pair.bump.dispose();
  return pair.map;
}

function createStuccoWallPair(baseHex = '#f2e8d4', seed = 606): TexturePair {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const rand = mulberry32(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Hand-troweled warm plaster clouds
  for (let i = 0; i < 95; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 24 + rand() * 56;
    const warm = rand() > 0.5;
    drawWrapped(size, x, y, r + 4, (ox, oy) => {
      const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, r);
      grad.addColorStop(0, warm ? 'rgba(255, 252, 244, 0.32)' : 'rgba(202, 182, 148, 0.24)');
      grad.addColorStop(1, 'rgba(242, 232, 212, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ox, oy, r, 0, Math.PI * 2);
      ctx.fill();

      const bg = bCtx.createRadialGradient(ox, oy, 0, ox, oy, r);
      bg.addColorStop(0, warm ? 'rgba(175,175,175,0.28)' : 'rgba(85,85,85,0.28)');
      bg.addColorStop(1, 'rgba(128,128,128,0)');
      bCtx.fillStyle = bg;
      bCtx.beginPath();
      bCtx.arc(ox, oy, r, 0, Math.PI * 2);
      bCtx.fill();
    });
  }

  // Fine plaster mineral sand grain
  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const hi = rand() > 0.5;
    ctx.fillStyle = hi ? 'rgba(255, 255, 255, 0.25)' : 'rgba(168, 150, 122, 0.20)';
    ctx.fillRect(x, y, 2, 2);
    bCtx.fillStyle = hi ? 'rgba(168,168,168,0.3)' : 'rgba(92,92,92,0.3)';
    bCtx.fillRect(x, y, 2, 2);
  }

  // Subtle decorative wainscoting band along base
  ctx.fillStyle = 'rgba(164, 144, 114, 0.22)';
  ctx.fillRect(0, size - 68, size, 68);
  ctx.fillStyle = 'rgba(138, 118, 90, 0.36)';
  ctx.fillRect(0, size - 72, size, 7);

  return {
    map: finalizeTexture(canvas, true, true),
    bump: finalizeTexture(bCanvas, true, false),
  };
}

export function createStuccoWallTexture(baseHex = '#f2e8d4', seed = 606): THREE.CanvasTexture {
  const pair = createStuccoWallPair(baseHex, seed);
  pair.bump.dispose();
  return pair.map;
}

export function createLabWallTexture(seed = 650): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const rand = mulberry32(seed);

  ctx.fillStyle = '#e9eef4';
  ctx.fillRect(0, 0, size, size);

  const planks = 10;
  const h = size / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * h;
    const grad = ctx.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, '#f4f7fb');
    grad.addColorStop(0.84, '#e5ebf2');
    grad.addColorStop(1, '#ccd6e2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, size, h);

    ctx.fillStyle = 'rgba(108, 130, 156, 0.28)';
    ctx.fillRect(0, y + h - 2.5, size, 2.5);
  }

  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(145,162,180,0.14)';
    ctx.fillRect(rand() * size, rand() * size, 2.5, 2.5);
  }

  return finalizeTexture(canvas, true, true);
}

function createGymBrickPair(seed = 707): TexturePair {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const rand = mulberry32(seed);

  ctx.fillStyle = '#4f463a';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#1c1c1c';
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 4;
  const rowH = size / rows;
  const colW = size / cols;
  const rockTones = ['#aa9a82', '#9d8d76', '#b6a68d', '#90806a', '#a3927a'];

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    const y = r * rowH;
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const tone = rockTones[Math.floor(rand() * rockTones.length)];
      const bv = Math.floor(185 + rand() * 55);
      const drawBrick = (bx: number) => {
        ctx.fillStyle = tone;
        roundRect(ctx, bx + 4, y + 4, colW - 8, rowH - 8, 5);
        ctx.fill();

        ctx.fillStyle = 'rgba(244, 232, 210, 0.34)';
        ctx.fillRect(bx + 6, y + 5, colW - 12, 5);
        ctx.fillStyle = 'rgba(48, 40, 30, 0.36)';
        ctx.fillRect(bx + 6, y + rowH - 10, colW - 12, 5);

        bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        roundRect(bCtx, bx + 4, y + 4, colW - 8, rowH - 8, 5);
        bCtx.fill();

        for (let d = 0; d < 22; d++) {
          const dx = bx + 8 + rand() * (colW - 16);
          const dy = y + 8 + rand() * (rowH - 16);
          const hi = rand() > 0.5;
          ctx.fillStyle = hi ? 'rgba(246, 236, 214, 0.24)' : 'rgba(58, 48, 36, 0.24)';
          ctx.fillRect(dx, dy, 3.2, 3.2);
          bCtx.fillStyle = hi ? '#ffffff' : '#808080';
          bCtx.fillRect(dx, dy, 3.2, 3.2);
        }
      };
      drawBrick(x);
      if (x < 0) drawBrick(x + size);
      if (x + colW > size) drawBrick(x - size);
    }
  }

  return {
    map: finalizeTexture(canvas, true, true),
    bump: finalizeTexture(bCanvas, true, false),
  };
}

export function createGymBrickTexture(seed = 707): THREE.CanvasTexture {
  const pair = createGymBrickPair(seed);
  pair.bump.dispose();
  return pair.map;
}

function createWoodPlanksPair(seed = 808): TexturePair {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const rand = mulberry32(seed);

  ctx.fillStyle = '#bc864c';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#b4b4b4';
  bCtx.fillRect(0, 0, size, size);

  const planks = 6;
  const plankH = size / planks;
  const tones = ['#c58e53', '#b88248', '#ce975c', '#b07a43', '#bf894e', '#c99256'];

  for (let i = 0; i < planks; i++) {
    const y = i * plankH;
    ctx.fillStyle = tones[i % tones.length];
    ctx.fillRect(0, y, size, plankH - 4);
    bCtx.fillStyle = `rgb(${190 + (i % 3) * 14},${190 + (i % 3) * 14},${190 + (i % 3) * 14})`;
    bCtx.fillRect(0, y + 2, size, plankH - 6);

    // Rich curved honey-oak grain fibers
    for (let g = 0; g < 36; g++) {
      const gy = y + 5 + rand() * (plankH - 12);
      const dark = rand() > 0.48;
      ctx.strokeStyle = dark ? 'rgba(128, 76, 32, 0.26)' : 'rgba(242, 206, 152, 0.25)';
      ctx.lineWidth = 1.6 + rand() * 1.8;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      const c1 = gy + (rand() - 0.5) * 8;
      const c2 = gy + (rand() - 0.5) * 8;
      ctx.bezierCurveTo(size * 0.33, c1, size * 0.66, c2, size, gy);
      ctx.stroke();

      bCtx.strokeStyle = dark ? 'rgba(90,90,90,0.34)' : 'rgba(235,235,235,0.28)';
      bCtx.lineWidth = 1.5;
      bCtx.beginPath();
      bCtx.moveTo(0, gy);
      bCtx.bezierCurveTo(size * 0.33, c1, size * 0.66, c2, size, gy);
      bCtx.stroke();
    }

    // Deep plank seam groove
    ctx.fillStyle = '#6c4521';
    ctx.fillRect(0, y + plankH - 4, size, 4);
    bCtx.fillStyle = '#181818';
    bCtx.fillRect(0, y + plankH - 4, size, 4);

    // Sunlit bevel edge
    ctx.fillStyle = 'rgba(255, 232, 192, 0.28)';
    ctx.fillRect(0, y + 2, size, 3);

    // End joint & wrought-iron nails
    const jointX = ((i * 179 + 84) % (size - 80)) + 40;
    ctx.fillStyle = '#6c4521';
    ctx.fillRect(jointX, y, 4, plankH);
    bCtx.fillStyle = '#1c1c1c';
    bCtx.fillRect(jointX, y, 4, plankH);

    ctx.fillStyle = '#4e3218';
    bCtx.fillStyle = '#404040';
    for (const nx of [jointX - 11, jointX + 14]) {
      for (const ny of [y + plankH * 0.28, y + plankH * 0.72]) {
        ctx.beginPath();
        ctx.arc(nx, ny, 3.2, 0, Math.PI * 2);
        ctx.fill();
        bCtx.beginPath();
        bCtx.arc(nx, ny, 3.2, 0, Math.PI * 2);
        bCtx.fill();
      }
    }
  }

  return {
    map: finalizeTexture(canvas, true, true),
    bump: finalizeTexture(bCanvas, true, false),
  };
}

export function createWoodPlanksTexture(seed = 808): THREE.CanvasTexture {
  const pair = createWoodPlanksPair(seed);
  pair.bump.dispose();
  return pair.map;
}

function createTreeBarkPair(seed = 824): TexturePair {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const [bCanvas, bCtx] = makeCanvas(size, size);
  const rand = mulberry32(seed);

  ctx.fillStyle = '#6f4a2a';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  // Sculpted vertical bark ridges & warm moss highlights
  for (let i = 0; i < 64; i++) {
    const x = rand() * size;
    const w = 4 + rand() * 9;
    const dark = rand() > 0.5;
    drawWrapped(size, x, size * 0.5, w + 4, (ox) => {
      ctx.fillStyle = dark ? '#56371e' : '#855a36';
      ctx.beginPath();
      ctx.moveTo(ox, 0);
      ctx.bezierCurveTo(ox + (rand() - 0.5) * 8, size * 0.33, ox + (rand() - 0.5) * 8, size * 0.66, ox, size);
      ctx.lineWidth = w;
      ctx.strokeStyle = dark ? 'rgba(66, 40, 20, 0.7)' : 'rgba(146, 102, 62, 0.55)';
      ctx.stroke();

      bCtx.beginPath();
      bCtx.moveTo(ox, 0);
      bCtx.lineTo(ox, size);
      bCtx.lineWidth = w;
      bCtx.strokeStyle = dark ? 'rgba(32,32,32,0.75)' : 'rgba(225,225,225,0.65)';
      bCtx.stroke();
    });
  }

  // Subtle green lichen flecks on tree bark
  for (let i = 0; i < 16; i++) {
    const mx = rand() * size;
    const my = rand() * size;
    ctx.fillStyle = 'rgba(92, 134, 62, 0.35)';
    ctx.beginPath();
    ctx.ellipse(mx, my, 4 + rand() * 5, 2.5 + rand() * 3, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: finalizeTexture(canvas, true, true),
    bump: finalizeTexture(bCanvas, true, false),
  };
}

export function createWhiteFenceTexture(seed = 850): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const rand = mulberry32(seed);

  ctx.fillStyle = '#edece4';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(255, 255, 255, 0.45)' : 'rgba(192, 188, 176, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rand() - 0.5) * 3, size);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(168, 164, 154, 0.32)';
  ctx.fillRect(size * 0.5 - 1.5, 0, 3, size);
  ctx.fillRect(size - 3, 0, 3, size);

  return finalizeTexture(canvas, true, true);
}

export function createWaterTexture(seed = 909): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const rand = mulberry32(seed);

  const bg = ctx.createLinearGradient(0, 0, 0, size);
  bg.addColorStop(0, '#2c9ee0');
  bg.addColorStop(0.5, '#3cb5ec');
  bg.addColorStop(1, '#2c9ee0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 34; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 24 + rand() * 34;
    const ry = 10 + rand() * 14;
    drawWrapped(size, x, y, rx + 4, (ox, oy) => {
      const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, rx);
      grad.addColorStop(0, rand() > 0.45 ? 'rgba(118, 224, 255, 0.34)' : 'rgba(30, 128, 196, 0.28)');
      grad.addColorStop(1, 'rgba(60, 181, 236, 0)');
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
  }

  for (let row = 0; row < 10; row++) {
    const baseY = (row / 10) * size;
    const phase = rand() * Math.PI * 2;
    const amp = 4 + rand() * 4;
    ctx.strokeStyle = row % 2 === 0 ? 'rgba(204, 248, 255, 0.48)' : 'rgba(150, 232, 255, 0.36)';
    ctx.lineWidth = row % 2 === 0 ? 2.4 : 1.6;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 4) {
      const y = (baseY + Math.sin((x / size) * Math.PI * 4 + phase) * amp + size) % size;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  return finalizeTexture(canvas, true, true);
}

export function createTallGrassBladeTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  const blades = [
    { x0: 44, tipX: 12, tipY: 74, w: 22, c1: '#185e2d', c2: '#46a83f' },
    { x0: 68, tipX: 34, tipY: 38, w: 24, c1: '#1d6e35', c2: '#5ac249' },
    { x0: 94, tipX: 68, tipY: 22, w: 26, c1: '#175a2b', c2: '#45a63e' },
    { x0: 124, tipX: 118, tipY: 10, w: 28, c1: '#1e7637', c2: '#6ad250' },
    { x0: 152, tipX: 176, tipY: 24, w: 26, c1: '#196430', c2: '#50b644' },
    { x0: 178, tipX: 216, tipY: 46, w: 24, c1: '#1f7036', c2: '#62c84d' },
    { x0: 204, tipX: 244, tipY: 82, w: 22, c1: '#165629', c2: '#429e3a' },
    // Crisp sunlit foreground shoots
    { x0: 84, tipX: 52, tipY: 92, w: 23, c1: '#24823d', c2: '#7ade5a' },
    { x0: 132, tipX: 142, tipY: 74, w: 24, c1: '#268840', c2: '#86e463' },
    { x0: 168, tipX: 200, tipY: 96, w: 22, c1: '#237f3c', c2: '#75d656' },
  ];

  for (const b of blades) {
    const grad = ctx.createLinearGradient(b.x0, size, b.tipX, b.tipY);
    grad.addColorStop(0, b.c1);
    grad.addColorStop(0.65, b.c2);
    grad.addColorStop(1, '#a2ea70');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(b.x0 - b.w * 0.5, size);
    ctx.quadraticCurveTo(
      (b.x0 + b.tipX) * 0.5 - b.w * 0.35,
      (size + b.tipY) * 0.45,
      b.tipX,
      b.tipY
    );
    ctx.quadraticCurveTo(
      (b.x0 + b.tipX) * 0.5 + b.w * 0.35,
      (size + b.tipY) * 0.5,
      b.x0 + b.w * 0.5,
      size
    );
    ctx.closePath();
    ctx.fill();

    // Sunlit central leaf midrib
    ctx.strokeStyle = 'rgba(218, 255, 178, 0.42)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(b.x0, size - 6);
    ctx.quadraticCurveTo((b.x0 + b.tipX) * 0.5, (size + b.tipY) * 0.48, b.tipX, b.tipY + 8);
    ctx.stroke();
  }

  return finalizeTexture(canvas, false, true);
}

export function createMartSignTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#f0b24a');
  grad.addColorStop(1, '#b8741f');
  ctx.fillStyle = grad;
  roundRect(ctx, 8, 8, 496, 240, 32);
  ctx.fill();

  ctx.strokeStyle = '#f4f8ff';
  ctx.lineWidth = 14;
  roundRect(ctx, 20, 20, 472, 216, 24);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(32, 32, 448, 68);

  ctx.font = '900 132px "Trebuchet MS", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(74, 40, 12, 0.48)';
  ctx.fillText('SHOP', 262, 140);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('SHOP', 256, 132);

  return finalizeTexture(canvas, false, true);
}

export function createHealEmblemTexture(): THREE.CanvasTexture {
  // Pocket Valley Healing Grove emblem: a heart cupped by two leaves on a cream disc.
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2f8a5a';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#4cbf7a';
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(128, 170);
    ctx.rotate(side * 0.9);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(side * 38, -40, 0, -92);
    ctx.quadraticCurveTo(-side * 38, -40, 0, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#ff6f8e';
  ctx.beginPath();
  ctx.moveTo(128, 160);
  ctx.bezierCurveTo(70, 118, 92, 70, 128, 98);
  ctx.bezierCurveTo(164, 70, 186, 118, 128, 160);
  ctx.fill();
  return finalizeTexture(canvas, false, true);
}

export function createGymEmblemTexture(): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#968772';
  ctx.beginPath();
  ctx.arc(cx, cy, 244, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#625543';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, 236, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#d4aa5a';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 205, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#857865';
  ctx.beginPath();
  ctx.arc(cx, cy, 194, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#d4aa5a';
  ctx.fillRect(62, cy - 8, 388, 16);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#c89e4b';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const r = 92;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5c4c37';
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = '#e7cf8e';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const r = 54;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(92, 78, 60, 0.65)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 54, Math.sin(a) * 54);
    ctx.lineTo(Math.cos(a) * 92, Math.sin(a) * 92);
    ctx.stroke();
  }
  ctx.restore();

  return finalizeTexture(canvas, false, true);
}

export function createWoodSignTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 128);
  const rand = mulberry32(991);

  ctx.fillStyle = '#a4703d';
  ctx.fillRect(0, 0, 256, 128);

  for (let i = 0; i < 48; i++) {
    const y = rand() * 128;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(110, 68, 30, 0.28)' : 'rgba(224, 178, 120, 0.26)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y + (rand() - 0.5) * 4);
    ctx.stroke();
  }

  ctx.strokeStyle = '#68411d';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 118);

  ctx.fillStyle = '#efe0bc';
  roundRect(ctx, 20, 18, 216, 92, 6);
  ctx.fill();

  ctx.fillStyle = '#5c4328';
  ctx.fillRect(38, 36, 140, 8);
  ctx.fillRect(38, 56, 178, 6);
  ctx.fillRect(38, 72, 162, 6);
  ctx.fillRect(38, 88, 115, 6);

  return finalizeTexture(canvas, false, true);
}

export function createPollenSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const [canvas, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 253, 224, 1)');
  grad.addColorStop(0.38, 'rgba(255, 232, 125, 0.85)');
  grad.addColorStop(0.75, 'rgba(255, 210, 80, 0.25)');
  grad.addColorStop(1, 'rgba(255, 210, 80, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(32, 32, 30, 0, Math.PI * 2);
  ctx.fill();

  return finalizeTexture(canvas, false, true);
}

export function createWorldTextures(): WorldTextureSet {
  const grassPair = createGrassPair(101);
  const forestGrass = createForestGrassTexture(202);
  const dirtPair = createDirtTrailPair(303);
  const cobblePair = createCobblestonePair(404);
  const gymStonePair = createGymStonePair(505);
  const roofRedPair = createShingledRoofPair('#3f9e6e', '#6cc493', '#236347', 610, true);
  const roofTerracotta = createShingledRoofTexture('#cb5538', '#e67d5a', '#94321c', 612, true);
  const roofBlue = createShingledRoofTexture('#e0a23a', '#f2c46b', '#a8701c', 614, true);
  const roofSlateLab = createShingledRoofTexture('#567796', '#7a9cba', '#39526b', 616, false);
  const stuccoPair = createStuccoWallPair('#f2e8d4', 606);
  const labWall = createLabWallTexture(650);
  const gymBrickPair = createGymBrickPair(707);
  const woodPair = createWoodPlanksPair(808);
  const barkPair = createTreeBarkPair(824);
  const whiteFence = createWhiteFenceTexture(850);
  const water = createWaterTexture(909);
  const tallGrassBlade = createTallGrassBladeTexture();
  const martSign = createMartSignTexture();
  const healEmblem = createHealEmblemTexture();
  const gymEmblem = createGymEmblemTexture();
  const woodSign = createWoodSignTexture();
  const pollenSprite = createPollenSpriteTexture();

  const all: THREE.Texture[] = [
    grassPair.map,
    grassPair.bump,
    forestGrass,
    dirtPair.map,
    dirtPair.bump,
    cobblePair.map,
    cobblePair.bump,
    gymStonePair.map,
    gymStonePair.bump,
    roofRedPair.map,
    roofRedPair.bump,
    roofTerracotta,
    roofBlue,
    roofSlateLab,
    stuccoPair.map,
    stuccoPair.bump,
    labWall,
    gymBrickPair.map,
    gymBrickPair.bump,
    woodPair.map,
    woodPair.bump,
    barkPair.map,
    barkPair.bump,
    whiteFence,
    water,
    tallGrassBlade,
    martSign,
    healEmblem,
    gymEmblem,
    woodSign,
    pollenSprite,
  ];

  return {
    grass: grassPair.map,
    grassBump: grassPair.bump,
    forestGrass,
    dirtTrail: dirtPair.map,
    dirtBump: dirtPair.bump,
    cobblestone: cobblePair.map,
    cobbleBump: cobblePair.bump,
    gymStone: gymStonePair.map,
    stoneBump: gymStonePair.bump,
    roofRed: roofRedPair.map,
    roofTerracotta,
    roofBlue,
    roofSlateLab,
    roofBump: roofRedPair.bump,
    stuccoWall: stuccoPair.map,
    stuccoBump: stuccoPair.bump,
    labWall,
    gymBrick: gymBrickPair.map,
    brickBump: gymBrickPair.bump,
    woodPlanks: woodPair.map,
    woodBump: woodPair.bump,
    treeBark: barkPair.map,
    barkBump: barkPair.bump,
    whiteFence,
    water,
    tallGrassBlade,
    martSign,
    healEmblem,
    gymEmblem,
    woodSign,
    pollenSprite,
    dispose(): void {
      for (const tex of all) {
        tex.dispose();
      }
    },
  };
}
