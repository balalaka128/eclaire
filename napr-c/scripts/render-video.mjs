import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
const skill=process.env.FFMPEG_SKILL_DIR||'/home/claude/.codex/skills/ffmpeg-skill';
const run=(name,args)=>{
 const result=execFileSync('python3',[`${skill}/scripts/${name}.py`,...args],{encoding:'utf8',stdio:['ignore','pipe','inherit']});
 return JSON.parse(result.replace(/"mtime_ns":\s*(\d+)/g, '"mtime_ns":"$1"'));
};
const checked=[];
for(const [name,aspect] of [['parcours','195:422'],['zal','8:5']]){
 const output=`video/${name}.mp4`;
 run('probe',[`.tmp/${name}.webm`,'--json']);
 run('export',[`.tmp/${name}.webm`,'--preset','youtube','--no-scale','--crf','19','-o',output,'--overwrite','--dry-run','--json']);
 const result=run('export',[`.tmp/${name}.webm`,'--preset','youtube','--no-scale','--crf','19','-o',output,'--overwrite','--json']);
 const identity=result.output_identity;
 const check=run('check',[output,'--platform','custom','--aspect',aspect,'--no-loudness','--expect-identity',`${identity.size}:${identity.mtime_ns}`,'--json']);
 checked.push({output,summary:result.probe||result.summary,check});
 run('look',[output,'--tiles',name==='parcours'?'4x3':'3x2','--width',name==='parcours'?'1560':'1440','--no-timecode','-o',name==='parcours'?'video/kadry.jpg':'video/zal-kadry.jpg','--overwrite','--json']);
 console.log(JSON.stringify({output,ok:check.ok}));
}
writeFileSync('video/media-checks.json',JSON.stringify(checked,null,2));
