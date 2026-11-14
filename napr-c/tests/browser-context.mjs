// This Linux WebKit build lacks GIO TLS. Keep browser rendering and browser
// request headers/cookies, but let Playwright perform HTTPS through its transport.
export async function browserContextFor(browser,origin,options){
 const context=await browser.newContext(options);
 if(new URL(origin).protocol==='https:'){
  await context.route('**/*',async route=>{
   // No URL, method, body or header overrides: Origin/Referer and the context's
   // cookies belong to the original browser request, including on new tabs.
   await route.fulfill({response:await route.fetch()});
  });
 }
 return context;
}
