// tira de etapas: node strip.mjs out.jpg t scale stages...
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
import http from 'http'; import fs from 'fs'; import path from 'path';
const [out, t, sc, ...stages] = process.argv.slice(2); const root = path.dirname(new URL(import.meta.url).pathname);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); }).listen(0);
const br = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await br.newPage({ viewport: { width: 1080, height: 1920 } });
pg.on('console', (m) => { const x = m.text(); if (!/GPU stall|GL Driver/.test(x)) console.log('[page]', x.slice(0, 1200)); }); pg.on('pageerror', (e) => console.log('[err]', e.message));
await pg.addInitScript((s) => { window.CFG = Object.assign({ scale: s }, window.CFGX || {}); }, +sc);
await pg.goto(`http://localhost:${srv.address().port}/index.html?raw=1`); await pg.waitForFunction('window.READY', null, { timeout: 120000 });
const dir = out.replace(/\.jpg$/, ''); fs.mkdirSync(dir, { recursive: true });
for (const st of stages) { const [a, tt] = st.split('@'); await pg.evaluate(([t, a]) => window.SCENE.draw(t, a, null, 0), [+(tt || t), +a]); await pg.locator('#out').screenshot({ path: `${dir}/${st}.png` }); }
await br.close(); srv.close();
