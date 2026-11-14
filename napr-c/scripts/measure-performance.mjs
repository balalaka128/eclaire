import {webkit,chromium} from 'playwright';
import {writeFile} from 'node:fs/promises';
const metrics=[];
const quantile=values=>{const sorted=[...values].sort((a,b)=>a-b);return {samples:sorted.length,median:sorted[Math.floor(sorted.length*.5)],p95:sorted[Math.floor(sorted.length*.95)],max:sorted.at(-1)};};
for(const kind of process.env.PERF_LAYER?['webkit']:['webkit','chromium']){
 const engine=kind==='webkit'?webkit:chromium;
 const browser=await engine.launch({headless:true,executablePath:kind==='webkit'?'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh':'/home/claude/.cache/ms-playwright/chromium-1247/chrome-linux-arm64/chrome',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('./egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
 try{
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
 const page=await context.newPage();
 const baseline=await page.evaluate(()=>new Promise(resolve=>{const times=[];let previous;const frame=now=>{if(previous)times.push(now-previous);previous=now;if(times.length===40)resolve(times);else requestAnimationFrame(frame);};requestAnimationFrame(frame);}));
 await page.addInitScript(()=>{window.__measure={cls:0,tasks:[],scrolling:false,supported:PerformanceObserver.supportedEntryTypes};if(PerformanceObserver.supportedEntryTypes.includes('layout-shift'))new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__measure.cls+=e.value;}).observe({type:'layout-shift',buffered:true});if(PerformanceObserver.supportedEntryTypes.includes('longtask'))new PerformanceObserver(list=>{if(window.__measure.scrolling)window.__measure.tasks.push(...list.getEntries().map(e=>e.duration));}).observe({type:'longtask',buffered:true});});
 await page.goto('http://127.0.0.1:4347/',{waitUntil:'networkidle'});
 if(process.env.PERF_LAYER)await page.addStyleTag({content:'.lantern-scene{contain:strict;transform:translateZ(0)}.lantern-scene canvas{transform:translateZ(0)}.lantern-journey{border-radius:0}'});
 const fcp=await page.evaluate(()=>performance.getEntriesByName('first-contentful-paint')[0]?.startTime);
 await page.locator('[data-action="start"][data-value="type2"]').click();await page.waitForTimeout(1400);
 for(const answer of ['me','type2','55–64','Lyon']){await page.locator(`[data-action="answer"][data-value="${answer}"]`).click();await page.waitForTimeout(1450);}
 const frames=await page.evaluate(()=>({intervals:window.__lantern.frameIntervals,costs:window.__lantern.frameCosts}));
 await page.locator('[data-action="reveal"]').click();await page.waitForTimeout(1100);
 await page.evaluate(()=>window.__measure.scrolling=true);
 const bottom=await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight);
 for(const y of [bottom*.25,bottom*.5,bottom*.75,bottom,bottom*.75,bottom*.5,bottom*.25,0]){await page.evaluate(y=>scrollTo(0,y),y);await page.waitForTimeout(120);}
 const observed=await page.evaluate(()=>window.__measure);
 const measurement={browser:kind,viewport:'390x844 DPR3 mobile touch',recordVideo:false,fcpMs:fcp,baselineMs:quantile(baseline),sceneIntervalMs:quantile(frames.intervals),drawMs:quantile(frames.costs),fps:1000/(frames.intervals.reduce((n,x)=>n+x,0)/frames.intervals.length),cls:observed.supported.includes('layout-shift')?observed.cls:null,scrollLongTasks:observed.supported.includes('longtask')?observed.tasks:null};metrics.push(measurement);console.log(JSON.stringify(measurement));
 }finally{await browser.close();}
}
await writeFile(process.env.PERF_LAYER?'video/performance-layer.json':'video/performance.json',JSON.stringify(metrics,null,2));
