// Replace matte-contaminated edge RGB with nearby interior colors, preserving alpha.
// The source artwork is never overwritten. Uses the existing local WebKit renderer.
import {readFile,writeFile} from 'node:fs/promises';
import {webkit} from 'playwright';
const source=new URL('../public/michel/body.png',import.meta.url);
const output=new URL('../public/michel/body-clean.png',import.meta.url);
const browser=await webkit.launch({headless:true,executablePath:'/home/claude/.cache/ms-playwright/webkit-2370/pw_run.sh',env:{...process.env,__EGL_VENDOR_LIBRARY_FILENAMES:new URL('./egl-mesa.json',import.meta.url).pathname,EGL_PLATFORM:'surfaceless',LIBGL_ALWAYS_SOFTWARE:'1'}});
try{
 const page=await browser.newPage();
 const result=await page.evaluate(async data=>{
  const img=new Image();img.src=data;await img.decode();
  const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
  const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),original=new Uint8ClampedArray(pixels.data);
  const w=canvas.width,h=canvas.height,inside=new Uint8Array(w*h);
  const alpha=(x,y)=>x<0||y<0||x>=w||y>=h?0:original[(y*w+x)*4+3];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   let solid=true;
   for(let dy=-2;dy<=2&&solid;dy++)for(let dx=-2;dx<=2;dx++)if(alpha(x+dx,y+dy)<240){solid=false;break;}
   inside[y*w+x]=solid?1:0;
  }
  let corrected=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=(y*w+x)*4;if(!original[i+3]||inside[y*w+x])continue;
   let edge=false;
   for(let dy=-1;dy<=1&&!edge;dy++)for(let dx=-1;dx<=1;dx++)if(alpha(x+dx,y+dy)<240){edge=true;break;}
   if(!edge)continue;
   let nearest=-1,distance=Infinity;
   for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
    const nx=x+dx,ny=y+dy,d=dx*dx+dy*dy;
    if(nx>=0&&ny>=0&&nx<w&&ny<h&&inside[ny*w+nx]&&d<distance){nearest=(ny*w+nx)*4;distance=d;}
   }
   if(nearest<0)continue;
   for(let c=0;c<3;c++)pixels.data[i+c]=original[nearest+c];
   corrected++;
  }
  ctx.putImageData(pixels,0,0);
  return {png:canvas.toDataURL('image/png').split(',')[1],width:w,height:h,corrected};
 },`data:image/png;base64,${(await readFile(source)).toString('base64')}`);
 await writeFile(output,Buffer.from(result.png,'base64'));
 console.log(JSON.stringify({output:output.pathname,width:result.width,height:result.height,corrected:result.corrected}));
}finally{await browser.close();}
