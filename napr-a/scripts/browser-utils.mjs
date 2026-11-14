import fs from 'node:fs';
import path from 'node:path';
import {chromium,webkit} from 'playwright';
export const root=path.resolve('.');
export const base=process.env.ECLAIRE_URL??'http://127.0.0.1:4311';
fs.mkdirSync(path.join(root,'.tmp'),{recursive:true});
process.env.TMPDIR=path.join(root,'.tmp');
export const device={viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,locale:'fr-FR',timezoneId:'Europe/Paris'};
export async function launch(name){
 const type=name==='webkit'?webkit:chromium;
 const localWebkit=path.join(root,'scripts/webkit-local.sh');
 const chromiumCache='/home/claude/.cache/ms-playwright/chromium-1247/chrome-linux-arm64/chrome';
 const executablePath=name==='webkit'&&fs.existsSync('/home/claude/.cache/ms-playwright/webkit-2370')?localWebkit:name==='chromium'&&fs.existsSync(chromiumCache)?chromiumCache:undefined;
 return type.launch({headless:true,executablePath});
}
export async function goPath(page,person='me',diagnosis='type2',age='55–64',city='Lyon'){
 await page.locator('[data-start="me"]').click();
 for(const value of [person,diagnosis,age,city]){await page.locator(`[data-answer="${value}"]`).click();await page.waitForTimeout(270);}
 await page.locator('.results-list').first().waitFor();await page.waitForTimeout(400);
}
export async function smoothTo(page,y,duration=700){
 await page.evaluate(async ({y,duration})=>{const start=scrollY;const dest=Math.max(0,Math.min(y,document.documentElement.scrollHeight-innerHeight));const since=performance.now();await new Promise(resolve=>{const tick=now=>{const p=Math.min(1,(now-since)/duration);const ease=p<.5?2*p*p:1-(-2*p+2)**2/2;scrollTo(0,start+(dest-start)*ease);if(p<1)requestAnimationFrame(tick);else resolve();};requestAnimationFrame(tick);});},{y,duration});
}
export async function toElement(page,selector,duration=600,offset=24){const y=await page.locator(selector).first().evaluate((el,offset)=>el.getBoundingClientRect().top+scrollY-offset,offset);await smoothTo(page,y,duration);}
