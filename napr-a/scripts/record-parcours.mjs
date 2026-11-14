import fs from 'node:fs/promises';
import {launch,device,base,smoothTo,toElement} from './browser-utils.mjs';
await fs.mkdir('.tmp/recording',{recursive:true});await fs.mkdir('.tmp/frames',{recursive:true});
const browser=await launch('webkit');
const context=await browser.newContext({...device,recordVideo:{dir:'.tmp/recording',size:{width:390,height:844}}});
const page=await context.newPage();const start=Date.now();const frames=[];
const hold=ms=>page.waitForTimeout(ms);
async function snap(name,label){await page.screenshot({path:`.tmp/frames/${name}.png`,scale:'css'});frames.push({name,label,time:(Date.now()-start)/1000});console.log('frame',name,label);}
async function tap(selector,pause=750){const el=page.locator(selector).first();const b=await el.boundingBox();if(b&&(b.y<15||b.y+b.height>815))await toElement(page,selector,600,180);await el.tap();await hold(pause);}
try{
 await page.goto(base);await page.waitForLoadState('networkidle');await hold(1200);await snap('01','Accueil');
 await tap('[data-start="me"]');await snap('02','Pour qui ?');
 await tap('[data-answer="me"]');await snap('03','Le diagnostic');
 await tap('[data-answer="type2"]');await snap('04','Votre âge');
 await tap('[data-answer="55–64"]');await snap('05','Votre ville');
 await tap('[data-answer="Lyon"]',1100);await tap('[data-filter="near"]',1000);await smoothTo(page,0,500);await snap('06','Les études proches');
 await toElement(page,'.results-page>.results-list [data-open="NCT05651919"]',1200,190);await hold(700);await tap('.results-page>.results-list [data-open="NCT05651919"]',1000);await snap('07','Comprendre l’étude');
 await toElement(page,'.section-heading.compact',1000,24);await hold(800);await snap('08','Quatre questions');
 await tap('[data-tile="01"]>summary',650);await toElement(page,'[data-tile="01"]',600,24);await hold(850);await tap('[data-tile="01"] .source-mark',850);await snap('09','Une phrase, sa source');await hold(1100);await tap('[data-close]',450);
 await tap('[data-tile="01"] .more>summary',600);await toElement(page,'[data-tile="01"] .more',650,100);await hold(1000);await toElement(page,'[data-tile="01"]',750,24);await tap('[data-tile="01"]>summary',350);
 await tap('[data-tile="02"]>summary',700);await toElement(page,'[data-tile="02"]',600,32);await hold(800);await snap('10','La participation');await hold(600);await tap('[data-tile="02"]>summary',400);
 await tap('[data-tile="03"]>summary',600);await toElement(page,'[data-tile="03"]',650,60);await hold(1300);await tap('[data-tile="03"]>summary',400);
 await tap('[data-tile="04"]>summary',600);await toElement(page,'[data-tile="04"]',650,60);await hold(1300);await tap('[data-tile="04"]>summary',350);
 await toElement(page,'.next-step-panel',1100,70);await hold(700);await tap('[data-prepare]',1000);await hold(600);await toElement(page,'.letter-section',800,24);await hold(650);await snap('11','Le message au centre');
 await tap('[data-copy]',900);if(await page.locator('dialog').count())await tap('[data-close]',300);
 await toElement(page,'.doctor-section',850,40);await hold(900);await tap('[data-print-preview]',750);await hold(1100);await tap('[data-close]',450);
 await toElement(page,'.questions-section',800,35);await hold(1000);await tap('[data-question-check="0"]',400);
 await toElement(page,'.visit-checklist',850,40);await hold(500);
 for(let i=1;i<4;i++){const input=page.locator(`[data-check="${i}"]`);if(!await input.isChecked())await tap(`.check-item:has([data-check="${i}"])`,450);}
 await hold(1100);await snap('12','Prêt pour la visite');
 await smoothTo(page,100000,800);await hold(700);await smoothTo(page,0,2300);await hold(1300);
 await fs.writeFile('.tmp/frames/index.json',JSON.stringify(frames,null,2));
 await context.close();const videoPath=await page.video().path();await fs.copyFile(videoPath,'.tmp/parcours.webm');console.log('video',videoPath,'duration',Math.round((Date.now()-start)/1000));
}finally{await browser.close();}
