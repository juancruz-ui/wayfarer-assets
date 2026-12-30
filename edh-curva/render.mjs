// uso: node render.mjs outDir [scale=0.8] [worker=0] [workers=1] [fps=30] [only=f1,f2,...]
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
import http from 'http'; import fs from 'fs'; import path from 'path';
const [outDir, sc = '0.8', wk = '0', nw = '1', fpsS = '30', only] = process.argv.slice(2); const FPS = +fpsS;
const root = path.dirname(new URL(import.meta.url).pathname); const TL = JSON.parse(fs.readFileSync(path.join(root, 'timeline.json'), 'utf8'));
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(0);
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await br.newPage({ viewport: { width: 1080, height: 1920 } }); pg.on('pageerror', (e) => console.log('[err]', e.message));
await pg.addInitScript(([s, TL]) => { window.TL = TL; window.CFG = { scale: s, tHit: TL.tHit }; }, [+sc, TL]);
await pg.goto(`http://localhost:${srv.address().port}/index.html`); await pg.waitForFunction('window.READY && window.OV', null, { timeout: 180000 }); await pg.evaluate('document.fonts.ready');
// momento real del chapuzón -> placa final
const tSplash = await pg.evaluate(() => { const S = window.SCENE; let a = S.tHit, b = S.tHit + 30; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (S.tau(m) < S.splashT) a = m; else b = m; } return a; });
const tEnd = Math.max(tSplash + 0.75, TL.cta.t1 + 0.1), total = tEnd + 3.2, N = Math.round(total * FPS);
if (+wk === 0) fs.writeFileSync(path.join(root, 'render-info.json'), JSON.stringify({ tSplash, tEnd, total, N, FPS }));
fs.mkdirSync(outDir, { recursive: true });
// etapa visible en cada instante: [stageA, stageB, wipe]
const WIPE = 0.75;
function stageAt(t) {
  const back = TL.intro.tSplit - 0.45; // arranca con el resultado final y vuelve a los colores planos
  if (t < back) return [12, null, 0]; if (t < back + 0.45) return [12, 0, (t - back) / 0.45];
  let st = 0; for (const s of TL.steps) { if (t >= s.t0 + WIPE) st = s.n; else if (t >= s.t0) { const x = (t - s.t0) / WIPE; return [s.n - 1, s.n, x * x * (3 - 2 * x)]; } }
  return [st, null, 0];
}
const frames = only ? only.split(',').map(Number) : [...Array(N).keys()].filter((i) => i % +nw === +wk);
const t0 = Date.now(); let k = 0;
for (const i of frames) { const f = path.join(outDir, `f${String(i).padStart(5, '0')}.jpg`); if (!only && fs.existsSync(f)) continue; const t = i / FPS; const [a, b, w] = stageAt(t);
  await pg.evaluate(([t, a, b, w, tEnd]) => { if (t < tEnd + 0.5) window.SCENE.draw(t, a, b, w); window.OV.set(t, tEnd); }, [t, a, b, w, tEnd]);
  await pg.screenshot({ path: f, type: 'jpeg', quality: 93 }); if (++k % 25 === 0) console.log(`w${wk} ${k}/${frames.length} ${((Date.now() - t0) / k / 1000).toFixed(2)}s/f`); }
console.log('done', wk, N, total.toFixed(2)); await br.close(); srv.close();
