import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
const origin='https://halo-cryo-test.invalid', scope='a'.repeat(64);
let remote=null,revision=0;
async function ctxFor(account) {
 const ctx=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'});
 await ctx.addInitScript(()=>{let rng=173;Math.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;}});
 const response=(r,o,status=200)=>r.fulfill({status,contentType:'application/json',body:JSON.stringify(o)});
 await ctx.route('**/*',async r=>{
  const request=r.request(),u=new URL(request.url()),p=u.pathname;
  if(u.origin!==origin||/\.(ogg|mp3|wav|m4a|flac)$/i.test(p))return r.abort();
  if(p==='/api/config')return response(r,{googleLogin:account});
  if(p==='/api/save'){
   if(!account)return response(r,{signedIn:false,save:null,rev:0});
   if(request.method()==='PUT'){
    const d=request.postDataJSON();
    if(request.headers()['x-halo-account']!==scope||d.rev!==revision)return response(r,{error:'conflict',rev:revision},409);
    remote=d.save;return response(r,{rev:++revision,updatedAt:Date.now()});
   }
   return response(r,{signedIn:true,scope,save:remote,rev:revision});
  }
  const f=p==='/'?'index.html':decodeURIComponent(p).slice(1);
  try{return r.fulfill({status:200,contentType:mime[extname(f)]||'application/octet-stream',body:await readFile(resolve(f))});}
  catch{return r.fulfill({status:404,body:''});}
 });
 return ctx;
}
const errors=[];
async function boot(ctx) {
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin);await page.waitForFunction(()=>window.haloReady&&G.Game,{},{timeout:30000});
 if(await page.locator('#tap-start').isVisible())await page.click('#tap-start');
 if(await page.locator('#btn-guest').isVisible())await page.click('#btn-guest');
 if(await page.locator('#first-begin').isVisible()){
  await page.click('#first-begin');
  const chosen=await page.evaluate(()=>Math.max(0,G.DB.save.firstPartner.ids.findIndex(d=>G.Moves.BY_ID[G.STARTER_BY[d]?.start]?.kind==='projectile')));
  for(let i=0;i<6;i++)await page.locator('.first-egg').nth(chosen).click();
  await page.click('#first-confirm');
 }
 await page.locator('#scr-menu').waitFor({state:'visible'});if(await page.locator('#cl-close').isVisible())await page.click('#cl-close');
 return page;
}
async function synced(page){await page.waitForFunction(()=>document.querySelector('#login-mode')?.textContent.includes('progress synced'),{},{timeout:15000});}
async function state(page){return page.evaluate(()=>({eggs:G.DB.save.eggs,stats:{runs:G.DB.save.stats.runs,kills:G.DB.save.stats.totalKills},copy:G.DB.save.owned[25]?.got||0,created:G.DB.save.created}));}
async function fixture(account){
 const ctx=await ctxFor(account);let page=await boot(ctx);
 if(account)await synced(page);
 // Legacy rows originate in an ordinary stored synthetic save, not a live user.
 await page.evaluate(()=>{G.DB.save.eggs={slots:[{tier:'common',steps:1990,fixedDex:25,fixedShiny:false},{tier:'rare',steps:1234.5},{tier:'ultra',steps:4000}],waiting:[],ready:[],hatched:[]};G.DB.commit(true);});
 if(account)await synced(page);
 await page.close();page=await boot(ctx);
 const before=await state(page);assert.equal(before.eggs.slots[0].kills,99.5);assert.ok(Math.abs(before.eggs.slots[1].kills-61.725)<1e-9);assert.equal(before.eggs.slots[2].kills,200);
 await page.locator('[data-go=play]:visible').first().click();await page.click('#regions-play');await page.waitForFunction(()=>G.Game.state==='playing',{},{timeout:15000});
 // Unmodified movement and ordinary auto-combat; no direct kill mutation, spawn,
 // damage or clock overrides. Recovery stays unchanged during the mission.
 await page.keyboard.down('d');await page.waitForTimeout(700);await page.keyboard.up('d');
 const deadline=Date.now()+90000;
 while(Date.now()<deadline){
  const s=await page.evaluate(()=>({state:G.Game.state,kills:G.Game.player?.kills||0}));
  if(s.state==='over')throw Error('Unexpected run end prior to proof: '+JSON.stringify(s));
  if(s.state==='levelup'){await page.locator('#cards .card:visible').first().click();continue;}
  if(s.kills>=3)break;
  await page.waitForTimeout(200);
 }
 const unsaved=await state(page);assert.deepEqual(unsaved.eggs,before.eggs);
 const kills=await page.evaluate(()=>{const n=G.Game.player.kills;if(n>=3){G.Game.quit();G.Game.quit();}return n;});assert.ok(kills>=3);
 await page.waitForFunction(()=>G.Game.state==='over');
 const settled=await state(page);assert.equal(settled.stats.runs,before.stats.runs+1);assert.equal(settled.stats.kills,before.stats.kills+kills);
 assert.equal(settled.eggs.hatched.length,1);assert.equal(settled.eggs.hatched[0].dex,25);assert.equal(settled.copy,before.copy+1);
 assert.ok(Math.abs(settled.eggs.slots.find(p=>p.tier==='rare').kills-(61.725+kills))<1e-9);
 assert.equal(settled.eggs.slots.find(p=>p.tier==='ultra').kills,200+kills);
 if(account){await synced(page);assert.deepEqual(remote.eggs,settled.eggs);}
 await page.close();page=await boot(ctx);assert.deepEqual(await state(page),settled);
 console.log(account?'Account actual native run':'Guest actual native run',JSON.stringify({kills,before,settled,reloadExact:true}));
 if(!account){
  // Synthetic totals only for this isolated native host journal retry/replay test.
  const retry=await page.evaluate(()=>{const s=G.DB.save,key='fixture-cryo-host-replay',totals={time:40,kills:4,level:1,types:['normal']};const first=G.Game.settleOrphanedRun(totals,key,s.partner,s.created);const second=G.Game.settleOrphanedRun(totals,key,s.partner,s.created);return {first,second};});
  assert.equal(retry.first.ok,true);assert.equal(retry.second.ok,false);
  const after=await state(page);assert.equal(after.stats.kills,settled.stats.kills+4);assert.equal(after.stats.runs,settled.stats.runs+1);
  await page.close();page=await boot(ctx);assert.deepEqual(await state(page),after);
  const again=await page.evaluate(()=>G.Game.settleOrphanedRun({time:40,kills:4,level:1,types:['normal']},'fixture-cryo-host-replay',G.DB.save.partner,G.DB.save.created));assert.equal(again.ok,false);assert.deepEqual(await state(page),after);
  console.log('Host journal replay: first accepted, duplicate and post-reload replay rejected');
 }
 await ctx.close();
 if(account){const other=await ctxFor(true);const newPage=await boot(other);assert.deepEqual(await state(newPage),settled);console.log('Fresh account browser restored exact settled recovery from mock revisioned remote');await other.close();}
}
try{await fixture(false);await fixture(true);assert.deepEqual(errors,[]);console.log('PASS real guest and mock-account native kill settlement, migration, duplicate quit, reconnect, host replay; no page errors.');}
finally{await browser.close();}
