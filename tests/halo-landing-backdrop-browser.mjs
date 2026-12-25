/* Native initial entry and existing-profile reload: same single game canvas, title scrim and native backdrop, with reduced motion. */
import {createRequire} from 'node:module';import {readFile,mkdir,writeFile} from 'node:fs/promises';import {resolve,extname} from 'node:path';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const root=process.cwd(),origin='https://halo-landing-fixture.invalid',out=resolve(process.env.SCREENSHOT_DIR||'../halo-landing-evidence');await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2','.ttf':'font/ttf','.webmanifest':'application/manifest+json'};
const receipts=[];
try{for(const [label,viewport,touch,reduce,deviceReduce] of [['desktop',{width:1280,height:800},false,false,false],['mobile',{width:844,height:390},true,false,false],['compact',{width:568,height:320},true,false,false],['system-reduced',{width:844,height:390},true,true,false],['setting-reduced',{width:1280,height:800},false,false,true]]){
 const c=await b.newContext({viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:touch?2:1,serviceWorkers:'block',reducedMotion:reduce?'reduce':'no-preference'});
 await c.addInitScript(reduced=>{localStorage.setItem('pt.uiV2','1');if(reduced)localStorage.setItem('ps.settings',JSON.stringify({reduceMotion:true}));},deviceReduce);
 const errors=[],missing=[],external=[];await c.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!==origin){external.push(u.origin);return r.abort();}
  if(u.pathname==='/api/config'||u.pathname==='/api/save')return r.fulfill({status:200,contentType:'application/json',body:'{"googleLogin":false,"signedIn":false,"save":null,"rev":0}'});
  if(u.pathname.startsWith('/api/'))return r.fulfill({status:503,body:'{}'});
  const f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);
  if(/\.(mp3|ogg|wav|mid|midi)$/i.test(f)||f==='js/data/music.js'||f==='js/core/audio.js')return r.fulfill({status:404,body:''});
  try{return r.fulfill({status:200,contentType:mime[extname(f)]||'application/octet-stream',body:await readFile(resolve(root,f))})}catch{missing.push(f);return r.fulfill({status:404,body:''})}
 });
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin);await p.waitForTimeout(6500);await p.locator('#tap-start').waitFor({state:'visible',timeout:60000});
 await p.waitForTimeout(650);
 const sample=()=>p.evaluate(()=>{
  const cv=document.getElementById('game'),s=document.getElementById('tap-start'),ctx=cv.getContext('2d'),im=ctx.getImageData(0,0,cv.width,cv.height).data;let alpha=0,colors=new Set(),hash=2166136261;
  for(let i=0;i<im.length;i+=64){alpha+=im[i+3];colors.add(im[i]*65536+im[i+1]*256+im[i+2]);hash=Math.imul(hash^im[i]^im[i+1]<<8^im[i+2]<<16,16777619)}
  const rect=s.getBoundingClientRect();
  return {state:G.Game.state,player:!!G.Game.player,time:G.Game.time,save:JSON.stringify(G.DB.save),audio:G.Audio.audioAvailable,canvas:cv.width+'x'+cv.height,rect:[rect.width,rect.height],bg:getComputedStyle(s).backgroundImage,move:[G.Camera.x,G.Camera.y],n:G.Game.backdropDex().length,colors:colors.size,hash:hash>>>0,alpha,still:s.classList.contains('halo-landing-still'),blink:getComputedStyle(s.querySelector('.tap-blink')).animationName,centerHit:s.contains(document.elementFromPoint(innerWidth/2,innerHeight/2)),title:s.querySelector('h1').textContent};
 });
 let a=await sample();await p.waitForTimeout(600);let z=await sample();
 assert.ok(a.bg.includes('rgba(')&&a.colors>100&&a.alpha>100000&&a.n===20&&a.centerHit);
 assert.equal(a.state,'ui');assert.equal(a.player,false);assert.equal(a.audio,false);assert.equal(a.save,z.save);
 assert.match(a.title,/Halo Survivor/i);
 const reduced=reduce||deviceReduce;
 assert.equal(a.still,reduced);if(reduced){assert.deepEqual(a.move,z.move);assert.equal(a.blink,'none');}else{assert.ok(Math.hypot(z.move[0]-a.move[0],z.move[1]-a.move[1])>0.1);assert.notEqual(a.hash,z.hash)}
 await p.screenshot({path:resolve(out,label+'-landing.png')});
 if(label==='mobile'){
  await p.setViewportSize({width:390,height:844});await p.locator('#rotate').waitFor({state:'visible'});await p.setViewportSize(viewport);await p.locator('#rotate').waitFor({state:'hidden'});await p.waitForTimeout(300);
  const r=await sample();assert.deepEqual(r.rect,[viewport.width,viewport.height]);assert.ok(r.colors>100);
 }
 if(label==='desktop')await p.keyboard.press('Enter');else await p.locator('#tap-start').click();
 await p.locator('#tap-start').waitFor({state:'hidden'});await p.locator('#btn-guest').waitFor({state:'visible'});await p.click('#btn-guest');await p.click('#first-begin');for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 const deck=await p.evaluate(()=>({state:G.Game.state,player:!!G.Game.player,n:G.Game.backdropDex().length,view:G.Camera.x,canvas:document.querySelectorAll('#game').length,partner:G.DB.save.partner}));
 assert.equal(deck.state,'ui');assert.equal(deck.player,false);assert.equal(deck.n,20);assert.equal(deck.canvas,1);assert.ok(deck.partner);
 await p.waitForTimeout(350);await p.screenshot({path:resolve(out,label+'-deck.png')});
 // Existing save marker survives a normal reload and an actual second title tap.
 const marker=await p.evaluate(()=>{G.DB.save.stats.runs=7;G.DB.commit(true);return {partner:G.DB.save.partner,created:G.DB.save.created,runs:G.DB.save.stats.runs}});
 await p.reload();await p.waitForTimeout(6500);await Promise.race([p.locator('#tap-start').waitFor({state:'visible',timeout:60000}),p.locator('#scr-menu').waitFor({state:'visible',timeout:60000})]);if(await p.locator('#tap-start').isVisible())await p.locator('#tap-start').click();if(await p.locator('#btn-guest').isVisible())await p.click('#btn-guest');await p.locator('#scr-menu').waitFor({state:'visible'});
 assert.deepEqual(await p.evaluate(()=>({partner:G.DB.save.partner,created:G.DB.save.created,runs:G.DB.save.stats.runs})),marker);
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);assert.deepEqual(external,[]);
 receipts.push({label,a,z,deck,marker,reduced});console.log('PASS native title',label,'visible backdrop colors',a.colors,'motion',a.move,z.move,'same single canvas',deck.canvas,'save marker preserved');await c.close();
}await writeFile(resolve(out,'landing-audit.json'),JSON.stringify(receipts,null,2));}finally{await b.close()}
