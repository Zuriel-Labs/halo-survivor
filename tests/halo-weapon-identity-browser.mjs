import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']});
const root=process.cwd(),baseline=process.env.BASELINE_ROOT;
assert.ok(baseline,'Exact 0.3.26 baseline worktree required');
const origin='https://halo-weapon-identity-fixture.invalid',out=resolve(process.env.SCREENSHOT_DIR||'../identity-native');
await mkdir(out,{recursive:true});
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.png':'image/png','.webp':'image/webp','.json':'application/json','.woff2':'font/woff2','.ttf':'font/ttf','.svg':'image/svg+xml'};
async function context(directory,viewport,touch){
 const c=await browser.newContext({viewport,hasTouch:touch,isMobile:touch,deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'});
 const errors=[];await c.route('**/*',async r=>{
  const u=new URL(r.request().url());if(u.origin!==origin)return r.abort();
  if(u.pathname==='/api/config'||u.pathname==='/api/save')return r.fulfill({status:200,contentType:'application/json',body:'{"googleLogin":false,"signedIn":false,"save":null,"rev":0}'});
  if(u.pathname.startsWith('/api/'))return r.fulfill({status:503,body:'{}'});
  const f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1));
  if(/\.(mp3|ogg|wav|mid|midi)$/i.test(f)||f==='js/data/music.js')return r.fulfill({status:404,body:''});
  const abs=resolve(directory,f);if(!abs.startsWith(resolve(directory)+'/'))return r.abort();
  try{return r.fulfill({status:200,contentType:mime[extname(f)]||'application/octet-stream',body:await readFile(abs)})}catch{return r.fulfill({status:404,body:''})}
 });
 const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));await p.goto(origin);await p.waitForFunction(()=>window.haloReady&&G.Game,{},{timeout:60000});return {p,c,errors};
}
async function snapshot(p){
 const r=await p.evaluate(async()=>{
  if(!await G.HaloAttackArt.ready)throw Error('Attack art load failed');
  const cv=document.createElement('canvas');cv.width=128;cv.height=96;const ctx=cv.getContext('2d');ctx.imageSmoothingEnabled=false;
  const protectedIds=['water-gun','bubble','confusion','mud-shot','psycho-cut','flame-wheel','aqua-ring','whirlpool'];
  const hostile=Object.keys(G.Types.CHART).map(type=>{const v=G.VFX.forType(type);ctx.clearRect(0,0,128,96);G.VFX.draw(ctx,v.proj,v.pal,64,48,{scale:1.5,angle:Math.PI/4,frame:2});return {type,v,png:cv.toDataURL('image/png')};});
  const protectedRows=protectedIds.map(id=>{const m=G.Moves.instance(id),v=G.VFX.forMove(m);return {id,shape:v.proj,pal:v.pal,family:v.haloFamily};});
  const entries=G.Atlas.entries().map(e=>({key:e.key,baseId:e.baseId,mega:!!e.mega,kind:e.move.kind,level:e.move.lvl}));
  return {version:G.PUBLIC_VERSION,loaded:G.HaloAttackArt.loaded(),hostile,protectedRows,entries,baseCount:G.Moves.ALL.length,signatures:entries.filter(e=>e.mega).length};
 });
 for(const k of r.hostile){k.sha256=createHash('sha256').update(k.png).digest('hex');delete k.png;}
 return r;
}
const probes=['water-gun','ember','dragon-breath','aura-sphere','air-slash','sucker-punch','knock-off','psybeam','dragon-rage','ice-beam','hex','thunder-wave','power-gem','mirror-shot','signal-beam'];
const reports=[];
try{
 const old=await context(baseline,{width:1366,height:950},false);const expected=await snapshot(old.p);assert.equal(expected.version,'0.3.26-alpha');await old.c.close();
 for(const [name,viewport,touch] of [['desktop',{width:1366,height:950},false],['tablet',{width:1180,height:820},true],['mobile',{width:880,height:400},true]]){
  const {p,c,errors}=await context(root,viewport,touch);const current=await snapshot(p);
  assert.equal(current.version,'0.3.27-alpha');assert.equal(current.baseCount,114);assert.equal(current.entries.length,258);assert.equal(current.signatures,35);
  assert.deepEqual(current.entries,expected.entries);assert.deepEqual(current.hostile,expected.hostile,'Hostile selectors and actual raster pixels must be bit-identical');
  assert.deepEqual(current.protectedRows,expected.protectedRows,'Reviewed move imagery must remain unchanged');
  assert.ok(current.loaded.length>=52);
  const native=await p.evaluate(async probes=>{
   const r=[];
   for(const id of probes){const m=G.Moves.instance(id),facts=G.Moves.attackFacts(m),v=G.VFX.forMove(m);const icon=G.HaloArsenal.key(id);if(!await G.HaloArsenal.preload(icon))throw Error('Missing icon '+id);
    r.push({id,kind:m.kind,shape:v.proj,art:v.weaponArt,params:G.Atlas.params(G.Atlas.entries().find(e=>e.key===id)),stream:G.Moves.projectileStream(m),fuel:G.Moves.fuelRodCast(m),ordnance:G.Moves.ordnanceProfile(m),beam:G.Moves.beamStream(m),special:G.Moves.specialPattern(m),actual:{dmg:facts.dmg,count:facts.count,life:facts.life,ticks:facts.ticks,splashRadius:facts.splashRadius}});
   }return r;
  },probes);
  const a=Object.fromEntries(native.map(e=>[e.id,e]));assert.equal(a['water-gun'].stream.shots,3);assert.equal(a.ember.stream.shots,3);assert.equal(a['dragon-breath'].fuel.rounds,1);
  assert.ok(a['aura-sphere'].ordnance.radius&&a['air-slash'].ordnance.radius&&a['sucker-punch'].ordnance.radius);
  assert.equal(a['knock-off'].art,'skewer');for(const id of ['psybeam','dragon-rage','ice-beam'])assert.equal(a[id].beam.shots,3);
  assert.equal(a.hex.special.delay,.28);assert.equal(a["thunder-wave"].special.pulses,3);
  assert.ok(a["power-gem"].special.ricochet&&a["mirror-shot"].special.ricochet&&a["signal-beam"].special.seekAfterSurface);
  assert.ok(a.hex.params.some(x=>x.key==="detonationDelay"&&x.value===.28));
  assert.ok(a["thunder-wave"].params.some(x=>x.key==="ticks"&&x.value===3));
  // Actual native shell and Atlas panel; synthetic onboarding only.
  if(await p.locator('#tap-start').isVisible())await p.click('#tap-start');
  await p.click('#btn-guest');await p.click('#first-begin');for(let i=0;i<3;i++)await p.locator('.first-egg').first().click();await p.click('#first-confirm');
  await p.locator('#scr-menu').waitFor({state:'visible'});if(await p.locator('#cl-close').isVisible())await p.click('#cl-close');
  await p.click('[data-go=atlas]');await p.locator('#scr-atlas').waitFor({state:'visible'});await p.locator('#atlas-search').fill('Fuel Rod Cannon');await p.locator('[data-atlas-key="dragon-breath"]').click();
  const desc=await p.locator('#atlas-desc').innerText(),facts=await p.locator('#atlas-params').innerText();assert.match(desc,/detonate on impact/);assert.match(facts,/Splash radius/i);
  await p.screenshot({path:resolve(out,name+'-fuel-rod.png')});
  await p.locator('#atlas-search').fill('Skewer');await p.locator('[data-atlas-key="knock-off"]').click();assert.match(await p.locator('#atlas-desc').innerText(),/straight spike/);await p.screenshot({path:resolve(out,name+'-skewer.png')});
  assert.deepEqual(errors,[]);reports.push({name,viewport,hostile:current.hostile.map(({type,sha256})=>({type,sha256})),native,stableEntries:current.entries.length,loaded:current.loaded.length,errors});
  await c.close();
 }
 await writeFile(resolve(out,'identity-native-receipt.json'),JSON.stringify(reports,null,2));
 console.log('PASS 3 actual profiles, 258 stable entries, all hostile native raster hashes unchanged, reviewed VFX, 15 actual behavior facts and native Atlas');
}finally{await browser.close();}
