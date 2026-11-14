import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {webkit} from 'playwright';
import {execFileSync} from 'node:child_process';
const dir='proverka/ekran',origin=process.env.TEST_ORIGIN||'http://127.0.0.1:5401';
const browser=await webkit.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
try {
 if(process.argv.includes('--video')) {
  await mkdir('/tmp/ekran-video',{recursive:true});
  const context=await browser.newContext({viewport:{width:1440,height:900},recordVideo:{dir:'/tmp/ekran-video',size:{width:1440,height:900}}});
  const page=await context.newPage(),session=`film-${Date.now()}`;
  await page.goto(`${origin}/salle?session=${session}`);await page.locator('.hall[data-ready="true"]').waitFor();
  const samples=[];
  for(let i=0;i<120;i++) {
   if(i===56) {
    const state=await(await context.request.get(`${origin}/api/votes?session=${session}`)).json();
    const response=await context.request.post(`${origin}/api/votes?session=${session}&action=advance`,{headers:{'X-Eclaire-Host':'salle',referer:`${origin}/salle`},data:{question:state.question,choice:'michel'}});assert.equal(response.status(),200);
   }
   if(i===80) {
    const state=await(await context.request.get(`${origin}/api/votes?session=${session}`)).json();
    for(let n=0;n<7;n++)await context.request.post(`${origin}/api/votes?session=${session}&action=send`,{data:{question:state.question,choice:n<5?'type2':'unknown',voterId:`film-${n}`}});
   }
   samples.push(await page.evaluate(()=>{
    const walker=document.querySelector('.michel-walker'),actor=document.querySelector('.michel-hop'),bubble=document.querySelector('.michel-bubble');
    const blockers=[...document.querySelectorAll('.qr-panel,.live-status,.hall-content')];
    const overlaps=[];
    for(const el of [actor,...(bubble.classList.contains('visible')?[bubble]:[])]) {
     const a=el.getBoundingClientRect();
     if(a.left<0||a.right>innerWidth||a.top<0||a.bottom>innerHeight)overlaps.push('viewport');
     for(const other of blockers){const b=other.getBoundingClientRect();if(Math.min(a.right,b.right)>Math.max(a.left,b.left)&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top))overlaps.push(other.className);}
    }
    const scale=new DOMMatrixReadOnly(getComputedStyle(document.querySelector('.michel-figure')).transform).a;
    return {x:walker.getBoundingClientRect().x,scale,height:actor.offsetHeight,speaking:bubble.classList.contains('visible'),stage:document.querySelector('.hall').dataset.stage,overlaps};
   }));
   await page.waitForTimeout(250);
  }
  assert.ok(Math.max(...samples.map(s=>s.x))-Math.min(...samples.map(s=>s.x))>100,'Michel walks');
  assert.ok(samples.some(s=>s.speaking)&&samples.some(s=>!s.speaking),'speech and pauses');
  assert.ok(samples.some(s=>s.stage==='intro')&&samples.some(s=>s.stage==='diagnosis'),'remote transition recorded');
  assert.deepEqual(samples.flatMap(s=>s.overlaps),[]);
  assert.ok(samples.every(s=>Math.abs(s.scale)===1),'turn never squeezes the silhouette');
  assert.ok(samples.some(s=>s.scale===1)&&samples.some(s=>s.scale===-1),'both directions recorded');
  assert.ok(samples.every(s=>s.height>=250&&s.height<=270),'projector character height');
  const video=page.video();await context.close();
  execFileSync('ffmpeg',['-y','-v','error','-i',await video.path(),'-t','30','-an','-c:v','libx264','-preset','fast','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',`${dir}/ekran.mp4`]);
  await writeFile(`${dir}/motion.json`,JSON.stringify(samples,null,2));
  console.log('Recorded 30 seconds, motion + speech + external advance verified');
 } else {
  const page=await browser.newPage({viewport:{width:1800,height:1240},deviceScaleFactor:1});
  const sizes=['1440x900','1920x1080','1440x780','1280x720','390x844'];
  const states=['intro','question-1','question-2','question-3','found','final'];
  const tiles=[];
  for(const size of sizes)for(const state of states){const name=`${size}-${state}`;const data=(await readFile(`${dir}/${name}.png`)).toString('base64');tiles.push(`<figure><img src="data:image/png;base64,${data}"><figcaption>${name}</figcaption></figure>`);}
  await page.setContent(`<style>*{box-sizing:border-box}body{margin:0;padding:12px;background:#0c211a;color:#fff;font:14px sans-serif;display:grid;grid-template-columns:repeat(6,1fr);gap:12px}figure{margin:0;height:230px;background:#18392e;padding:8px}img{display:block;object-fit:contain;width:100%;height:190px}figcaption{padding-top:8px}</style>${tiles.join('')}`);
  await page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
  await page.screenshot({path:`${dir}/list.png`,fullPage:true});await page.close();console.log('Contact sheet: 30 frames');
 }
}finally {await browser.close();}
