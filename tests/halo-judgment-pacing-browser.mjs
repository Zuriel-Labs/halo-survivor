import {createRequire} from 'node:module';import {readFile} from 'node:fs/promises';import {resolve,extname} from 'node:path';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const ctx=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'}),origin='https://halo-overtime-test.invalid',mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'},errors=[];
await ctx.addInitScript(()=>{let rng=931;Math.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296}});
await ctx.route('**/*',async r=>{const u=new URL(r.request().url()),p=u.pathname;if(u.origin!==origin)return r.abort();if(p==='/api/config')return r.fulfill({contentType:'application/json',body:JSON.stringify({googleLogin:false})});if(p==='/api/save')return r.fulfill({contentType:'application/json',body:JSON.stringify({signedIn:false,save:null,rev:0})});
const f=p==='/'?'index.html':decodeURIComponent(p).slice(1);try{return r.fulfill({status:200,contentType:mime[extname(f)]||'application/octet-stream',body:await readFile(resolve(f))});}catch{return r.fulfill({status:404,body:''})}});
const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));const shots=process.env.SCREENSHOT_DIR;
try {
 await page.goto(origin);await page.waitForFunction(()=>window.haloReady&&G.Game,{},{timeout:40000});if(await page.locator('#tap-start').isVisible())await page.click('#tap-start');
 await page.click('#btn-guest');await page.click('#first-begin');for(let i=0;i<6;i++)await page.locator('.first-egg').first().click();await page.click('#first-confirm');await page.locator('#scr-menu').waitFor({state:'visible'});if(await page.locator('#cl-close').isVisible())await page.click('#cl-close');
 await page.locator('[data-go=play]').click();await page.click('#regions-play');await page.waitForFunction(()=>G.Game.state==='playing',{},{timeout:15000});
 // For the boundary test only, skip elapsed ordinary slots and put clock
 // just BEFORE the threshold; the actual game loop engages Judgment itself.
 // No Judgment.debugStart, boss injection or direct spawn hooks.
 const pre=await page.evaluate(()=>{
  const player=G.Game.player,h=player.hurt;player.hurt=function(amount,...args){this.hp=this.maxHp;return h.call(this,Math.min(amount,this.maxHp*0.05),...args)};window.guard=setInterval(()=>{if(G.Game.state==='playing')G.Game.player.hp=G.Game.player.maxHp},16);
  window.overtimeSpawns=[];const add=G.EnemyMgr.add;G.EnemyMgr.add=function(e){if(e.judge)overtimeSpawns.push({at:G.Judgment.summary()?.time,clock:G.Game.st.time,id:e.dex,role:e.visualRole,maxHp:e.maxHp,base:G.Judgment.debug.base,rawHp:e.def.hp,rawDamage:e.def.dmg,xp:e.xp});return add.call(this,e)};
  G.Spawner.debugSkipTo(1799.25);G.Game.debugTime(1799.25);
  return {clock:G.Game.st.time,active:G.Judgment.active,region:G.World.region};
 });
 assert.equal(pre.active,false);assert.equal(pre.clock,1799.25);
 await page.waitForFunction(()=>G.Judgment.cinematic&&G.Game.st.time>=1800,{},{timeout:15000});const trigger=await page.evaluate(()=>({clock:G.Game.st.time,cinematic:G.Judgment.cinematic}));assert.ok(trigger.clock<1801);if(shots)await page.screenshot({path:shots+'/overtime-transition.png'});
 await page.evaluate(()=>G.Game.debugSpeed(6));
 await page.waitForFunction(()=>!!G.Judgment.summary(),{},{timeout:30000});
 const entered=await page.evaluate(()=>({clock:G.Game.st.time,state:G.Judgment.summary(),arena:G.World.arena.type,visual:G.Judgment.duelCheckpoint().A.anim.visualRole,base:G.Judgment.debug.base}));assert.equal(entered.arena,'judgment');assert.equal(entered.visual,'enemy:monitor');
 let peak=0,deadline=Date.now()+100000;
 while(Date.now()<deadline){
  const s=await page.evaluate(()=>({state:G.Game.state,time:G.Judgment.summary()?.time,n:G.EnemyMgr.all().filter(e=>e.judge&&!e.dead).length,spawns:overtimeSpawns.length}));
  if(s.state==='levelup'){await page.locator('#cards .card').first().click();continue;}
  if(s.state==='choice'){const cards=page.locator('#scr-pick .card:visible,#scr-bond .card:visible,#scr-item .card:visible');if(await cards.count())await cards.first().click();else await page.waitForTimeout(100);continue;}
  assert.notEqual(s.state,'over','synthetic under-levelled player ended: '+JSON.stringify(s));peak=Math.max(peak,s.n);if(s.time>=63&&s.spawns>=4)break;
  const key=['d','s','a','w'][Math.floor(s.time/5)%4];await page.keyboard.down(key);await page.waitForTimeout(180);await page.keyboard.up(key);
 }
 const waves=await page.evaluate(()=>overtimeSpawns);assert.ok(waves.length>=4);
 assert.ok(waves[0].at>=1.2&&waves[0].at<1.5);assert.equal(waves[0].rawHp,Math.round(waves[0].base));
 assert.ok(waves[1].at-waves[0].at>=19.5);assert.ok(waves[1].rawHp/waves[0].rawHp<1.1);
 assert.ok(peak<=6);if(shots)await page.screenshot({path:shots+'/overtime-arena.png'});
 // Validate the same native hard ceiling from just before the final second.
 await page.evaluate(()=>{G.Game.debugTime(3599.5);});await page.waitForFunction(()=>G.Game.state==='over',{},{timeout:20000});const end=await page.evaluate(()=>({clock:G.Game.st.time,state:G.Game.state}));
 assert.equal(end.clock,3600);assert.deepEqual(errors,[]);console.log(JSON.stringify({pre,trigger,entered,waves,peak,end,errors,note:'test-only clock jumps to just BEFORE native transition and hard cap, acceleration + test-only incoming damage clamp and health guard for under-levelled player; no direct boss/arena spawn calls'},null,2));
}finally{await browser.close();}
