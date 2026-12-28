/* Native game entry + exact selected raster sweep; isolated synthetic guest, no network/save. */
/* Actual native game entry, synthetic guest only. No external requests or real saves. */
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--mute-audio']});
const root=process.cwd(),origin='https://halo-flame-sweep-fixture.invalid',out=resolve(process.env.SCREENSHOT_DIR||'../halo18-native-evidence');
const mime={'.html':'text/html','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.ttf':'font/ttf','.woff2':'font/woff2'};
await mkdir(out,{recursive:true});
function pngBytes(s){return Buffer.from(s.split(',')[1],'base64')}
async function fixture(name,viewport,touch){
 const c=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'});
 const errors=[],missing=[];await c.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();
  if(u.pathname==='/api/config'||u.pathname==='/api/save')return r.fulfill({contentType:'application/json',body:JSON.stringify({googleLogin:false,signedIn:false,save:null,rev:0})});
  if(u.pathname.startsWith('/api/'))return r.fulfill({status:503,body:'{}'});
  const f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);
  if(/\.(mp3|ogg|wav|mid|midi|flac|m4a|aac|opus)$/i.test(f)||f==='js/data/music.js'||f==='js/core/audio.js')return r.fulfill({status:404,body:''});
  const abs=resolve(root,f);if(!abs.startsWith(root+'/'))return r.abort();
  try{return r.fulfill({contentType:mime[extname(f)]||'application/octet-stream',body:await readFile(abs)})}catch{missing.push(f);return r.fulfill({status:404,body:''})}
 });const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin);await p.waitForFunction(()=>window.haloReady&&G.Game,{},{timeout:90000});
 assert.equal(await p.evaluate(()=>G.PUBLIC_VERSION),'0.3.29-alpha');
 const act=async loc=>touch?loc.tap():loc.click();
 if(await p.locator('#tap-start').isVisible())await act(p.locator('#tap-start'));
 await act(p.locator('#btn-guest'));await act(p.locator('#first-begin'));for(let i=0;i<3;i++)await act(p.locator('.first-egg').first());await act(p.locator('#first-confirm'));await p.locator('#scr-menu').waitFor({state:'visible'});
 if(await p.locator('#cl-close').isVisible())await act(p.locator('#cl-close'));
 await act(p.locator('[data-go=play]'));await act(p.locator('#regions-play'));await p.waitForFunction(()=>G.Game.state==='playing');
 if(touch){await p.touchscreen.tap(110,300);await p.waitForFunction(()=>G.Touch.active)}
 // Freeze only the isolated fixture's frame callback; all below uses native
 // Player, Combat, FX, World and SoloRunCodec methods directly.
 await p.evaluate(()=>{const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='loop'?0:raf(f);G.Audio.sfx=()=>{};G.Audio.music=()=>{}});await p.waitForTimeout(120);

 const r=await p.evaluate(async fullAtlas=>{
  let pl=G.Game.player;
  const ch=(ok,what)=>{if(!ok)throw Error(what)};
  const eq=(a,b,what)=>ch(Math.abs(a-b)<1e-7*Math.max(1,Math.abs(b)),what+': '+a+' != '+b);
  ch(await G.HaloFlameSweepArt.ready,'All six raster sheets loaded');
  const save=JSON.stringify(G.DB.save),native=G.Projectiles.spawn,log=[];
  G.Projectiles.spawn=function(x){const p=native(x);if(p.haloFlameSample)log.push({p,at:[p.owner.x,p.owner.y],angle:Math.atan2(p.vy,p.vx)});return p};
  const clear=()=>{G.Combat.clearFields();G.Projectiles.clear();G.EnemyMgr.clear();G.FX.clear();log.length=0};
  const field=()=>G.Combat.captureSolo().fields.find(x=>x.kind==='flame-sweep');
  G.World.reset(4187,'kanto');G.World.setBiome(G.Tiles.REGION_BIOMES.kanto,true);
  let point=null;
  for(let y=224;y<=384&&!point;y+=16)for(let x=416;x<=720&&!point;x+=16)
   if(G.World.isFree(x,y,30)&&[-Math.PI/4,0,Math.PI/4].every(a=>!G.World.traceSolid(x,y,x+Math.cos(a)*155,y+Math.sin(a)*155,6)))point=[x,y];
  ch(point,'No actual clear native scene');
  const setPosition=()=>{pl.x=point[0];pl.y=point[1];pl.aim=0;pl.frozen=true;pl.invuln=99;pl.S.crit=0;pl.cdMul=1;pl.target=null;};
  setPosition();
  const dt=1/120,step=(t,m)=>{if(m)m.t=Math.max(0,m.t-dt);G.Combat.updateFields(dt);G.Projectiles.update(dt,pl,G.EnemyMgr.all());G.Combat.resolve(dt,pl,t);G.FX.update(dt);};
  const tiers=[];let previous=null;
  for(let tier=0;tier<6;tier++){
   const m=G.Moves.instance('flamethrower',Math.min(5,tier+1));if(tier===5)ch(G.Moves.evolve(m),'Refit unavailable');
   const profile=G.Moves.flameSweep(m);
   ch(profile.tier===tier,'Wrong tier');if(previous)ch(profile.duration>previous.duration&&profile.interval<previous.interval,'Tier progression not longer/faster');
   for(const mul of [1,.5,.1,2]){
    const x=G.Moves.flameSweep(m,mul);
    eq(x.damage/x.interval,m.dmg*Math.max(2,m.count|0)/Math.max(.05,m.cd*mul),'normalized damage budget');
    eq(x.perPacket*x.packets,x.damage,'packet budget');
    eq(x.procScale*x.packets,Math.max(2,m.count|0)*x.interval/Math.max(.05,m.cd*mul),'proc budget');
    ch(x.interval>x.duration,'same weapon overlapping active sweeps');
   }
   clear();setPosition();
   const effective=G.Stats.moveFor(pl,m),planned=G.Moves.flameSweep(effective,pl.cdMul);
   ch(G.Combat.castManual(pl,m),'Native manual cast not admitted');
   eq(m.t,planned.interval,'real cooldown');
   const f=field();ch(f&&f.aim===0&&f.sweep.tier===tier,'cast-facing snapshot');ch(!G.Combat.castManual(pl,m),'early overlap admitted');
   for(let i=1;i<=Math.ceil((planned.duration+.42)/dt)+1;i++){
    if(i===Math.round(.32/dt))pl.aim=Math.PI/2;
    if(i<100)pl.x=point[0]+i*.25;
    step(i*dt,m);
    for(const shot of G.Projectiles.all().filter(x=>x.haloFlameSample)) {eq(shot.haloFlameOwnerX,pl.x,'moving sample keeps owner origin');eq(shot.haloFlameOwnerY,pl.y,'moving sample keeps owner origin');}
   }
   ch(log.length===planned.packets,'Scheduled samples mismatch '+tier+' '+log.length+' / '+planned.packets);
   eq(log.reduce((s,x)=>s+x.p.dmg,0),planned.damage*f.attack,'native sampled budget');
   ch(log.slice(0,-1).every(x=>Math.abs(x.p.dmg-effective.dmg*f.attack)<1e-7&&x.p.haloProcScale===1),'original per-hit full samples changed');
   eq(log.at(-1).p.haloProcScale,planned.lastWeight,'fractional final native proc');
   for(let i=0;i<log.length;i++){const s=log[i];eq(G.Moves.flameSweepAngle(0,i*planned.duration/planned.packets),s.angle,'fixed arc sample');ch(s.p.haloFlameSample&&!s.p.ghost,'native sample identity');ch(Math.abs(Math.hypot(s.p.vx,s.p.vy)*s.p.life-planned.reach)<1e-6,'reach changed');}
   ch(field()===undefined,'sweep lifetime did not expire');
   // Next native start captures the changed facing, not the original.
   m.t=0;ch(G.Combat.castManual(pl,m),'next cast rejected');eq(field().aim,Math.PI/2,'next facing');
   tiers.push({tier,duration:planned.duration,interval:planned.interval,packets:planned.packets,normalizedDamage:planned.damage/planned.interval,firstAngle:log[0].angle,lastAngle:log[planned.packets-1].angle,nextAim:field().aim,movingOrigin:true});
   previous=profile;
  }
  // Actual native world enemy collision and original per-packet hit sets.
  clear();setPosition();
  const def={...G.Enemies.pickCrowd(),hp:10000000,spd:0,dmg:1,behavior:'chase'};
  const enemy=G.EnemyMgr.add(new G.Enemy(def,pl.x+19,pl.y,{hp:1,spd:1,dmg:1}));
  enemy.r=45;enemy.types=['normal'];enemy.touchCd=1e6;G.EnemyMgr.rebuildGrid();
  const m=G.Moves.instance('flamethrower');
  const p0=enemy.hp,d0=pl.dmgDealt;
  ch(G.Combat.castManual(pl,m),'damage cast');const plan=field().sweep,atk=field().attack;
  const typeK=G.Types.mult(m.type,enemy.types)*G.Weather.mult(m.type);
  for(let i=1;i<=Math.ceil((plan.duration+.42)/dt)+1;i++)step(i*dt,m);
  const raw=plan.damage*atk*typeK*G.RunItems.superK(pl,typeK);
  const rounded=log.reduce((v,x)=>v+Math.max(1,Math.round(x.p.dmg*typeK*G.RunItems.superK(pl,typeK))),0);
  eq(p0-enemy.hp,rounded,'actual native rounded enemy damage');
  eq(pl.dmgDealt-d0,raw,'actual native credited damage');
  ch(log.every(x=>x.p.hits instanceof Set&&x.p.hits.has(enemy.id)),'each game sample hits enemy exactly once');
  ch(enemy.burn>0,'native burn missing');
  const damage={hpLoss:p0-enemy.hp,expectedRaw:raw,expectedRounded:rounded,packets:log.length,burn:enemy.burn};
  // Replica cast: art only, no damage samples. Existing actual ghost entry.
  clear();setPosition();G.Combat.ghostCast(pl,'flamethrower',1,.3,false,null);
  const ghost=field();ch(ghost?.ghost&&ghost.aim===.3,'remote visual-only sweep');
  for(let i=1;i<=Math.ceil(1.42/dt)+1;i++)step(i*dt);
  ch(!log.length,'ghost emitted game damage samples');
  // Actual live passive binding on a separate synthetic form, no personal state.
  clear();setPosition();pl.playerMega={key:'229/f/0001',at:0};
  const foe=G.EnemyMgr.add(new G.Enemy(def,pl.x+19,pl.y,{hp:1,spd:1,dmg:1}));foe.r=45;foe.types=['normal'];foe.touchCd=1e6;G.EnemyMgr.rebuildGrid();
  const nativePassives=G.MegaPassives,prepare=nativePassives.prepareHit,finish=nativePassives.finishHit;let prepared=0,finished=0;
  const bound=prepare(pl,foe,1,false,150);ch(bound,'Actual native passive binding inactive');
  G.MegaPassives={...nativePassives,prepareHit(...args){const x=prepare(...args);if(x&&args[1]===foe)prepared++;return x},finishHit(x){if(x?.enemy===foe)finished++;return finish(x)}};
  const pm=G.Moves.instance('flamethrower');ch(G.Combat.castManual(pl,pm),'active passive cast');const pp=field().sweep;
  for(let i=1;i<=Math.ceil((pp.duration+.42)/dt)+1;i++)step(i*dt,pm);
  G.MegaPassives=nativePassives;pl.playerMega=null;
  ch(prepared===pp.packets&&finished===prepared,'Native passive duplicated or dropped '+prepared+'/'+finished+'/'+pp.packets);
  const passive={prepared,finished,packets:pp.packets};
  // Real codec graph of a mid-sweep field plus in-flight collision samples.
  clear();setPosition();
  const sm=G.Moves.instance('flamethrower',5);G.Moves.evolve(sm);ch(G.Combat.castManual(pl,sm),'codec cast');
  for(let i=1;i<=38;i++)step(i*dt,sm);
  const old=field(),sent=old.sent;ch(sent>1&&sent<old.sweep.packets,'mid-sweep state not reached');
  const snapshot={player:pl,combat:G.Combat.captureSolo(),projectiles:G.Projectiles.captureSolo()};
  const graph=G.SoloRunCodec.encode(snapshot);const packed=await G.SoloRunCodec.pack(graph);const restored=await G.SoloRunCodec.decode(packed);
  const rf=restored.combat.fields.find(x=>x.kind==='flame-sweep');
  ch(rf.owner===restored.player&&rf.sent===sent&&rf.aim===old.aim&&rf.sweep.duration===old.sweep.duration,'codec field graph identity/timing');
  ch(restored.projectiles.list.every(p=>p.owner===restored.player&&p.hits instanceof Set),'codec sample owner/hit identities');
  G.Combat.restoreSolo(restored.combat);G.Projectiles.restoreSolo(restored.projectiles);log.length=0;
  for(let i=39;i<=Math.ceil((rf.sweep.duration+.42)/dt)+1;i++){G.Combat.updateFields(dt);G.Projectiles.update(dt,restored.player,[]);}
  ch(log.length===rf.sweep.packets-sent,'resumed field duplicated/dropped samples');
  const codec={sentBefore:sent,sentAfter:log.length,total:rf.sweep.packets};
  restored.player.disposeVisuals?.();clear();setPosition();
  // Actual native game world, native player and exact G.Combat renderer.
  const c=document.createElement('canvas');c.width=640;c.height=384;const g=c.getContext('2d',{willReadFrequently:true});
  const render=(t,sceneX=point[0],sceneY=point[1])=>{
    Object.assign(G.Camera,{w:640,h:384,scale:1,dpr:1,_sx:0,_sy:0,x:sceneX,y:sceneY-15});
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,640,384);g.imageSmoothingEnabled=false;g.save();G.Camera.apply(g);
    G.World.drawGround(g,G.Camera);G.World.drawLiquid(g,G.Camera,t);
    G.Combat.drawScorchedFields(g);G.Combat.drawGroundFields(g,true);G.FX.drawUnder(g);
    const items=[...G.EnemyMgr.drawables(G.Camera).map(e=>({y:e.y,draw:()=>e.draw(g)})),...G.World.visibleProps(G.Camera).map(o=>({y:o.y,draw:()=>G.World.drawProp(g,o,t)}))];items.sort((a,b)=>a.y-b.y).forEach(o=>o.draw());
    G.Projectiles.draw(g);G.Combat.drawAirFields(g);G.FX.draw(g,false);pl.draw(g);G.FX.drawHealing(g);
    g.restore();return c.toDataURL('image/png');
  };
  Object.assign(G.Camera,{w:640,h:384,scale:1,dpr:1,_sx:0,_sy:0,x:pl.x,y:pl.y-15});G.World.update(1/24,G.Camera);
  let ready=false;for(let i=0;i<24&&!ready;i++){render(0);await new Promise(r=>setTimeout(r,150));const im=g.getImageData(0,0,640,100).data,colors=new Set();for(let j=0;j<im.length;j+=4)colors.add([im[j],im[j+1],im[j+2]].join(','));ready=colors.size>3&&G.World.regionLook.images>=2;}ch(ready,'native terrain not ready');
  const scenes={};const visual={};
  const fxCanvas=document.createElement('canvas');fxCanvas.width=512;fxCanvas.height=512;const fxCtx=fxCanvas.getContext('2d',{willReadFrequently:true});
  function raster(f,alpha=1){fxCtx.clearRect(0,0,512,512);fxCtx.save();fxCtx.translate(256-f.owner.x,256-f.owner.y+G.LIFT+17);ch(G.HaloFlameSweepArt.draw(fxCtx,f,alpha),'native art unavailable');fxCtx.restore();let white=0,orange=0,opaque=0,weightedY=0;const im=fxCtx.getImageData(0,0,512,512).data;for(let i=0;i<im.length;i+=4){if(im[i+3]<50)continue;opaque++;const y=Math.floor(i/4/512);weightedY+=y;if(im[i]>240&&im[i+1]>230&&im[i+2]>160)white++;if(im[i]>170&&im[i+1]<150&&im[i+2]<100)orange++;}return {white,orange,opaque,y:weightedY/Math.max(1,opaque)};}
  for(const [name,lvl,refit] of [['WPN010-base',1,false],['WPN010-upgraded',5,false],['WPN011-refit',5,true]]){
   clear();setPosition();
   const w=G.Moves.instance('flamethrower',lvl);if(refit)G.Moves.evolve(w);ch(G.Combat.castManual(pl,w),'capture cast');const f=field();const frames=[],samples=[];let recasts=0;
   for(let i=0;i<(fullAtlas&&name!=='WPN010-upgraded'?200:72);i++){
    const t=i/24;
    if(i>0){for(let j=0;j<5;j++)step((i*5+j)*dt,w);pl.anim.update(1/24);}
    if(name!=='WPN010-base'&&i<30){pl.x=point[0]+i*1.3;pl.y=point[1]+i*.28;}
    if(i===12){pl.aim=Math.PI/2;pl.moveAngle=pl.aim;}
    if(i>12&&w.t<=0){if(G.Combat.castManual(pl,w))recasts++;}
    const active=G.Combat.captureSolo().fields.filter(x=>x.kind==='flame-sweep').at(-1);if(active&&[9,18,24,30].includes(i))samples.push({time:t,aim:active.aim,...raster(active)});
    frames.push(render(t));
   }
   ch(samples.some(x=>x.white>0&&x.orange>0),'white-hot / flame pixels missing '+name);
   ch(samples[0].y<256&&samples[2].y>256&&samples.every(x=>x.aim===0),'native raster sweep changed facing or did not traverse both sides');
   ch(recasts>0,'native repeated sweep missing');scenes[name]=frames;visual[name]={samples,recasts,frames:frames.length,fps:24};
  }
  clear();G.Projectiles.spawn=native;
  const beforeSave=JSON.parse(save),afterSave=G.DB.save;const changed=Object.keys({...beforeSave,...afterSave}).filter(k=>JSON.stringify(beforeSave[k])!==JSON.stringify(afterSave[k]));
  const statKeys=Object.keys({...beforeSave.stats,...afterSave.stats}).filter(k=>JSON.stringify(beforeSave.stats[k])!==JSON.stringify(afterSave.stats[k]));
  ch(changed.every(k=>k==='stats')&&statKeys.every(k=>k==='burned')&&afterSave.stats.burned-beforeSave.stats.burned===2,'unexpected isolated guest state change '+changed.join(',')+' / '+statKeys.join(','));
  return {tiers,damage,passive,codec,visual,scenes,saveUnchangedExceptNativeBurnedCounter:true,syntheticBurnedDelta:2,profiles:6};
 },name==='desktop');
 for(const [mode,frames]of Object.entries(r.scenes)){
   const dir=resolve(out,name+'-'+mode);await mkdir(dir,{recursive:true});
   for(let i=0;i<frames.length;i++)await writeFile(resolve(dir,String(i).padStart(3,'0')+'.png'),pngBytes(frames[i]));
 }
 delete r.scenes;assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);await c.close();
 return {name,viewport,...r};
}
try{
 const rows=[];
 for(const [name,viewport,touch]of [['desktop',{width:1366,height:950},false],['mobile-landscape',{width:880,height:400},true]]){
  rows.push(await fixture(name,viewport,touch));console.log('PASS native Flame Sweep',name,JSON.stringify(rows.at(-1).damage),JSON.stringify(rows.at(-1).codec));
 }
 await writeFile(resolve(out,'native-flame-sweep-receipt.json'),JSON.stringify(rows,null,2));
}finally{await browser.close();}
