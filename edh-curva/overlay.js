// Rótulos del reel (estética EDH). Sin animaciones CSS: todo sale del tiempo t, así el render es determinístico.
const TL = window.TL; const ov = document.getElementById('ov');
const STEPS = [
  ['Ruido procedural', 'Procedural noise', 'El gris plano se vuelve asfalto.'],
  ['Mapa de normales', 'Normal map', 'Aparecen las grietas.'],
  ['Mapa de rugosidad', 'Roughness map', 'Separa lo mojado de lo seco.'],
  ['Oclusión ambiental', 'SSAO', 'Oscurece cada rincón.'],
  ['Sombras suaves', 'PCF soft shadows', 'Apoyan el auto en el piso.'],
  ['Malla de alta densidad', 'High-density mesh', 'La caja se vuelve un Fitito.'],
  ['Barniz transparente', 'Clear coat', 'Brillo de verdad en la pintura.'],
  ['Reflejo planar', 'Planar reflection', 'El auto aparece dos veces.'],
  ['Niebla volumétrica', 'Volumetric fog', 'Envuelve la ciudad del fondo.'],
  ['Desenfoque de movimiento', 'Motion blur', 'Ahora sí se siente la velocidad.'],
  ['Resplandor emisivo', 'Emissive bloom', 'Ahora sí quema.'],
  ['Mapeo de tonos ACES', 'ACES tone mapping', 'Lo equilibra todo.'],
];
const el = (cls, html) => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; ov.appendChild(d); return d; };
const shade = el('shade', '');
const brand = el('brand', '<img src="logo-edh-white-crop.png"><span>@ecommercedehermanos</span>');
const bar = el('bar', '<i></i>'.repeat(12));
const hook = el('hook', '<small>THREE.JS + CLAUDE</small>12 palabras para que la IA lo haga <span class="mk">real</span>');
const steps = STEPS.map(([n, e, t], i) => el('step', `<div class="kick">${String(i + 1).padStart(2, '0')} / 12</div><div class="name"><span class="mk">${n}</span></div><div class="en">${e}</div><div class="tag">${t}</div>`));
const caps = [
  [TL.intro.t0, TL.intro.tSplit, '', 'Le pedimos a Claude un Fitito por la costa de Mar del Plata.'],
  [TL.intro.tSplit, TL.intro.t1, '', 'Salió así: <b>colores planos.</b>'],
  [TL.outro.t0, TL.outro.tSplit, 'big', 'Y en la curva…'],
  [TL.outro.tSplit, TL.outro.t1, 'big', 'seguimos <span class="mk">derecho.</span>'],
  [TL.cta.t0, TL.cta.t1, '', 'Comentá <b>CURVA</b> y te mandamos los 12 prompts, listos para copiar.'],
].map(([a, b, c, h]) => ({ a, b, d: el('cap ' + c, h) }));
const end = el('end', '<img src="logo-edh-white-crop.png"><div class="k">LOS 12 PROMPTS, GRATIS</div><h1>Comentá <span class="mk">CURVA</span></h1><p>y te los mandamos por mensaje, listos para copiar y pegar.</p><div class="h">@ecommercedehermanos</div>');
const sat = (x) => Math.max(0, Math.min(1, x)); const ease = (x) => 1 - Math.pow(1 - sat(x), 3);
function show(d, t, a, b, fin = 0.22, fout = 0.16, dy = 26) { const k = ease((t - a) / fin) * sat((b - t) / fout); d.style.opacity = k; d.style.transform = `translateY(${(1 - ease((t - a) / fin)) * dy}px)`; d.style.visibility = k > 0.001 ? 'visible' : 'hidden'; return k; }
window.OV = { set(t, tEnd) {
  show(hook, t, 0.05, TL.hook.t1, 0.18);
  let cur = 0; steps.forEach((d, i) => { const s = TL.steps[i]; show(d, t, s.t0 + 0.05, s.t1 - 0.02); if (t >= s.t0) cur = i + 1; });
  const inSteps = t >= TL.steps[0].t0 - 0.2 && t < TL.steps[11].t1 + 0.1; show(bar, t, TL.steps[0].t0 - 0.2, TL.steps[11].t1 + 0.1, 0.3, 0.2, 0);
  [...bar.children].forEach((b, i) => b.classList.toggle('on', i < cur));
  for (const c of caps) show(c.d, t, c.a, c.b, 0.14, 0.1, 14);
  const e = show(end, t, tEnd, 1e9, 0.45, 1, 0);
  shade.style.opacity = (t < TL.hook.t1 + 0.1 || inSteps) ? 1 : sat(1 - (t - TL.steps[11].t1) / 0.4) * (t > TL.hook.t1 + 0.3 ? 1 : 0);
  brand.style.opacity = 1 - e;
} };
