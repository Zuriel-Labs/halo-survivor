import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { resolve,extname } from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const ctx=await browser.newContext({viewport:{width:1280,height:800},serviceWorkers:'block'});
const origin='https://halo-wave-test.invalid',errors=[],mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2'};
await ctx.addInitScript(()=>{let rng=173;Math.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;}});
await ctx.route('**/*',async r=>{const u=new URL(r.request().url()),p=u.pathname;if(u.origin!==origin)return r.abort();
 if(p==='/api/config')return r.fulfill({contentType:'application/json',body:JSON.stringify({googleLogin:false})});
 if(p==='/api/save')return r.fulfill({contentType:'application/json',body:JSON.stringify({signedIn:false,save:null,rev:0})});
 const f=p==='/'?'index.html':decodeURIComponent(p).slice(1);
 try{return r.fulfill({status:200,contentType:mime[extname(f)]||'application/octet-stream',body:await readFile(resolve(f))});}catch{return r.fulfill({status:404,body:''});}
});
const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto(origin);await page.waitForFunction(()=>window.haloReady&&G.Game,{},{timeout:40000});
 if(await page.locator('#tap-start').isVisible())await page.click('#tap-start');
 await page.click('#btn-guest');await page.click('#first-begin');
 const chosen=await page.evaluate(()=>{const i=G.DB.save.firstPartner.ids.findIndex(d=>G.Moves.BY_ID[G.STARTER_BY[d]?.start]?.kind==='projectile');return Math.max(0,i);});
 for(let i=0;i<6;i++)await page.locator('.first-egg').nth(chosen).click();
 await page.click('#first-confirm');await page.locator('#scr-menu').waitFor({state:'visible'});if(await page.locator('#cl-close').isVisible())await page.click('#cl-close');
 await page.locator('[data-go=play]').click();await page.click('#regions-play');await page.waitForFunction(()=>G.Game.state==='playing',{},{timeout:15000});
 await page.evaluate(()=>{
  window.waveProof=[];window.bossDrops=[];const add=G.EnemyMgr.add,drop=G.Pickups.dropXp;
  G.EnemyMgr.add=function(e){waveProof.push({t:G.Game.st.time,role:e.behavior,visual:e.visualRole,boss:e.boss,crowd:!!e.crowd});return add.call(this,e)};
  G.Pickups.dropXp=function(x,y,value,boss,...rest){if(boss)bossDrops.push(value);return drop.call(this,x,y,value,boss,...rest);};
 });
 // Native unaccelerated first five seconds, unmodified HP/damage. Movement
 // and actual automatic casts, first enemy approach measured without guards.
 await page.keyboard.down('d');await page.waitForTimeout(900);await page.keyboard.up('d');
 await page.waitForFunction(()=>G.Game.st.time>5&&G.Game.player.moves[0].castN>0,{},{timeout:15000});
 const natural=await page.evaluate(()=>({t:G.Game.st.time,hp:G.Game.player.hp,maxHp:G.Game.player.maxHp,level:G.Game.player.level,spawns:waveProof.slice()}));
 assert.ok(natural.spawns.length);assert.ok(natural.spawns.every(e=>e.visual==='enemy:grunt-minor'&&e.role==='chase'));
 console.log('unmodified opening',JSON.stringify(natural));
 if(process.env.SCREENSHOT_DIR)await page.screenshot({path:process.env.SCREENSHOT_DIR+'/opening.png'});
 // Accelerate genuine game time, no skipping time or spawning boss manually.
 // Up to 45 simulation seconds remain unprotected; after that use a test-only
 // player health guard (restores HP and caps incoming hits solely in the fixture), preserving real auto-fire, kills, choices and scheduler.
 await page.evaluate(()=>G.Game.debugSpeed(6));let guard=false,firstChoice=false,bossSeen=null,bossClose=false,summary=null;
 const deadline=Date.now()+190000;
 while(Date.now()<deadline){
  const s=await page.evaluate(()=>({state:G.Game.state,t:G.Game.st.time,hp:G.Game.player.hp,maxHp:G.Game.player.maxHp,boss:G.EnemyMgr.all().find(e=>e.boss&&!e.dead)?.name||null,bosses:G.Game.player.bosses,level:G.Game.player.level,kills:G.Game.player.kills}));
  if(s.state==='levelup'){firstChoice=true;
    // Choose legitimately offered offensive upgrades over an arbitrary first card.
    const n=await page.evaluate(()=>{const keys=G.RunUI.duelCheckpoint(),p=G.Game.player;
      const score=k=>k.startsWith('evo:')?100:k.startsWith('up:')?80:/^stat:(dmg|atkSpd|crit)/.test(k)?60:k.startsWith('new:')?40:0;
      return keys.reduce((best,k,i)=>score(k)>score(keys[best])?i:best,0)});
    await page.locator('#cards .card').nth(n).click();continue;}
  if(s.state==='choice'){const cards=page.locator('#scr-pick .card:visible,#scr-bond .card:visible,#scr-item .card:visible');if(await cards.count())await cards.first().click();else{const controls=page.locator('#scr-pick button:visible:not([disabled]),#scr-bond button:visible:not([disabled])');if(await controls.count())await controls.first().click();else await page.waitForTimeout(100);}continue;}
  assert.notEqual(s.state,'over','early player died: '+JSON.stringify(s));
  if(!guard&&s.t>=45){console.log('45s unprotected simulation',JSON.stringify(s));await page.evaluate(()=>{const p=G.Game.player,h=p.hurt;p.hurt=function(amount,...args){this.hp=this.maxHp;return h.call(this,Math.min(amount,this.maxHp/8),...args)};window.waveGuard=setInterval(()=>{if(G.Game.state==='playing')G.Game.player.hp=G.Game.player.maxHp},16)});guard=true;}
  if(s.boss&&!bossSeen){bossSeen={name:s.boss,t:s.t};if(process.env.SCREENSHOT_DIR)await page.screenshot({path:process.env.SCREENSHOT_DIR+'/first-boss.png'});}
  if(s.boss&&!bossClose&&await page.evaluate(()=>{const p=G.Game.player,e=G.EnemyMgr.all().find(e=>e.boss&&!e.dead);return e&&Math.hypot(e.x-p.x,e.y-p.y)<230&&e.visualReady;})){bossClose=true;if(process.env.SCREENSHOT_DIR)await page.screenshot({path:process.env.SCREENSHOT_DIR+'/boss-close.png'});}
  if(bossSeen&&s.bosses>0){summary=s;break;}
  if(s.t<165){const key=['d','s','a','w'][Math.floor(s.t/12)%4];await page.keyboard.down(key);await page.waitForTimeout(250);await page.keyboard.up(key);}
  else{const move=await page.evaluate(()=>{const p=G.Game.player,e=G.EnemyMgr.all().find(e=>e.boss&&!e.dead);if(!e||Math.hypot(e.x-p.x,e.y-p.y)<90)return null;const candidates=[['d',1,0],['s',0,1],['a',-1,0],['w',0,-1]];
      const [key]=candidates.filter(([,dx,dy])=>G.World.isFree(p.x+dx*45,p.y+dy*45,p.r)&&G.World.isFree(p.x+dx*20,p.y+dy*20,p.r)).sort((a,b)=>(b[1]*(e.x-p.x)+b[2]*(e.y-p.y))-(a[1]*(e.x-p.x)+a[2]*(e.y-p.y)))[0]||['d'];return key});if(move){await page.keyboard.down(move);await page.waitForTimeout(180);await page.keyboard.up(move);}else await page.waitForTimeout(150);}
 }
 const proof=await page.evaluate(()=>({spawns:waveProof,drop:bossDrops}));
 for(const e of proof.spawns.filter(e=>!e.boss&&e.t<90))assert.equal(e.visual,'enemy:grunt-minor');
 assert.ok(firstChoice);assert.ok(bossSeen&&bossSeen.t>=180);assert.ok(summary?.bosses>0);assert.ok(proof.drop.length);
 assert.deepEqual(errors,[]);console.log('Native auto-combat first boss',JSON.stringify({bossSeen,summary,firstChoice,spawned:proof.spawns.length,first90:proof.spawns.filter(e=>!e.boss&&e.t<90).length,drop:proof.drop,errors}));
}finally{await browser.close();}
