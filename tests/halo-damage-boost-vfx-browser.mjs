/* Actual native game entry, synthetic guest only. No external requests or real saves. */
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--mute-audio']});
const root=process.cwd(),origin='https://halo-damage-boost-fixture.invalid',out=resolve(process.env.SCREENSHOT_DIR||'../halo21-native-evidence');
const base='1b5d239f9ee2ea9b26739510ecd71244a782e560',baselineFiles=new Set(['index.html','dev.html','js/data/halo-release.js','js/entities/fx.js','js/systems/combat.js','sw.js']);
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
 assert.equal(await p.evaluate(()=>G.PUBLIC_VERSION),old?'0.3.29-alpha':'0.3.30-alpha');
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
  const F=G.FX,pl=G.Game.player,save=JSON.stringify(G.DB.save);
  const verify=(a,b,k)=>{if(Math.abs(a-b)>1e-8)throw Error(k+': '+a+' vs '+b)};
  pl.frozen=true;pl.invuln=99;/* Normalize reference armor geometry for exact raster parity across random guest starters. */pl.bodyH=47;pl.r=15;pl.x=Math.round(pl.x);pl.y=Math.round(pl.y);G.EnemyMgr.clear();G.Projectiles.clear();G.Combat.clearFields();pl.target=null;
  const cv=document.createElement('canvas');cv.width=cv.height=160;const ctx=cv.getContext('2d',{willReadFrequently:true});
  function reset(){F.clear();pl.hp=pl.maxHp*.2;pl.regenFlat=0;pl.bellHeal=0;for(const b of Object.values(pl.buffs))Object.assign(b,{n:0,t:0,amount:0});pl.target=null}
  function cast(id,level=1){const m=G.Moves.instance(id,level);m.t=0;if(!G.Combat.castManual(pl,m))throw Error('Missing actual cast '+id);return m;}
  function sample(full=false){ctx.clearRect(0,0,160,160);ctx.save();ctx.translate(80-pl.x,105-pl.y);if(full)F.draw(ctx);else F.drawHealing(ctx);ctx.restore();const im=ctx.getImageData(0,0,160,160).data;let green=0,repair=0,boost=0,mass=0,boostY=0;for(let i=0;i<im.length;i+=4){const a=im[i+3];mass+=a;if(a<45)continue;const [r,g,b]=[im[i],im[i+1],im[i+2]];if(g>150&&g>r*1.3&&g>b*1.2)green++;else if(b>150&&g>=140&&b>g*1.07&&g>r*1.12)repair++;else if(b>135&&b>g*1.5&&g>r*1.15){boost++;boostY+=Math.floor(i/4/160)}}
   return {green,repair,boost,mass,boostY:boost?boostY/boost:null,png:cv.toDataURL('image/png')}}
  reset();const rng=G.U.fxRand;let calls=0;G.U.fxRand=(a,b)=>{calls++;return (a+b)/2};
  const cases=[];for(const level of [1,G.Moves.BY_ID['swords-dance'].maxLvl]){
   reset();const baseAtk=pl.atk,casts=[];for(let i=0;i<8;i++){const prev=calls,m=cast('swords-dance',level);const actual=G.Stats.moveFor(pl,m);casts.push({buff:{...pl.buffs.atk},cooldown:m.t,ratio:Number((pl.atk/baseAtk).toFixed(10)),rng:calls-prev});if(pl.buffs.atk.n!==Math.min(i+1,actual.stacks)||pl.buffs.atk.amount!==actual.amount||pl.buffs.atk.t!==actual.dur)throw Error('Stack mechanics changed');F.update(.85);}
   cases.push({level,casts});
  }G.U.fxRand=rng;
  reset();cast('swords-dance');await new Promise(r=>setTimeout(r,100));const frames=[];for(let i=0;i<62;i++){frames.push(sample());F.update(1/60)}
  if(!old){if(!frames[0].boost||frames[0].boostY<95||frames[0].boostY>110)throw Error('First arrow not at feet '+JSON.stringify(frames[0]));if(!frames.some(x=>x.boostY!==null&&x.boostY<90)||frames.at(-1).mass!==0)throw Error('Arrow rise/fade missing')}
  if(old&&frames.some(x=>x.mass))throw Error('Old boost used restorative overlay unexpectedly');
  const green=[];reset();pl.heal(.01);for(let i=0;i<62;i++){green.push(sample());F.update(1/60)}
  const repair=[];reset();cast('aqua-ring');F.clear();pl.update(.1);for(let i=0;i<62;i++){repair.push(sample());F.update(1/60)}
  const negative=[];for(const id of ['agility','harden','dragon-dance']){reset();G.U.fxRand=(a,b)=>(a+b)/2;cast(id);G.U.fxRand=rng;negative.push({id,full:sample(true),overlay:sample()})}
  const concurrency=[];for(const order of ['heal-first','boost-first']){reset();cast('aqua-ring');F.clear();if(order==='boost-first')cast('swords-dance');pl.heal(.01);pl.update(.1);if(order==='heal-first')cast('swords-dance');const states=[];for(let i=0;i<72;i++){states.push(sample());F.update(1/60)}if(!old&&(!states.some(s=>s.green>0&&s.boost>0)||!states.some(s=>s.repair>0&&s.boost>0)||states.at(-1).mass))throw Error('Concurrent cues lost '+order);concurrency.push({order,states,buff:{...pl.buffs.atk}})}
  reset();F.owned(true);cast('swords-dance');F.owned(false);G.Settings.set('hideAttacks',true);const hidden=sample();G.Settings.set('hideAttacks',false);const shown=sample();if(!old&&(hidden.boost||!shown.boost))throw Error('Attack opacity/hide changed');
  reset();cast('swords-dance');const graph=G.SoloRunCodec.encode({player:pl}),packed=await G.SoloRunCodec.pack(graph),restored=(await G.SoloRunCodec.decode(packed)).player;
  if(JSON.stringify(restored.buffs.atk)!==JSON.stringify(pl.buffs.atk))throw Error('Buff save codec changed');restored.disposeVisuals?.();
  reset();let maxPending=0;for(let i=0;i<120;i++){cast('swords-dance');F.update(1/60);maxPending=Math.max(maxPending,F.count)}F.update(1.2);if(F.count)throw Error('Repeated stream failed to drain');if(!old&&maxPending>10)throw Error('Repeated arrows unbounded');
  if(JSON.stringify(G.DB.save)!==save)throw Error('Persistent guest save changed');
  const nativeFrames={};let atlas=null;
  if(!old){
   G.World.reset(4187,'kanto');G.World.setBiome(G.Tiles.REGION_BIOMES.kanto,true);let point=null;
   for(let y=224;y<=384&&!point;y+=16)for(let x=416;x<=720&&!point;x+=16)if(G.World.isFree(x,y,30))point=[x,y];
   if(!point)throw Error('No clear point');pl.x=point[0];pl.y=point[1];
   const dc=document.createElement('canvas');dc.width=640;dc.height=384;const g=dc.getContext('2d');g.imageSmoothingEnabled=false;
   Object.assign(G.Camera,{w:640,h:384,scale:1,dpr:1,_sx:0,_sy:0,x:pl.x,y:pl.y-15});G.World.update(1/24,G.Camera);
   function draw(){g.clearRect(0,0,640,384);g.save();G.Camera.apply(g);G.World.drawGround(g,G.Camera);G.World.drawLiquid(g,G.Camera,0);G.FX.drawUnder(g);G.FX.draw(g,false);pl.draw(g);G.FX.drawHealing(g);g.restore();return dc.toDataURL('image/png')}
   let ready=false;for(let i=0;i<80&&!ready;i++){draw();await new Promise(r=>setTimeout(r,120));const colors=new Set(),pixels=g.getImageData(0,0,640,100).data;for(let j=0;j<pixels.length;j+=4)colors.add([pixels[j],pixels[j+1],pixels[j+2]].join(','));ready=colors.size>3&&G.World.regionLook.images>=2}if(!ready)throw Error('Native terrain not ready');
   for(const mode of ['boost','concurrent']){reset();if(mode==='concurrent'){cast('aqua-ring');F.clear();pl.regenFlat=2;}pl.moves=[G.Moves.instance('swords-dance')];pl.slots=[[pl.moves[0]]];const mm=pl.moves[0];let t=0;nativeFrames[mode]=[];for(let i=0;i<216;i++){F.update(1/24);pl.update(1/24);G.Combat.tick(1/24,pl,t+=1/24);nativeFrames[mode].push(draw())}if(!(mm.castN>1))throw Error('Native automatic casts missing');if(mode==='boost')atlas={key:'swords-dance',casts:mm.castN,frames:216,fps:24,actualNativeCombat:true};}
  }
  return {cases,frames,green,repair,negative,concurrency,maxPending,hidden,shown,saveUnchanged:true,nativeFrames,atlas};
 },old);
 const sanitize=v=>{if(v&&typeof v==='object'){if(v.png){v.sha256=digest(v.png);delete v.png;}for(const x of Object.values(v))sanitize(x)}};sanitize(r.frames);sanitize(r.green);sanitize(r.repair);sanitize(r.negative);sanitize(r.concurrency);sanitize(r.hidden);sanitize(r.shown);
 if(!old)for(const [mode,frames] of Object.entries(r.nativeFrames)){const dir=resolve(out,name+'-'+mode);await mkdir(dir,{recursive:true});for(let i=0;i<frames.length;i++)await writeFile(resolve(dir,String(i).padStart(3,'0')+'.png'),pngBytes(frames[i]));}delete r.nativeFrames;
 assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);await c.close();return {name,viewport,touch,old,...r};
}
try{
 const b=await fixture('baseline',{width:1366,height:950},false,true),rows=[];
 for(const [name,viewport,touch] of [['desktop',{width:1366,height:950},false],['mobile',{width:880,height:400},true]]){
  const r=await fixture(name,viewport,touch,false);
  assert.deepEqual(r.cases,b.cases,'Exact base/upgraded buff stats/cooldown/RNG');
  assert.deepEqual(r.green.map(x=>x.sha256),b.green.map(x=>x.sha256),'Green unchanged');
  assert.deepEqual(r.repair.map(x=>x.sha256),b.repair.map(x=>x.sha256),'Repair unchanged');
  assert.deepEqual(r.negative,b.negative,'Unrelated buff VFX unchanged');
  rows.push({...r,exactParity:true});console.log('PASS',name,'native boost feet/fade, green+repair and unrelated buff raster parity, mechanics/RNG/codec, repeated emission');
 }
 await writeFile(resolve(out,'damage-boost-native-receipt.json'),JSON.stringify({base,baseline:b,rows},null,2));
}finally{await browser.close()}
