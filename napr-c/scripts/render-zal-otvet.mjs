import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
const dir='.tmp/zal-otvet',skill='/home/claude/.codex/skills/ffmpeg-skill/scripts';
const capture=JSON.parse(readFileSync(`${dir}/capture.json`));
const probes=Array.from({length:4},(_,i)=>JSON.parse(execFileSync('python3',[`${skill}/probe.py`,`${dir}/view-${i}.webm`,'--json'],{encoding:'utf8'})));
const duration=Math.min((capture.end-capture.beginning)/1000,...probes.map(p=>p.duration));
const inputs=probes.flatMap((p,i)=>['-ss',String(Math.max(0,p.duration-duration)),'-i',`${dir}/view-${i}.webm`]);
const layout='0_30|1450_58|1850_58|2250_58';
const filter=`[0:v][1:v][2:v][3:v]xstack=inputs=4:layout=${layout}:fill=0xe8e9e1, pad=2640:960:0:0:0xe8e9e1,setsar=1[v]`;
const args=['-y',...inputs,'-filter_complex',filter,'-map','[v]','-t',String(duration),'-r','25','-c:v','libx264','-preset','veryfast','-crf','19','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart','video/zal-otvet.mp4'];
writeFileSync(`${dir}/render-plan.json`,JSON.stringify({probes,duration,args},null,2));
if(process.argv.includes('--dry-run')){console.log(JSON.stringify({duration,args}));process.exit();}
execFileSync('ffmpeg',args,{stdio:['ignore','ignore','pipe']});
for(const [i,name] of capture.frames.entries()){
 const ins=Array.from({length:4},(_,j)=>['-i',`${dir}/${name}-${j}.png`]).flat();
 execFileSync('ffmpeg',['-y',...ins,'-filter_complex',filter.replace(',setsar=1[v]',',scale=1320:480,setsar=1[v]'),'-map','[v]','-frames:v','1',`${dir}/sheet-${i}.png`],{stdio:['ignore','ignore','pipe']});
}
execFileSync('ffmpeg',['-y','-i',`${dir}/sheet-%d.png`,'-vf','tile=2x3','-frames:v','1','-q:v','2','video/zal-otvet-kadry.jpg'],{stdio:['ignore','ignore','pipe']});
const check=JSON.parse(execFileSync('python3',[`${skill}/check.py`,'video/zal-otvet.mp4','--platform','custom','--no-loudness','--json'],{encoding:'utf8'}));
writeFileSync('video/zal-otvet-checks.json',JSON.stringify({capture,probes,duration,check},null,2));
console.log(JSON.stringify({duration,check:check.ok}));
if(!check.ok)process.exitCode=1;
