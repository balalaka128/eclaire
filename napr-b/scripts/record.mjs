import {mkdir,writeFile} from 'node:fs/promises';
import {launchBrowser,mobile,origin} from './browser-runtime.mjs';
await mkdir('.work/recording',{recursive:true});await mkdir('.work/frames',{recursive:true});
const browser=await launchBrowser('webkit');
const context=await browser.newContext({...mobile,recordVideo:{dir:'.work/recording',size:{width:390,height:844}}});
const page=await context.newPage();page.setDefaultTimeout(10000);
let frame=0;const shots=[];
const pause=ms=>page.waitForTimeout(ms);
async function shot(label,ms=1400){await pause(ms);const filename=`.work/frames/frame-${String(++frame).padStart(2,'0')}.png`;await page.screenshot({path:filename,scale:'css'});shots.push({frame,label});console.log('Frame',frame,label);}
async function click(name){await page.getByRole('button',{name,exact:true}).click();await pause(600);}
async function topOf(selector){await page.locator(selector).evaluate(el=>el.scrollIntoView({behavior:'smooth',block:'start'}));await pause(650);}
try{
 await page.goto(origin);await page.waitForLoadState('networkidle');await shot('Bonjour. Choisissez par où commencer.',2200);
 await click('Quelles études pour moi ?');await click('Pour moi');await shot('Quel diagnostic ?',1200);
 await click('Diabète de type 2');await shot('Votre âge',1100);
 await click('55–64 ans');await click('Lyon');await shot('17 études près de Lyon',2200);
 // The application uses a native scroll-snap carousel. Wheel input exercises it without a custom scrolling implementation.
 const carousel=page.locator('.result-carousel');
 // Mobile WebKit does not expose wheel input in Playwright. Drive the native
 // scroller here; the shipped carousel remains CSS scroll-snap without JS.
 await carousel.evaluate(el=>el.scrollTo({left:305,behavior:'smooth'}));await pause(800);await carousel.evaluate(el=>el.scrollTo({left:0,behavior:'smooth'}));await pause(800);
 await page.locator('#results .card-main').first().click();await shot('Comprendre cette étude',1600);
 await topOf('.question-tiles');await shot('Quatre questions essentielles',1300);
 await page.locator('.question-tile').nth(0).locator('summary').first().click();await topOf('.question-tile[open]');
 await page.locator('.question-tile[open] .citation').first().click();await shot('La citation originale',2100);
 await click('Fermer');
 await page.locator('.question-tile').nth(0).locator('summary').first().click();
 await page.locator('.question-tile').nth(1).locator('summary').first().click();await topOf('.question-tile[open]');await shot('Votre participation',1400);
 await page.locator('.question-tile').nth(1).locator('summary').first().click();
 await page.locator('.question-tile').nth(2).locator('summary').first().click();await topOf('.question-tile[open]');await pause(1500);
 await page.locator('.question-tile').nth(2).locator('summary').first().click();
 await page.locator('.question-tile').nth(3).locator('summary').first().click();await topOf('.question-tile[open]');await shot('Le centre le plus proche',1400);
 await page.locator('.detail-footer button').click();await shot('Préparer votre prochain pas',1700);
 await page.getByText('Lire mon message',{exact:true}).click();await topOf('.mail-section');await shot('Votre message prêt à copier',1800);
 await click('Copier');await pause(700);
 if(await page.locator('dialog[open]').count())await click('Fermer');
 await topOf('.doctor-section');await pause(1700);
 await page.locator('.detail-scroll').evaluate(el=>el.scrollTo({top:el.scrollHeight,behavior:'smooth'}));await pause(800);
 for(const label of await page.locator('.visit-item').all()){const input=label.locator('input');if(!await input.isChecked())await label.click();await pause(180);}
 await topOf('.completion');await shot('Un peu plus de clarté',2000);
 // Required final scroll: all the way down, then back to the beginning, with steady native scrolling.
 const container=page.locator('.detail-scroll');await container.evaluate(el=>el.scrollTo({top:el.scrollHeight,behavior:'smooth'}));await pause(700);
 const height=await container.evaluate(el=>el.scrollTop);for(let y=height;y>0;y-=320){await container.evaluate((el,y)=>el.scrollTo({top:Math.max(0,y-320),behavior:'smooth'}),y);await pause(380);}await pause(1300);
 const video=page.video();await context.close();const videoPath=await video.path();await writeFile('.work/recording-path.txt',videoPath);await writeFile('video/kadry.json',JSON.stringify(shots,null,2));console.log('Video',videoPath);
}finally{await browser.close();}
