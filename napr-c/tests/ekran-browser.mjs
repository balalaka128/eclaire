import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
const speech=Object.values(JSON.parse(await readFile('src/zal/repliques.json','utf8'))).flat();
import {webkit} from 'playwright';
const origin=process.env.TEST_ORIGIN||'http://127.0.0.1:5401';
const dir='proverka/ekran';await mkdir(dir,{recursive:true});
const browser=await webkit.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('../scripts/egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
const results=[],errors=[];
const viewports=process.env.EKRAN_QUICK?[{width:1440,height:900}]:[{width:1440,height:900},{width:1920,height:1080},{width:1440,height:780},{width:1280,height:720},{width:390,height:844}];
function geometry(){
 const visible=el=>{for(let p=el;p;p=p.parentElement){const s=getComputedStyle(p);if(s.display==='none'||s.visibility==='hidden'||+s.opacity===0)return false;}const r=el.getBoundingClientRect();return r.width>0&&r.height>0;};
 const label=el=>el.tagName.toLowerCase()+'.'+String(el.className||'').replaceAll(' ','.');
 const nodes=[...document.querySelectorAll('.hall header,.hall-intro,.hall-question,.results,.qr-panel,.live-status,.michel-lane,.connection')].filter(visible);
 const bounds=nodes.map(el=>({name:label(el),r:el.getBoundingClientRect().toJSON()}));
 const overlaps=[];
 const compare=items=>{for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){
  const a=items[i],b=items[j];if(a.el.contains(b.el)||b.el.contains(a.el))continue;
  const width=Math.min(a.r.right,b.r.right)-Math.max(a.r.left,b.r.left),height=Math.min(a.r.bottom,b.r.bottom)-Math.max(a.r.top,b.r.top);
  if(width>2&&height>2)overlaps.push({a:a.name,b:b.name,width,height});
 }};
 compare(nodes.filter(el=>!el.classList.contains("michel-lane")).map(el=>({el,name:label(el),r:el.getBoundingClientRect()})));
 const atoms=[...document.querySelectorAll('.qr-code,.michel-hop,.michel-bubble,a')].filter(visible).map(el=>({el,name:label(el),r:el.getBoundingClientRect()}));
 const walker=document.createTreeWalker(document.querySelector('.hall'),NodeFilter.SHOW_TEXT);
 while(walker.nextNode()){
  const node=walker.currentNode,el=node.parentElement;
  if(!node.textContent.trim()||!visible(el)||el.closest('svg,a,.michel-bubble'))continue;
  const range=document.createRange();range.selectNodeContents(node);
  for(const r of range.getClientRects())if(r.width&&r.height)atoms.push({el,name:label(el)+': '+node.textContent.trim().slice(0,35),r});
 }
 compare(atoms);
 const outside=atoms.filter(({r})=>r.left<-.5||r.right>innerWidth+.5||(innerWidth>760&&(r.top<-.5||r.bottom>innerHeight+.5))).map(({name,r})=>({name,r:r.toJSON()}));
 return {bounds,overlaps,outside,overflow:document.documentElement.scrollWidth>innerWidth,scrollHeight:document.documentElement.scrollHeight};
}
try {
 for(const viewport of viewports.filter(v=>!process.env.EKRAN_VIEWPORT||`${v.width}x${v.height}`===process.env.EKRAN_VIEWPORT)){
  const context=await browser.newContext({viewport});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  const session=`ekran-${viewport.width}-${viewport.height}-${Date.now()}`;
  await page.goto(`${origin}/salle?session=${session}`);
  await page.locator('.hall[data-ready="true"]').waitFor();
  const read=async()=>await(await context.request.get(`${origin}/api/votes?session=${session}`)).json();
  const host=async(action,data)=>{const r=await context.request.post(`${origin}/api/votes?session=${session}&action=${action}`,{headers:{'X-Eclaire-Host':'salle','referer':`${origin}/salle?session=${session}`},data});assert.equal(r.status(),200,await r.text());return r.json();};
  const vote=async(choice,id)=>{await host('ping',{voterId:id});const s=await read();const r=await context.request.post(`${origin}/api/votes?session=${session}&action=send`,{data:{question:s.question,choice,voterId:id}});assert.equal(r.status(),200);};
  const capture=async stage=>{
   await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(900);
   assert.equal(await page.locator('.hall button,.hall [role="button"]').count(),0,'display has no controls');
   const layout=await page.evaluate(geometry);
   if(viewport.width>760) {
    const speechCheck=await page.locator('.michel-bubble').evaluate((el,phrases)=>{
     const saved=el.textContent;const issues=[];
     for(const phrase of phrases){el.textContent=phrase;const range=document.createRange();range.selectNodeContents(el);const rows=[...range.getClientRects()];if(rows.length>2)issues.push({phrase,lines:rows.length});}
     el.textContent=saved;return {issues,font:parseFloat(getComputedStyle(el).fontSize)};
    },speech);
    assert.deepEqual(speechCheck.issues,[],stage+' speech wraps');
    assert.ok(speechCheck.font>=22);
   }
   const key=`${viewport.width}x${viewport.height}-${stage}`;
   await page.screenshot({path:`${dir}/${key}.png`,fullPage:viewport.width<760});
   results.push({key,layout});console.log(key,JSON.stringify({overlaps:layout.overlaps,outside:layout.outside,overflow:layout.overflow}));
   assert.deepEqual(layout.overlaps,[],key+' overlap');assert.deepEqual(layout.outside,[],key+' outside');assert.equal(layout.overflow,false,key+' overflow');
   if(viewport.width>760)assert.ok(layout.scrollHeight<=viewport.height,key+' viewport height');
  };
  await capture('intro');
  // Use the actual API, simulating a separate host: /salle must follow polling.
  await host('advance',{question:(await read()).question,choice:'michel'});
  await page.locator('.hall[data-stage="diagnosis"]').waitFor();
  await vote('unknown','u1');await vote('type2','t1');await vote('type2','t2');
  await page.waitForFunction(()=>document.querySelector('.vote-total').textContent==='3 participants');
  assert.equal(await page.locator('[data-answer="type2"].leading .answer-count').textContent(),'2');
  await capture('question-1');
  // Tie after a different insertion order still highlights the first displayed choice.
  await vote('unknown','u2');await page.waitForFunction(()=>document.querySelector('.vote-total').textContent==='4 participants');
  assert.equal(await page.locator('[data-answer="type2"].leading').count(),1);
  // Enter is the invisible fallback. Repeated keydowns must advance only once.
  await page.keyboard.press('Enter');await page.keyboard.press('Enter');
  await page.locator('.hall[data-stage="age"]').waitFor();
  assert.equal((await read()).room.answers.diagnosis,'type2');
  await capture('question-2');
  await host('advance',{question:(await read()).question,choice:'55'});
  await page.locator('.hall[data-stage="city"]').waitFor();await capture('question-3');
  await host('advance',{question:(await read()).question,choice:'lyon'});
  await page.locator('.hall[data-stage="done"]').waitFor();
  await page.locator('.michel-lane[data-mood="trouve"]').waitFor();await capture('found');
  await page.locator('.michel-lane[data-mood="fin"]').waitFor();await capture('final');
  // New present field is tolerated without changing the other lane's type file.
  await context.route('**/api/votes?**',async route=>{const response=await route.fetch();const data=await response.json();await route.fulfill({response,json:{...data,present:17}});});
  await page.waitForFunction(()=>document.querySelector('.vote-total').textContent==='17 participants');
  await context.unrouteAll({behavior:'wait'});
  await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(viewport.width===1440&&viewport.height===900?3800:600);
  assert.equal(await page.locator('.michel-walker').evaluate(el=>el.getAnimations().length),0);
  await host('reset',{});await page.locator('.hall[data-stage="intro"]').waitFor();
  await context.close();
 }
 assert.deepEqual(errors,[]);
}finally {
 await writeFile(`${dir}/checks${process.env.EKRAN_VIEWPORT?"-"+process.env.EKRAN_VIEWPORT:""}.json`,JSON.stringify({origin,results,errors},null,2));await browser.close();
}
