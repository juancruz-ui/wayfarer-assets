// OJO: el gancho final (vo/hook.mp3, igual al del reel original) se ajustó a mano en timeline.json; este script genera la versión anterior.
// arma timeline.json a partir de las duraciones reales de la locución
import fs from 'fs'; import { execSync } from 'child_process';
const TEMPO = 1.07, GAP = 0.32;
const dur = (f) => +execSync(`ffprobe -v error -show_entries format=duration -of csv=p=0 ${f}`).toString() / TEMPO;
const meta = JSON.parse(fs.readFileSync('vo/meta.json', 'utf8'));
const w = (i, word) => meta.find((m) => m.i === i).words.find((x) => x.text.startsWith(word)).start / TEMPO;
const clips = []; const add = (file, start) => { const d = dur(file); clips.push({ file, start: +start.toFixed(3), dur: +d.toFixed(3) }); return start + d; };
let t = 0.2; const hook = { t0: 0, t1: add('vo/00.mp3', t) + 0.25 };
t = hook.t1 + 0.1; const introStart = t; const introEnd = add('vo/01.mp3', t);
const intro = { t0: introStart, tSplit: introStart + w(1, 'Salió') - 0.08, t1: introEnd + 0.15 };
t = introEnd + 0.4; const steps = [];
for (let n = 1; n <= 12; n++) { const e = add(`vo/${String(n + 1).padStart(2, '0')}.mp3`, t); steps.push({ n, t0: +t.toFixed(3), t1: +(e + GAP).toFixed(3) }); t = e + GAP; }
t += 0.35; const outStart = t; const outEnd = add('vo/14.mp3', t);
const tHit = +(outStart + w(14, 'seguimos') + 0.15).toFixed(3);
const ctaStart = tHit + 2.3; const ctaEnd = add('vo/15.mp3', ctaStart);
fs.writeFileSync('timeline.json', JSON.stringify({ TEMPO, clips, hook, intro, steps, outro: { t0: outStart, tSplit: outStart + w(14, 'seguimos') - 0.06, t1: outEnd + 0.5 }, tHit, cta: { t0: ctaStart, t1: ctaEnd + 0.2 } }, null, 1));
console.log('tHit', tHit, 'ctaEnd', ctaEnd.toFixed(2));
