import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const root=process.cwd(),origin='https://halo-healing-fixture.invalid',out=process.env.SCREENSHOT_DIR||'../halo-heal-evidence',errors=[],missing=[];
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.webp':'image/webp','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.ttf':'font/ttf'};
const c=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:1,serviceWorkers:'block'});
await c.route('**/*',async r=>{
 const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();
 if(u.pathname==='/api/config'||u.pathname==='/api/save')return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({googleLogin:false,signedIn:false,save:null,rev:0})});
 if(u.pathname.startsWith('/api/'))return r.fulfill({status:503,body:'{}'});
 const file=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);
 if(/\.(mp3|ogg|wav|mid|midi)$/i.test(file)||file==='js/data/music.js')return r.fulfill({status:404,body:''});
 try{return r.fulfill({status:200,contentType:mime[extname(file)]||'application/octet-stream',body:await readFile(resolve(root,file))});}catch{missing.push(file);return r.fulfill({status:404,body:''});}
});
try{
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin);await p.waitForFunction(()=>window.haloReady,{},{timeout:60000});
 if(await p.locator('#tap-start').isVisible())await p.locator('#tap-start').tap();await p.locator('#btn-guest').tap();await p.locator('#first-begin').tap();
 for(let i=0;i<3;i++)await p.locator('.first-egg').first().tap();
 await p.locator('#first-confirm').tap();await p.locator('#scr-menu').waitFor({state:'visible'});
 if(await p.locator('#cl-close').isVisible())await p.locator('#cl-close').tap();
 await p.locator('[data-go=play]').tap();await p.locator('#scr-regions').waitFor({state:'visible'});await p.locator('#regions-play').tap();
 await p.waitForFunction(()=>G.Game.state==='playing');await p.waitForTimeout(1200);
 // Make a genuine touch pointer event on native battlefield, away from the dash and cards.
 await p.touchscreen.tap(110,300);await p.waitForFunction(()=>G.Touch.active);
 const parity=await p.evaluate(()=>{
  const pl=G.Game.player, oldSave=JSON.stringify(G.DB.save), F=G.FX;
  const sum=()=>[...G.RunStats.captureSolo().healing.values()].reduce((n,x)=>n+x,0);
  const verify=(got,want,what)=>{if(Math.abs(got-want)>1e-7)throw Error(what+' '+got+' vs '+want)};
  // Capture the actual native renderer's bright-cross bounds and alpha at each time.
  const cv=document.createElement('canvas');cv.width=cv.height=160;const ctx=cv.getContext('2d');
  const sample=()=>{ctx.clearRect(0,0,160,160);ctx.save();ctx.translate(80-pl.x,105-pl.y+pl.bodyH*.55);F.drawHealing(ctx);ctx.restore();
    const im=ctx.getImageData(0,0,160,160).data;let mass=0,top=160,bright=0;
    for(let y=0;y<160;y++)for(let x=0;x<160;x++){const i=(y*160+x)*4,alpha=im[i+3];if(alpha>0){mass+=alpha;top=Math.min(top,y);if(alpha>96&&im[i+1]>180&&im[i+1]>im[i])bright++}}
    return {mass,top,bright};};
  const oldhp=pl.hp,oldRegen=pl.regenFlat,oldBell=pl.bellHeal;
  F.clear();pl.hp=pl.maxHp*.25;let before=pl.hp,h0=sum();pl.heal(7);
  verify(pl.hp-before,Math.min(pl.maxHp-before,7*pl.S.heal),'direct amount');
  verify(sum()-h0,pl.hp-before,'direct stat');
  const timeline=[sample()];F.update(.12);timeline.push(sample());F.update(.13);timeline.push(sample());F.update(.23);timeline.push(sample());F.update(.23);timeline.push(sample());
  if(!(timeline[0].bright>0&&timeline[2].top<timeline[0].top&&timeline[3].mass<timeline[2].mass&&timeline[4].mass===0))throw Error('Cross timeline not rising/fading '+JSON.stringify(timeline));
  // Each 0.01 HP pulse represents genuine healing, but doesn't flood 5 more crosses.
  F.clear();pl.hp=pl.maxHp*.25;for(let n=0;n<120;n++)pl.heal(.01);
  if(F.count!==5)throw Error('per-frame healing flooded '+F.count);
  F.update(.71);if(F.count!==0)throw Error('old restorative stream not released');pl.heal(.01);if(F.count!==5)throw Error('next stream not admitted');
  // Actual base recurring regeneration path, rather than calling the particle helper.
  F.clear();pl.hp=pl.maxHp*.25;pl.regenFlat=4;pl.bellHeal=0;const dt=.1, rg=pl.regen;before=pl.hp;h0=sum();pl.update(dt);
  verify(pl.hp-before,rg*dt,'regen amount');verify(sum()-h0,rg*dt,'regen stat');if(F.count<5)throw Error('regen stream missing');
  // Queued siphon restoration uses the native rate and exact queue spending.
  F.clear();pl.regenFlat=0;pl.hp=pl.maxHp*.25;pl.bellHeal=20;const queued=pl.bellHeal,rate=Math.min(queued,pl.maxHp*G.ITEM_EFFECTS.bellRate*dt),rg2=pl.regen;before=pl.hp;h0=sum();pl.update(dt);
  verify(pl.hp-before,rate+rg2*dt,'queued amount');verify(queued-pl.bellHeal,rate,'queued spending');verify(sum()-h0,rate+rg2*dt,'queued stat');if(F.count<5)throw Error('queued stream missing');
  // Exact native spring interaction, temporary test-only special returned by map query.
  F.clear();pl.bellHeal=0;pl.hp=pl.maxHp*.25;before=pl.hp;h0=sum();const spring={type:'spring',x:pl.x,y:pl.y+8,charge:1};const near=G.World.specialsNear;G.World.specialsNear=()=>[spring];
  const originalRandom=Math.random;let springRngDraws=0;Math.random=()=>{springRngDraws++;return .1;};
  try{G.Interact.update(.25,pl)}finally{G.World.specialsNear=near;Math.random=originalRandom}
  verify(springRngDraws,G.MEGA_FLAGS?.megaPresentationRng145===true ? 3 : 4,'legacy spring RNG draw count (including existing heal-text jitter)');
  verify(pl.hp-before,pl.maxHp*.14*.25,'spring amount');verify(sum()-h0,pl.hp-before,'spring stat');verify(spring.charge,1-.25*.09,'spring charge');if(F.count<5)throw Error('spring stream missing');
  // Native rescue reward handler: clean, local guest fixture, no grants.
  F.clear();pl.hp=pl.maxHp*.2;before=pl.hp;h0=sum();G.Events.onNet(['ev','rw',pl.dex,0]);
  verify(pl.hp-before,Math.min(pl.maxHp-before,pl.maxHp*.5*pl.S.heal),'rescue amount');verify(sum()-h0,pl.hp-before,'rescue stat');
  if(F.count<5)throw Error('rescue stream missing');if(JSON.stringify(G.DB.save)!==oldSave)throw Error('visual test changed save');
  F.clear();G.EnemyMgr.clear();
  const baseDef=G.Enemies.pickCrowd(),a=new G.Enemy({...baseDef,behavior:'healer'},pl.x+40,pl.y,{hp:1,spd:1,dmg:1}),target=new G.Enemy({...baseDef,behavior:'chase'},pl.x+55,pl.y,{hp:1,spd:1,dmg:1});
  G.EnemyMgr.add(a);G.EnemyMgr.add(target);target.hp=target.maxHp*.2;G.EnemyMgr.rebuildGrid();
  let burstRng=0,healRng=0;const oldFx=G.U.fxRandom;G.U.fxRandom=()=>{burstRng++;return .3;};
  F.burst(target.x,target.y,'#7dffb0',5,60);
  // Count all underlying shared RNG calls in the legacy mode separately below; compare complete RNG action count.
  G.U.fxRandom=oldFx;F.clear();const oldMath=Math.random;Math.random=()=>{healRng++;return .3;};
  try{a.healAround();}finally{Math.random=oldMath;}
  verify(target.hp,target.maxHp*(.2+G.ENEMY_HEAL.fraction),'enemy healing amount');verify(target.healLockT,G.ENEMY_HEAL.receiveCooldown,'enemy heal lock');
  if(G.MEGA_FLAGS?.megaPresentationRng145!==true)verify(healRng,burstRng*2,'legacy enemy-heal RNG draw count');
  if(F.count<5)throw Error('enemy healing crosses missing');
  G.EnemyMgr.clear();
  pl.hp=oldhp;pl.regenFlat=oldRegen;pl.bellHeal=oldBell;F.clear();return {timeline,saturation:5,springCharge:spring.charge,springRngDraws,saveUnchanged:true,touch:G.Touch.active};
 });
 assert.equal(parity.touch,true);console.log('PASS direct heal/regen/queue/spring/rescue exact amounts + actual statistics; rising/fading 5-cross bound',parity);
 // Busy actual landscape battlefield at normal wall-clock game speed. The
 // fixture positions normal enemy actors and casts ordinary game abilities;
 // actual player regeneration triggers the B stream, not an overlay.
 const scene=await p.evaluate(()=>{
  const pl=G.Game.player;G.FX.clear();G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();
  // Prior parity-only reward announcements are not part of the busy scene.
  document.getElementById('ach-pop')?.classList.add('hidden');G.Spawner.say('',0,true);
  pl.hp=pl.maxHp*.24;pl.regenFlat=4;pl.bellHeal=0;pl.invuln=15;pl.frozen=true;
  const def={...G.Enemies.pickCrowd(),hp:10000,spd:0,dmg:1,behavior:'chase'};
  const e=G.EnemyMgr.add(new G.Enemy(def,pl.x+115,pl.y+45,{hp:1,spd:1,dmg:1}));e.atkType='grass';e.hp=e.maxHp=10000;
  const e2=G.EnemyMgr.add(new G.Enemy(def,pl.x-100,pl.y-56,{hp:1,spd:1,dmg:1}));e2.atkType='normal';e2.hp=e2.maxHp=10000;
  G.EnemyMgr.rebuildGrid();window.__busyTargets=[e,e2];window.__startHp=pl.hp;
  const cast=()=>{pl.aim=Math.atan2(e.y-pl.y,e.x-pl.x);pl.target=e;const m=G.Moves.instance('whirlpool');m.t=0;G.Combat.castManual(pl,m)};
  const fire=()=>{e.shoot(pl.x-e.x,pl.y-e.y,.32,3);e2.shoot(pl.x-e2.x,pl.y-e2.y,.56,3)};
  cast();fire();window.__fire=setInterval(fire,700);window.__gravity=setInterval(cast,1800);
  return {touch:G.Touch.active,w:innerWidth,h:innerHeight,scale:G.Camera.scale,armor:pl.dex,plasma:G.VFX.forType(e.atkType).haloFamily,gravity:G.VFX.forMove(G.Moves.BY_ID.whirlpool).haloFamily,startHp:pl.hp};
 });
 assert.equal(scene.plasma,'plasma');assert.equal(scene.gravity,'emp');assert.equal(scene.touch,true);
 const frames=[],start=performance.now();let i=0;
 while(performance.now()-start<4200){
  const t=performance.now()-start;const file='busy-'+String(i++).padStart(3,'0')+'.png';await p.screenshot({path:resolve(out,file)});frames.push({file,t});
  await new Promise(r=>setTimeout(r,45));
 }
 const end=await p.evaluate(()=>{clearInterval(window.__fire);clearInterval(window.__gravity);return {hp:G.Game.player.hp,start:window.__startHp,state:G.Game.state,hostilePlasma:G.Projectiles.all().filter(p=>!p.friendly&&p.vis?.haloFamily==='plasma').length,vortex:G.Combat.captureSolo().fields.some(f=>f.kind==='vortex')}});
 assert.equal(end.state,'playing');assert.ok(end.hp>end.start);assert.ok(end.hostilePlasma>0);assert.ok(end.vortex);
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
 const result={scene,end,frames,parity,errors,missing};await writeFile(resolve(out,'healing-audit.json'),JSON.stringify(result,null,2));
 console.log('PASS actual busy 844x390 touch battlefield normal-speed frames:',frames.length,scene,end);
}finally{await browser.close()}
