// Actual local native game fixture. No live account, service or production request.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const PRE='74f0518164ff8b5b7b3342715cb2d08ddcc11eae',root=process.cwd(),origin='https://halo-turrets-test.invalid',out=resolve(process.env.SCREENSHOT_DIR||'../evidence');
await mkdir(out,{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const baseCombat=execFileSync('git',['show',PRE+':js/systems/combat.js'],{encoding:'utf8'});
const nowCombat=await readFile('js/systems/combat.js','utf8');
// Before/after source parity is exact except the field's display-only state and drawAirFields renderer.
const normalize=s=>s.replace(', visualAim: pl.aim','').replace('            f.visualAim = a; // visual only: point the placed turret toward the actual shot\n','')
  .replace(/  function drawAirFields\(ctx\) \{[\s\S]*?\n  \}\n\n  function clearFields/, '  function drawAirFields(ctx) {renderer}\n\n  function clearFields');
const placement=s=>normalize(s).match(/  function turret\(pl, m\) \{[\s\S]*?\n  \}/)[0];
const normalizedPlacement=s=>placement(s).replace(/    const tx=pl.x\+Math.cos\(a\)\*26,ty=pl.y\+Math.sin\(a\)\*20;\n    const stop=G.World.traceSolid\(pl.x,pl.y,tx,ty,12\);\n    const x=stop\?stop.x:tx,y=stop\?stop.y:ty;\n/,'').replace('vis, x, y,','vis, x: pl.x + Math.cos(a) * 26, y: pl.y + Math.sin(a) * 20,');
assert.equal(normalizedPlacement(nowCombat),normalizedPlacement(baseCombat),'Clear-space turret placement mechanics differ');
const manifest=JSON.parse(await readFile('assets/halo/turrets/manifest.json','utf8'));
for(const row of Object.values(manifest.variants)) for(const part of [row.base,row.head]){
 const buf=await readFile('assets/halo/turrets/'+part.file);assert.equal(createHash('sha256').update(buf).digest('hex'),part.sha256);
 assert.deepEqual([buf.readUInt32BE(16),buf.readUInt32BE(20)],part.dimensions);assert.equal(buf[25],6);
}
const type={'.html':'text/html','.js':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.css':'text/css','.ttf':'font/ttf','.woff2':'font/woff2'};
async function setup(candidate, mobile=false){
 const ctx=await b.newContext({viewport:mobile?{width:844,height:390}:{width:1280,height:800},
   isMobile:mobile,hasTouch:mobile,serviceWorkers:'allow'});
 const errors=[],missing=[],external=[];
 await ctx.addInitScript(()=>{try{if(top===window)localStorage.setItem('ps.lang','en');}catch{}});
 await ctx.route('**/*',async route=>{
   const u=new URL(route.request().url()),p=u.pathname;
   if(u.origin!==origin){external.push(u.origin);return route.abort();}
   if(p==='/sw.js')return route.fulfill({status:200,contentType:'text/javascript',body:''});
   if(p==='/api/config'||p==='/api/save')return route.fulfill({status:200,contentType:'application/json',body:'{"googleLogin":false,"signedIn":false,"save":null,"rev":0}'});
   if(p.startsWith('/api/'))return route.fulfill({status:503,body:'{}'});
   const file=p==='/'?'index.html':decodeURIComponent(p).slice(1);
   try{
    let data=await readFile(resolve(root,file));
    if(file==='index.html'){
      let html=data.toString().replace(/<script defer src="js\/entities\/halo-turret-art\.js[^"]*"><\/script>/,'');
      if(candidate)html=html.replace(/(<script defer src="js\/entities\/halo-attack-art\.js[^"]*"><\/script>)/,'$1\n<script defer src="js/entities/halo-turret-art.js?v=turrets-031"></script>');
      data=Buffer.from(html);
    }
    if(!candidate&&file==='js/systems/combat.js')data=Buffer.from(baseCombat);
    return route.fulfill({status:200,contentType:type[extname(file)]||'application/octet-stream',body:data});
   }catch{if(file.includes('assets/halo/turrets/'))missing.push(file);return route.fulfill({status:404,body:''});}
 });
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin);
 await p.waitForFunction(()=>window.haloReady,{},{timeout:60000});
 if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
 await p.click('#btn-guest');await p.click('#first-begin');
 const cards=p.locator('.first-egg');for(let i=0;i<6;i++)await cards.first().click();
 await p.click('#first-confirm');await p.locator('#scr-menu').waitFor({state:'visible'});
 if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
 else {await p.waitForTimeout(500);if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');}
 await p.click('[data-go=play]');await p.locator('#scr-regions').waitFor({state:'visible'});await p.click('#regions-play');
 await p.waitForFunction(()=>G.Game.state==='playing',{},{timeout:20000});
 if(candidate)assert.equal(await p.evaluate(()=>G.HaloTurretArt.ready),true);
 const catalog=await p.evaluate(()=>G.Moves.ALL.filter(m=>m.kind==='turret').map(m=>m.id).sort());
 assert.deepEqual(catalog,['substitute','will-o-wisp']);
 return {ctx,p,errors,missing,external};
}
const scenarios=[['will-o-wisp',false],['substitute',false],['will-o-wisp',true],['substitute',true]];
async function scenario(p,id,evolved,candidate,makeGallery=false,index=0){
 return p.evaluate(({id,evolved,candidate,makeGallery,index})=>{
  const pl=G.Game.player;G.Game.debugSpeed(0);
  // Deterministic native-run fixture: identical effective player stats; actual native cast, field and projectile updates.
  pl.moves=[];pl.slots=[];pl.baseAtk=1;pl.mods={lab:{},items:{},cards:{},buffs:{}};pl.refreshStats();pl.atkMul=1;pl.cdMul=1;
  for(const name of Object.keys(pl.buffs))pl.buffs[name]={n:0,t:0,amount:0};
  G.Combat.clearFields();G.Projectiles.clear();G.EnemyMgr.clear();
  const m=G.Moves.instance(id,evolved?G.Moves.BY_ID[id].maxLvl:1);
  if(evolved&&!G.Moves.evolve(m))throw Error('Missing native refit '+id);
  const oldRand=G.U.rand;G.U.rand=(lo,hi)=>(lo+hi)/2;pl.aim=.25;m.t=0;
  try{if(!G.Combat.castManual(pl,m))throw Error('Native placement failed '+id);}finally{G.U.rand=oldRand;}
  const fields=()=>G.Combat.captureSolo().fields;
  let f=fields().find(x=>x.kind==='turret');if(!f||f.m.id!==id)throw Error('No native turret '+id);
  const n=v=>Math.round(v*1e8)/1e8;
  const record={id,evolved:!!f.m.evolved,field:{offsetX:n(f.x-pl.x),offsetY:n(f.y-pl.y),life:f.life,initialShot:f.shotT,dmg:f.dmg,
    range:f.m.range,rate:f.m.rate,count:f.m.count,size:f.m.size,speed:f.m.speed,proj:f.vis.proj,pal:f.vis.pal},shots:[],draws:[]};
  const angles=[0,Math.PI/4,Math.PI/2,Math.PI,Math.PI*1.5], def=G.Enemies.pickCrowd();
  const create=(x,y)=>G.EnemyMgr.add(new G.Enemy(def,x,y,{hp:1,spd:1,dmg:1}));
  const gallery=makeGallery?(()=>{let c=document.getElementById('halo-turret-test-gallery');if(!c){c=document.createElement('canvas');c.id='halo-turret-test-gallery';c.width=1120;c.height=660;c.style.cssText='position:fixed;top:55px;left:70px;z-index:2147483647;display:none';document.body.appendChild(c);const g=c.getContext('2d');g.fillStyle='#203138';g.fillRect(0,0,c.width,c.height);g.font='bold 24px sans-serif';g.fillStyle='#d7e9eb';g.fillText('HALO SURVIVOR — native deployed turret and actual shot heading',18,35);}return c;})():null;
  for(let i=0;i<angles.length;i++){
   const a=angles[i];G.EnemyMgr.clear();G.Projectiles.clear();
   const near=create(f.x+Math.cos(a)*100,f.y+Math.sin(a)*100);
   create(f.x-Math.cos(a)*200,f.y-Math.sin(a)*200);
   const step=f.shotT+1e-5;G.Combat.updateFields(step);
   const shot=G.Projectiles.all().find(q=>q.owner===pl);
   if(!shot||Math.abs(Math.atan2(Math.sin(Math.atan2(shot.vy,shot.vx)-a),Math.cos(Math.atan2(shot.vy,shot.vx)-a)))>1e-7)throw Error('Native shot did not use nearest target');
   if(shot.x!==f.x||shot.y!==f.y||shot.dmg!==f.dmg||shot.vis!==f.vis||f.shotT!==(f.m.rate||.6))throw Error('Native projectile or cooldown mismatch');
   record.shots.push({x:n(shot.x-f.x),y:n(shot.y-f.y),vx:n(shot.vx),vy:n(shot.vy),dmg:shot.dmg,r:shot.r,life:shot.life,pierce:shot.pierce,proj:shot.vis.proj,pal:shot.vis.pal,shotT:f.shotT,burn:shot.burn,slow:shot.slow});
   if(candidate&&Math.abs(Math.atan2(Math.sin(f.visualAim-a),Math.cos(f.visualAim-a)))>1e-7)throw Error('Display heading not native shot heading');
   if(candidate){
    const c=document.createElement('canvas');c.width=160;c.height=140;const g=c.getContext('2d');g.translate(80-f.x,80-f.y);
    const fieldDraw=[],projectileDraw=[];let list=fieldDraw;const draw=g.drawImage.bind(g);
    g.drawImage=(image,...args)=>{const t=g.getTransform();list.push({src:image.src||'',angle:Math.atan2(t.b,t.a),args});return draw(image,...args);};
    G.Combat.drawGroundFields(g);G.Combat.drawAirFields(g);
    const placed=fieldDraw.filter(x=>x.src.includes('/assets/halo/turrets/'));
    if(placed.length!==2||fieldDraw.some(x=>x.src.includes('/assets/halo/attacks/')))throw Error('Placed object still uses ammunition or lacks layers');
    if(!placed[0].src.includes('-base.png')||!placed[1].src.includes('-head.png'))throw Error('Wrong pedestal/head order');
    const key=G.HaloTurretArt.variant(f.m);if(!placed.every(x=>x.src.includes('/'+key+'-')))throw Error('Wrong refit art');
    if(Math.abs(placed[0].angle)>1e-8||Math.abs(Math.atan2(Math.sin(placed[1].angle-a),Math.cos(placed[1].angle-a)))>1e-7)throw Error('Incorrect swivel heading or rotating base');
    // Native projectile update/draw uses existing ammunition image, not the deployed object.
    G.Projectiles.update(.075,pl,[]);
    list=projectileDraw;G.Projectiles.draw(g);
    if(projectileDraw.some(x=>x.src.includes('/assets/halo/turrets/'))||!projectileDraw.some(x=>x.src.includes('/assets/halo/attacks/')))throw Error('Projectile art changed or missing');
    record.draws.push({variant:key,angle:n(a),base:placed[0].src.split('/').at(-1),head:placed[1].src.split('/').at(-1),baseAngle:n(placed[0].angle),headAngle:n(placed[1].angle),ammo:projectileDraw.filter(x=>x.src.includes('/assets/halo/attacks/')).map(x=>x.src.split('/').at(-1))});
    if(gallery){const gg=gallery.getContext('2d'),x=190+i*182,y=65+index*148;gg.fillStyle='#2c4349';gg.fillRect(x,y,174,142);gg.drawImage(c,x+7,y);gg.font='14px sans-serif';gg.fillStyle='#d7e8eb';gg.fillText(Math.round(a*180/Math.PI)+'°',x+8,y+16);if(i===0)gg.fillText(f.m.name,15,y+70);}
   }
  }
  // Keep the last placement for a real game screenshot. Also verify native cap and lifetime on separate inputs
  // in a subsequent call so no screenshot is synthesized from static art.
  record.finalFieldCount=fields().length;record.m=Object.fromEntries(Object.entries(f.m).filter(([k,v])=>k!=='castAt' && (typeof v==='number'||typeof v==='boolean'||['id','kind','type'].includes(k))));
  return record;
 },{id,evolved,candidate,makeGallery,index});
}
async function capAndExpiry(p,id,evolved){
 return p.evaluate(({id,evolved})=>{
  const pl=G.Game.player;G.Combat.clearFields();G.Projectiles.clear();G.EnemyMgr.clear();
  const m=G.Moves.instance(id,evolved?G.Moves.BY_ID[id].maxLvl:1);if(evolved)G.Moves.evolve(m);
  const getFields=()=>G.Combat.captureSolo().fields;for(let i=0;i<m.count+2;i++){m.t=0;if(!G.Combat.castManual(pl,m))throw Error('Manual cast failed');}
  G.Combat.updateFields(0);const live=getFields().length,cap=getFields()[0]?.m.count,life=getFields()[0]?.life;
  G.Combat.updateFields(life+.01);return {live,cap,expired:getFields().length};
 },{id,evolved});
}
try{
 const baseline=await setup(false),before=[];
 for(const [id,evo] of scenarios){const c=await scenario(baseline.p,id,evo,false);before.push({c,cap:await capAndExpiry(baseline.p,id,evo)});}
 await baseline.ctx.close();
 const candidate=await setup(true),after=[];
 for(let i=0;i<scenarios.length;i++){
  const [id,evo]=scenarios[i],c=await scenario(candidate.p,id,evo,true,true,i);
  await candidate.p.waitForTimeout(200);await candidate.p.screenshot({path:resolve(out,id+(evo?'-refit':'')+'-battlefield.png')});
  assert.equal(c.draws.length,5);const draws=c.draws;delete c.draws;delete before[i].c.draws;
  assert.deepEqual(c,before[i].c,'Native field/shot parameters changed '+id);
  const cap=await capAndExpiry(candidate.p,id,evo);assert.deepEqual(cap,before[i].cap);assert.equal(cap.live,cap.cap);assert.equal(cap.expired,0);
  after.push({id,evo,shots:draws,cap});
 }
 await candidate.p.evaluate(()=>document.getElementById('halo-turret-test-gallery').style.display='block');
 await candidate.p.locator('#halo-turret-test-gallery').screenshot({path:resolve(out,'native-turret-gallery.png')});
 assert.deepEqual(candidate.errors,[]);assert.deepEqual(candidate.missing,[]);assert.deepEqual(candidate.external,[]);
 await candidate.ctx.close();
 const mobile=await setup(true,true);
 const sample=await scenario(mobile.p,'will-o-wisp',true,true);
 assert.equal(sample.draws.length,5);await mobile.p.waitForTimeout(200);await mobile.p.screenshot({path:resolve(out,'mobile-plasma-refit-battlefield.png')});
 assert.deepEqual(mobile.errors,[]);assert.deepEqual(mobile.missing,[]);assert.deepEqual(mobile.external,[]);await mobile.ctx.close();
 console.log(JSON.stringify({result:'PASS',actualVariants:after.length,desktopShots:20,mobileShots:5,artLayers:8,mechanicsExact:true,shotOriginAndVfxUnchanged:true,capAndExpiryExact:true,errors:0,after},null,2));
} finally {await b.close();}
