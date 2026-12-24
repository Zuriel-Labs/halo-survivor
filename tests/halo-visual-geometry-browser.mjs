/* Real Chromium regression for original metadata + combat/preview draw paths.
   No audio, network sign-in, game-state edits, or production deployment. */
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const req=createRequire(import.meta.url),{chromium}=req(process.env.PLAYWRIGHT_PATH||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const root=process.cwd(),origin='https://halo-geometry.invalid',mimes={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.png':'image/png','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.woff2':'font/woff2'};
try{
 const context=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'});
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!==origin)return route.abort();
  if(u.pathname.startsWith('/api/'))return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(u.pathname==='/api/config'?{googleLogin:false}:{signedIn:false,save:null,rev:0})});
  const f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);
  try{return await route.fulfill({status:200,contentType:mimes[extname(f)]||'application/octet-stream',body:await readFile(resolve(root,f))});}catch{return route.fulfill({status:404,body:f});}
 });
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin);await page.waitForFunction(()=>typeof G!=='undefined'&&G.Sprites&&G.HaloVisuals&&G.SPRITE_META&&typeof G.Sprites.displayFrame==='function');
 const results=await page.evaluate(async()=>{
  const must=(condition,text)=>{if(!condition)throw Error(text);};
  const ready=async(s)=>{for(let i=0;i<300&&!s?.ready&&!s?.failed;i++)await new Promise(r=>setTimeout(r,15));must(s?.ready,'sheet failed '+s?.src);return s;};
  const bbox=(ctx,w,h)=>{const data=ctx.getImageData(0,0,w,h).data;let x0=w,y0=h,x1=0,y1=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]){x0=Math.min(x,x0);y0=Math.min(y,y0);x1=Math.max(x+1,x1);y1=Math.max(y+1,y1);}return {x:x0,y:y0,w:x1-x0,h:y1-y0,bottom:y1};};
  const metadata=JSON.stringify(G.SPRITE_META);
  const ids=[1,4,7,25,129,130,143,150].filter(x=>G.SPRITE_META[x]);
  const results=[];
  for(const dex of ids){
   for(const role of ['player:'+dex,'enemy','boss']){
    const m=G.Sprites.animMeta(dex,'Idle'),scope=G.Sprites.createScope(),a=new G.Sprites.Animator(dex,1,false,scope,role);
    const r=G.Sprites.bodyRadius(dex),expected=G.U.clamp(m.w*.22,5,26)*G.Sprites.PX;
    must(r===expected,'collision changed '+dex);
    const s=await ready(scope.sheet(dex,'Idle',false,role));
    must(s.img.width===m.w*m.n&&s.img.height===m.h*m.r,'legacy sheet geometry changed '+dex);
    const canv=document.createElement('canvas');canv.width=160;canv.height=160;
    const ctx=canv.getContext('2d');ctx.imageSmoothingEnabled=false;
    const size=role==='enemy'?48:role==='boss'?96:56;
    const directions=[];
    for(let dir=0;dir<8;dir++){
     const f=G.Sprites.displayFrame(s,m,dir,0);must(f.alias&&f.row===dir&&f.w===32&&f.h===32,'direction mapping '+dex+' '+role+' '+dir);
     a.dir=dir;ctx.clearRect(0,0,160,160);a.draw(ctx,80,144);
     const b=bbox(ctx,160,160);must(b.h===size&&b.bottom===144,JSON.stringify({dex,role,dir,b,size}));must(Math.abs((b.x+b.w/2)-80)<=2,'horizontal center drift');directions.push(b.h);
    }
    a.play('Attack');
    const original=G.Sprites.animMeta(dex,a.cur);
    await ready(scope.sheet(dex,a.cur,false,role));
    const duration=original.d.reduce((x,y)=>x+y,0);
    a.update((duration-.01)/60);must(a.busy(),'animation ended early '+dex);a.update(.02/60);must(!a.busy(),'animation did not end on original timing '+dex);
    const roleLabel=G.HaloVisuals.label(dex,role);
    must(role.startsWith('player:')?roleLabel.includes('Spartan'):roleLabel.includes('Covenant'),'actor role label');
    results.push({dex,role,original:[m.w,m.h,m.n,m.r],size,directions});a.dispose();
   }
  }
  must(metadata===JSON.stringify(G.SPRITE_META),'metadata mutated');
  must(G.HaloVisuals.label(129).includes('Spartan'),'recoverable service armor not labeled Spartan');
  return results;
 });
 assert.ok(results.length>=18);assert.deepEqual(errors,[]);
 // Actual native local onboarding, reveal, menu and HUD run, not a synthetic preview.
 await page.waitForFunction(()=>window.haloReady,{},{timeout:30000});
 if(await page.locator('#tap-start').isVisible())await page.click('#tap-start');
 await page.locator('#btn-guest').click();await page.locator('#first-begin').click();
 const cards=page.locator('.first-egg');assert.equal(await cards.count(),6);
 for(let i=0;i<6;i++)await cards.first().click();
 await page.locator('#first-confirm').click();await page.locator('#scr-menu').waitFor({state:'visible'});
 await page.waitForTimeout(500);if(await page.locator('#cl-close').isVisible())await page.click('#cl-close');
 const preview=await page.evaluate(async()=>{
  const id=G.DB.save.partner;
  const cv=document.querySelector('#menu-partner');
  if(!cv)throw Error('Native partner preview missing');
  const ink=()=>{
   const {width:w,height:h}=cv,d=cv.getContext('2d').getImageData(0,0,w,h).data;let top=h,bottom=0;
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(d[i+3]&&d[i]+d[i+1]+d[i+2]>75){top=Math.min(top,y);bottom=Math.max(bottom,y+1);}}
   return {w,h,ink:bottom-top};
  };
  let b;for(let i=0;i<40;i++){b=ink();if(b.ink>0)break;await new Promise(r=>setTimeout(r,50));}
  if(!b.ink||b.ink>b.h)throw Error('Native hero preview not painted');
  const host=document.createElement('div');host.style.cssText='position:fixed;top:4px;left:4px;width:100px;height:100px;z-index:9999;pointer-events:none';
  const test=cv.ownerDocument.createElement('canvas');test.width=100;test.height=100;host.append(test);document.body.append(host);
  const s=G.UI.sprite(test,id,{fitContent:true,steady:true,targetHeight:56,visualRole:'armor'});
  const measured=[];
  for(let r=0;r<8;r++){
   s.a.dir=r;for(let i=0;i<10;i++){G.UI.tick(0);await new Promise(r=>setTimeout(r,25));}
   const d=test.getContext('2d').getImageData(0,0,test.width,test.height).data;
   let top=test.height,bottom=0;for(let y=0;y<test.height;y++)for(let x=0;x<test.width;x++)if(d[(y*test.width+x)*4+3]){top=Math.min(top,y);bottom=Math.max(bottom,y+1);}
   measured.push([top,bottom,bottom-top]);
  }
  G.UI.disposeSprites(host);host.remove();
  if(measured.some(m=>m[2]!==56||m[0]!==measured[0][0]||m[1]!==measured[0][1]))throw Error('Preview scale/anchor drift '+JSON.stringify(measured));
  return {hero:b,fitContent:measured};
 });
 await page.locator('[data-go=play]').click();await page.locator('#scr-regions').waitFor({state:'visible'});await page.locator('#regions-play').click();
 await page.waitForFunction(()=>G.Game.state==='playing',{},{timeout:15000});
 await page.waitForFunction(()=>G.HUD.portrait()?.src,{},{timeout:12000});
 const hud=await page.evaluate(()=>({role:G.Game.player.anim.visualRole,source:G.HUD.portrait().src}));
 assert.ok(hud.role.startsWith('player:'));assert.match(hud.source,/assets\/halo\/sprites\/mark-/);
 assert.deepEqual(errors,[]);console.log('native previews and local HUD',JSON.stringify({preview,hud}));

 console.log(JSON.stringify({checked:results.length,directionalFrames:results.length*8,heights:[...new Set(results.map(x=>x.size))],metadataUnchanged:true,originalTiming:true,errors},null,2));
 await context.close();
}finally{await browser.close();}
