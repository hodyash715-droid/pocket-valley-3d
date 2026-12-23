import * as THREE from 'three';

/**
 * Realistic picture (computers only): butterflies the size of butterflies, with drawn wings. The same
 * flight as the painted ones (ambientLife.ts); only the wings differ.
 */

/** Four species side by side: the right wings of each, body at the left edge, head up. */
export function butterflyWings(): THREE.CanvasTexture {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S * 4;
  canvas.height = S;
  const g = canvas.getContext('2d')!;
  const kinds = [
    { fore: '#d9701a', hind: '#e08a2c', edge: '#1b120c', vein: 'rgba(25,14,8,0.85)', dots: '#f3ead8' }, // monarch
    { fore: '#2f6fd0', hind: '#4a8fe0', edge: '#131a2e', vein: 'rgba(16,30,70,0.45)', dots: '' }, // blue
    { fore: '#eeeadb', hind: '#e6e0c4', edge: '#4a4640', vein: 'rgba(110,105,80,0.35)', dots: '' }, // white
    { fore: '#e8c33a', hind: '#e2b52c', edge: '#2a2214', vein: 'rgba(60,44,10,0.55)', dots: '#c8502a' }, // swallowtail
  ];
  kinds.forEach((k, i) => {
    g.save();
    g.beginPath();
    g.rect(i * S, 0, S, S);
    g.clip();
    g.translate(i * S, 0);
    const wing = (hind: boolean): void => {
      g.beginPath();
      if (hind) {
        g.moveTo(8, 122);
        g.bezierCurveTo(70, 112, 170, 118, 186, 158);
        g.bezierCurveTo(196, 196, 150, 226, i === 3 ? 122 : 104, i === 3 ? 250 : 232);
        g.bezierCurveTo(70, 226, 26, 190, 8, 138);
      } else {
        g.moveTo(8, 104);
        g.bezierCurveTo(60, 44, 168, 2, 236, 16);
        g.bezierCurveTo(252, 30, 226, 92, 200, 126);
        g.bezierCurveTo(140, 142, 60, 134, 8, 124);
      }
      g.closePath();
    };
    for (const hind of [true, false]) {
      wing(hind);
      g.save();
      g.clip();
      const fill = g.createRadialGradient(8, 116, 10, 8, 116, 240);
      fill.addColorStop(0, k.edge);
      fill.addColorStop(0.16, hind ? k.hind : k.fore);
      fill.addColorStop(1, hind ? k.hind : k.fore);
      g.fillStyle = fill;
      g.fillRect(0, 0, S, S);
      g.strokeStyle = k.vein;
      g.lineWidth = 3;
      for (let v = 0; v < 7; v++) {
        const a = hind ? 0.05 + v * 0.2 : -0.62 + v * 0.115;
        g.beginPath();
        g.moveTo(10, 116);
        g.quadraticCurveTo(10 + Math.cos(a) * 110, 116 + Math.sin(a) * 110, 10 + Math.cos(a + 0.05) * 240, 116 + Math.sin(a + 0.05) * 240);
        g.stroke();
      }
      g.restore();
      wing(hind);
      g.strokeStyle = k.edge;
      g.lineWidth = i === 2 ? 7 : 20;
      g.stroke();
      if (k.dots) {
        g.fillStyle = k.dots;
        for (let d = 0; d < 7; d++) {
          const t = d / 6;
          const x = hind ? 176 - t * 70 : 236 - t * 34, y = hind ? 164 + t * 56 : 28 + t * 88;
          g.beginPath();
          g.arc(x, y, i === 3 ? 6 : 4, 0, 7);
          g.fill();
        }
      }
    }
    g.restore();
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Wings of one butterfly: [across, along, u, v] per corner; `side` = left or right. */
export function wingCorners(kind: number): [number, number, number, number][] {
  const u0 = kind / 4 + 0.002, u1 = (kind + 1) / 4 - 0.002;
  const quad: [number, number, number, number][] = [[0, -1.05, u0, 0], [1.6, -1.05, u1, 0], [1.6, 0.95, u1, 1], [0, 0.95, u0, 1]];
  return [quad[0], quad[1], quad[2], quad[0], quad[2], quad[3]];
}
