import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const origin=process.env.TEST_ORIGIN||'https://eclaire-carnet-de-route.vercel.app';
const dir='.tmp/pokaz-celikom';await mkdir(dir,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux-arm64/chrome-headless-shell',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('./egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
const errors=[],timeline=[],votes=[];let context,recorded,admin;
const watch=page=>{page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});};
const ready=frame=>frame.waitForFunction(()=>document.querySelector('.host-next')&&!document.querySelector('.host-next').disabled);
try{
 const adminContext=await browser.newContext();admin=await adminContext.newPage();watch(admin);
 await admin.goto(`${origin}/salle?restart=1`);await ready(admin);
 const hidden=[];
 for(let i=0;i<4;i++){
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const p=await c.newPage();watch(p);await p.goto(`${origin}/vote`);hidden.push(p);
 }
 context=await browser.newContext({viewport:{width:1920,height:1080},deviceScaleFactor:1,recordVideo:{dir,size:{width:1920,height:1080}}});
 await context.route(`${origin}/__showcase_capture`,route=>route.fulfill({contentType:'text/html',body:`<!doctype html><html><head><link rel="icon" href="/favicon.svg"><style>
 *{box-sizing:border-box}body{margin:0;background:#e8e9e1;color:#293b35;font-family:Arial,sans-serif}#clock{position:absolute;left:40px;top:20px;font-size:24px;font-variant-numeric:tabular-nums}iframe{position:absolute;border:0;background:#f8f6ed;border-radius:12px;box-shadow:0 8px 30px #20342a1a}#host{left:24px;top:90px;width:1440px;height:900px}#phone{left:1494px;top:118px;width:390px;height:844px}#pointer{position:absolute;width:18px;height:18px;border:2px solid #b67e23;background:#f1c66d99;border-radius:50%;z-index:5;pointer-events:none;display:none}
 </style></head><body><div id="clock">0:00</div><iframe id="host" name="host" src="/"></iframe><iframe id="phone" name="phone" src="/vote"></iframe><i id="pointer"></i><script>window.started=performance.now();setInterval(()=>{let s=Math.floor((performance.now()-window.started)/1000);document.getElementById('clock').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')},100)</script></body></html>`}));
 const page=await context.newPage();watch(page);recorded=page.video();
 await page.goto(`${origin}/__showcase_capture`);
 const host=page.frame({name:'host'}),phone=page.frame({name:'phone'});
 const elapsed=()=>page.evaluate(()=>(performance.now()-window.started)/1000);
 const mark=async name=>{const at=await elapsed();timeline.push({name,at});console.log(JSON.stringify({name,at}));};
 const until=async seconds=>{const left=seconds-await elapsed();if(left>0)await page.waitForTimeout(left*1000);};
 const click=async(frame,selector)=>{
  const el=frame.locator(selector);await el.scrollIntoViewIfNeeded();const b=await el.boundingBox();
  if(b)await page.evaluate(({x,y})=>{const p=document.getElementById('pointer');p.style.display='block';p.style.left=(x-9)+'px';p.style.top=(y-9)+'px';},{x:b.x+b.width/2,y:b.y+b.height/2});
  await page.waitForTimeout(350);await el.click();
 };
 await host.locator('[data-action="start"][data-value="type2"]').waitFor();await mark('home');
 await until(5);await click(host,'[data-action="start"][data-value="type2"]');
 for(const [at,value] of [[10,'me'],[16,'type2'],[22,'55–64'],[28,'Lyon']]){await until(at);await click(host,`[data-action="answer"][data-value="${value}"]`);await mark(value);}
 await until(34);await click(host,'[data-action="reveal"]');await host.locator('#main .study-list .study-card').first().waitFor();await mark('six-patient-studies');
 await until(40);await click(host,'#main .card-open[data-value="NCT05651919"]');await mark('study');
 await until(45);await click(host,'#tile-test > summary');
 await until(50);await click(host,'[data-action="prepare-study"]');await host.locator('.doctor-question').first().waitFor();await mark('prepare');
 await until(54);await host.locator('.questions-block').evaluate(el=>el.scrollIntoView({behavior:'smooth',block:'start'}));
 await until(57);await host.locator('.salle-invitation').evaluate(el=>el.scrollIntoView({behavior:'smooth',block:'center'}));
 await until(60);await mark('hall-click');await click(host,'[data-action="open-salle"]');
 await ready(host);await host.locator('.hall-intro').waitFor();await mark('hall-qr');
 const qr=await host.locator('.qr-panel a').getAttribute('href');assert.equal(qr,`${origin}/vote?session=eclaire`);
 await phone.goto(qr);await phone.locator('.vote-studies-number').filter({hasText:'886'}).waitFor();
 await page.waitForTimeout(7000);await click(host,'.host-next');
 for(const [index,choices] of [['type2','type2','unknown','type2','type2'],['55','18','55','75','55'],['lyon','lyon','unknown','lyon','lyon']].entries()){
  const all=[phone,...hidden];await Promise.all(all.map((p,i)=>p.locator(`[data-choice="${choices[i]}"]`).waitFor()));
  await mark(`question-${index+1}`);const start=await elapsed();
  await click(phone,`[data-choice="${choices[0]}"]`);
  await Promise.all(hidden.map(async(p,i)=>{await p.waitForTimeout(700+i*900);await p.locator(`[data-choice="${choices[i+1]}"]`).click();}));
  await host.waitForFunction(()=>document.querySelector('.vote-total')?.textContent.includes('5'));
  await phone.waitForFunction(()=>document.querySelector('.vote-total')?.textContent.includes('5'));
  const summary=await (await context.request.get(`${origin}/api/votes`)).json();assert.equal(summary.total,5);assert.ok(Object.keys(summary.counts).length>1);votes.push(summary);
  assert.ok((await host.locator(`[data-answer="${choices[0]}"]`).getAttribute('class')).includes('selected'));
  await page.waitForTimeout(5000);await mark(`votes-${index+1}`);votes.at(-1).pause=await elapsed()-start;
  await click(host,'.host-next');
 }
 await host.locator('.product-cards .study-card').first().waitFor();await phone.locator('.vote-study-list a').first().waitFor();
 assert.equal(await host.locator('.product-cards .study-card').count(),6);assert.equal(await phone.locator('.vote-study-list a').count(),6);
 assert.deepEqual(await host.locator('.product-cards .study-card').evaluateAll(ns=>ns.map(n=>n.dataset.study).sort()),await phone.locator('.vote-study-list a').evaluateAll(ns=>ns.map(n=>n.dataset.study).sort()));
 await mark('final-six');await page.waitForTimeout(4000);
 await phone.locator('.vote-study-list li').last().evaluate(el=>el.scrollIntoView({behavior:'smooth',block:'end'}));await page.waitForTimeout(4000);await mark('end');
 await page.screenshot({path:`${dir}/final.png`});assert.deepEqual(errors,[]);
 await context.close();context=undefined;await recorded.saveAs(`${dir}/capture.webm`);
}finally{
 if(context)await context.close();
 // Always leave the production session ready for the next real audience.
 if(admin){await admin.goto(`${origin}/salle?restart=1`);await ready(admin);const s=await (await admin.request.get(`${origin}/api/votes`)).json();assert.equal(s.room.stage,'intro');assert.equal(s.total,0);assert.deepEqual(s.room.answers,{});}
 await browser.close();await writeFile(`${dir}/checks.json`,JSON.stringify({origin,timeline,votes,errors,reset:true},null,2));
}
