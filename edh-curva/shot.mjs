// uso: node shot.mjs out.png t stageA [stageB wipe] [scale]
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
import http from 'http'; import fs from 'fs'; import path from 'path';
const [out, t, a, b, w, sc] = process.argv.slice(2);
const root = path.dirname(new URL(import.meta.url).pathname);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(0);
const port = srv.address().port;
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await br.newPage({ viewport: { width: 1080, height: 1920 } });
pg.on('console', (m) => { const x = m.text(); if (!/GPU stall|GL Driver/.test(x)) console.log('[page]', x.slice(0, 1500)); }); pg.on('pageerror', (e) => console.log('[err]', e.message));
await pg.addInitScript((s) => { window.CFG = { scale: s }; }, +(sc || 1));
await pg.goto(`http://localhost:${port}/index.html`); await pg.waitForFunction('window.READY', null, { timeout: 120000 });
const t0 = Date.now(); await pg.evaluate(([t, a, b, w]) => window.SCENE.draw(t, a, b, w), [+t, +a, b === undefined || b === '-' ? null : +b, +(w || 0)]);
const t1 = Date.now(); await pg.evaluate(([t, a]) => window.SCENE.draw(t + 0.033, a, null, 0), [+t, +a]); console.log('first', t1 - t0, 'ms; second', Date.now() - t1, 'ms');
await pg.locator('#out').screenshot({ path: out }); await br.close(); srv.close();
