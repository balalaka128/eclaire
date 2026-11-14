import fs from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
function run(command,args){const r=spawnSync(command,args,{encoding:'utf8'});if(r.status!==0)throw new Error(`${command}: ${r.stderr}`);return r.stdout;}
run('/usr/bin/ffmpeg',['-y','-i','.tmp/parcours.webm','-an','-c:v','libx264','-preset','medium','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart','video/parcours.mp4']);
const frames=JSON.parse(await fs.readFile('.tmp/frames/index.json','utf8'));
const inputs=frames.flatMap(f=>['-i',`.tmp/frames/${f.name}.png`]);
const font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';
const filters=frames.map((f,i)=>`[${i}:v]pad=414:900:12:44:color=0xfaf5ec,drawtext=fontfile=${font}:text='${f.name}':fontsize=17:fontcolor=0x604c3d:x=14:y=13[v${i}]`);
const layout=frames.map((_,i)=>`${i%4*414}_${Math.floor(i/4)*900}`).join('|');
filters.push(`${frames.map((_,i)=>`[v${i}]`).join('')}xstack=inputs=${frames.length}:layout=${layout}[out]`);
run('/usr/bin/ffmpeg',['-y',...inputs,'-filter_complex',filters.join(';'),'-map','[out]','-frames:v','1','-q:v','2','video/kadry.jpg']);
const probe=JSON.parse(run('/usr/bin/ffprobe',['-v','quiet','-print_format','json','-show_format','-show_streams','video/parcours.mp4']));
if(+probe.format.duration>90)throw Error('Video exceeds 90 seconds');
if(probe.streams[0].width!==390||probe.streams[0].height!==844)throw Error('Video dimensions do not match 390×844');
await fs.writeFile('video/recording.json',JSON.stringify({browser:'WebKit',viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,durationSeconds:+probe.format.duration,frames:frames.length,videoBytes:+probe.format.size},null,2));
console.log(`Ready: ${probe.format.duration}s, 390×844, ${frames.length} frames.`);
