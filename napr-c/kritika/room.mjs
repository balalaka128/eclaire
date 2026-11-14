import {webkit} from 'playwright';import {writeFile} from 'node:fs/promises';
const b=await webkit.launch({executablePath:'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',headless:true,env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:process.cwd()+'/scripts/egl-mesa.json',EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});const base='http://127.0.0.1:4361';const out={errors:[],frames:[],checks:[]};const contexts=[];
const ctx=await b.newContext({viewport:{width:1440,height:900},recordVideo:{dir:'kritika/videos',size:{width:1440,height:900}}});contexts.push(ctx);const p=await ctx.newPage();p.on('pageerror',e=>out.errors.push(e.message));const session='kritika'+Date.now();
const snap=async(page,name)=>{await page.screenshot({path:`kritika/${name}.png`,scale:'css'});out.frames.push({name,text:await page.locator('body').innerText(),dimensions:await page.evaluate(()=>({w:innerWidth,h:innerHeight,scroll:document.documentElement.scrollHeight})),fonts:await page.locator('h1,h2,.hero-name,.hero-description,.host-next,.counter-caption,.study-card h2,.study-card p').evaluateAll(es=>es.map(e=>({text:e.innerText,size:getComputedStyle(e).fontSize,box:e.getBoundingClientRect().toJSON()})))});console.log(name);};
try{
await p.goto(`${base}/salle?session=${session}`,{waitUntil:'networkidle'});await snap(p,'30-room-start');const href=await p.locator('.qr-panel a').getAttribute('href');const phones=[];
for(let i=0;i<3;i++){const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});contexts.push(c);const phone=await c.newPage();await phone.goto(href,{waitUntil:'networkidle'});phones.push(phone);}
await snap(phones[0],'31-vote-start');
for(const phone of phones)await phone.locator('[data-choice="claire"]').click();await p.waitForTimeout(1500);await snap(p,'32-room-3-votes');await snap(phones[0],'33-voted');
await phones[0].reload({waitUntil:'networkidle'});await snap(phones[0],'34-vote-reload');out.checks.push({afterVoteReload:await(await p.request.get(`${base}/api/votes?session=${session}`)).json()});
await p.locator('.host-next').click();await p.waitForTimeout(1700);await snap(p,'35-room-diagnosis');
for(const phone of phones){await phone.waitForSelector('[data-choice="type2"]');await phone.locator('[data-choice="type2"]').click();}await p.waitForTimeout(1200);await p.keyboard.press('Enter');await p.waitForTimeout(1700);await snap(p,'36-room-age');
for(const phone of phones){await phone.waitForSelector('[data-choice="55"]');await phone.locator('[data-choice="55"]').click();}await p.waitForTimeout(1200);await p.keyboard.press('Enter');await p.waitForTimeout(1700);await snap(p,'37-room-city');
for(const phone of phones){await phone.waitForSelector('[data-choice="lyon"]');await phone.locator('[data-choice="lyon"]').click();}await p.waitForTimeout(1200);await p.keyboard.press('Enter');await p.waitForTimeout(1700);await snap(p,'38-room-final-1440');
await p.setViewportSize({width:1920,height:1080});await snap(p,'39-room-final-1920');
await p.reload({waitUntil:'networkidle'});await p.waitForTimeout(1700);await snap(p,'40-room-reload-final');await snap(phones[0],'41-phone-after-room-reload');
// Fresh room: no phones, keyboard and double Enter.
await p.setViewportSize({width:1440,height:900});await p.goto(`${base}/salle?session=host${Date.now()}`,{waitUntil:'networkidle'});await p.keyboard.press('1');await p.keyboard.press('Enter');await p.waitForTimeout(1500);await snap(p,'42-host-only-diagnosis');
await p.keyboard.press('1');await p.keyboard.press('Enter');await p.keyboard.press('Enter');await p.waitForTimeout(1500);await snap(p,'43-double-enter');
await p.reload({waitUntil:'networkidle'});await p.waitForTimeout(1400);await snap(p,'44-host-reload');
// Empty tally: explicit next with no vote or selection.
await p.goto(`${base}/salle?session=empty${Date.now()}`,{waitUntil:'networkidle'});out.checks.push({emptyNextDisabled:await p.locator('.host-next').isDisabled()});if(await p.locator('.host-next').isEnabled()){await p.locator('.host-next').click();await p.waitForTimeout(1400);await snap(p,'45-empty-next');}
} catch(e){out.errors.push(e.stack);console.log(e.stack);}finally{await writeFile('kritika/room-results.json',JSON.stringify(out,null,2));for(const c of contexts)await c.close();await b.close();}
