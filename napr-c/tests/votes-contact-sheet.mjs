import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
const browser=await chromium.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux-arm64/chrome-headless-shell'});
try{
 const page=await browser.newPage({viewport:{width:2220,height:1470}});
 const row=async(items,width)=>'<section>'+ (await Promise.all(items.map(async([file,title])=>`<figure style="width:${width}px"><figcaption>${title}</figcaption><img src="data:image/png;base64,${(await readFile('/tmp/'+file+'.png')).toString('base64')}"></figure>`))).join('')+'</section>';
 await page.setContent('<style>body{margin:0;padding:24px;background:#e9e7df;font:24px Arial;color:#293b35}section{display:flex;justify-content:center;gap:18px;margin-bottom:26px}figure{margin:0}figcaption{padding:10px 0 16px}img{width:100%;display:block}</style>'+
 await row([['zal-first','Зал · первый экран'],['zal-question','Зал · вопрос'],['zal-final','Зал · финал']],710)+
 await row([['phone-waiting','Телефон · ожидание'],['phone-question','Телефон · вопрос'],['phone-thanks','Телефон · спасибо'],['phone-final','Телефон · финал']],390));
 await page.locator('img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())));
 await page.screenshot({path:'video/zal-telefon-kadry.jpg',type:'jpeg',quality:92,fullPage:true});
}finally{await browser.close();}
