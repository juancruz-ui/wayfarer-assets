// mezcla locución + música -> audio.m4a
import fs from 'fs'; import { execFileSync } from 'child_process';
const TL = JSON.parse(fs.readFileSync('timeline.json', 'utf8')); const R = JSON.parse(fs.readFileSync('render-info.json', 'utf8'));
const args = ['-y', '-v', 'error']; const f = []; const mix = [];
TL.clips.forEach((c, i) => { args.push('-i', c.file); f.push(`[${i}:a]atempo=${TL.TEMPO},adelay=${Math.round(c.start * 1000)}:all=1,volume=${process.env.VOL || 1.6}[v${i}]`); mix.push(`[v${i}]`); });
const m = TL.clips.length; args.push('-i', 'vo/music.mp3', '-i', 'vo/music.mp3');
const a = TL.tHit, b = R.tSplash, rest = R.total - b, off = Math.max(0, 60 - rest);
f.push(`[${m}:a]atrim=0:${a + 0.12},afade=t=in:d=0.3,afade=t=out:st=${a - 0.05}:d=0.17,volume=0.16[m1]`);
f.push(`[${m + 1}:a]atrim=${off}:60,asetpts=PTS-STARTPTS,afade=t=in:d=0.25,afade=t=out:st=${rest - 1.3}:d=1.3,volume=0.2,adelay=${Math.round(b * 1000)}:all=1[m2]`);
f.push(`${mix.join('')}[m1][m2]amix=inputs=${m + 2}:normalize=0,alimiter=limit=0.95,apad=whole_dur=${R.total}[out]`);
execFileSync('ffmpeg', [...args, '-filter_complex', f.join(';'), '-map', '[out]', '-t', String(R.total), '-c:a', 'aac', '-b:a', '192k', 'audio.m4a']); console.log('audio ok');
