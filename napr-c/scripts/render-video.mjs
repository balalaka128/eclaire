import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
const run = args => execFileSync('/usr/bin/ffmpeg',['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'});
const timeline=JSON.parse(await readFile('.tmp/video-timeline.json','utf8'));
await mkdir('.tmp/frames',{recursive:true});
run(['-i',timeline.source,'-an','-c:v','libx264','-preset','medium','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart','video/parcours.mp4']);
const font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';
const bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf';
for(const [i,frame] of timeline.frames.entries()){
  const n=String(i+1).padStart(2,'0');
  await writeFile(`.tmp/frames/label-${n}.txt`,frame.label.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace('·','/').replace('×','x')+'\n');
  run(['-i',frame.capture,'-frames:v','1','-vf',`pad=390:890:0:46:color=0xf7f5ed,drawtext=fontfile=${font}:textfile=.tmp/frames/label-${n}.txt:text_shaping=0:fontsize=16:fontcolor=0x293b35:x=12:y=15`,`.tmp/frames/${n}.png`]);
}
await writeFile('.tmp/frames/title.txt','ECLAIRE / CARNET DE ROUTE\n');
await writeFile('.tmp/frames/subtitle.txt','Parcours patient / WebKit / 390 x 844 / DPR 3 / 14 novembre 2026\n');
run(['-framerate','1','-start_number','1','-i','.tmp/frames/%02d.png','-vf',`tile=4x3:padding=20:margin=24:color=0xe8e8de,pad=iw:ih+122:0:122:color=0xe8e8de,drawtext=fontfile=${bold}:textfile=.tmp/frames/title.txt:text_shaping=0:fontsize=32:fontcolor=0x293b35:x=24:y=25,drawtext=fontfile=${font}:textfile=.tmp/frames/subtitle.txt:text_shaping=0:fontsize=20:fontcolor=0x4b5c48:x=24:y=78`,'-frames:v','1','-q:v','2','video/kadry.jpg']);
console.log('Créés : video/parcours.mp4 et video/kadry.jpg');
