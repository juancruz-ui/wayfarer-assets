// capturas antes/después para el PDF: node cap.mjs
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = path.dirname(new URL(import.meta.url).pathname);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(0);
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await br.newPage({ viewport: { width: 1080, height: 1920 } });
await pg.goto(`http://localhost:${srv.address().port}/index.html`); await pg.waitForFunction('window.READY', null, { timeout: 180000 });
const T = [0, 10, 14, 17.5, 20, 23, 27, 30, 22, 36, 40, 43, 44.5];
const shots = [['tapa', 30, 0, 12, 0.5], ['extra', 47.4, 12, null, 0], ...T.slice(1).map((t, i) => [`p${String(i + 1).padStart(2, '0')}`, t, i, i + 1, 0.5])];
for (const [n, t, a, b, w] of shots) { await pg.evaluate(([t, a, b, w]) => window.SCENE.draw(t, a, b, w), [t, a, b, w]); await pg.locator('#out').screenshot({ path: `pdf/img/${n}.jpg`, type: 'jpeg', quality: 88 }); console.log(n); }
await br.close(); srv.close();
