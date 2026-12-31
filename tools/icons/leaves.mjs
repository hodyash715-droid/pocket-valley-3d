// node tools/icons/leaves.mjs OUT : takes the drawings of cores.ts and frames.mjs apart into single shapes and
// writes each one as a mask of 256 x 256, so that paint.py can give every one of them volume and a material.
import { createServer } from 'vite';
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { FRAMES } from './frames.mjs';
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = createRequire('/')(process.env.PLAYWRIGHT ?? 'playwright')); }
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const s = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } });
const { CORES } = await s.ssrLoadModule('/tools/icons/cores.ts');
await s.close();
const jobs = {};
for (const [k, draw] of Object.entries(CORES)) jobs['core-' + k] = `<g transform="translate(32 32)">${draw('url(#m)')}</g>`;
for (const [k, f] of Object.entries(FRAMES)) { jobs['back-' + k] = f.back; if (f.front) jobs['front-' + k] = f.front.replace('HEART', CORES.heart('url(#r)')); }
const b = await chromium.launch(); const p = await b.newPage(); const index = {};
for (const [name, svg] of Object.entries(jobs)) {
  const r = await p.evaluate((svg) => {
    document.body.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" style="position:absolute;left:0;top:0">${svg}</svg>`;
    const root = document.querySelector('svg'), list = [], data = [];
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d', { willReadFrequently: true });
    for (const n of root.querySelectorAll('path,circle,ellipse')) {
      let d = n.getAttribute('d');
      if (!d) { const g = (a) => +n.getAttribute(a) || 0, cx = g('cx'), cy = g('cy'), rx = g('rx') || g('r'), ry = g('ry') || g('r'); d = `M${cx - rx} ${cy}A${rx} ${ry} 0 1 1 ${cx + rx} ${cy}A${rx} ${ry} 0 1 1 ${cx - rx} ${cy}Z`; }
      const m = n.getCTM(), path = new Path2D(d), fill = n.getAttribute('fill') || 'none', stroke = n.getAttribute('stroke') || 'none';
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 256, 256); x.setTransform(4 * m.a, 4 * m.b, 4 * m.c, 4 * m.d, 4 * m.e, 4 * m.f);
      x.lineJoin = 'round'; x.lineCap = 'round'; x.lineWidth = +n.getAttribute('stroke-width') || 1;
      if (fill !== 'none') x.fill(path); if (stroke !== 'none') x.stroke(path);
      const px = x.getImageData(0, 0, 256, 256).data, a = new Uint8Array(65536); for (let i = 0; i < 65536; i++) a[i] = px[i * 4 + 3];
      let str = ''; for (let i = 0; i < 65536; i += 8192) str += String.fromCharCode(...a.subarray(i, i + 8192));
      data.push(btoa(str)); list.push({ fill, stroke, w: x.lineWidth, o: +(n.getAttribute('opacity') ?? 1) });
    }
    return { list, data };
  }, svg);
  writeFileSync(`${out}/${name}.bin`, Buffer.concat(r.data.map((d) => Buffer.from(d, 'base64'))));
  index[name] = r.list;
}
writeFileSync(`${out}/index.json`, JSON.stringify(index)); await b.close(); console.log(Object.keys(jobs).length, 'drawings');
writeFileSync(`${out}/frames.json`, JSON.stringify(Object.fromEntries(Object.entries(FRAMES).map(([k, f]) => [k, { scale: f.scale, at: f.at ?? [[32, 32]] }]))));
