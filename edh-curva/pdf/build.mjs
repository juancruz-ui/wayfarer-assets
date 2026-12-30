// Genera pdf/doce-palabras-edh.pdf (placas EDH 1080x1350). Uso: node pdf/build.mjs
import { createRequire } from 'module'; const require = createRequire(import.meta.url); const { chromium } = require('playwright');
import fs from 'fs'; import path from 'path';
const dir = path.dirname(new URL(import.meta.url).pathname);
const GRANJA = 'https://www.edhecommerce.com/bots/granja/';
const P = [
  ['Ruido procedural', 'Procedural noise', 'El gris plano se vuelve <span class="mk">asfalto.</span>', 'Agregá ruido procedural (fBm de varias octavas) al color de la ruta, la barranca y el mar. Mezclá dos o tres tonos cercanos según el ruido, a escala grande y chica, para que ninguna superficie se vea de un solo color. Hacelo en el shader, sin imágenes externas.'],
  ['Mapa de normales', 'Normal map', 'Le abre <span class="mk">grietas</span> al asfalto.', 'Generá un mapa de normales a partir del mismo ruido y aplicalo a la piedra y al asfalto. Quiero grietas y granos que reaccionen a la dirección de la luz, sin sumar polígonos. Bajá la intensidad con la distancia para que no parpadee.'],
  ['Mapa de rugosidad', 'Roughness map', 'Separa lo <span class="mk">mojado</span> de lo seco.', 'Usá un mapa de rugosidad en la ruta: asfalto seco cerca de 0.85 y charcos cerca de 0.15, repartidos con ruido a lo largo del camino. Lo mojado va más oscuro y casi plano. Que solo lo mojado refleje el cielo.'],
  ['Oclusión ambiental', 'Ambient occlusion (SSAO)', 'Oscurece <span class="mk">cada rincón.</span>', 'Agregá oclusión ambiental en pantalla (SSAO). Oscurecé las uniones, el espacio debajo de cada auto y el pie de la barranca. Radio corto, intensidad media, con desenfoque para sacar el grano. Que no oscurezca el cielo.'],
  ['Sombras direccionales suaves', 'Soft directional shadows (PCF)', 'Apoyan el auto <span class="mk">en el piso.</span>', 'Cambiá la luz a un sol bajo, de amanecer sobre el mar, y activá sombras direccionales suaves con filtro PCF. Usá un mapa de sombras de 4096 cerca de la cámara y otro para lo lejano. Que cada rueda toque su sombra, sin separación.'],
  ['Malla de alta densidad', 'High-density mesh', 'La caja se vuelve <span class="mk">un Fitito.</span>', 'Reemplazá la caja por una malla de alta densidad: carrocería con esquinas redondeadas y curvas suaves, guardabarros, paragolpes de caño, espejos, manijas, luces y llantas con tornillos. Calculá normales suaves. Mantené el mismo tamaño y la misma posición.'],
  ['Barniz transparente', 'Clear coat', 'Brillo <span class="mk">de verdad</span> en la pintura.', 'Dale a la pintura una capa de barniz transparente (clear coat): color mate abajo y encima una capa lisa que refleja el cielo. El reflejo sube en los bordes con Fresnel. Sumá un brillo chico y fuerte del sol. No lo apliques a vidrio ni a goma.'],
  ['Reflejo planar', 'Planar reflection', 'Te da el auto <span class="mk">dos veces.</span>', 'Agregá un reflejo planar en la ruta: dibujá la escena otra vez con una cámara reflejada sobre el piso y mostrala solo donde está mojado. Estirá el reflejo hacia la cámara, deformalo un poco con el agua y aumentá su fuerza cuando se mira de costado.'],
  ['Niebla volumétrica', 'Volumetric fog', 'Envuelve la <span class="mk">ciudad del fondo.</span>', 'Agregá niebla volumétrica: más densa cerca del mar, con ruido que se mueve, y teñida por el sol cuando la cámara mira hacia él. Los edificios lejanos tienen que perder contraste. Sumá rayos de luz desde el sol.'],
  ['Desenfoque de movimiento', 'Motion blur', 'Ahora sí se siente <span class="mk">la velocidad.</span>', 'Agregá desenfoque de movimiento radial desde el punto de fuga: fuerte en los bordes y en el piso cercano, casi cero en el centro. El auto principal queda nítido. Que la fuerza dependa de la velocidad.'],
  ['Resplandor emisivo', 'Emissive bloom', 'Ahora sí <span class="mk">quema.</span>', 'Hacé emisivas las llamas del nitro y las luces, con valores por encima de 1, y agregá bloom en varios tamaños. El centro de la llama casi blanco, el borde naranja, y que ilumine el piso y la parte de atrás del auto.'],
  ['Mapeo de tonos ACES', 'ACES tone mapping', 'Lo equilibra <span class="mk">todo.</span>', 'Trabajá toda la imagen en HDR y terminá con mapeo de tonos ACES. Ajustá la exposición para que el sol no queme el cielo. Al final, una corrección de color cálida, viñeta leve y un poco de grano.'],
];
const TOTAL = 17; let n = 0; const pp = (x) => String(x).padStart(2, '0');
const pie = (white) => `<div class="pie"><span class="marca"><img src="../logo-edh${white ? '-white' : ''}-crop.png" alt="EDH">@ecommercedehermanos</span><span class="n">${pp(++n)} / ${TOTAL}</span></div>`;
const fw = (w) => `@font-face{font-family:Inter;font-weight:${w};src:url(../node_modules/@fontsource/inter/files/inter-latin-${w}-normal.woff2)}`;
const css = `${[400, 500, 600, 700, 800, 900].map(fw).join('')}
@font-face{font-family:"JetBrains Mono";font-weight:500;src:url(../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2)}
@font-face{font-family:"JetBrains Mono";font-weight:700;src:url(../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2)}
:root{--ink:#0E0B33;--dark:#1A1750;--lila:#A78BFA;--pink:#FF6B9D;--pink-dark:#E63A8F;--paper:#F0EFF5;--line:rgba(167,139,250,.2);--mute:rgba(255,255,255,.74)}
@page{size:1080px 1350px;margin:0}*{box-sizing:border-box;margin:0;padding:0}html,body{background:#fff}
body{font-family:Inter,sans-serif;-webkit-font-smoothing:antialiased;-webkit-print-color-adjust:exact;print-color-adjust:exact}
img{display:block;max-width:100%}a{color:inherit;text-decoration:none}
.hoja{position:relative;width:1080px;height:1350px;overflow:hidden;padding:104px 96px 150px;page-break-after:always;break-after:page}.hoja:last-child{page-break-after:auto;break-after:auto}
.noche{background:radial-gradient(900px 620px at 92% -6%,rgba(107,101,184,.42),transparent 70%),radial-gradient(700px 500px at 0% 100%,rgba(230,58,143,.14),transparent 70%),var(--dark);color:rgba(255,255,255,.92)}
.tinta{background:radial-gradient(800px 500px at 50% 0%,rgba(230,58,143,.16),transparent 70%),var(--ink);color:rgba(255,255,255,.92)}
.papel{background:var(--paper);color:#2a2760}
.kick{display:block;font-size:17px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:#ffd3e3;margin-bottom:18px}.papel .kick{color:var(--pink-dark)}
h1,h2{font-weight:900;letter-spacing:-.045em;line-height:1.02;color:#fff}.papel h2{color:var(--dark)}h2{font-size:60px}
.mk{background:linear-gradient(104deg,transparent 2%,#FF6B9D 2.5%,#FF6B9D 97%,transparent 97.5%);padding:0 .1em;color:#1A1750;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.lead{font-size:25px;line-height:1.5;color:var(--mute);margin-top:22px;max-width:860px}.papel .lead{color:#4a4780}
.pie{position:absolute;left:96px;right:96px;bottom:52px;display:flex;align-items:center;justify-content:space-between;font-size:16px;font-weight:700;letter-spacing:.04em}
.pie .marca{display:flex;align-items:center;gap:14px}.pie img{height:40px;width:auto}
.noche .pie,.tinta .pie{color:rgba(255,255,255,.62)}.papel .pie{color:#6b6890}
.firma{font-size:19px;font-weight:600;color:rgba(255,255,255,.75)}
.portada h1{font-size:104px;margin-top:30px}.portada .sub{font-size:27px;line-height:1.45;color:rgba(255,255,255,.82);margin-top:40px;max-width:840px}.portada .sub b{color:#fff}
.tag{display:inline-block;font-size:15px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;background:#FF6B9D;color:#1A1750;padding:8px 15px;border-radius:9px;transform:rotate(-2deg)}
.paso{display:flex;align-items:center;gap:20px;margin-bottom:22px}.paso .tag{font-size:17px;padding:10px 18px}
.paso small{font-family:"JetBrains Mono",monospace;font-size:17px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--mute)}.papel .paso small{color:#6b6890}
.sub2{font-size:31px;font-weight:800;letter-spacing:-.02em;line-height:1.2;margin-top:18px;color:#fff}.papel .sub2{color:var(--dark)}
.ab{position:relative;margin-top:30px;border-radius:26px;overflow:hidden;height:610px;border:1.5px solid rgba(167,139,250,.35)}
.ab img{width:100%;height:100%;object-fit:cover;object-position:50% 66%}
.ab span{position:absolute;top:18px;font-size:15px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;padding:8px 14px;border-radius:100px}
.ab .con{left:18px;background:#FF6B9D;color:#1A1750}.ab .sin{right:18px;background:rgba(14,11,51,.78);color:#fff}
.portada .ab{height:530px;margin-top:38px}.portada .ab img{object-position:50% 58%}
.prompt{margin-top:28px;background:#0B0928;border:1px solid rgba(167,139,250,.28);border-radius:24px;padding:26px 34px 30px}
.prompt .tag{margin-bottom:16px}.prompt pre{font-family:"JetBrains Mono",monospace;font-size:21px;line-height:1.6;color:#ECEAFB;white-space:pre-wrap}
.lista{list-style:none;margin-top:36px;counter-reset:p}
.lista li{position:relative;padding:24px 0 24px 74px;border-top:1px solid var(--line);font-size:23px;line-height:1.45;color:rgba(255,255,255,.88)}
.lista li b{font-weight:800}.lista q{quotes:"«" "»";font-family:"JetBrains Mono",monospace;font-size:19.5px;display:block;margin-top:12px;background:#0B0928;color:#ECEAFB;border-radius:16px;padding:18px 22px;line-height:1.55}
.papel .lista li{border-top-color:rgba(26,23,80,.12);color:#2a2760}
.lista li::before{counter-increment:p;content:counter(p);position:absolute;left:0;top:22px;width:46px;height:46px;border-radius:50%;background:rgba(255,107,157,.16);color:var(--pink);font-weight:900;font-size:21px;display:flex;align-items:center;justify-content:center}
.papel .lista li::before{background:#fff;color:var(--pink-dark)}
.doce{list-style:none;margin-top:34px}.doce li{display:flex;align-items:baseline;gap:18px;padding:13px 0;border-top:1px solid rgba(26,23,80,.12);font-size:24px;font-weight:800;color:#1A1750;letter-spacing:-.015em}
.doce i{font-style:normal;font-family:"JetBrains Mono",monospace;font-size:17px;font-weight:700;color:var(--pink-dark);width:34px}
.doce em{font-style:normal;margin-left:auto;font-family:"JetBrains Mono",monospace;font-size:16px;font-weight:500;color:#6b6890;letter-spacing:.04em;text-transform:uppercase}
.cta{display:block;margin-top:30px;background:#1A1750;border-radius:24px;padding:28px 34px;color:#fff}
.cta b{display:block;font-size:30px;font-weight:900;letter-spacing:-.03em;line-height:1.15}.cta span{display:block;font-size:20px;color:#d9d6f3;margin-top:8px;line-height:1.4}
.cta u{display:inline-block;text-decoration:none;margin-top:16px;background:#FF6B9D;color:#1A1750;font-weight:900;font-size:21px;padding:12px 20px;border-radius:12px}
.bros{display:grid;grid-template-columns:1fr 1fr;gap:26px;margin-top:40px}
.bro{background:#fff;border-radius:26px;padding:28px 28px 30px;border:1.5px solid #dcd9ea;text-align:center;color:#1A1750}
.bro img{width:170px;height:170px;border-radius:50%;object-fit:cover;margin:0 auto 18px;border:5px solid #FF6B9D}
.bro b{display:block;font-size:34px;font-weight:900;letter-spacing:-.03em}.bro span{display:block;font-size:18px;color:#4a4780;margin-top:6px;line-height:1.4}.bro em{display:block;font-style:normal;font-size:20px;font-weight:800;color:var(--pink-dark);margin-top:12px}
.redes{margin-top:26px;display:grid;grid-template-columns:1fr 1fr;gap:0 34px}.redes div{padding:14px 0;border-top:2px solid rgba(26,23,80,.14)}
.redes b{display:block;font-size:20px;font-weight:900;color:#1A1750}.redes span{display:block;font-size:17px;color:#4a4780;margin-top:2px}
.cierre{margin-top:22px;font-size:20px;color:#4a4780;line-height:1.5}`;
const ab = (img) => `<figure class="ab"><img src="img/${img}.jpg" alt=""><span class="con">Con el prompt</span><span class="sin">Antes</span></figure>`;
const hojas = [];
hojas.push(`<section class="hoja noche portada"><div class="firma">Guía gratis · Ecommerce de Hermanos · three.js + Claude</div>
<h1>12 palabras para que la IA lo haga <span class="mk">real.</span></h1>
<p class="sub">Los <b>12 prompts</b> del Fitito por la costa de Mar del Plata, en orden y listos para copiar.</p>
<figure class="ab"><img src="img/tapa.jpg" alt=""><span class="con">Con las doce</span><span class="sin">Sin las doce</span></figure>${pie(1)}</section>`);
hojas.push(`<section class="hoja papel"><span class="kick">Cómo usarla</span><h2>Cuatro pasos, <span class="mk">sin vueltas.</span></h2>
<ol class="lista">
<li><b>Pedí la escena base.</b> Copiá esto en Claude:<q>Haceme una escena 3D en three.js, en un solo archivo HTML: un Fitito corriendo por la ruta de la costa de Mar del Plata, visto desde atrás, con otros autos adelante y la ciudad al fondo. Colores planos por ahora.</q></li>
<li><b>Mandá un prompt a la vez.</b> Mirá el resultado antes de pasar al siguiente. Si algo se rompe, sabés cuál fue.</li>
<li><b>Cambiá la escena.</b> Donde dice auto, ruta o barranca, poné lo tuyo. La palabra técnica no se toca.</li>
<li><b>Si va lento, pedí esto:</b><q>Bajá la resolución de sombras y reflejos a la mitad y medí los cuadros por segundo.</q></li>
</ol>${pie(0)}</section>`);
P.forEach(([name, en, tagline, prompt], i) => { const k = i % 2 ? 'papel' : 'tinta';
  hojas.push(`<section class="hoja ${k}"><div class="paso"><span class="tag">Prompt ${pp(i + 1)}</span><small>${en}</small></div>
<h2>${name}</h2><p class="sub2">${tagline}</p>${ab('p' + pp(i + 1))}
<div class="prompt"><span class="tag">Copiá y pegá</span><pre>${prompt}</pre></div>${pie(k !== 'papel')}</section>`); });
hojas.push(`<section class="hoja noche"><div class="paso"><span class="tag">Extra</span><small>La curva</small></div>
<h2>El auto <span class="mk">en el aire.</span></h2><p class="sub2">En la curva, seguimos derecho.</p>
<figure class="ab" style="height:520px"><img src="img/extra.jpg" alt="" style="object-position:50% 30%"></figure>
<div class="prompt"><span class="tag">Copiá y pegá</span><pre>Al final, la ruta dobla a la izquierda y el auto sigue derecho. Rompe la baranda y vuela con caída real (gravedad 9.8) en cámara lenta: el tiempo baja al 60 % en el choque y vuelve a subir cerca del agua. Que gire sobre sí mismo con el nitro prendido. Pedazos de baranda y chispas salen con él. Cortá la música en el choque y ponela otra vez al tocar el mar.</pre></div>${pie(1)}</section>`);
hojas.push(`<section class="hoja papel"><span class="kick">Resumen</span><h2>Las doce, <span class="mk">en orden.</span></h2>
<ol class="doce">${P.map(([a, b], i) => `<li><i>${pp(i + 1)}</i>${a}<em>${b}</em></li>`).join('')}</ol>
<a class="cta" href="${GRANJA}"><b>Lo próximo: poné la IA a trabajar en tu negocio.</b><span>Armá tu propia granja de bots, la pantalla donde ves trabajar a cada automatización.</span><u>edhecommerce.com/bots/granja</u></a>${pie(0)}</section>`);
hojas.push(`<section class="hoja papel"><span class="kick">Sobre nosotros</span><h2>Somos Tuti y Juani, <span class="mk">hermanos y socios.</span></h2>
<div class="bros"><div class="bro"><img src="portrait-tuti-square.jpg" alt="Tuti Paneiva"><b>Tuti</b><span>Juan Cruz Paneiva · CEO y co-fundador<br>Lic. en Comunicación Social</span><em>@tutipaneiva</em></div>
<div class="bro"><img src="portrait-juani-square.jpg" alt="Juani Paneiva"><b>Juani</b><span>Juan Ignacio Paneiva · CMO y co-fundador<br>Ingeniero Industrial</span><em>@juanipaneiva</em></div></div>
<div class="redes"><div><b>Ecommerce de Hermanos</b><span>Instagram y TikTok · @ecommercedehermanos</span></div><div><b>Coordenada 0</b><span>Instagram y YouTube · @Coordenada0.podcast</span></div>
<div><b>Nosotros</b><span>@tutipaneiva · @juanipaneiva</span></div><div><b>Wayfarer</b><span>wayfarerarg.com</span></div></div>
<p class="cierre">Si te sirvió, seguinos en estos lugares: publicamos contenido nuevo todas las semanas. 15+ años en ecommerce, 10 construyendo Wayfarer desde cero.</p>
<a class="cta" href="${GRANJA}"><b>Armá tu propia granja de bots.</b><u>edhecommerce.com/bots/granja</u></a>${pie(0)}</section>`);
if (hojas.length !== TOTAL) throw new Error('hojas ' + hojas.length);
const html = `<!doctype html><html lang="es-AR"><head><meta charset="utf-8"><title>12 palabras para que la IA lo haga real · EDH</title><style>${css}</style></head><body>${hojas.join('\n')}</body></html>`;
fs.writeFileSync(path.join(dir, 'curva.html'), html);
const br = await chromium.launch(); const pg = await br.newPage({ viewport: { width: 1080, height: 1350 } });
await pg.goto('file://' + path.join(dir, 'curva.html'), { waitUntil: 'networkidle' }); await pg.evaluate('document.fonts.ready'); await pg.emulateMedia({ media: 'print' });
const over = await pg.evaluate(() => [...document.querySelectorAll('.hoja')].map((h, i) => { const pie = h.querySelector('.pie').getBoundingClientRect().top; const last = Math.max(...[...h.children].filter((c) => !c.classList.contains('pie')).map((c) => c.getBoundingClientRect().bottom)); return [i + 1, Math.round(pie - last)]; }).filter((x) => x[1] < 16));
console.log('hojas con contenido pisando el pie:', JSON.stringify(over));
const out = path.join(dir, 'doce-palabras-edh.pdf'); await pg.pdf({ path: out, width: '1080px', height: '1350px', printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } }); await br.close();
console.log(out, Math.round(fs.statSync(out).size / 1024) + ' KB');
