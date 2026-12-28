/* Actual native game entry, synthetic guest only. No external requests or real saves. */
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--mute-audio']});
const root=process.cwd(),origin='https://halo-repair-field-fixture.invalid',out=resolve(process.env.SCREENSHOT_DIR||'../halo17-native-evidence');
const base='871758b1203b690c26bdda05da4237a45b7eed93',baselineFiles=new Set(['index.html','dev.html','js/data/halo-release.js','js/entities/fx.js','js/entities/player.js','sw.js']);
const mime={'.html':'text/html','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.ttf':'font/ttf','.woff2':'font/woff2'};
await mkdir(out,{recursive:true});
function pngBytes(s){return Buffer.from(s.split(',')[1],'base64')}
function digest(s){return createHash('sha256').update(pngBytes(s)).digest('hex')}
async function fixture(name,viewport,touch,old){
 const c=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'});
 const errors=[],missing=[];await c.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();
  if(u.pathname==='/api/config'||u.pathname==='/api/save')return r.fulfill({contentType:'application/json',body:JSON.stringify({googleLogin:false,signedIn:false,save:null,rev:0})});
  if(u.pathname.startsWith('/api/'))return r.fulfill({status:503,body:'{}'});
  const f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);
  if(/\.(mp3|ogg|wav|mid|midi|flac|m4a|aac|opus)$/i.test(f)||f==='js/data/music.js'||f==='js/core/audio.js')return r.fulfill({status:404,body:''});
  const abs=resolve(root,f);if(!abs.startsWith(root+'/'))return r.abort();
  try{return r.fulfill({contentType:mime[extname(f)]||'application/octet-stream',body:old&&baselineFiles.has(f)?execFileSync('git',['show',base+':'+f]):await readFile(abs)})}catch{missing.push(f);return r.fulfill({status:404,body:''})}
 });const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
 await p.goto(origin);await p.waitForFunction(()=>window.haloReady&&G.Game,{},{timeout:90000});
 assert.equal(await p.evaluate(()=>G.PUBLIC_VERSION),old?'0.3.27-alpha':'0.3.28-alpha');
 const act=async loc=>touch?loc.tap():loc.click();
 if(await p.locator('#tap-start').isVisible())await act(p.locator('#tap-start'));
 await act(p.locator('#btn-guest'));await act(p.locator('#first-begin'));for(let i=0;i<3;i++)await act(p.locator('.first-egg').first());await act(p.locator('#first-confirm'));await p.locator('#scr-menu').waitFor({state:'visible'});
 if(await p.locator('#cl-close').isVisible())await act(p.locator('#cl-close'));
 await act(p.locator('[data-go=play]'));await act(p.locator('#regions-play'));await p.waitForFunction(()=>G.Game.state==='playing');
 if(touch){await p.touchscreen.tap(110,300);await p.waitForFunction(()=>G.Touch.active)}
 // Freeze only the isolated fixture's frame callback; all below uses native
 // Player, Combat, FX, World and SoloRunCodec methods directly.
 await p.evaluate(()=>{const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='loop'?0:raf(f);G.Audio.sfx=()=>{};G.Audio.music=()=>{}});await p.waitForTimeout(120);
 const r=await p.evaluate(async old=>{
  const F=G.FX,pl=G.Game.player,save=JSON.stringify(G.DB.save),sum=()=>[...G.RunStats.captureSolo().healing.values()].reduce((a,n)=>a+n,0);
  pl.frozen=true;pl.invuln=99;
  // Same integer raster origin regardless of the guest world's spawn coordinate.
  pl.x=Math.round(pl.x);pl.y=Math.round(pl.y-pl.bodyH*.55)+pl.bodyH*.55;G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();pl.target=null;
  const cv=document.createElement('canvas');cv.width=cv.height=160;const ctx=cv.getContext('2d',{willReadFrequently:true});
  const verify=(a,b,k)=>{if(Math.abs(a-b)>1e-7)throw Error(k+': '+a+' vs '+b)};
  function sample(who=pl){
   ctx.clearRect(0,0,160,160);ctx.save();ctx.translate(Math.round(80-who.x),Math.round(105-who.y+who.bodyH*.55));F.drawHealing(ctx);ctx.restore();
   const im=ctx.getImageData(0,0,160,160).data;let green=[],blue=[],mass=0,top=160;
   for(let i=0;i<im.length;i+=4){const a=im[i+3];if(!a)continue;mass+=a;top=Math.min(top,Math.floor(i/4/160));if(a<45)continue;
    const [r,g,b]=[im[i],im[i+1],im[i+2]];
    if(g>150&&g>r*1.30&&g>b*1.20)green.push(i/4);
    if(b>150&&b>g*1.07&&g>r*1.12)blue.push(i/4);
   }
   return {green,blue,mass,top,png:cv.toDataURL('image/png')};
  }
  function reset(){F.clear();pl.hp=pl.maxHp*.2;pl.regenFlat=0;pl.bellHeal=0;pl.buffs.regen={n:0,t:0,amount:0};pl.target=null}
  function useRepair(){const m=G.Moves.instance('aqua-ring');m.t=0;if(!G.Combat.castManual(pl,m))throw Error('Native Repair Field cast not admitted');if(pl.buffs.regen.n!==1||pl.buffs.regen.amount!==m.amount||pl.buffs.regen.t!==m.dur)throw Error('Native Repair Field buff missing');F.clear();return m;}
  const steps=[0,.08,.12,.06,.08,.10,.10,.16,.23],timeline=[];reset();
  let h=pl.hp,s0=sum();pl.heal(.01);verify(pl.hp-h,.01*pl.S.heal,'ordinary heal');verify(sum()-s0,pl.hp-h,'ordinary stat');
  for(const dt of steps){if(dt)F.update(dt);timeline.push(sample())}
  if(timeline[0].green.length===0||timeline.some(x=>x.blue.length)||timeline.at(-1).mass!==0)throw Error('Ordinary green timeline changed');
  reset();if(pl.S.regen!==0)throw Error('Fixture armor has unexpected native passive regeneration '+pl.S.regen);
  const move=useRepair();h=pl.hp;s0=sum();pl.update(.1);verify(pl.hp-h,move.amount*.1,'repair regen');verify(sum()-s0,pl.hp-h,'repair stat');
  const repairTimeline=[];for(const dt of steps){if(dt)F.update(dt);repairTimeline.push(sample())}
  if(!old&&(!repairTimeline.some(x=>x.blue.length)||repairTimeline.some(x=>x.green.length)||repairTimeline[0].mass!==0||repairTimeline.at(-1).mass!==0))throw Error('Blue only rise/fade incorrect '+JSON.stringify(repairTimeline.map(x=>({green:x.green.length,blue:x.blue.length,mass:x.mass,top:x.top}))));
  if(old&&repairTimeline.some(x=>x.blue.length))throw Error('Baseline unexpected blue');
  const rt=repairTimeline.filter(x=>x.mass>0);if(!old&&!(rt.length>=3&&rt.at(-1).top<rt[0].top))throw Error('Blue did not rise');
  const gameplay=[];
  for(const order of ['green-first','repair-first']){
   reset();useRepair();pl.regenFlat=2;h=pl.hp;s0=sum();
   if(order==='green-first')pl.heal(.01);pl.update(.1);if(order==='repair-first')pl.heal(.01);
   const expected=.01*pl.S.heal+pl.regen*.1;verify(pl.hp-h,expected,'mixed HP '+order);verify(sum()-s0,pl.hp-h,'mixed stats '+order);
   const mixed=[];for(const dt of steps){if(dt)F.update(dt);mixed.push(sample())}
   if(!old&&!mixed.some(x=>x.green.length>=5&&x.blue.length>=5))throw Error('Concurrent colors not readable '+order);
   if(!old&&mixed[0].blue.length)throw Error('Repair stagger missing');
   if(mixed.at(-1).mass!==0)throw Error('Stagger does not release particles');
   gameplay.push({order,hp:pl.hp-h,stats:sum()-s0,buff:JSON.stringify(pl.buffs.regen),mixed});
  }
  reset();useRepair();pl.regenFlat=2;h=pl.hp;s0=sum();let peak=0,dual=0,green=0,blue=0;
  for(let i=0;i<120;i++){F.update(1/60);pl.heal(.01);pl.update(1/60);peak=Math.max(peak,F.count);const x=sample();if(x.green.length)green++;if(x.blue.length)blue++;if(x.green.length>=5&&x.blue.length>=5)dual++}
  verify(pl.hp-h,120*.01*pl.S.heal+2*(move.amount+2),'rapid repeated combined heal');verify(sum()-s0,pl.hp-h,'rapid stats');
  if(!old&&(peak>15||peak<10||dual<20||green<60||blue<60))throw Error('Repeated simultaneous streams unreadable '+JSON.stringify({peak,dual,green,blue}));
  if(old&&peak>5)throw Error('Baseline green throttle changed');
  const rapid={hp:pl.hp-h,stats:sum()-s0,peak,dual,green,blue,queuedBound:old?5:15,visualBound:old?5:10};
  F.update(.96);if(F.count!==0)throw Error('Streams never drained');
  // Exact native Drain/Repair Field Drone base and refit cast and hit path
  // must keep green, with the same native restoration and no blue cue.
  const drone=[];
  for(const evolved of [false,true]){
   reset();G.EnemyMgr.clear();G.Projectiles.clear();
   const def=G.Moves.BY_ID['draining-kiss'],m=G.Moves.instance('draining-kiss',evolved?def.maxLvl:1);
   if(evolved&&!G.Moves.evolve(m))throw Error('Native Drone refit missing');
   m.t=0;pl.aim=0;pl.target=null;
   if(!G.Combat.castManual(pl,m))throw Error('Native Drone cast missing');
   const shots=G.Projectiles.all().filter(x=>x.friendly&&x.mid==='draining-kiss'),q=shots[0];
   if(!q||q.drain!==1)throw Error('Native Drone projectile/drain missing');
   const e=new G.Enemy({...G.Enemies.pickCrowd(),hp:100000,spd:0,dmg:1,behavior:'chase'},q.x,q.y,{hp:1,spd:1,dmg:1});
   G.EnemyMgr.add(e);G.EnemyMgr.rebuildGrid();const before=pl.hp;
   G.Combat.resolve(1/60,pl,0);const hits=(pl.hp-before)/(q.drain*pl.S.heal);if(!(hits>0&&hits<=shots.length+1e-7&&Math.abs(hits-Math.round(hits))<1e-7))throw Error('Native per-hit Drone restoration '+JSON.stringify({hits,shots:shots.length}));
   const pix=sample();if(!pix.green.length||pix.blue.length)throw Error('Drone must retain ordinary green');
   drone.push({evolved,heal:pl.hp-before,drain:q.drain,hits,shots:shots.length,green:pix.green.length,blue:pix.blue.length});
  }
  G.EnemyMgr.clear();G.Projectiles.clear();
  // At full health, a positive buff tick cannot spawn either cue.
  reset();useRepair();pl.hp=pl.maxHp;pl.update(.1);if(F.count||sample().mass)throw Error('Full HP incorrectly emitted cross');
  reset();useRepair();pl.buffs.regen.t=.05;pl.update(.1);if(pl.buffs.regen.n!==0||F.count)throw Error('Expired buff emitted cue');
  reset();useRepair();pl.hp=pl.maxHp*.2;pl.regenFlat=0;
  const graph=G.SoloRunCodec.encode({player:pl});const packed=await G.SoloRunCodec.pack(graph);const restored=(await G.SoloRunCodec.decode(packed)).player;
  if(!(restored instanceof G.Player)||JSON.stringify(restored.buffs.regen)!==JSON.stringify(pl.buffs.regen)||restored.regen!==pl.regen)throw Error('Native codec buff roundtrip mismatch');
  const before=restored.hp;F.clear();restored.update(.1);verify(restored.hp-before,move.amount*.1,'resumed regen amount');
  F.update(.3);const restoredPixels=sample(restored);if(!old&&(!restoredPixels.blue.length||restoredPixels.green.length))throw Error('Restored Repair Field blue source not preserved');
  restored.disposeVisuals?.();F.clear();
  if(JSON.stringify(G.DB.save)!==save)throw Error('Fixture changed saved persistent data');
  // Actual native combat draw order with authentic player, world and FX.
  const dc=document.createElement('canvas');dc.width=640;dc.height=384;const g=dc.getContext('2d');g.imageSmoothingEnabled=false;
  const draw=(fullFx=false)=>{Object.assign(G.Camera,{w:640,h:384,scale:1,dpr:1,_sx:0,_sy:0,x:pl.x,y:pl.y-15});g.clearRect(0,0,640,384);g.save();G.Camera.apply(g);G.World.drawGround(g,G.Camera);G.World.drawLiquid(g,G.Camera,0);if(fullFx){F.drawUnder(g);F.draw(g,false)}pl.draw(g);F.drawHealing(g);g.restore();return dc.toDataURL('image/png')};
  const nativeFrames={};
  if(!old){
   // Re-seed an actual isolated biome for complete viewport capture, away
   // from the first-run map border. Native actor and FX remain untouched.
   // Same deterministic presentation clock as the existing native Atlas fixture.
   const captureClock=performance.now();Object.defineProperty(performance,'now',{value:()=>captureClock,configurable:true});
   G.World.reset(4187,'kanto');G.World.setBiome(G.Tiles.REGION_BIOMES.kanto,true);
   let pick=null;for(let y=224;y<=288&&!pick;y+=16)for(let x=416;x<=672&&!pick;x+=16)if(G.World.isFree(x,y,24))pick=[x,y];
   if(!pick)throw Error('No native clear capture point');pl.x=pick[0];pl.y=pick[1];
   Object.assign(G.Camera,{w:640,h:384,scale:1,dpr:1,_sx:0,_sy:0,x:pl.x,y:pl.y-15});G.World.update(1/24,G.Camera);
   let ready=false;
   for(let i=0;i<24&&!ready;i++){
    draw();await new Promise(resolve=>setTimeout(resolve,150));
    const im=g.getImageData(0,0,640,100).data, colors=new Set();
    for(let j=0;j<im.length;j+=4)colors.add([im[j],im[j+1],im[j+2]].join(','));
    ready=colors.size>3&&G.World.regionLook.images>=2;
   }
   if(!ready)throw Error('Native terrain chunks not ready for capture '+JSON.stringify(G.World.regionLook));
  }
  if(!old)for(const mode of ['ordinary','repair','simultaneous']){
   reset();if(mode!=='ordinary')useRepair();if(mode==='ordinary'||mode==='simultaneous')pl.regenFlat=2;
   const frames=[];for(let i=0;i<48;i++){F.update(1/24);pl.update(1/24);frames.push(draw())}
   nativeFrames[mode]=frames;
  }
  let atlasReceipt=null;
  if(!old&&innerWidth>1000){
   reset();pl.moves=[G.Moves.instance('aqua-ring')];pl.slots=[[pl.moves[0]]];pl.moves[0].t=0;
   const frames=[],m=pl.moves[0];let bestFrame=0,bestBlue=0,peakBuff=0,next=0;
   for(let i=0;i<498;i++){
    const dt=1/60,t=(i+1)*dt;F.update(dt);pl.update(dt);G.Combat.tick(dt,pl,t);G.Combat.updateFields(dt);peakBuff=Math.max(peakBuff,pl.buffs.regen.n);
    if(t+1e-9>=next){frames.push(draw(true));const pix=sample();if(pix.blue.length>bestBlue){bestBlue=pix.blue.length;bestFrame=frames.length-1}next+=1/24}
   }
   if(!(m.castN>=1&&peakBuff>0&&bestBlue>0&&frames.length>=190))throw Error('Native Atlas Repair Field sequence missing');
   nativeFrames['atlas-repair']=frames;atlasReceipt={key:'aqua-ring',wpn:'WPN022',casts:m.castN,peakBuff,bestFrame,bestBlue,frames:frames.length,fps:24,actualNativeCombat:true};
  }
  return {timeline,repairTimeline,gameplay,rapid,drone,restore:{buff:JSON.stringify(pl.buffs.regen),delta:restored.hp-before},saveUnchanged:true,nativeFrames,atlasReceipt};
 },old);
 for(const name of ['timeline','repairTimeline'])for(const x of r[name]){x.sha256=digest(x.png);delete x.png}
 for(const k of r.gameplay)for(const x of k.mixed){x.sha256=digest(x.png);delete x.png}
 if(!old){
  for(const [mode,frames] of Object.entries(r.nativeFrames)){
   const dir=resolve(out,name+'-'+mode);await mkdir(dir,{recursive:true});
   for(let i=0;i<frames.length;i++)await writeFile(resolve(dir,String(i).padStart(3,'0')+'.png'),pngBytes(frames[i]));
  }
 }
 delete r.nativeFrames;
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);await c.close();return {name,viewport,touch,old,...r};
}
try{
 const baseResult=await fixture('baseline',{width:1366,height:950},false,true),rows=[];
 for(const [name,viewport,touch] of [['desktop',{width:1366,height:950},false],['mobile',{width:880,height:400},true]]){
  const r=await fixture(name,viewport,touch,false);
  assert.deepEqual(r.timeline.map(x=>x.sha256),baseResult.timeline.map(x=>x.sha256),'Ordinary green raster parity');
  for(let i=0;i<r.gameplay.length;i++){const a=r.gameplay[i],b=baseResult.gameplay[i];for(const k of ['hp','stats','buff'])assert.equal(a[k],b[k],name+' '+k)}
  assert.equal(r.rapid.hp,baseResult.rapid.hp);assert.equal(r.rapid.stats,baseResult.rapid.stats);
  assert.equal(r.restore.delta,baseResult.restore.delta);assert.deepEqual(r.drone,baseResult.drone,'Drone/refit native negative control');
  // Bright single-channel masks must not directly overlap at the exact same
  // concurrent start (outline glow may touch; it must preserve both cores).
  let overlaps=0;for(let i=0;i<r.timeline.length;i++){const g=new Set(r.timeline[i].green);for(const b of r.repairTimeline[i].blue)if(g.has(b))overlaps++}assert.equal(overlaps,0,'Bright cross overlap');
  rows.push({...r,exactGreenParity:true,overlapPixels:overlaps});console.log('PASS',name,'exact green raster, native blue repair, simultaneous and 120-repeat HP/stat/codec parity',r.rapid);
 }
 await writeFile(resolve(out,'repair-field-native-receipt.json'),JSON.stringify({base,baseline:baseResult,rows},null,2));
}finally{await browser.close()}
