import {readFile,writeFile,rm} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
const source=(await readFile('.work/recording-path.txt','utf8')).trim();
for(const args of [
 ['-y','-i',source,'-c:v','libx264','-preset','medium','-crf','21','-pix_fmt','yuv420p','-movflags','+faststart','-an','video/parcours.mp4'],
 ['-y','-framerate','1','-i','.work/frames/frame-%02d.png','-vf','scale=292:632,tile=4x3:padding=12:margin=16:color=0xf8f6f2','-frames:v','1','-q:v','2','video/kadry.jpg']
]){const r=spawnSync('/usr/bin/ffmpeg',['-hide_banner','-loglevel','error',...args],{stdio:'inherit'});if(r.status)process.exit(r.status);}
const metadata=spawnSync('/usr/bin/ffprobe',['-v','error','-show_entries','format=duration,size:stream=codec_name,width,height,r_frame_rate','-of','json','video/parcours.mp4'],{encoding:'utf8'});
if(metadata.status)process.exit(metadata.status);
const info=JSON.parse(metadata.stdout);if(Number(info.format.duration)>90)throw Error('Recording exceeds 90 seconds.');
await writeFile('video/media-info.json',JSON.stringify(info,null,2));console.log(metadata.stdout);

for(const file of ['.work/frames','.work/recording','.work/recording-path.txt'])await rm(file,{recursive:true,force:true});
