import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {webkit} from 'playwright';
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:4344';
const baseline=process.argv.includes('--baseline');
const dir='proverka/zal-telefon';await mkdir(dir,{recursive:true});
const browser=await webkit.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
const errors=[],results=[];
const before=baseline?null:await readFile(`${dir}/baseline.json`,'utf8').then(JSON.parse).catch(error=>{if(error.code==='ENOENT')return null;throw error;});
try{
 for(const viewport of [{width:390,height:844},{width:390,height:660},{width:1440,height:900},{width:1920,height:1080}].filter(v=>!process.env.LAYOUT_VIEWPORT||`${v.width}x${v.height}`===process.env.LAYOUT_VIEWPORT)){
  const context=await browser.newContext({viewport,isMobile:viewport.width<760,hasTouch:viewport.width<760});
  if(origin.startsWith('https:'))await context.route('**/*',async route=>route.fulfill({response:await route.fetch()}));
  const page=await context.newPage();page.setDefaultTimeout(20000);
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const session=`layout-${viewport.width}-${viewport.height}-${Date.now()}`;
  await page.goto(`${origin}/salle?session=${session}`,{waitUntil:'networkidle'});
  const ready=()=>page.locator('.host-next:enabled').waitFor();
  const click=selector=>baseline?page.locator(selector).evaluate(el=>el.click()):page.locator(selector).click();
  await ready();
  for(const [index,stage] of ['intro','diagnosis','age','city','done'].entries()){
   if(index){
    if(index>1)await click(`[data-answer="${['','michel','type2','55','lyon'][index]}"]`);
    await ready();await click('.host-next');
    if(stage==='done')await page.locator('.hall.complete .study-card').first().waitFor();else await ready();
   }
   if(stage==='diagnosis'){
    const response=await context.request.post(`${origin}/api/votes?session=${session}&action=send`,{data:{question:(await (await context.request.get(`${origin}/api/votes?session=${session}`)).json()).question,choice:'type2',voterId:'layout-voter'}});
    assert.equal(response.status(),200);
    await page.waitForFunction(()=>document.querySelector('.vote-total').textContent.includes('1'));
   }
   await page.waitForLoadState('networkidle');await page.waitForTimeout(1600);
   await page.evaluate(async()=>{await document.fonts.ready;scrollTo(0,0);});
   const layout=await page.evaluate(()=>{
    const visible=el=>{for(let p=el;p;p=p.parentElement){const s=getComputedStyle(p);if(s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0)return false;}const r=el.getBoundingClientRect();return r.width>0&&r.height>0;};
    const rect=el=>{const r=el.getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height};};
    const label=el=>el.tagName.toLowerCase()+'.'+String(el.className||'').trim().replaceAll(' ','.');
    const overlaps=[];
    const compare=items=>{for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){
     const a=items[i],b=items[j];if(a.el===b.el||a.el.contains(b.el)||b.el.contains(a.el))continue;
     const w=Math.min(a.r.x+a.r.width,b.r.x+b.r.width)-Math.max(a.r.x,b.r.x),h=Math.min(a.r.y+a.r.height,b.r.y+b.r.height)-Math.max(a.r.y,b.r.y);
     if(w>2&&h>2)overlaps.push({a:a.name,b:b.name,width:w,height:h});
    }};
    const blocks=[...document.querySelectorAll('.journey>header,.hall-intro,.counter-wrap,.hall-question,.qr-panel,.host-controls,.host-reset,.pocket-host,.connection,.results')].filter(visible).map(el=>({el,r:rect(el),name:label(el)}));
    // Projector containers deliberately span empty space beside their content.
    // On phones the column itself must also remain disjoint.
    if(innerWidth<=760)compare(blocks);
    // Compare actual text line boxes, interactive targets and QR, excluding
    // intentional parent/child containment, full-card hit targets and clipped numeral strips.
    const atoms=[...document.querySelectorAll('.hall button:not(.card-hit-area),.hall a,.qr-code,.digits')].filter(visible).map(el=>({el,r:rect(el),name:label(el)}));
    const walker=document.createTreeWalker(document.querySelector('.hall'),NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){
     const node=walker.currentNode,el=node.parentElement;
     if(!node.textContent.trim()||!visible(el)||el.closest('button,a,svg,.digits'))continue;
     const range=document.createRange();range.selectNodeContents(node);
     for(const r of range.getClientRects())if(r.width&&r.height)atoms.push({el,r:{x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height},name:label(el)+': '+node.textContent.trim().slice(0,60)});
    }
    compare(atoms);
    const hidden=[...document.querySelectorAll('.hall [hidden]')].filter(el=>getComputedStyle(el).display!=='none').map(label);
    const phases=['.hall-intro','.counter-wrap','.hall-question','.results'].filter(selector=>visible(document.querySelector(selector)));
    return {overlaps,hidden,phases,overflow:document.documentElement.scrollWidth>innerWidth,blocks:blocks.map(({name,r})=>({name,...r})),height:document.documentElement.scrollHeight};
   });
   const key=`${viewport.width}x${viewport.height}-${stage}`;
   if(!baseline&&before&&origin===before.origin&&viewport.width>=1440){
    const original=before.results.find(r=>r.key===key).layout.blocks;
    assert.equal(layout.blocks.length,original.length,`${key}: projector block count changed`);
    for(let i=0;i<original.length;i++)for(const field of ['x','y','width','height'])assert.ok(Math.abs(layout.blocks[i][field]-original[i][field])<1,`${key}: projector ${original[i].name}.${field} changed`);
   }
   await page.screenshot({path:`${dir}/${baseline?'before-':''}${key}.png`,fullPage:true});
   results.push({key,layout});console.log(key,JSON.stringify({overlaps:layout.overlaps,hidden:layout.hidden,overflow:layout.overflow}));
   if(!baseline){assert.deepEqual(layout.phases,stage==='intro'?['.hall-intro']:stage==='done'?['.results']:['.counter-wrap','.hall-question'],key+' active phase');assert.deepEqual(layout.overlaps,[],key);assert.deepEqual(layout.hidden,[],key+' hidden phase');assert.equal(layout.overflow,false,key+' overflow');}
  }
  await context.unrouteAll({behavior:'wait'});
  await context.close();
 }
 assert.deepEqual(errors,[]);
}finally{
 await writeFile(`${dir}/${baseline?'baseline':origin==='https://eclaire-carnet-de-route.vercel.app'?'production':origin.startsWith('https:')?'preview':'local'}.json`,JSON.stringify({origin,results,errors},null,2));
 for(const context of browser.contexts())await context.unrouteAll({behavior:'wait'});
 await browser.close();
}
