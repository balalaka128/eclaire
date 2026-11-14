import {webkit,chromium} from 'playwright';
import {existsSync} from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
export async function launchBrowser(name='webkit') {
 const env={...process.env};
 const localLibs=path.join(root,'.browser-cache/webkit/root/usr/lib/aarch64-linux-gnu');
 if(name==='webkit'&&existsSync(localLibs)){
  env.LD_LIBRARY_PATH=localLibs+(env.LD_LIBRARY_PATH?':'+env.LD_LIBRARY_PATH:'');
  env.__EGL_VENDOR_LIBRARY_FILENAMES=path.join(root,'.browser-cache/webkit/root/usr/share/glvnd/egl_vendor.d/50_mesa.json');
 }
 const executablePath=name==='webkit'?'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh':'/home/claude/.cache/ms-playwright/chromium-1247/chrome-linux-arm64/chrome';
 return (name==='webkit'?webkit:chromium).launch({headless:true,env,...(existsSync(executablePath)?{executablePath}:{})});
}
export const mobile={viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true,locale:'fr-FR',timezoneId:'Europe/Paris'};
export const origin=process.env.ECLAIRE_URL||'http://127.0.0.1:4321';
export async function journey(page,close=false){
 await page.goto(origin);await page.getByRole('button',{name:'Quelles études pour moi ?'}).waitFor();
 if(close)await page.getByRole('button',{name:'Je cherche pour un proche',exact:true}).click();
 else{await page.getByRole('button',{name:'Quelles études pour moi ?'}).click();await page.getByRole('button',{name:'Pour moi',exact:true}).click();}
 await page.getByRole('button',{name:'Diabète de type 2',exact:true}).click();
 await page.getByRole('button',{name:'55–64 ans',exact:true}).click();
 await page.getByRole('button',{name:'Lyon',exact:true}).click();
 await page.locator('#results .card-main').first().waitFor();await page.waitForTimeout(600);
}
