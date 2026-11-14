import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import {launchBrowser,mobile,origin,journey} from './browser-runtime.mjs';
await mkdir('.work',{recursive:true});
const report=[];
for(const name of (process.env.ECLAIRE_BROWSER?[process.env.ECLAIRE_BROWSER]:['webkit','chromium'])){
 const browser=await launchBrowser(name),context=await browser.newContext(mobile),page=await context.newPage();
 page.setDefaultTimeout(10000);console.log(name,'begin');
 const errors=[],outside=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith(origin))outside.push(r.url());});
 await page.addInitScript(()=>{window.__metrics={cls:0,longTasks:[],scrollTasks:[],scrolling:false,supported:PerformanceObserver.supportedEntryTypes};try{new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__metrics.cls+=e.value;}).observe({type:'layout-shift',buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries()){window.__metrics.longTasks.push(e.duration);if(window.__metrics.scrolling)window.__metrics.scrollTasks.push(e.duration);}}).observe({type:'longtask',buffered:true});}catch{}});
 await journey(page);console.log(name,'results');
 assert.equal(await page.locator('.result-carousel .study-card').count(),17);
 assert((await page.locator('#results').boundingBox()).y<200,'Results positioned at top of scroller');
 console.log(name,'result position verified');
 const scrollBefore=await page.locator('#messages').evaluate(e=>e.scrollTop);
 const carouselBefore=await page.locator('.result-carousel').evaluate(e=>e.scrollLeft);
 await page.locator('#results .card-main').first().click();
 await page.locator('.study-hero h1').waitFor();
 await page.locator('.question-tile').nth(0).locator('summary').first().click();
 await page.locator('.question-tile[open] .citation').first().click();
 await page.locator('dialog[open] blockquote').waitFor();
 assert((await page.locator('dialog blockquote').first().textContent()).length>10);
 await page.getByRole('button',{name:'Fermer',exact:true}).click();
 const term=page.locator('.placebo-note [data-term]');if(await term.count()){await term.click();await page.getByRole('heading',{name:'placebo',exact:true}).waitFor();await page.getByRole('button',{name:'Fermer',exact:true}).click();}
 console.log(name,'citations verified');
 await page.locator('.detail-header [data-action="back"]').click();await page.waitForTimeout(400);
 assert.equal(await page.locator('#messages').evaluate(e=>e.scrollTop),scrollBefore,'Chat scroll restored');
 assert.equal(await page.locator('.result-carousel').evaluate(e=>e.scrollLeft),carouselBefore,'Carousel scroll restored');
 await page.locator('#message').fill('Faut-il changer la dose de mon médicament ?');await page.locator('#composer').evaluate(e=>e.requestSubmit());await page.waitForTimeout(600);
 await page.locator('#results .card-main').first().click();await page.locator('.detail-footer button').click();
 await page.getByText('Lire mon message',{exact:true}).click();
 assert((await page.locator('.letter-paper').textContent()).includes('NCT'));
 assert((await page.locator('[data-action="email"]').getAttribute('href')).startsWith('mailto:'));
 assert((await page.locator('.doctor-questions').textContent()).includes('modifier la dose'));
 const firstQuestion=page.locator('[data-question]').first();await firstQuestion.uncheck();assert.equal(await firstQuestion.isChecked(),false);
 await page.evaluate(()=>{window.print=()=>{window.__printed=true}});
 await page.locator('[data-action="print"]').click();assert.equal(await page.evaluate(()=>window.__printed),true);
 assert((await page.locator('#print-sheet').textContent()).includes('Inclusion'));
 for(const cb of await page.locator('[data-check]').all())await cb.check();
 await page.locator('.completion.is-complete').waitFor();
 console.log(name,'prepare verified');
 // Scroll on the document actually used by the interface; no DOM mutations per frame.
 await page.evaluate(()=>window.__metrics.scrolling=true);
 const headerY=(await page.locator('.detail-header').boundingBox()).y;
 for(const top of [0,300,600,1000,1800,3000,1800,1000,600,300,0]){
  await page.locator('.detail-scroll').evaluate((el,top)=>el.scrollTo({top,behavior:'smooth'}),top);await page.waitForTimeout(220);
  assert.equal((await page.locator('.detail-header').boundingBox()).y,headerY);
 }
 await page.evaluate(()=>window.__metrics.scrolling=false);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 const metrics=await page.evaluate(()=>({...window.__metrics,cls:window.__metrics.supported.includes('layout-shift')?window.__metrics.cls:null,longTasks:window.__metrics.supported.includes('longtask')?window.__metrics.longTasks:null,scrollTasks:window.__metrics.supported.includes('longtask')?window.__metrics.scrollTasks:null,fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null,localStorage:localStorage.length,sessionStorage:sessionStorage.length,cookie:document.cookie}));
 assert.equal(metrics.localStorage,0);assert.equal(metrics.sessionStorage,0);assert.equal(metrics.cookie,'');
 await page.locator('.return-conversation').click();await page.waitForTimeout(400);
 await page.locator('#message').fill('Je veux en finir et changer mon traitement');await page.locator('#composer').evaluate(e=>e.requestSubmit());
 await page.locator('dialog[open] a[href="tel:15"]').waitFor();assert.equal(await page.locator('dialog[open] a[href="tel:3114"]').count(),1);
 await page.getByRole('button',{name:'Fermer',exact:true}).click();
 // Resize the visual viewport with the input focused and unfocused. Native iOS keyboard is not emulated.
 await page.locator('#message').focus();await page.setViewportSize({width:390,height:530});await page.waitForTimeout(150);
 const composer=await page.locator('.composer-wrap').boundingBox();assert(composer.y+composer.height<=531);
 await page.locator('#message').blur();await page.setViewportSize({width:390,height:844});
 console.log(name,'safety verified');
 await journey(page,true);
 await page.locator('#results .card-main').first().click();await page.locator('.detail-footer button').click();await page.getByText('Lire mon message',{exact:true}).click();
 assert((await page.locator('.letter-paper').textContent()).includes('pour mon proche'));
 assert((await page.locator('.doctor-section h2').textContent()).includes('mon proche'));
 console.log(name,'caregiver verified');
 // Unknown diagnosis is a real branch, without invented results.
 await page.goto(origin);await page.getByRole('button',{name:'Je ne connais pas mon diagnostic',exact:true}).click();await page.locator('.question-note').waitFor();
 assert.equal(await page.locator('.question-note li').count(),3);assert.equal(await page.locator('#results').count(),0);
 await page.getByRole('button',{name:'Revenir au diagnostic'}).click();await page.getByRole('button',{name:'Une autre maladie',exact:true}).click();
 await page.getByRole('button',{name:'Cancer',exact:true}).click();await page.getByRole('button',{name:'Je préfère ne pas dire',exact:true}).click();await page.getByRole('button',{name:'Autre / je préfère ne pas dire',exact:true}).click();await page.locator('#results').waitFor();
 await page.locator('.future-list').last().locator('summary').click();await page.locator('.future-list').last().locator('.future-item').first().click();assert((await page.locator('.trust-panel').textContent()).includes('Texte relu par un humain'));
 assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
 report.push({browser:name,version:browser.version(),...metrics,errors,outsideRequests:outside.length});
 await writeFile(`.work/verification-${name}.json`,JSON.stringify(report[report.length-1],null,2));
 await context.close();await browser.close();
}
const desktop=await launchBrowser('chromium');const page=await desktop.newPage({viewport:{width:1440,height:1000}});await page.goto(origin);await page.waitForLoadState('networkidle');await page.screenshot({path:'.work/desktop.png'});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await desktop.close();
await writeFile('video/verification.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
