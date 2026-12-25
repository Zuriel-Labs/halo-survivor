import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=process.cwd(),out=resolve(process.env.SCREENSHOT_DIR||'../ravager-carpet-evidence'),origin='https://halo-ravager-carpet-fixture.invalid';
await mkdir(out,{recursive:true});
const baseline=execFileSync('git',['show',(process.env.BASELINE_REF||'0d81ef3c709be739c19d7c2f7b8ebafb3816afc4')+':js/systems/combat.js'],{encoding:'utf8'});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2','.ttf':'font/ttf'};
const rows=[];
try{
for(const [viewport,touch] of [[{width:1280,height:800},false],[{width:844,height:390},true]]){
 const c=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:1,serviceWorkers:'block'});
 await c.addInitScript(()=>localStorage.setItem('pt.uiV2','1'));
 const issues=[];await c.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.origin!==origin){issues.push(u.origin);return r.abort();}
  if(u.pathname==='/api/config'||u.pathname==='/api/save')return r.fulfill({status:200,contentType:'application/json',body:'{"googleLogin":false,"signedIn":false,"save":null,"rev":0}'});
  if(u.pathname.startsWith('/api/'))return r.fulfill({status:503,body:'{}'});
  const f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname).slice(1);
  if(/\.(mp3|ogg|wav|mid|midi)$/i.test(f)||f==='js/data/music.js')return r.fulfill({status:404,body:''});
  try{return r.fulfill({status:200,contentType:mime[extname(f)]||'application/octet-stream',body:await readFile(resolve(root,f))});}
  catch{issues.push(f);return r.fulfill({status:404,body:''});}
 });
 const p=await c.newPage();p.on('pageerror',e=>issues.push(e.message));
 await p.goto(origin);await p.waitForFunction(()=>window.haloReady&&G.Game,{},{timeout:60000});
 if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
 await p.click('#btn-guest');await p.click('#first-begin');
 for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();
 await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});
 if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 await p.evaluate(()=>G.Flow.play());await p.locator('#scr-regions').waitFor({state:'visible'});await p.click('#regions-play');
 await p.waitForFunction(()=>G.Game.state==='playing');
 if(touch){await p.touchscreen.tap(70,viewport.height-96);await p.waitForFunction(()=>G.Touch.active);}
 await p.waitForTimeout(180);
 const report=await p.evaluate(({baseline,touch})=>{
  const fail=(ok,msg)=>{if(!ok)throw Error(msg)};
  const pl=G.Game.player, candidate=G.Combat;G.Game.debugSpeed(0);
  pl.moves.length=0;pl.slots.length=0;pl.addMove('flame-wheel');pl.moves[0].t=999;pl.active=0;
  const reset=()=>{G.Combat.clearFields();G.Hazards.clear();G.EnemyMgr.clear();G.Projectiles.clear();G.FX.clear();pl.lastPatch=null;pl.dmgDealt=0;pl.hp=pl.maxHp;pl.invuln=0;pl.frozen=true;};
  reset();
  (0,eval)(baseline);const old=G.Combat;G.Combat=candidate;
  const def={...G.Enemies.pickCrowd(),hp:10000,spd:0,dmg:1,behavior:'chase'};
  const pos=[[-94,0],[-58,5],[-22,8],[14,4],[50,0],[86,4],[-50,-40],[50,-45],[-45,54],[47,53],[120,25],[-120,-25]];
  let cx=pl.x,cy=pl.y,found=false;
  const ox=cx,oy=cy;
  outer:for(let r=0;r<=350;r+=30)for(let i=0;i<12;i++){
   const x=ox+Math.cos(i*Math.PI/6)*r,y=oy+Math.sin(i*Math.PI/6)*r;
   if(pos.every(([dx,dy])=>G.World.isFree(x+dx,y+dy,12,true))&&G.World.clearShot(x-60,y+5,x-22,y+8)){cx=x;cy=y;found=true;break outer}
  }
  fail(found,'no open fixture center');G.Camera.x=cx;G.Camera.y=cy;
  const setPos=(x,y)=>{pl.x=cx+x;pl.y=cy+y;pl.lastPatch=null;pl.aim=0;};
  const cast=(x,y,id='flame-wheel')=>{setPos(x,y);const m=G.Moves.instance(id);m.t=0;fail(G.Combat.castManual(pl,m),'native cast failed '+id);return G.Combat.captureSolo().fields.at(-1);};
  const trace=(combat)=>{
   G.Combat=combat;reset();G.Camera.x=cx;G.Camera.y=cy;
   const enemy=new G.Enemy(def,cx-25,cy+5,{hp:1,spd:1,dmg:1}),outside=new G.Enemy(def,cx+120,cy+25,{hp:1,spd:1,dmg:1});
   G.EnemyMgr.add(enemy);G.EnemyMgr.add(outside);G.EnemyMgr.rebuildGrid();
   let rnd=0,fxRnd=0,fxRand=0,aura=0,t=0;const origRnd=Math.random,origFx=G.U.fxRandom,origFxRand=G.U.fxRand,origSp=G.FX.sp;
   Math.random=()=>{rnd++;return .57};G.U.fxRandom=()=>{fxRnd++;return .07};G.U.fxRand=(a,b)=>{fxRand++;return a+.07*(b-a)};
   const shape=G.VFX.forMove(G.Moves.instance('flame-wheel')).aura;
   G.FX.sp=(shapeNow,...args)=>{if(shapeNow===shape)aura++;return origSp(shapeNow,...args)};
   try{
    const frames=[];cast(-58,5);cast(-22,8);
    frames.push({t:0,fields:combat.captureSolo().fields.map(f=>({dx:f.x-cx,dy:f.y-cy,r:f.r,life:f.life,dmg:f.dmg,age:f.t,ghost:f.ghost})),hp:enemy.hp,outside:outside.hp,burn:enemy.burn});
    for(let i=1;i<=54;i++){
     t=i*.05;combat.updateFields(.05);
     frames.push({t:+t.toFixed(2),fields:combat.captureSolo().fields.map(f=>({dx:f.x-cx,dy:f.y-cy,r:f.r,life:f.life,dmg:f.dmg,age:+f.t.toFixed(4),ghost:f.ghost})),hp:enemy.hp,outside:outside.hp,burn:enemy.burn});
    }
    return {frames,rnd,fxRnd,fxRand,aura};
   }finally{Math.random=origRnd;G.U.fxRandom=origFx;G.U.fxRand=origFxRand;G.FX.sp=origSp;}
  };
  const before=trace(old),after=trace(candidate);G.Combat=candidate;
  fail(JSON.stringify(before.frames)===JSON.stringify(after.frames),'Ravager native field/damage/timing trace changed');
  fail(before.rnd===after.rnd&&before.fxRnd===after.fxRnd&&before.fxRand===after.fxRand,'native RNG draw counts changed');
  fail(before.aura>0&&after.aura===0,'old Ravager aura not isolated');
  fail(after.frames.at(-1).fields.length===0,'field not expired');
  fail(after.frames.at(-1).hp<after.frames[0].hp,'native damage not observed');
  fail(after.frames.every(f=>f.outside===after.frames[0].outside),'outside target damaged');

  // Infusion/poison negative control. Rendering it through the unmodified
  // branch should be byte-identical; the old aura must still spawn.
  const poisonSample=(combat)=>{
    G.Combat=combat;reset();G.Camera.x=cx;G.Camera.y=cy;
    const f=cast(0,0,'toxic');f.t=.9;
    const cv=document.createElement('canvas');cv.width=cv.height=160;const ctx=cv.getContext('2d');ctx.translate(80-cx,80-cy);
    combat.drawGroundFields(ctx);
    const d=ctx.getImageData(0,0,160,160).data;let h=2166136261;
    for(const v of d)h=Math.imul(h^v,16777619);
    let count=0;const oldR=G.U.fxRandom,oldSp=G.FX.sp;
    G.U.fxRandom=()=>0;G.FX.sp=(...a)=>{count++;return oldSp(...a)};
    try{combat.updateFields(.05)}finally{G.U.fxRandom=oldR;G.FX.sp=oldSp}
    return {hash:h>>>0,count,shape:f.vis.aura};
  };
  const poisonBefore=poisonSample(old),poisonAfter=poisonSample(candidate);G.Combat=candidate;
  fail(JSON.stringify(poisonBefore)===JSON.stringify(poisonAfter)&&poisonAfter.count>0,'Infusion Trail negative control changed');

  // Native fade and ally ghost replay opacity; isolated drawing measurements.
  reset();G.Settings.set('ownAttackOpacity',100);G.Settings.set('allyAttackOpacity',100);
  const f=cast(0,0);const measure=()=>{
    const cv=document.createElement('canvas');cv.width=cv.height=160;
    const ctx=cv.getContext('2d');ctx.translate(80-cx,80-cy);candidate.drawScorchedFields(ctx);
    const d=ctx.getImageData(0,0,160,160).data;let mass=0;for(let i=3;i<d.length;i+=4)mass+=d[i];return mass;
  };
  f.t=.01;const born=measure();f.t=.8;const full=measure();f.t=2.55;const dying=measure();f.t=2.6;const expired=measure();
  fail(born<full&&dying<full&&expired===0,'native fade not visualized');
  reset();const ally=Object.create(pl);Object.assign(ally,{x:cx,y:cy,lastPatch:null,cast:()=>{}});
  candidate.ghostCast(ally,'flame-wheel',1,0,false);
  const ghost=candidate.captureSolo().fields.at(-1);
  fail(ghost.ghost&&ghost.owner===ally,'native ghost cast missing');ghost.t=.9;
  const allyFull=measure();G.Settings.set('allyAttackOpacity',30);const allyLow=measure();
  fail(allyFull>allyLow&&allyLow>0,'ally attack opacity unchanged or invisible');
  const ghostEnemy=new G.Enemy(def,cx,cy,{hp:1,spd:1,dmg:1});G.EnemyMgr.add(ghostEnemy);G.EnemyMgr.rebuildGrid();const priorHp=ghostEnemy.hp;
  candidate.updateFields(.1);fail(ghostEnemy.hp===priorHp,'ghost replay inflicted damage');

  // Original warning damage timing is still through native hazard update.
  reset();setPos(0,0);pl.hp=pl.maxHp;const initialHP=pl.hp;
  const hz=G.Hazards.add({kind:'zone',x:cx,y:cy,r:54,delay:1.1,dmg:10,type:'fire',color:'#ff634a'});
  let hitAt=null;for(let i=1;i<=25;i++){G.Hazards.update(.05);if(hz.hit&&hitAt===null)hitAt=+(i*.05).toFixed(2);if(i<=21)fail(pl.hp===initialHP,'hazard damaged before windup');}
  fail(hitAt===1.1||hitAt===1.15,'hazard timing changed');fail(pl.hp<initialHP,'native hazard hit missing');

  // Crowded real native landscape overlap, fresh and aged own and ally trails,
  // plus live incoming hostile warning that crosses the actual F4 footprint.
  reset();G.Settings.set('ownAttackOpacity',100);G.Settings.set('allyAttackOpacity',100);G.Settings.set('hideAttacks',false);
  const own=[[-94,0,2.25],[-58,5,1.55],[-22,8,.65],[14,4,.22],[50,0,.92]];
  for(const [x,y,age]of own)cast(x,y).t=age;
  const allyTrail=Object.create(pl);Object.assign(allyTrail,{x:cx,y:cy,lastPatch:null,cast:()=>{}});
  for(const [x,y,age]of [[-60,-10,1.6],[-24,-6,.88],[12,-7,.25],[48,-8,.5]]){
    allyTrail.x=cx+x;allyTrail.y=cy+y;allyTrail.lastPatch=null;candidate.ghostCast(allyTrail,'flame-wheel',1,0,false);
    candidate.captureSolo().fields.at(-1).t=age;
  }
  setPos(72,1);pl.invuln=0;pl.flash=0;G.Camera.x=cx;G.Camera.y=cy;
  for(const [dx,dy]of [[-50,-40],[50,-45],[-45,54],[47,53],[120,25],[-120,-25],[104,4]]){
    const e=new G.Enemy(def,cx+dx,cy+dy,{hp:1,spd:1,dmg:1});G.EnemyMgr.add(e);e.invuln=15;e.flash=0;e.shotCd=999;
  }
  G.EnemyMgr.rebuildGrid();
  document.getElementById('ach-pop')?.classList.add('hidden');G.Spawner.say('',0,true);
  const warning=G.Hazards.add({kind:'zone',x:cx-20,y:cy+17,r:57,delay:1.1,dmg:10,type:'fire',color:'#ff634a'});warning.t=.24;
  window.__fireWarning=warning;
  window.__fireScene={cx,cy};
  const draws=[];
  const od=candidate.drawScorchedFields,oh=G.Hazards.draw,og=candidate.drawGroundFields;
  candidate.drawScorchedFields=(...a)=>{draws.push('carpet');return od(...a)};
  G.Hazards.draw=(...a)=>{draws.push('hostile');return oh(...a)};
  candidate.drawGroundFields=(...a)=>{draws.push('other');return og(...a)};
  window.__fireDraws=draws;
  return {touch:G.Touch.active,w:innerWidth,h:innerHeight,scale:G.Camera.scale,before:{rng:before.rnd,fx:before.fxRnd,jitter:before.fxRand,aura:before.aura},after:{rng:after.rnd,fx:after.fxRnd,jitter:after.fxRand,aura:after.aura},damage:after.frames.filter((x,i,a)=>i&&x.hp!==a[i-1].hp).map(x=>[x.t,x.hp]),initialField:after.frames[0].fields,expired:after.frames.at(-1).fields.length,poisonBefore,poisonAfter,fade:[born,full,dying,expired],allyFull,allyLow,ghostNoDamage:true,hitAt,warningPosition:[warning.x-cx,warning.y-cy,warning.r],ownerCount:own.length,ghostCount:4,crowd:G.EnemyMgr.count};
 },{baseline,touch});
 if(touch)assert.equal(report.touch,true);
 const key=touch?'mobile':'desktop';
 const frames=[];
 for(const [name,own,ally,hide,age] of [['full-early',100,100,false,.24],['full-late',100,100,false,.88],['low-ally-early',100,30,false,.24],['low-ally-late',100,30,false,.88],['hide-early',100,30,true,.24],['hide-late',100,30,true,.88]]){
  await p.evaluate(({own,ally,hide,age})=>{G.Settings.set('ownAttackOpacity',own);G.Settings.set('allyAttackOpacity',ally);G.Settings.set('hideAttacks',hide);window.__fireWarning.t=age;window.__fireDraws.length=0},{own,ally,hide,age});
  await p.waitForTimeout(190);
  const calls=await p.evaluate(()=>window.__fireDraws.slice(0,9));
  if(hide)assert.ok(calls.length&&calls.every(x=>x==='hostile'),'Hide Attacks draw order '+calls);
  else assert.deepEqual(calls.slice(0,3),['carpet','hostile','other'],'warning should draw on carpet, others unchanged');
  const fname=key+'-'+name+'.png';await p.screenshot({path:resolve(out,fname)});frames.push({fname,calls,age,hide,own,ally});
 }
 assert.deepEqual(issues,[]);rows.push({viewport,touch,report,frames,issues});console.log('PASS',key,JSON.stringify(report));await c.close();
}
await writeFile(resolve(out,'ravager-audit.json'),JSON.stringify(rows,null,2));console.log('PASS native damage/timing/field/RNG parity, Infusion negative control, ghost opacity, fade, hostile warning order and hide-attacks desktop/mobile.');
}finally{await browser.close()}
